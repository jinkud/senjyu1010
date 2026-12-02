// Stripe Webhook：会員の支払い状態をデータベースに反映（署名を検証）
import { admin, stripe } from "../_shared/common.ts";

async function verify(payload: string, header: string, secret: string) {
  const parts = Object.fromEntries(header.split(",").map((kv) => kv.split("=")).map(([k, v]) => [k, v])) as Record<string, string>;
  const sigs = header.split(",").filter((kv) => kv.startsWith("v1=")).map((kv) => kv.slice(3));
  const t = Number(parts.t);
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${payload}`)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return sigs.some((s) => s.length === hex.length && [...s].reduce((a, c, i) => a | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0);
}

const periodEnd = (s: Record<string, any>) => {
  const t = s.current_period_end ?? s.items?.data?.[0]?.current_period_end;
  return t ? new Date(t * 1000).toISOString() : null;
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method_not_allowed", { status: 405 });
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!secret) return new Response("not_configured", { status: 503 });
  const payload = await req.text();
  if (!(await verify(payload, req.headers.get("stripe-signature") || "", secret))) return new Response("bad_signature", { status: 400 });

  const evt = JSON.parse(payload);
  const db = admin();
  const obj = evt.data?.object || {};
  try {
    if (evt.type === "checkout.session.completed" && obj.mode === "subscription" && obj.client_reference_id && obj.subscription) {
      const sub = await stripe(`subscriptions/${obj.subscription}`, {}, "GET");
      await db.from("fc_subscriptions").upsert({
        user_id: obj.client_reference_id, stripe_customer_id: obj.customer, stripe_subscription_id: sub.id,
        status: sub.status, current_period_end: periodEnd(sub), updated_at: new Date().toISOString(),
      });
    } else if (evt.type?.startsWith("customer.subscription.")) {
      let userId = obj.metadata?.user_id as string | undefined;
      if (!userId) {
        const { data } = await db.from("fc_subscriptions").select("user_id").eq("stripe_customer_id", obj.customer).maybeSingle();
        userId = data?.user_id;
      }
      if (userId) {
        await db.from("fc_subscriptions").upsert({
          user_id: userId, stripe_customer_id: obj.customer, stripe_subscription_id: obj.id,
          status: evt.type === "customer.subscription.deleted" ? "canceled" : obj.status,
          current_period_end: periodEnd(obj), updated_at: new Date().toISOString(),
        });
      }
    }
  } catch (e) {
    console.error(evt.type, e instanceof Error ? e.message : e);
    return new Response("error", { status: 500 });
  }
  return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
});

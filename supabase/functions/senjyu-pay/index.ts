// SENJYU 決済まわり：ファンクラブ入会・解約ページ・イベントおみくじの購入と引換
import { admin, cors, json, MEMBERS, pickFortune, SITE, stripe } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* empty */ }
  const action = String(body.action || "");
  const db = admin();

  try {
    // ---------- ログインが必要な操作 ----------
    if (action === "fc-checkout" || action === "fc-portal") {
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: u } = await db.auth.getUser(jwt);
      const user = u?.user;
      if (!user) return json({ error: "login_required" }, 401);
      const { data: member } = await db.from("fc_members").select("id").eq("id", user.id).maybeSingle();
      if (!member) return json({ error: "profile_required" }, 400);
      const { data: sub } = await db.from("fc_subscriptions").select("*").eq("user_id", user.id).maybeSingle();

      if (action === "fc-portal") {
        if (!sub?.stripe_customer_id) return json({ error: "no_customer" }, 400);
        const s = await stripe("billing_portal/sessions", { customer: sub.stripe_customer_id, return_url: `${SITE}/fanclub.html`, locale: "ja" });
        return json({ url: s.url });
      }

      if (sub && ["active", "trialing", "past_due"].includes(sub.status)) return json({ error: "already_member" }, 409);
      let customer = sub?.stripe_customer_id;
      if (!customer) {
        const c = await stripe("customers", { email: user.email || "", "metadata[user_id]": user.id });
        customer = c.id;
        await db.from("fc_subscriptions").upsert({ user_id: user.id, stripe_customer_id: customer, status: sub?.status || "none", updated_at: new Date().toISOString() });
      }
      const s = await stripe("checkout/sessions", {
        mode: "subscription",
        customer: customer!,
        client_reference_id: user.id,
        locale: "ja",
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "jpy",
        "line_items[0][price_data][unit_amount]": "500",
        "line_items[0][price_data][recurring][interval]": "month",
        "line_items[0][price_data][product_data][name]": "SENJYU FAN CLUB 月額会員",
        "subscription_data[metadata][user_id]": user.id,
        success_url: `${SITE}/fanclub.html?paid=1`,
        cancel_url: `${SITE}/fanclub.html?canceled=1`,
      });
      return json({ url: s.url });
    }

    // ---------- イベントおみくじの購入（ログイン不要） ----------
    if (action === "omikuji-checkout") {
      const id = Number(body.event_id);
      if (!Number.isInteger(id)) return json({ error: "bad_event" }, 400);
      const now = new Date().toISOString();
      const { data: ev } = await db.from("fc_omikuji_events").select("*").eq("id", id).eq("active", true)
        .lte("starts_at", now).gte("ends_at", now).maybeSingle();
      if (!ev) return json({ error: "event_closed" }, 404);
      const s = await stripe("checkout/sessions", {
        mode: "payment",
        locale: "ja",
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "jpy",
        "line_items[0][price_data][unit_amount]": String(ev.price),
        "line_items[0][price_data][product_data][name]": `SENJYU 特別おみくじ「${ev.title}」`,
        "metadata[event_id]": String(ev.id),
        success_url: `${SITE}/omikuji.html?sid={CHECKOUT_SESSION_ID}`,
        cancel_url: `${SITE}/omikuji.html`,
      });
      return json({ url: s.url });
    }

    // ---------- 購入したおみくじを引く（1決済につき1回。再表示は同じ結果） ----------
    if (action === "omikuji-redeem") {
      const sid = String(body.sid || "");
      if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sid)) return json({ error: "bad_session" }, 400);
      const sign = async (path: string | null) =>
        path ? (await db.storage.from("offshots").createSignedUrl(path, 3600)).data?.signedUrl ?? null : null;
      const out = async (r: Record<string, unknown>, again: boolean) =>
        json({ again, fortune: r.fortune, member: r.member, sign: r.sign, photo: await sign(r.photo_path as string | null) });

      const { data: had } = await db.from("fc_omikuji_redemptions").select("*").eq("stripe_session_id", sid).maybeSingle();
      if (had) return out(had, true);

      const s = await stripe(`checkout/sessions/${sid}`, {}, "GET");
      if (s.mode !== "payment" || s.payment_status !== "paid" || !s.metadata?.event_id) return json({ error: "not_paid" }, 402);
      const { data: photos } = await db.from("fc_photos").select("member,path,kind").in("kind", ["event", "daily"]);
      const pool = (photos || []).filter((p) => p.kind === "event").length ? (photos || []).filter((p) => p.kind === "event") : (photos || []);
      const p = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
      let member = p?.member || MEMBERS[Math.floor(Math.random() * 6)];
      if (member === "全員") member = MEMBERS[Math.floor(Math.random() * 6)];
      const row = {
        event_id: Number(s.metadata.event_id), stripe_session_id: sid, amount: s.amount_total,
        fortune: pickFortune(true), member, photo_path: p?.path ?? null, sign: Math.floor(Math.random() * 6),
      };
      const { data: ins, error } = await db.from("fc_omikuji_redemptions").insert(row).select().single();
      if (error) {
        const { data: again } = await db.from("fc_omikuji_redemptions").select("*").eq("stripe_session_id", sid).single();
        return out(again!, true);
      }
      return out(ins, false);
    }

    return json({ error: "unknown_action" }, 400);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(action, msg);
    return json({ error: msg === "stripe_not_configured" ? "stripe_not_configured" : "server_error" }, msg === "stripe_not_configured" ? 503 : 500);
  }
});

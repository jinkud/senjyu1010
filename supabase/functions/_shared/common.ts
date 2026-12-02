// 共通：Stripe API と Supabase（サービスロール）
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

export const SITE = "https://senjyu1010.vercel.app";
export const MEMBERS = ["RiNA", "HINATA", "謳歌", "Cocoa", "MEIKO", "Ruura"];
export const cors = {
  "Access-Control-Allow-Origin": SITE,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

export const admin = () =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

// Stripe REST（SDKなし）。バージョン固定で current_period_end をサブスク直下に保つ
export async function stripe(path: string, params: Record<string, string> = {}, method = "POST") {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("stripe_not_configured");
  const qs = new URLSearchParams(params).toString();
  const url = `https://api.stripe.com/v1/${path}${method === "GET" && qs ? "?" + qs : ""}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Stripe-Version": "2024-06-20",
    },
    body: method === "GET" ? undefined : qs,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `stripe_error_${res.status}`);
  return data;
}

export function pickFortune(special: boolean) {
  const x = Math.random() * 100;
  if (special) return x < 30 ? "大吉" : x < 60 ? "中吉" : x < 82 ? "小吉" : "吉";
  return x < 18 ? "大吉" : x < 40 ? "中吉" : x < 62 ? "小吉" : x < 86 ? "吉" : "末吉";
}

import { createClient } from "npm:@supabase/supabase-js@2";
import { normalizeGePhone, senderApiKey, sendSms } from "../_shared/senderGe.ts";
import { applyQuietHours, isGsm7, toGsm7, trackingLink } from "../_shared/smsTemplates.ts";
import { isTestOrder } from "../_shared/testOrders.ts";
import { loadSmsContext } from "../_shared/smsOrderContext.ts";

// One-off notification for the 8 confirmed 0-GEL return/replacement orders (Dec 4 2026).
const CAMPAIGN = "campaign_returns_shipped_20261204";
const EXPIRES = Date.parse("2026-12-05T18:00:00Z");
const TARGET_ORDERS = ["112732", "125096", "131371", "131469", "132675", "134899", "134907", "137871"];

const json = (d: unknown, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json" } });

function buildMessage(store: "BIGMART" | "TRENDMART", link: string | null): string {
  const base = "Tqveni gacvlis amanati gagzavnilia! Miighebt momaval kviras (orshabati-otkhshabati).";
  const withLink = link ? toGsm7(`${base} Tvali adevnet: ${link} ${store}`).text : "";
  if (withLink && isGsm7(withLink) && withLink.length <= 160) return withLink;
  return toGsm7(`${base} ${store}`).text;
}

async function isAuthorized(req: Request, db: any, supabaseUrl: string, anonKey: string): Promise<boolean> {
  const cronHeader = req.headers.get("x-cron-secret");
  if (cronHeader) {
    const { data: secret } = await db.from("internal_job_secrets").select("value").eq("name", "sms_queue").maybeSingle();
    if (secret?.value && cronHeader === secret.value) return true;
  }
  const authHeader = req.headers.get("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: claims } = await userClient.auth.getClaims(authHeader.replace("Bearer ", ""));
    const uid = claims?.claims?.sub;
    if (uid) {
      const { data: isAdmin } = await db.rpc("is_active_admin", { user_id: uid });
      if (isAdmin) return true;
    }
  }
  return false;
}

Deno.serve(async (req) => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const db = createClient(supabaseUrl, serviceKey);

  if (!(await isAuthorized(req, db, supabaseUrl, anonKey))) return json({ error: "Unauthorized" }, 401);

  const body = await req.json().catch(() => ({}));
  const now = new Date();
  if (body.send === true && now.getTime() > EXPIRES) return json({ error: "campaign_expired" }, 409);
  if (body.send === true && applyQuietHours(now).getTime() !== now.getTime()) return json({ error: "quiet_hours" }, 409);

  const { data: orders, error } = await db
    .from("orders")
    .select("*, order_items(sku, product_id)")
    .in("public_order_number", TARGET_ORDERS);
  if (error) return json({ error: error.message }, 500);

  const { data: logs } = await db.from("sms_logs").select("phone").eq("type", CAMPAIGN);
  const seen = new Set((logs || []).map((l: any) => l.phone));

  const cands = (orders || [])
    .filter((o: any) => !isTestOrder(o) && o.status !== "canceled" && o.status !== "cancelled" && !o.merged_into_order_id)
    .filter((o: any) => {
      const p = normalizeGePhone(o.customer_phone);
      if (!p || seen.has(p)) return false;
      seen.add(p);
      return true;
    });

  if (body.send !== true) {
    return json({
      remaining: cands.length,
      logged: logs?.length || 0,
      targets: cands.map((o: any) => ({ order: o.public_order_number, phone: normalizeGePhone(o.customer_phone) })),
    });
  }

  const apiKey = senderApiKey();
  if (!apiKey) return json({ error: "SMS not configured" }, 500);

  const results: Array<{ order: string; phone: string; status: string; apiMessage?: string | null }> = [];
  for (const o of cands) {
    const ctx = await loadSmsContext(db, { id: o.id });
    const phone = normalizeGePhone(o.customer_phone);
    if (!ctx || ctx.isTest || !phone) {
      results.push({ order: o.public_order_number, phone: phone || "", status: "skipped" });
      continue;
    }
    const link = trackingLink(ctx.store, o.tracking_token);
    const content = buildMessage(ctx.store, link);
    const id = crypto.randomUUID();
    const { error: ie } = await db.from("sms_logs").insert({
      id,
      order_number: o.public_order_number,
      phone,
      type: CAMPAIGN,
      sender: "sender.ge",
      provider: "sender.ge",
      content,
      status: "pending",
      attempts: 1,
    });
    if (ie) {
      results.push({ order: o.public_order_number, phone, status: "skipped", apiMessage: ie.message });
      continue;
    }
    const r = await sendSms(apiKey, phone, content);
    await db.from("sms_logs").update({
      status: r.status,
      error_code: r.httpStatus,
      api_message: r.apiMessage,
      message_id: r.messageId,
      segments: r.segments,
      attempts: r.attempts,
      delivery_status: r.status === "sent" ? "pending" : null,
    }).eq("id", id);
    results.push({ order: o.public_order_number, phone, status: r.status, apiMessage: r.apiMessage });
  }

  const sent = results.filter((r) => r.status === "sent").length;
  const failed = results.filter((r) => r.status === "failed").length;
  const skipped = results.filter((r) => r.status === "skipped").length;
  return json({ sent, failed, skipped, results });
});
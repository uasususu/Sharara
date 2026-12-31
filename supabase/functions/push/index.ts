// Called by the database after a new message, like, match or report.
// It takes only a row id and looks everything up itself, so a stranger calling it can't send anything new.
import { createClient } from "npm:@supabase/supabase-js@2";

const TEXT: Record<string, Record<string, string>> = {
  en: { message: "You have a new message", like: "Someone liked you", match: "It's a match!", unmatch: "A match has ended", report: "New report to review" },
  ar: { message: "لديك رسالة جديدة", like: "شخص ما أعجب بك", match: "حصل تطابق!", unmatch: "انتهى أحد التطابقات", report: "بلاغ جديد يحتاج مراجعة" },
};

const b64 = (v: ArrayBuffer | string) =>
  btoa(String.fromCharCode(...new Uint8Array(typeof v === "string" ? new TextEncoder().encode(v) : v)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function googleToken(sa: { client_email: string; private_key: string }) {
  const now = Math.floor(Date.now() / 1000);
  const claim = `${b64(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64(JSON.stringify({
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  }))}`;
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(claim));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${claim}.${b64(sig)}` }),
  });
  if (!res.ok) throw new Error("google sign-in failed: " + res.status);
  return (await res.json()).access_token as string;
}

Deno.serve(async (req: Request) => {
  const done = (note: string, status = 200) => new Response(note, { status });
  try {
    const { table, id } = await req.json();
    if (!["messages", "notifications", "reports"].includes(table) || !Number.isSafeInteger(id)) return done("ignored", 400);
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: row } = await db.from(table).select("*").eq("id", id).maybeSingle();
    if (!row || Date.now() - new Date(row.created_at).getTime() > 120000) return done("ignored");

    let to = "", kind: string;
    if (table === "reports") {
      kind = "report";
    } else if (table === "messages") {
      const { data: m } = await db.from("matches").select("user_a,user_b").eq("id", row.match_id).maybeSingle();
      if (!m) return done("ignored");
      to = m.user_a === row.sender_id ? m.user_b : m.user_a;
      kind = "message";
    } else {
      to = row.user_id;
      kind = row.type;
      if (!TEXT.en[kind]) return done("ignored");
    }
    const { data: first } = await db.rpc("claim_push", { p_event: `${table}:${id}:${row.created_at}` });
    if (!first) return done("already sent");

    const { data: tokens } = kind === "report"
      ? await db.rpc("admin_devices")
      : await db.from("push_tokens").select("token,lang").eq("user_id", to);
    if (!tokens?.length) return done("no devices");
    const sa = JSON.parse(Deno.env.get("FCM_SERVICE_ACCOUNT")!);
    const access = await googleToken(sa);
    for (const t of tokens) {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
        body: JSON.stringify({ message: {
          token: t.token,
          webpush: { headers: { Urgency: "high", TTL: "86400" } },
          data: { title: "Sharara", body: (TEXT[t.lang] ?? TEXT.en)[kind], tag: kind },
        } }),
      });
      // the phone uninstalled or turned notifications off
      if (res.status === 404) await db.from("push_tokens").delete().eq("token", t.token);
      else if (!res.ok) console.error("send failed", res.status);
    }
    return done("sent");
  } catch (e) {
    console.error((e as Error).message);
    return done("error", 500);
  }
});

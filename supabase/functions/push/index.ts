// Supabase Edge Function "push": verschickt Web-Push-Nachrichten für Vertretungsanfragen.
// Einstellungen: Verify JWT = OFF (die Mini-Seite weist sich mit Name + PIN aus, nicht mit einem Login).
// Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT und PUSH_WORKER_SECRET.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const WD = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
function wann(datum: string, zeit?: string | null) {
  const [y, m, d] = datum.split("-").map(Number);
  const wd = WD[new Date(y, m - 1, d).getDay()];
  return `${wd}, ${String(d).padStart(2, "0")}.${String(m).padStart(2, "0")}.` + (zeit ? ` ${zeit.slice(0, 5)} Uhr` : "");
}

type Delivery = {
  id: number;
  vertretung_id: number;
  event_type: "anfrage" | "antwort";
  endpoint: string;
  p256dh: string;
  auth: string;
  status: "offen" | "angenommen" | "abgelehnt";
  von: string;
  an: string;
  titel: string;
  datum: string;
  zeit: string | null;
};

async function deliverDue(admin: ReturnType<typeof createClient>, eventIds: number[] | null) {
  const { data, error } = await admin.rpc("push_claim_due", {
    p_limit: 50,
    p_event_ids: eventIds,
  });
  if (error) throw error;

  let gesendet = 0;
  for (const d of (data || []) as Delivery[]) {
    const anfrage = d.event_type === "anfrage";
    const w = wann(d.datum, d.zeit);
    const msg = anfrage
      ? { title: "Vertretung gesucht", body: `${d.von} sucht eine Vertretung: ${w} · ${d.titel}`, tag: `anfrage-${d.vertretung_id}` }
      : d.status === "angenommen"
        ? { title: "Vertretung gefunden", body: `${d.an} übernimmt deinen Dienst: ${w}`, tag: `antwort-${d.vertretung_id}` }
        : { title: "Vertretung abgelehnt", body: `${d.an} kann leider nicht: ${w}`, tag: `antwort-${d.vertretung_id}` };
    const payload = JSON.stringify({ ...msg, url: "mini.html#anfragen" });

    let success = false;
    let statusCode: number | null = null;
    let failure = "Netzwerkfehler";
    try {
      await webpush.sendNotification(
        { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
        payload,
        { TTL: 86400 },
      );
      success = true;
      gesendet++;
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode;
      if (typeof code === "number") {
        statusCode = code;
        failure = `HTTP ${code}`;
      }
    }

    const { error: resultError } = await admin.rpc("push_record_result", {
      p_delivery_id: d.id,
      p_success: success,
      p_status_code: statusCode,
      p_error: failure,
    });
    if (resultError) throw resultError;
  }
  return { gesendet, verarbeitet: (data || []).length };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    if (req.method !== "POST") return json({ error: "Methode nicht erlaubt" }, 405);

    const body = await req.json();
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

    if (body.action === "retry") {
      const workerSecret = Deno.env.get("PUSH_WORKER_SECRET");
      if (!workerSecret || req.headers.get("x-push-worker-secret") !== workerSecret)
        return json({ error: "Nicht erlaubt" }, 401);
      if (!Deno.env.get("VAPID_PUBLIC_KEY") || !Deno.env.get("VAPID_PRIVATE_KEY"))
        return json({ error: "VAPID-Schlüssel fehlen" }, 500);
      webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com",
        Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);
      return json({ ok: true, ...(await deliverDue(admin, null)) });
    }

    // Test-Knopf auf der Mini-Seite: eine Nachricht nur an das eigene, angemeldete Gerät
    if (body.action === "test") {
      if (!body.id || !body.pin || !body.endpoint) return json({ error: "Angaben fehlen" }, 400);
      const anon = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false } });
      const check = await anon.rpc("absence_get", { p_id: String(body.id), p_pin: String(body.pin) });
      if (check.error || !check.data?.ok) return json({ error: "Nicht erlaubt" }, 403);

      const abo = await admin.from("push_abos").select("endpoint, p256dh, auth")
        .eq("messdiener_id", String(body.id)).eq("endpoint", String(body.endpoint)).maybeSingle();
      if (abo.error) throw abo.error;
      if (!abo.data) return json({ ok: false, grund: "abo" });

      const pub = Deno.env.get("VAPID_PUBLIC_KEY"), priv = Deno.env.get("VAPID_PRIVATE_KEY");
      if (!pub || !priv) return json({ error: "VAPID-Schlüssel fehlen" }, 500);
      webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com", pub, priv);
      try {
        await webpush.sendNotification(
          { endpoint: abo.data.endpoint, keys: { p256dh: abo.data.p256dh, auth: abo.data.auth } },
          JSON.stringify({ title: "Test-Benachrichtigung", body: "Es klappt! So melden wir uns bei dir.", tag: "test", url: "mini.html" }),
          { TTL: 60 },
        );
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        return json({ ok: false, grund: code === 404 || code === 410 ? "abo" : "versand" });
      }
      return json({ ok: true });
    }

    const { id, pin, gid } = body;
    if (!id || !pin || !gid) return json({ error: "Angaben fehlen" }, 400);

    // Ausweis per PIN: die Datenbank-Funktion prüft Name + PIN und liefert nur, was dieses Mini verschicken darf
    const anon = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false } });
    const { data, error } = await anon.rpc("sub_notify_info", { p_id: String(id), p_pin: String(pin), p_gid: String(gid) });
    if (error || !data?.ok) return json({ error: data?.error || error?.message || "Nicht erlaubt" }, 403);

    const pub = Deno.env.get("VAPID_PUBLIC_KEY"), priv = Deno.env.get("VAPID_PRIVATE_KEY");
    if (!pub || !priv) return json({ error: "VAPID-Schlüssel fehlen" }, 500);
    webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com", pub, priv);

    const eventIds = [...new Set((data.eintraege || []).map((e: { id: number }) => Number(e.id)).filter(Number.isSafeInteger))];
    if (!eventIds.length) return json({ ok: true, gesendet: 0, verarbeitet: 0 });
    return json({ ok: true, ...(await deliverDue(admin, eventIds)) });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});

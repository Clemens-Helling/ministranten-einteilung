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

type Admin = ReturnType<typeof createClient>;
type Nachricht = { title: string; body: string; tag: string; url: string };

function vapidBereit(): boolean {
  const pub = Deno.env.get("VAPID_PUBLIC_KEY"), priv = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!pub || !priv) return false;
  webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com", pub, priv);
  return true;
}

/** An alle Geräte einer Person senden; true, wenn mindestens eines die Nachricht angenommen hat. */
async function sendeAn(admin: Admin, abos: Array<{ endpoint: string; p256dh: string; auth: string }>, msg: Nachricht) {
  let ok = false;
  for (const a of abos) {
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(msg), { TTL: 86400 });
      ok = true;
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from("push_abos").delete().eq("endpoint", a.endpoint);
      else console.error("push:", err);
    }
  }
  return ok;
}

/** Tausch-Vorschläge dieses Minis an die jeweiligen Anbieter melden. */
async function meldeVorschlaege(admin: Admin, vonId: string) {
  const { data: offen, error } = await admin.from("tausch_vorschlaege")
    .select("id, created_at, gepusht_am, tauschboerse!inner(von_id, status)")
    .eq("von_id", vonId).eq("status", "offen");
  if (error) throw error;
  const neu = (offen || []).filter((v: any) =>
    v.tauschboerse.status === "offen" && (!v.gepusht_am || v.gepusht_am < v.created_at));
  if (!neu.length) return 0;
  const { data: ich } = await admin.from("messdiener").select("name").eq("id", vonId).maybeSingle();
  const name = String((ich as any)?.name || "Jemand").trim().split(/\s+/)[0];
  let gesendet = 0;
  for (const v of neu as any[]) {
    const { data: abos, error: aboError } = await admin.from("push_abos")
      .select("endpoint, p256dh, auth").eq("messdiener_id", String(v.tauschboerse.von_id));
    if (aboError) throw aboError;
    if (abos?.length && await sendeAn(admin, abos as any, {
      title: "Neuer Tausch-Vorschlag", body: `${name} möchte mit dir tauschen. Schau in die Tauschbörse.`,
      tag: `vorschlag-${v.id}`, url: "mini.html",
    })) {
      gesendet++;
      await admin.from("tausch_vorschlaege").update({ gepusht_am: new Date().toISOString() }).eq("id", v.id);
    }
  }
  return gesendet;
}

/** Eingeteilte über bestätigte Messen informieren: je Person eine Nachricht, je Messe nur einmal. */
async function meldeEinteilung(admin: Admin, gids: string[]) {
  const heute = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
  const { data: rows, error } = await admin.from("einteilung_statistik")
    .select("gottesdienst_id, service_date, service_title, seniors, juniors")
    .in("gottesdienst_id", gids).gte("service_date", heute).order("service_date");
  if (error) throw error;
  if (!rows?.length) return 0;
  const { data: log, error: logError } = await admin.from("push_einteilung_gesendet")
    .select("gottesdienst_id, messdiener_id").in("gottesdienst_id", gids);
  if (logError) throw logError;
  const schon = new Set((log || []).map((l: any) => `${l.gottesdienst_id}|${l.messdiener_id}`));

  const proPerson = new Map<string, any[]>();
  for (const r of rows as any[]) {
    for (const p of [...(r.seniors || []), ...(r.juniors || [])]) {
      const id = String(p.id);
      if (!schon.has(`${r.gottesdienst_id}|${id}`)) proPerson.set(id, [...(proPerson.get(id) || []), r]);
    }
  }

  let gesendet = 0;
  for (const [id, messen] of proPerson) {
    const { data: abos, error: aboError } = await admin.from("push_abos")
      .select("endpoint, p256dh, auth").eq("messdiener_id", id);
    if (aboError) throw aboError;
    if (!abos?.length) continue;
    const erste = messen[0];
    const ok = await sendeAn(admin, abos as any, {
      title: "Du bist eingeteilt",
      body: messen.length === 1
        ? `${wann(erste.service_date)} · ${erste.service_title || "Gottesdienst"}`
        : `${messen.length} neue Dienste, der erste am ${wann(erste.service_date)}`,
      tag: `einteilung-${erste.gottesdienst_id}`, url: "mini.html",
    });
    if (!ok) continue;
    gesendet++;
    const { error: merken } = await admin.from("push_einteilung_gesendet")
      .upsert(messen.map((m) => ({ gottesdienst_id: String(m.gottesdienst_id), messdiener_id: id })));
    if (merken) console.error("push:", merken);
  }
  return gesendet;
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

    // Verwaltung: nach dem Bestätigen. Ausweis ist die Leiter-Anmeldung.
    if (body.action === "einteilung") {
      const token = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
      const { data: who } = await admin.auth.getUser(token);
      if (!who?.user) return json({ error: "Nicht angemeldet" }, 401);
      const gids = Array.isArray(body.gids) ? body.gids.slice(0, 200).map(String) : [];
      if (!gids.length) return json({ error: "Angaben fehlen" }, 400);
      if (!vapidBereit()) return json({ error: "VAPID-Schlüssel fehlen" }, 500);
      return json({ ok: true, gesendet: await meldeEinteilung(admin, gids) });
    }

    // Mini-Seite: nach einem Tausch-Vorschlag
    if (body.action === "vorschlag") {
      if (!body.id || !body.pin) return json({ error: "Angaben fehlen" }, 400);
      const anon = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false } });
      const check = await anon.rpc("absence_get", { p_id: String(body.id), p_pin: String(body.pin) });
      if (check.error || !check.data?.ok) return json({ error: "Nicht erlaubt" }, 403);
      if (!vapidBereit()) return json({ error: "VAPID-Schlüssel fehlen" }, 500);
      return json({ ok: true, gesendet: await meldeVorschlaege(admin, String(body.id)) });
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

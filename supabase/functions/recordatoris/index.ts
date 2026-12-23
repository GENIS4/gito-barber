// Envia al barber un correu per cada cita de demà. El rellotge de la base de dades la crida cada 15 minuts.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import nodemailer from "npm:nodemailer@7.0.11";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const WEB = "https://genis4.github.io/gito-barber/";
const oneLine = (s: string) => String(s ?? "").replace(/\s+/g, " ").trim();
const euros = (n: number) => Number(n).toLocaleString("ca-ES", { maximumFractionDigits: 2 }) + " €";

Deno.serve(async (req) => {
  const { data: ok } = await db.rpc("check_cron_key", { key: req.headers.get("x-cron-key") ?? "" });
  if (!ok) return Response.json({ error: "no autoritzat" }, { status: 401 });

  const user = Deno.env.get("GMAIL_USER")?.trim();
  const pass = Deno.env.get("GMAIL_APP_PASSWORD")?.replace(/\s/g, "");
  if (!user || !pass) return Response.json({ error: "falta configurar el Gmail" }, { status: 503 });

  // Supabase no deixa sortir pels ports 25 i 587; Gmail també accepta el 465.
  const mail = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  try {
    await mail.verify(); // si l'accés falla, no es marca cap cita
  } catch (e) {
    console.error("Gmail no ha acceptat l'accés:", (e as Error).message);
    return Response.json({ error: "Gmail no ha acceptat l'accés" }, { status: 502 });
  }

  const { data: list, error } = await db.rpc("claim_reminders");
  if (error) {
    console.error(error);
    return Response.json({ error: "no s'han pogut llegir les cites" }, { status: 500 });
  }

  let sent = 0;
  for (const a of list) {
    const day = new Date(a.date + "T12:00:00Z").toLocaleDateString("ca-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
    const text = [
      `Demà, ${day}, a les ${a.time}: ${oneLine(a.name)}.`,
      "",
      `Servei: ${oneLine(a.serv)} (${a.dur} min)`,
      `Preu: ${euros(a.price)}`,
      ...(a.phone ? [`Mòbil: ${oneLine(a.phone)}`] : []),
      ...(a.notes ? [`Com li agrada: ${oneLine(a.notes)}`] : []),
      ...(a.note ? [`Nota: ${oneLine(a.note)}`] : []),
      "",
      `Obre l'agenda: ${WEB}`,
    ].join("\n");
    try {
      await mail.sendMail({ from: { name: "Gito Barber", address: user }, to: a.send_to, subject: oneLine(`Demà a les ${a.time}: ${a.name}`), text });
      sent++;
    } catch (e) {
      console.error("No s'ha pogut enviar el recordatori", a.id, (e as Error).message);
      await db.rpc("release_reminder", { appt: a.id });
    }
  }
  return Response.json({ sent, total: list.length });
});

// Calendario (.ics) para suscribirse desde el teléfono.
import { createClient } from "npm:@supabase/supabase-js@2";

const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
const compacta = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");

Deno.serve(async (req) => {
  const clave = Deno.env.get("AGENDA_CLAVE");
  if (!clave || new URL(req.url).searchParams.get("clave") !== clave) {
    return new Response("No autorizado", { status: 401 });
  }
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const desde = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10);
  const [ev, ped] = await Promise.all([
    db.from("eventos").select("id, fecha, hora, titulo").gte("fecha", desde),
    db.from("pedidos").select("id, nombre, fecha_entrega").gte("fecha_entrega", desde)
      .not("estado", "in", "(entregado,cancelado)"),
  ]);
  if (ev.error || ped.error) return new Response("Error", { status: 500 });

  const sello = compacta(new Date());
  const evento = (uid: string, fecha: string, hora: string | null, titulo: string) => {
    // El centro de México es UTC-6 todo el año
    const cuando = hora
      ? [`DTSTART:${compacta(new Date(`${fecha}T${hora.slice(0, 5)}:00-06:00`))}`, "DURATION:PT1H"]
      : [`DTSTART;VALUE=DATE:${fecha.replace(/-/g, "")}`];
    return ["BEGIN:VEVENT", `UID:${uid}@labsatelital`, `DTSTAMP:${sello}`, ...cuando, `SUMMARY:${esc(titulo)}`, "END:VEVENT"];
  };

  const lineas = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Laboratorio Satelital//Agenda//ES", "X-WR-CALNAME:Lab Satelital",
    ...ev.data.flatMap((e) => evento(`ev-${e.id}`, e.fecha, e.hora, e.titulo)),
    ...ped.data.flatMap((p) => evento(`pedido-${p.id}`, p.fecha_entrega, null, `Entrega: ${p.nombre}`)),
    "END:VCALENDAR",
  ];
  return new Response(lineas.join("\r\n"), { headers: { "Content-Type": "text/calendar; charset=utf-8" } });
});

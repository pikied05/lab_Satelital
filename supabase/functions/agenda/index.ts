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
  const [ev, ped, pro, man, tar] = await Promise.all([
    db.from("eventos").select("id, fecha, hora, titulo").gte("fecha", desde),
    db.from("pedidos").select("id, nombre, fecha_entrega").gte("fecha_entrega", desde)
      .not("estado", "in", "(entregado,cancelado)"),
    db.from("proyectos").select("id, nombre, fecha_entrega").gte("fecha_entrega", desde)
      .not("etapa", "in", "(terminado,cancelado)"),
    db.from("mantenimientos").select("id, cliente, proximo_cobro").eq("activo", true).gte("proximo_cobro", desde),
    db.from("tareas").select("id, texto, fecha").eq("hecha", false).gte("fecha", desde),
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
    ...(pro.data ?? []).flatMap((p) => evento(`proyecto-${p.id}`, p.fecha_entrega, null, `Freelance: ${p.nombre}`)),
    ...(man.data ?? []).flatMap((m) => evento(`cobro-${m.id}`, m.proximo_cobro, null, `Cobrar: ${m.cliente}`)),
    ...(tar.data ?? []).flatMap((t) => evento(`tarea-${t.id}`, t.fecha, null, `Tarea: ${t.texto}`)),
    "END:VCALENDAR",
  ];
  return new Response(lineas.join("\r\n"), { headers: { "Content-Type": "text/calendar; charset=utf-8" } });
});

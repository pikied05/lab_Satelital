// Manda correos: aviso de pedido nuevo (webhook) y resumen diario (cron).
import { createClient } from "npm:@supabase/supabase-js@2";
import { calcular, Insumo } from "./calculo.ts";

const PARA = "lab.satelital@gmail.com";

const esc = (t: unknown) =>
  String(t ?? "").replace(/[&<>"]/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

async function enviar(asunto: string, html: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: "Lab Satelital <onboarding@resend.dev>", to: PARA, subject: asunto, html }),
  });
  if (!r.ok) throw new Error(await r.text());
}

Deno.serve(async (req) => {
  const secreto = Deno.env.get("AVISOS_SECRETO");
  if (!secreto || req.headers.get("x-secreto") !== secreto) {
    return new Response("No autorizado", { status: 401 });
  }
  const body = await req.json();

  if (body.type === "INSERT") {
    const p = body.record;
    await enviar(
      `Pedido nuevo de ${p.nombre}`,
      `<p><b>${esc(p.nombre)}</b> · ${esc(p.servicio)}</p>
       <p>WhatsApp: ${esc(p.telefono)}<br>Correo: ${esc(p.email)}<br>
       Tiraje: ${esc(p.tiraje)}<br>Lo quiere para: ${esc(p.fecha_entrega ?? "sin fecha")}</p>
       <p>${esc(p.mensaje)}</p>`,
    );
    return new Response("ok");
  }

  // Resumen diario
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await db.from("pedidos").select("*")
    .not("estado", "in", "(entregado,cancelado)")
    .order("fecha_entrega", { ascending: true, nullsFirst: false });
  if (error) return new Response(error.message, { status: 500 });
  const inv = await db.from("insumos").select("*, movimientos(cantidad, fecha)");
  if (inv.error) return new Response(inv.error.message, { status: 500 });
  const compras = (inv.data as Insumo[]).map((i) => ({ i, c: calcular(i) })).filter((x) => x.c.urgente);
  const pro = await db.from("proyectos").select("nombre, cliente, etapa, fecha_entrega")
    .not("etapa", "in", "(terminado,cancelado)")
    .order("fecha_entrega", { ascending: true, nullsFirst: false });
  const proyectos = pro.data ?? [];
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
  const pronto = new Date(Date.parse(hoy) + 3 * 86_400_000).toISOString().slice(0, 10);
  const [man, tar] = await Promise.all([
    db.from("mantenimientos").select("cliente, monto, proximo_cobro").eq("activo", true).lte("proximo_cobro", pronto).order("proximo_cobro"),
    db.from("tareas").select("texto, fecha").eq("hecha", false).lte("fecha", pronto).order("fecha"),
  ]);
  const cobros = (man.data ?? []).map((m) =>
    `<li>${m.proximo_cobro <= hoy ? "⚠️ " : ""}<b>${esc(m.cliente)}</b>: $${esc(m.monto)} el ${esc(m.proximo_cobro)}</li>`).join("");
  const tareas = (tar.data ?? []).map((t) =>
    `<li>${t.fecha <= hoy ? "⚠️ " : ""}${esc(t.texto)} — ${esc(t.fecha)}</li>`).join("");
  if (!data.length && !compras.length && !proyectos.length && !cobros && !tareas) return new Response("sin pendientes");

  const filas = data.map((p) => {
    const alerta = p.fecha_entrega && p.fecha_entrega <= hoy ? "⚠️ " : "";
    return `<li>${alerta}<b>${esc(p.nombre)}</b> — ${esc(p.estado.replace(/_/g, " "))} — entrega: ${esc(p.fecha_entrega ?? "sin fecha")}</li>`;
  }).join("");
  const lista = compras.map(({ i, c }) =>
    `<li><b>${esc(i.nombre)}</b>: quedan ${i.stock}, comprar ${c.comprar} (${esc(i.unidad)})</li>`).join("");
  const freelance = proyectos.map((p) =>
    `<li>${p.fecha_entrega && p.fecha_entrega <= hoy ? "⚠️ " : ""}<b>${esc(p.nombre)}</b> (${esc(p.cliente)}) — ${esc(p.etapa.replace(/_/g, " "))} — entrega: ${esc(p.fecha_entrega ?? "sin fecha")}</li>`).join("");
  await enviar(
    `${data.length} pedidos pendientes, ${proyectos.length} freelance, ${compras.length} insumos por comprar`,
    (filas ? `<h3>Pedidos</h3><ul>${filas}</ul>` : "") + (freelance ? `<h3>Freelance</h3><ul>${freelance}</ul>` : "") +
      (cobros ? `<h3>Mantenimientos por cobrar</h3><ul>${cobros}</ul>` : "") + (tareas ? `<h3>Tareas</h3><ul>${tareas}</ul>` : "") + (lista ? `<h3>Comprar ya</h3><ul>${lista}</ul>` : ""),
  );
  return new Response("ok");
});

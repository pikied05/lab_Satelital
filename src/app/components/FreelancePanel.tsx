import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { Confirmar, hoy, Tarea, Tareas } from "./Tareas";
import { Mant, Mantenimiento, vencidos } from "./Mantenimiento";
import { panel, campo, etiqueta, boton, botonPrincipal, cinta } from "./estilos";

const NR = "'Neue Regrade', sans-serif";

// Etapas con colores de tinta Riso: [nombre, cinta, texto]
const ETAPAS = {
  propuesta: ["Propuesta", "#ff48b0", "#000"],
  esperando_anticipo: ["Esperando anticipo", "#ffe800", "#000"],
  en_proceso: ["En proceso", "#0078bf", "#fff"],
  revision: ["En revisión", "#ff6c2f", "#000"],
  terminado: ["Terminado", "#00a95c", "#000"],
  cancelado: ["Cancelado", "#4b4845", "#fff"],
} as const;
type Etapa = keyof typeof ETAPAS;

type Pago = { id: number; fecha: string; monto: number; concepto: string };
type Proyecto = {
  id: string; nombre: string; cliente: string; etapa: Etapa; fecha_entrega: string | null;
  total: number; notas: string; pagos_freelance: Pago[];
};

const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
const pagado = (p: Proyecto) => p.pagos_freelance.reduce((t, x) => t + Number(x.monto), 0);
const activo = (p: Proyecto) => p.etapa !== "terminado" && p.etapa !== "cancelado";
// Las propuestas aún no son dinero seguro; un proyecto terminado sí puede deber
const porCobrar = (p: Proyecto) =>
  p.etapa === "cancelado" || p.etapa === "propuesta" ? 0 : Math.max(0, Number(p.total) - pagado(p));

function Tarjeta({ p, tareas, confirmar }: { p: Proyecto; tareas: Tarea[]; confirmar: Confirmar }) {
  const [pago, setPago] = useState({ monto: "", fecha: hoy(), concepto: "" });
  const urgente = activo(p) && !!p.fecha_entrega && p.fecha_entrega <= hoy();
  const [, fondo, texto] = ETAPAS[p.etapa];
  const guardar = (c: Partial<Proyecto>) => confirmar(supabase!.from("proyectos").update(c).eq("id", p.id));

  const cobrar = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirmar(supabase!.from("pagos_freelance").insert({ ...pago, monto: Number(pago.monto), proyecto_id: p.id }));
    if (ok) setPago({ monto: "", fecha: hoy(), concepto: "" });
  };

  return (
    <div className={`border border-black p-5 flex flex-col gap-4 ${urgente ? "bg-red-50" : "bg-white"}`}>
      <div className="flex justify-between gap-3 flex-wrap">
        <div>
          <p style={{ fontSize: 18, fontWeight: 700 }}>{p.nombre}</p>
          <p className="text-black/60" style={{ fontSize: 13 }}>{p.cliente}</p>
        </div>
        <select value={p.etapa} onChange={(e) => guardar({ etapa: e.target.value as Etapa })}
          aria-label={`Etapa de ${p.nombre}`} title="Cambiar etapa"
          className="appearance-none cursor-pointer self-start text-center px-6 h-9 -rotate-2 outline-none focus-visible:underline"
          style={{ ...cinta(fondo, texto), fontSize: 14, fontWeight: 700 }}>
          {Object.entries(ETAPAS).map(([k, v]) => <option key={k} value={k} style={{ background: "#fff", color: "#000" }}>{v[0]}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-end" style={{ fontSize: 13 }}>
        <label className={etiqueta}>Entrega {urgente && "⚠️"}
          <input type="date" className={campo} value={p.fecha_entrega ?? ""} onChange={(e) => guardar({ fecha_entrega: e.target.value || null })} />
        </label>
        <label className={etiqueta}>Total acordado
          <input type="number" min={0} step="0.01" className={campo} key={p.total} defaultValue={p.total}
            onBlur={(e) => { const n = Number(e.target.value); if (n >= 0 && n !== Number(p.total)) guardar({ total: n }); }} />
        </label>
        <label className={`${etiqueta} col-span-2`}>Notas
          <input className={campo} defaultValue={p.notas} onBlur={(e) => { if (e.target.value !== p.notas) guardar({ notas: e.target.value }); }} />
        </label>
      </div>

      <p style={{ fontSize: 14 }}>
        Pagado <strong>{pesos(pagado(p))}</strong> de {pesos(Number(p.total))}
        {porCobrar(p) > 0 && <> · Falta <strong>{pesos(porCobrar(p))}</strong></>}
      </p>
      {p.pagos_freelance.map((x) => (
        <div key={x.id} className="flex gap-3 border-t border-black/15 pt-2" style={{ fontSize: 13 }}>
          <span className="text-black/60">{x.fecha.split("-").reverse().join("/")}</span>
          <span className="flex-1">{x.concepto || "Pago"}</span>
          <strong>{pesos(Number(x.monto))}</strong>
          <button className="text-black/40 hover:text-red-600" title="Borrar pago" onClick={() => {
            if (confirm(`¿Borrar el pago de ${pesos(Number(x.monto))}?`)) confirmar(supabase!.from("pagos_freelance").delete().eq("id", x.id));
          }}>✕</button>
        </div>
      ))}

      {p.etapa !== "cancelado" && (
        <form onSubmit={cobrar} className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_1.5fr_auto] gap-3 items-end" style={{ fontSize: 13 }}>
          <label className={etiqueta}>Pago recibido
            <input required type="number" min="0.01" step="0.01" className={campo} value={pago.monto} onChange={(e) => setPago({ ...pago, monto: e.target.value })} />
          </label>
          <label className={etiqueta}>Fecha
            <input required type="date" className={campo} value={pago.fecha} onChange={(e) => setPago({ ...pago, fecha: e.target.value })} />
          </label>
          <label className={etiqueta}>Concepto
            <input maxLength={100} placeholder="ej. Anticipo" className={campo} value={pago.concepto} onChange={(e) => setPago({ ...pago, concepto: e.target.value })} />
          </label>
          <button type="submit" className={`${boton} h-10`}>+ Pago</button>
        </form>
      )}
      <Tareas duenio={{ proyecto_id: p.id }} tareas={tareas} confirmar={confirmar} />
    </div>
  );
}

const vacio = { nombre: "", cliente: "", etapa: "propuesta" as Etapa, fecha_entrega: "", total: "", notas: "" };

export function FreelancePanel() {
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [mants, setMants] = useState<Mant[]>([]);
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [seccion, setSeccion] = useState<"proyectos" | "mantenimiento">("proyectos");
  const [filtro, setFiltro] = useState<Etapa | "activos">("activos");
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState(vacio);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    const [pro, man, tar] = await Promise.all([
      supabase!.from("proyectos").select("*, pagos_freelance(id, fecha, monto, concepto)")
        .order("fecha_entrega", { ascending: true, nullsFirst: false }).order("fecha", { referencedTable: "pagos_freelance" }),
      supabase!.from("mantenimientos").select("*, pagos_mantenimiento(id, fecha, periodo, monto)"),
      supabase!.from("tareas").select("id, proyecto_id, mantenimiento_id, texto, fecha, hecha"),
    ]);
    if (pro.data) setProyectos(pro.data as Proyecto[]);
    if (man.data) setMants(man.data as Mant[]);
    if (tar.data) setTareas(tar.data as Tarea[]);
    if (pro.error || man.error || tar.error) setError("No se pudo cargar todo. ¿Ya corriste el SQL de Freelance y el de Mantenimiento en Supabase?");
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const confirmar: Confirmar = async (cambio) => {
    const { error } = await cambio;
    setError(error ? "No se guardó el cambio, intenta otra vez." : "");
    if (!error) await cargar();
    return !error;
  };

  const agregar = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirmar(supabase!.from("proyectos").insert({
      ...form, total: Number(form.total) || 0, fecha_entrega: form.fecha_entrega || null,
    }));
    if (!ok) return;
    setForm(vacio);
    setAbierto(false);
  };

  const en = (f: Etapa | "activos") => proyectos.filter((p) => (f === "activos" ? activo(p) : p.etapa === f));
  const mes = hoy().slice(0, 7);
  const cobradoMes = [...proyectos.flatMap((p) => p.pagos_freelance), ...mants.flatMap((m) => m.pagos_mantenimiento)].filter((x) => x.fecha.startsWith(mes))
    .reduce((t, x) => t + Number(x.monto), 0);

  const totales = [
    ["Cobrado este mes", cobradoMes],
    ["Por cobrar", proyectos.reduce((t, p) => t + porCobrar(p), 0) + mants.reduce((t, m) => t + vencidos(m) * Number(m.monto), 0)],
    ["Fijo al mes", mants.filter((m) => m.activo).reduce((t, m) => t + Number(m.monto) / m.cada_meses, 0)],
  ] as const;

  return (
    <div className={panel} style={{ fontFamily: NR }}>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {totales.map(([t, n]) => (
          <div key={t} className="border border-black rounded-[8px] p-4">
            <p className="text-black/60 uppercase" style={{ fontSize: 11, fontWeight: 700 }}>{t}</p>
            <p style={{ fontSize: "clamp(18px, 2.6vw, 28px)", fontWeight: 700 }}>{pesos(n)}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 border border-black rounded-[8px] overflow-hidden" style={{ fontSize: 14, fontWeight: 700 }}>
        {([["proyectos", "Proyectos"], ["mantenimiento", "Mantenimiento"]] as const).map(([k, v]) => (
          <button key={k} aria-pressed={seccion === k} onClick={() => setSeccion(k)}
            className={`py-2.5 ${seccion === k ? "bg-black text-white" : "bg-white text-black"}`}>{v}</button>
        ))}
      </div>
      {error && <p className="text-red-600">{error}</p>}

      {seccion === "mantenimiento" ? <Mantenimiento lista={mants} tareas={tareas} confirmar={confirmar} /> : (<>
      <div className="flex gap-2 flex-wrap" style={{ fontSize: 13 }}>
        {(["activos", ...Object.keys(ETAPAS)] as (Etapa | "activos")[]).map((k) => (
          <button key={k} aria-pressed={filtro === k} onClick={() => setFiltro(k)}
            className={`px-4 h-8 ${filtro === k ? "underline underline-offset-4" : "opacity-75 hover:opacity-100"}`}
            style={{ ...(k === "activos" ? cinta("#000", "#fff") : cinta(ETAPAS[k][1], ETAPAS[k][2])), fontWeight: filtro === k ? 700 : 500 }}>
            {k === "activos" ? "Activos" : ETAPAS[k][0]} ({en(k).length})
          </button>
        ))}
      </div>

      {!abierto ? <button className={`${botonPrincipal} self-start`} onClick={() => setAbierto(true)}>+ Agregar proyecto</button> : (
        <form onSubmit={agregar} className="border border-black rounded-[8px] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4" style={{ fontSize: 13 }}>
          <label className={etiqueta}>Proyecto *
            <input required maxLength={120} className={campo} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
          </label>
          <label className={etiqueta}>Cliente *
            <input required maxLength={120} className={campo} value={form.cliente} onChange={(e) => setForm({ ...form, cliente: e.target.value })} />
          </label>
          <label className={etiqueta}>Etapa
            <select className={campo} value={form.etapa} onChange={(e) => setForm({ ...form, etapa: e.target.value as Etapa })}>
              {Object.entries(ETAPAS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
            </select>
          </label>
          <label className={etiqueta}>Fecha de entrega
            <input type="date" className={campo} value={form.fecha_entrega} onChange={(e) => setForm({ ...form, fecha_entrega: e.target.value })} />
          </label>
          <label className={etiqueta}>Total acordado (MXN)
            <input type="number" min={0} step="0.01" className={campo} value={form.total} onChange={(e) => setForm({ ...form, total: e.target.value })} />
          </label>
          <label className={etiqueta}>Notas
            <input maxLength={2000} className={campo} value={form.notas} onChange={(e) => setForm({ ...form, notas: e.target.value })} />
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" className={botonPrincipal}>Guardar</button>
            <button type="button" className={boton} onClick={() => setAbierto(false)}>Cancelar</button>
          </div>
        </form>
      )}

      {!en(filtro).length && !error && <p className="text-black/60">No hay proyectos aquí.</p>}
      {en(filtro).map((p) => <Tarjeta key={p.id} p={p} confirmar={confirmar} tareas={tareas.filter((t) => t.proyecto_id === p.id)} />)}
      </>)}
    </div>
  );
}

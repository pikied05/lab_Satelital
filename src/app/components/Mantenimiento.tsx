import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { campo, etiqueta, boton, botonPrincipal, cinta } from "./estilos";
import { Confirmar, fechaCorta, hoy, Tarea, Tareas } from "./Tareas";

type PagoMant = { id: number; fecha: string; periodo: string; monto: number };
export type Mant = {
  id: string; cliente: string; servicio: string; monto: number; cada_meses: number;
  proximo_cobro: string; activo: boolean; notas: string; pagos_mantenimiento: PagoMant[];
};

const CADA: Record<number, string> = { 1: "Cada mes", 2: "Cada 2 meses", 3: "Cada 3 meses", 6: "Cada 6 meses", 12: "Cada año" };
const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
const diaDe = (f: string) => Number(f.slice(8));

// Cuántos cobros ya llegaron a su fecha y no se han registrado
export function vencidos(m: Mant, ahora = hoy()) {
  if (!m.activo || m.proximo_cobro > ahora) return 0;
  const [a, b] = [m.proximo_cobro, ahora].map((f) => f.split("-").map(Number));
  const meses = (b[0] - a[0]) * 12 + b[1] - a[1] - (b[2] < a[2] ? 1 : 0);
  return Math.floor(meses / m.cada_meses) + 1;
}

function Tarjeta({ m, tareas, confirmar }: { m: Mant; tareas: Tarea[]; confirmar: Confirmar }) {
  const [cobrando, setCobrando] = useState(false);
  const debe = vencidos(m);
  const guardar = (c: Partial<Mant> & { dia?: number }) => confirmar(supabase!.from("mantenimientos").update(c).eq("id", m.id));
  const estado = !m.activo ? cinta("#c9c5c0") : debe ? cinta("#ff48b0") : cinta("#00a95c");
  const pagos = [...m.pagos_mantenimiento].sort((a, b) => b.id - a.id);

  const cobrar = async () => {
    setCobrando(true);
    await confirmar(supabase!.from("pagos_mantenimiento").insert({ mantenimiento_id: m.id, fecha: hoy(), monto: m.monto }));
    setCobrando(false);
  };

  return (
    <div className="border border-black p-5 flex flex-col gap-4 bg-white">
      <div className="flex justify-between gap-3 flex-wrap">
        <div>
          <p style={{ fontSize: 18, fontWeight: 700 }}>{m.cliente}</p>
          <p className="text-black/60" style={{ fontSize: 13 }}>{m.servicio}</p>
        </div>
        <span className="self-start px-6 py-2 -rotate-2" style={{ ...estado, fontSize: 14, fontWeight: 700 }}>
          {!m.activo ? "Pausado" : debe > 1 ? `Debe ${debe} cobros` : debe ? "Toca cobrar" : "Al corriente"}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 items-end" style={{ fontSize: 13 }}>
        <label className={etiqueta}>Cobro
          <input type="number" min="0.01" step="0.01" className={campo} key={m.monto} defaultValue={m.monto}
            onBlur={(e) => { const n = Number(e.target.value); if (n > 0 && n !== Number(m.monto)) guardar({ monto: n }); }} />
        </label>
        <label className={etiqueta}>Frecuencia
          <select className={campo} value={m.cada_meses} onChange={(e) => guardar({ cada_meses: Number(e.target.value) })}>
            {Object.entries(CADA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className={etiqueta}>Próximo cobro
          <input type="date" className={campo} value={m.proximo_cobro}
            onChange={(e) => e.target.value && guardar({ proximo_cobro: e.target.value, dia: diaDe(e.target.value) })} />
        </label>
        <label className={`${etiqueta} col-span-2 sm:col-span-3`}>Notas
          <input className={campo} maxLength={2000} defaultValue={m.notas} onBlur={(e) => { if (e.target.value !== m.notas) guardar({ notas: e.target.value }); }} />
        </label>
      </div>

      <div className="flex gap-2 flex-wrap" style={{ fontSize: 13, fontWeight: 600 }}>
        {m.activo && <button className={botonPrincipal} disabled={cobrando} onClick={cobrar}>Ya me pagó {pesos(Number(m.monto))}</button>}
        <button className={boton} onClick={() => guardar({ activo: !m.activo })}>{m.activo ? "Pausar" : "Reactivar"}</button>
      </div>

      <Tareas duenio={{ mantenimiento_id: m.id }} tareas={tareas} confirmar={confirmar} />
      <details className="border-t border-black/15 pt-3" style={{ fontSize: 13 }}>
        <summary className="cursor-pointer font-semibold">Pagos ({pagos.length})</summary>
        <div className="flex flex-col gap-2 pt-3">
          {!pagos.length && <p className="text-black/60">Todavía no hay pagos registrados.</p>}
          {pagos.map((p, i) => (
            <div key={p.id} className="flex gap-3">
              <span className="flex-1">Cobro del {fechaCorta(p.periodo)} <span className="text-black/60">· pagado el {fechaCorta(p.fecha)}</span></span>
              <strong>{pesos(Number(p.monto))}</strong>
              {i === 0 && (
                <button className="text-black/40 hover:text-red-600" title="Deshacer este pago" onClick={() => {
                  if (confirm("¿Deshacer este pago? El próximo cobro regresa a su fecha anterior.")) {
                    confirmar(supabase!.from("pagos_mantenimiento").delete().eq("id", p.id));
                  }
                }}>✕</button>
              )}
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

const vacio = () => ({ cliente: "", servicio: "Mantenimiento", monto: "", cada_meses: "1", proximo_cobro: hoy(), notas: "" });

export function Mantenimiento({ lista, tareas, confirmar }: { lista: Mant[]; tareas: Tarea[]; confirmar: Confirmar }) {
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState(vacio);

  const agregar = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirmar(supabase!.from("mantenimientos").insert({
      ...form, monto: Number(form.monto), cada_meses: Number(form.cada_meses), dia: diaDe(form.proximo_cobro),
    }));
    if (!ok) return;
    setForm(vacio());
    setAbierto(false);
  };

  const orden = [...lista].sort((a, b) => Number(b.activo) - Number(a.activo) || a.proximo_cobro.localeCompare(b.proximo_cobro));

  return (
    <>
      {!abierto ? <button className={`${botonPrincipal} self-start`} onClick={() => setAbierto(true)}>+ Agregar cliente</button> : (
        <form onSubmit={agregar} className="border border-black rounded-[8px] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4" style={{ fontSize: 13 }}>
          <label className={etiqueta}>Cliente *
            <input required maxLength={120} className={campo} value={form.cliente} onChange={(e) => setForm({ ...form, cliente: e.target.value })} />
          </label>
          <label className={etiqueta}>Qué le cobras *
            <input required maxLength={160} className={campo} value={form.servicio} onChange={(e) => setForm({ ...form, servicio: e.target.value })} />
          </label>
          <label className={etiqueta}>Cuánto (MXN) *
            <input required type="number" min="0.01" step="0.01" className={campo} value={form.monto} onChange={(e) => setForm({ ...form, monto: e.target.value })} />
          </label>
          <label className={etiqueta}>Cada cuándo
            <select className={campo} value={form.cada_meses} onChange={(e) => setForm({ ...form, cada_meses: e.target.value })}>
              {Object.entries(CADA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className={etiqueta}>Próximo cobro *
            <input required type="date" className={campo} value={form.proximo_cobro} onChange={(e) => setForm({ ...form, proximo_cobro: e.target.value })} />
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
      {!lista.length && <p className="text-black/60">Todavía no hay clientes de mantenimiento.</p>}
      {orden.map((m) => (
        <Tarjeta key={m.id} m={m} confirmar={confirmar} tareas={tareas.filter((t) => t.mantenimiento_id === m.id)} />
      ))}
    </>
  );
}

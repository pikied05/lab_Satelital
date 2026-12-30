import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { panel, campo, etiqueta, botonPrincipal } from "./estilos";

const NR = "'Neue Regrade', sans-serif";
const LINEAS = ["Stickers vinil", "Stickers Riso", "Impresión Riso", "Tienda", "Talleres", "General"];

type Registro = { id: number; fecha: string; tipo: "ingreso" | "gasto"; linea: string; concepto: string; monto: number; facturable: boolean };

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
const sumar = (r: Registro[], tipo: Registro["tipo"]) =>
  r.filter((x) => x.tipo === tipo).reduce((t, x) => t + Number(x.monto), 0);

export function FinanzasPanel() {
  const vacio = () => ({ fecha: hoy(), tipo: "ingreso", linea: LINEAS[0], concepto: "", monto: "", facturable: false });
  const [mes, setMes] = useState(hoy().slice(0, 7));
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [form, setForm] = useState(vacio);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    if (!mes) return;
    const [a, m] = mes.split("-").map(Number);
    const siguiente = m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, "0")}-01`;
    const { data, error } = await supabase!.from("finanzas").select("*")
      .gte("fecha", `${mes}-01`).lt("fecha", siguiente).order("fecha", { ascending: false });
    setError(error ? "No se pudieron cargar las finanzas." : "");
    setRegistros((data ?? []) as Registro[]);
  }, [mes]);

  useEffect(() => { cargar(); }, [cargar]);

  const agregar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    const { error } = await supabase!.from("finanzas").insert({ ...form, monto: Number(form.monto), facturable: form.tipo === "gasto" && form.facturable });
    setGuardando(false);
    if (error) return setError("No se guardó, intenta otra vez.");
    setForm({ ...vacio(), tipo: form.tipo, linea: form.linea });
    if (form.fecha.slice(0, 7) === mes) cargar();
    else setMes(form.fecha.slice(0, 7));
  };

  const borrar = async (r: Registro) => {
    if (!confirm(`¿Borrar "${r.concepto}" de ${pesos(Number(r.monto))}?`)) return;
    const { error } = await supabase!.from("finanzas").delete().eq("id", r.id);
    if (error) return setError("No se borró, intenta otra vez.");
    cargar();
  };

  const marcar = async (r: Registro) => {
    const { error } = await supabase!.from("finanzas").update({ facturable: !r.facturable }).eq("id", r.id);
    if (error) return setError("No se guardó, intenta otra vez.");
    cargar();
  };

  const ingresos = sumar(registros, "ingreso");
  const gastos = sumar(registros, "gasto");

  return (
    <div className={panel} style={{ fontFamily: NR }}>
      <label className={`${etiqueta} w-48`} style={{ fontSize: 13 }}>
        Mes
        <input type="month" className={campo} value={mes} onChange={(e) => setMes(e.target.value)} />
      </label>

      <div className="grid grid-cols-3 gap-3">
        {([["Ingresos", ingresos], ["Gastos", gastos], ["Ganancia", ingresos - gastos]] as const).map(([t, n]) => (
          <div key={t} className="border border-black rounded-[8px] p-4">
            <p className="text-black/50 uppercase" style={{ fontSize: 11, fontWeight: 700 }}>{t}</p>
            <p className={n < 0 ? "text-red-600" : ""} style={{ fontSize: "clamp(16px, 2.6vw, 28px)", fontWeight: 700 }}>{pesos(n)}</p>
          </div>
        ))}
      </div>

      <p style={{ fontSize: 14 }}>
        Gastos facturables del mes: <strong>{pesos(sumar(registros.filter((r) => r.facturable), "gasto"))}</strong>
      </p>

      <table className="w-full text-right" style={{ fontSize: 14 }}>
        <thead className="text-black/50">
          <tr><th className="text-left py-1">Línea</th><th>Ingresos</th><th>Gastos</th><th>Ganancia</th></tr>
        </thead>
        <tbody>
          {LINEAS.map((l) => {
            const r = registros.filter((x) => x.linea === l);
            if (!r.length) return null;
            return (
              <tr key={l} className="border-t border-black/15">
                <td className="text-left py-1">{l}</td>
                <td>{pesos(sumar(r, "ingreso"))}</td>
                <td>{pesos(sumar(r, "gasto"))}</td>
                <td style={{ fontWeight: 700 }}>{pesos(sumar(r, "ingreso") - sumar(r, "gasto"))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <form onSubmit={agregar} className="border border-black rounded-[8px] p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end" style={{ fontSize: 13 }}>
        <label className={etiqueta}>Tipo
          <select className={campo} value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
            <option value="ingreso">Ingreso</option>
            <option value="gasto">Gasto</option>
          </select>
        </label>
        <label className={etiqueta}>Línea
          <select className={campo} value={form.linea} onChange={(e) => setForm({ ...form, linea: e.target.value })}>
            {LINEAS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
        <label className={etiqueta}>Fecha
          <input required type="date" className={campo} value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} />
        </label>
        <label className={etiqueta}>Concepto
          <input required maxLength={200} className={campo} value={form.concepto} placeholder="ej. Rollo de vinil"
            onChange={(e) => setForm({ ...form, concepto: e.target.value })} />
        </label>
        <label className={etiqueta}>Monto (MXN)
          <input required type="number" min="0.01" step="0.01" className={campo} value={form.monto}
            onChange={(e) => setForm({ ...form, monto: e.target.value })} />
        </label>
        {form.tipo === "gasto" && (
          <label className="flex items-center gap-2 h-10 font-semibold">
            <input type="checkbox" className="w-4 h-4 accent-black" checked={form.facturable}
              onChange={(e) => setForm({ ...form, facturable: e.target.checked })} />
            Es facturable
          </label>
        )}
        <button type="submit" disabled={guardando} className={`${botonPrincipal} h-10`}>+ Registrar</button>
      </form>

      {error && <p className="text-red-600">{error}</p>}
      {!registros.length && !error && <p className="text-black/40">Sin registros este mes.</p>}
      <div className="divide-y divide-black/15" style={{ fontSize: 14 }}>
        {registros.map((r) => (
          <div key={r.id} className="flex items-center gap-3 py-2">
            <span className="text-black/40 w-20">{r.fecha.slice(8)}/{r.fecha.slice(5, 7)}</span>
            <span className="flex-1">{r.concepto} <span className="text-black/40">· {r.linea}</span></span>
            {r.tipo === "gasto" && (
              <button onClick={() => marcar(r)} title="Cambiar si es facturable"
                className={`border border-black rounded-full px-2 ${r.facturable ? "bg-black text-white" : "text-black/50"}`} style={{ fontSize: 11 }}>
                {r.facturable ? "Facturable" : "No facturable"}
              </button>
            )}
            <span className={r.tipo === "gasto" ? "text-red-600" : ""} style={{ fontWeight: 700 }}>
              {r.tipo === "gasto" ? "−" : "+"}{pesos(Number(r.monto))}
            </span>
            <button onClick={() => borrar(r)} className="text-black/30 hover:text-red-600 px-1" title="Borrar">✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}

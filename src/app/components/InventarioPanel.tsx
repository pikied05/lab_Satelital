import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { calcular, Insumo } from "../../../supabase/functions/avisos/calculo";

import { panel, campo, etiqueta, boton, botonPrincipal } from "./estilos";

const NR = "'Neue Regrade', sans-serif";
const CATEGORIAS = ["Tintas", "Papel", "Masters", "Vinil y adhesivos", "Otros"];
type Articulo = Insumo & { categoria?: string; costo?: number | null };
const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
const categoriaDe = (i: Articulo) => i.categoria ?? "Otros";
const vacio = { categoria: "Tintas", nombre: "", unidad: "tubos", stock: "0", minimo: "1", dias_entrega: "7", costo: "" };

function enDias(n: number) {
  return new Date(Date.now() + n * 86_400_000).toLocaleDateString("es-MX", { day: "numeric", month: "long" });
}

export function InventarioPanel() {
  const [insumos, setInsumos] = useState<Articulo[]>([]);
  const [filtro, setFiltro] = useState("Todo");
  const [nuevo, setNuevo] = useState(vacio);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    const { data, error } = await supabase!.from("insumos").select("*, movimientos(cantidad, fecha)").order("nombre");
    if (error) return setError("No se pudo cargar el inventario.");
    setInsumos(data as Articulo[]);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const confirmar = async (cambio: PromiseLike<{ error: unknown }>) => {
    const { error } = await cambio;
    setError(error ? "No se guardó el cambio, intenta otra vez." : "");
    await cargar();
    return !error;
  };

  const mover = (insumo_id: string, cantidad: number) =>
    confirmar(supabase!.from("movimientos").insert({ insumo_id, cantidad }));

  const llego = async (i: Articulo) => {
    const n = Number(prompt(`¿Cuántos (${i.unidad}) llegaron de ${i.nombre}?`));
    if (!(n > 0)) return;
    const t = prompt(`¿Cuánto te costó cada uno (${i.unidad})? Déjalo igual si no cambió.`, String(i.costo ?? ""));
    if (!(await mover(i.id, n))) return;
    if (t?.trim() && Number(t) >= 0 && Number(t) !== i.costo) guardarCosto(i.id, Number(t));
  };

  const guardarCosto = (id: string, costo: number | null) =>
    confirmar(supabase!.from("insumos").update({ costo }).eq("id", id));

  // Corregir el conteo no cuenta como consumo
  const corregir = (i: Insumo) => {
    const t = prompt(`¿Cuántos (${i.unidad}) tienes realmente de ${i.nombre}?`, String(i.stock));
    const n = Number(t);
    if (t?.trim() && n >= 0) confirmar(supabase!.from("insumos").update({ stock: n }).eq("id", i.id));
  };

  const agregar = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirmar(supabase!.from("insumos").insert({
      categoria: nuevo.categoria, nombre: nuevo.nombre, unidad: nuevo.unidad,
      stock: Number(nuevo.stock), minimo: Number(nuevo.minimo), dias_entrega: Number(nuevo.dias_entrega),
      costo: nuevo.costo === "" ? null : Number(nuevo.costo),
    }));
    if (!ok) return;
    setNuevo({ ...vacio, categoria: nuevo.categoria });
    if (filtro !== "Todo") setFiltro(nuevo.categoria);
  };

  const visibles = insumos.filter((i) => filtro === "Todo" || categoriaDe(i) === filtro);
  const valor = visibles.reduce((t, i) => t + i.stock * (i.costo ?? 0), 0);
  const compra = visibles.reduce((t, i) => { const c = calcular(i); return t + (c.urgente ? c.comprar * (i.costo ?? 0) : 0); }, 0);
  const sinCosto = visibles.filter((i) => i.costo == null).length;

  return (
    <div className={panel} style={{ fontFamily: NR }}>
      <form onSubmit={agregar} className="border border-black rounded-[8px] p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end" style={{ fontSize: 13 }}>
        <label className={etiqueta}>Categoría
          <select className={campo} value={nuevo.categoria} onChange={(e) => setNuevo({ ...nuevo, categoria: e.target.value })}>
            {CATEGORIAS.map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
        {([
          ["nombre", "Insumo (ej. Tinta azul)", "text"],
          ["unidad", "Unidad", "text"],
          ["stock", "Tienes", "number"],
          ["minimo", "Mínimo", "number"],
          ["dias_entrega", "Días que tarda en llegar", "number"],
          ["costo", "Costo por unidad (opcional)", "number"],
        ] as const).map(([k, titulo, tipo]) => (
          <label key={k} className={etiqueta}>
            {titulo}
            <input required={k !== "costo"} type={tipo} min={0} step={k === "dias_entrega" ? 1 : "any"} className={campo}
              value={nuevo[k]} onChange={(e) => setNuevo({ ...nuevo, [k]: e.target.value })} />
          </label>
        ))}
        <button type="submit" className={botonPrincipal}>+ Agregar</button>
      </form>
      <div className="flex gap-2 flex-wrap" style={{ fontSize: 13, fontWeight: 600 }}>
        {["Todo", ...CATEGORIAS].map((k) => (
          <button key={k} aria-pressed={filtro === k} onClick={() => setFiltro(k)} className={`${boton} ${filtro === k ? "bg-black text-white" : ""}`}>
            {k} ({k === "Todo" ? insumos.length : insumos.filter((i) => categoriaDe(i) === k).length})
          </button>
        ))}
      </div>
      {error && <p className="text-red-600">{error}</p>}
      {visibles.length > 0 && (
        <div>
          <div className="grid grid-cols-2 gap-3">
            {([["Tienes en inventario", valor], ["Te falta comprar", compra]] as const).map(([t, n]) => (
              <div key={t} className="border border-black rounded-[8px] p-4">
                <p className="text-black/60 uppercase" style={{ fontSize: 11, fontWeight: 700 }}>{t}</p>
                <p style={{ fontSize: "clamp(18px, 2.6vw, 28px)", fontWeight: 700 }}>{pesos(n)}</p>
              </div>
            ))}
          </div>
          {sinCosto > 0 && <p className="text-black/60 pt-2" style={{ fontSize: 13 }}>No incluye {sinCosto} {sinCosto === 1 ? "insumo" : "insumos"} sin costo.</p>}
        </div>
      )}
      {!visibles.length && !error && <p className="text-black/40">No hay insumos aquí.</p>}
      {visibles.map((i) => {
        const c = calcular(i);
        return (
          <div key={i.id} className={`border border-black p-5 flex flex-col gap-2 ${c.urgente ? "bg-red-50" : "bg-white"}`}>
            <div className="flex justify-between gap-3 flex-wrap">
              <p style={{ fontSize: 18, fontWeight: 700 }}>{i.nombre}</p>
              <p style={{ fontSize: 18 }}>{i.stock} {i.unidad}</p>
            </div>
            <p style={{ fontSize: 14 }}>
              {c.urgente ? `⚠️ Compra ya: ${c.comprar} ${i.unidad}${i.costo ? ` (${pesos(c.comprar * i.costo)})` : ""}`
                : c.pedirEnDias !== null ? `Pide ${c.comprar || 1} ${i.unidad} antes del ${enDias(c.pedirEnDias)}`
                : "Aún sin historial para estimar la fecha"}
              {c.duraDias !== null && ` · te alcanza para unos ${c.duraDias} días`}
            </p>
            <div className="flex gap-3 items-end flex-wrap" style={{ fontSize: 13 }}>
              <label className={`${etiqueta} w-36`}>Costo por unidad
                <input type="number" min={0} step="any" placeholder="Sin costo" className={campo} key={i.costo ?? ""} defaultValue={i.costo ?? ""}
                  onBlur={(e) => {
                    const n = e.target.value === "" ? null : Number(e.target.value);
                    if (n !== (i.costo ?? null) && (n === null || n >= 0)) guardarCosto(i.id, n);
                  }} />
              </label>
              {i.costo != null && <p className="h-10 flex items-center">Tienes&nbsp;<strong>{pesos(i.stock * i.costo)}</strong></p>}
            </div>
            <div className="flex gap-2 flex-wrap" style={{ fontSize: 13, fontWeight: 600 }}>
              <button className={boton} disabled={i.stock < 1} onClick={() => mover(i.id, -1)}>Usé 1</button>
              <button className={boton} onClick={() => llego(i)}>Llegó compra</button>
              <button className={boton} onClick={() => corregir(i)}>Corregir conteo</button>
              <select aria-label={`Categoría de ${i.nombre}`} value={categoriaDe(i)} className="border border-black/25 rounded-[6px] bg-white px-2"
                onChange={(e) => confirmar(supabase!.from("insumos").update({ categoria: e.target.value }).eq("id", i.id))}>
                {CATEGORIAS.map((k) => <option key={k}>{k}</option>)}
              </select>
            </div>
          </div>
        );
      })}
    </div>
  );
}

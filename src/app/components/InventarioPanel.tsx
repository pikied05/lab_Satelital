import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { calcular, Insumo } from "../../../supabase/functions/avisos/calculo";

import { panel, campo, etiqueta, boton, botonPrincipal } from "./estilos";

const NR = "'Neue Regrade', sans-serif";
const CATEGORIAS = ["Tintas", "Papel", "Masters", "Vinil y adhesivos", "Otros"];
type Articulo = Insumo & { categoria?: string };
const categoriaDe = (i: Articulo) => i.categoria ?? "Otros";
const vacio = { categoria: "Tintas", nombre: "", unidad: "tubos", stock: "0", minimo: "1", dias_entrega: "7" };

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

  const llego = (i: Insumo) => {
    const n = Number(prompt(`¿Cuántos (${i.unidad}) llegaron de ${i.nombre}?`));
    if (n > 0) mover(i.id, n);
  };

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
    }));
    if (!ok) return;
    setNuevo({ ...vacio, categoria: nuevo.categoria });
    if (filtro !== "Todo") setFiltro(nuevo.categoria);
  };

  const visibles = insumos.filter((i) => filtro === "Todo" || categoriaDe(i) === filtro);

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
        ] as const).map(([k, titulo, tipo]) => (
          <label key={k} className={etiqueta}>
            {titulo}
            <input required type={tipo} min={0} step={k === "dias_entrega" ? 1 : "any"} className={campo}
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
              {c.urgente ? `⚠️ Compra ya: ${c.comprar} ${i.unidad}`
                : c.pedirEnDias !== null ? `Pide ${c.comprar || 1} ${i.unidad} antes del ${enDias(c.pedirEnDias)}`
                : "Aún sin historial para estimar la fecha"}
              {c.duraDias !== null && ` · te alcanza para unos ${c.duraDias} días`}
            </p>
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

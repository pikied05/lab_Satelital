import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { campo, etiqueta, boton } from "./estilos";

export type Tarea = {
  id: number; proyecto_id: string | null; mantenimiento_id: string | null;
  texto: string; fecha: string | null; hecha: boolean;
};
export type Confirmar = (cambio: PromiseLike<{ error: unknown }>) => Promise<boolean>;

export const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
export const fechaCorta = (f: string) => f.split("-").reverse().join("/");

export function Tareas({ duenio, tareas, confirmar }: {
  duenio: { proyecto_id: string } | { mantenimiento_id: string }; tareas: Tarea[]; confirmar: Confirmar;
}) {
  const [nueva, setNueva] = useState({ texto: "", fecha: "" });
  const pendientes = tareas.filter((t) => !t.hecha);
  // Primero lo pendiente con fecha más cercana; lo hecho hasta abajo
  const orden = [...tareas].sort((a, b) =>
    Number(a.hecha) - Number(b.hecha) || (a.fecha ?? "9999").localeCompare(b.fecha ?? "9999") || a.id - b.id);

  const agregar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nueva.texto.trim()) return;
    const ok = await confirmar(supabase!.from("tareas").insert({ ...duenio, texto: nueva.texto.trim(), fecha: nueva.fecha || null }));
    if (ok) setNueva({ texto: "", fecha: "" });
  };

  return (
    <details className="border-t border-black/15 pt-3" style={{ fontSize: 13 }}>
      <summary className="cursor-pointer font-semibold">
        Tareas ({pendientes.length} por hacer){pendientes.some((t) => t.fecha && t.fecha <= hoy()) && " ⚠️"}
      </summary>
      <div className="flex flex-col gap-2 pt-3">
        {orden.map((t) => (
          <div key={t.id} className="flex items-start gap-3">
            <label className="flex items-start gap-2 flex-1 min-w-0 cursor-pointer">
              <input type="checkbox" className="w-4 h-4 mt-0.5 shrink-0 accent-black" checked={t.hecha}
                onChange={(e) => confirmar(supabase!.from("tareas").update({ hecha: e.target.checked }).eq("id", t.id))} />
              <span className={`min-w-0 break-words ${t.hecha ? "line-through text-black/50" : ""}`}>{t.texto}</span>
            </label>
            {t.fecha && <span className={!t.hecha && t.fecha <= hoy() ? "text-red-600 font-semibold" : "text-black/60"}>{fechaCorta(t.fecha)}</span>}
            <button className="text-black/40 hover:text-red-600" title="Borrar tarea" onClick={() => {
              if (confirm(`¿Borrar la tarea "${t.texto}"?`)) confirmar(supabase!.from("tareas").delete().eq("id", t.id));
            }}>✕</button>
          </div>
        ))}
        <form onSubmit={agregar} className="grid grid-cols-2 sm:grid-cols-[1fr_160px_auto] gap-3 items-end">
          <label className={`${etiqueta} col-span-2 sm:col-span-1`}>Nueva tarea
            <input maxLength={300} className={campo} placeholder="ej. Actualizar respaldos" value={nueva.texto} onChange={(e) => setNueva({ ...nueva, texto: e.target.value })} />
          </label>
          <label className={etiqueta}>Para cuándo
            <input type="date" className={campo} value={nueva.fecha} onChange={(e) => setNueva({ ...nueva, fecha: e.target.value })} />
          </label>
          <button type="submit" className={`${boton} h-10`}>+ Tarea</button>
        </form>
      </div>
    </details>
  );
}

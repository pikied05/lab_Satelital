import { useCallback, useEffect, useState } from "react";
import { supabase, COLOR_ESTADO, ESTADOS, Estado } from "../../lib/supabase";
import { campo, boton, cinta } from "./estilos";

// Una fila es un cambio de etapa (estado) o una nota de avance (solo nota)
type Fila = { id: number; fecha: string; estado: Estado | null; nota: string };

const dia = (f: string) =>
  new Date(f).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" });

function duracion(desde: string, hasta: string) {
  const fecha = (f: string) => Date.parse(new Date(f).toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" }));
  const n = Math.round((fecha(hasta) - fecha(desde)) / 86_400_000);
  return n < 1 ? "menos de un día" : n === 1 ? "1 día" : `${n} días`;
}

export function Historial({ pedidoId, estado }: { pedidoId: string; estado: Estado }) {
  const [abierto, setAbierto] = useState(false);
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [nota, setNota] = useState("");
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    const { data, error } = await supabase!.from("historial_pedidos").select("id, fecha, estado, nota")
      .eq("pedido_id", pedidoId).order("fecha").order("id");
    setError(error ? "No se pudo cargar el historial. ¿Ya corriste el SQL en Supabase?" : "");
    if (data) setFilas(data as Fila[]);
  }, [pedidoId]);

  // También se actualiza al cambiar la etapa con el historial abierto
  useEffect(() => { if (abierto) cargar(); }, [abierto, estado, cargar]);

  const agregar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nota.trim()) return;
    const { error } = await supabase!.from("historial_pedidos").insert({ pedido_id: pedidoId, nota: nota.trim() });
    if (error) return setError("No se guardó la nota, intenta otra vez.");
    setNota("");
    cargar();
  };

  const borrar = async (f: Fila) => {
    if (!confirm(`¿Borrar la nota "${f.nota}"?`)) return;
    const { error } = await supabase!.from("historial_pedidos").delete().eq("id", f.id);
    if (error) return setError("No se borró, intenta otra vez.");
    cargar();
  };

  const etapas = (filas ?? []).filter((f) => f.estado);

  return (
    <details onToggle={(e) => setAbierto(e.currentTarget.open)} className="border-t border-black/15 pt-3" style={{ fontSize: 13 }}>
      <summary className="cursor-pointer font-semibold">Historial y avances</summary>
      <div className="flex flex-col gap-3 pt-3">
        {error && <p className="text-red-600">{error}</p>}
        {!filas && !error && <p className="text-black/60">Cargando…</p>}
        {filas?.map((f) => {
          if (!f.estado) {
            return (
              <div key={f.id} className="flex gap-3 pl-4 border-l-2 border-black/15">
                <span className="text-black/60 shrink-0">{dia(f.fecha)}</span>
                <span className="flex-1 break-words min-w-0">{f.nota}</span>
                <button onClick={() => borrar(f)} className="text-black/40 hover:text-red-600" title="Borrar nota">✕</button>
              </div>
            );
          }
          const fin = etapas[etapas.indexOf(f) + 1]?.fecha;
          const cerrado = f.estado === "entregado" || f.estado === "cancelado";
          return (
            <div key={f.id} className="flex gap-x-3 gap-y-1 items-center flex-wrap">
              <span className="px-3 py-1" style={{ ...cinta(...COLOR_ESTADO[f.estado]), fontWeight: 700 }}>{ESTADOS[f.estado]}</span>
              <span>
                {dia(f.fecha)}
                {fin ? ` → ${dia(fin)} · ${duracion(f.fecha, fin)}` : !cerrado && ` → hoy · ${duracion(f.fecha, new Date().toISOString())}`}
              </span>
              {f.nota && <span className="text-black/60">{f.nota}</span>}
            </div>
          );
        })}
        <form onSubmit={agregar} className="flex gap-2">
          <input aria-label="Nota de avance" placeholder="ej. Ya quedaron los masters" maxLength={500} className={campo}
            value={nota} onChange={(e) => setNota(e.target.value)} />
          <button type="submit" className={`${boton} shrink-0`}>+ Avance</button>
        </form>
      </div>
    </details>
  );
}

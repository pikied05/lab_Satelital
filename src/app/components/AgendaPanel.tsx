import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { panel, campo, etiqueta, botonPrincipal, boton } from "./estilos";

const NR = "'Neue Regrade', sans-serif";

type Item = { id?: number; fecha: string; hora: string | null; titulo: string };

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
const dosDigitos = (n: number) => String(n).padStart(2, "0");

export function AgendaPanel() {
  const [mes, setMes] = useState(hoy().slice(0, 7));
  const [dia, setDia] = useState(hoy());
  const [items, setItems] = useState<Item[]>([]);
  const [titulo, setTitulo] = useState("");
  const [hora, setHora] = useState("");
  const [error, setError] = useState("");

  const [a, m] = mes.split("-").map(Number);
  const dias = new Date(a, m, 0).getDate();
  const huecos = (new Date(a, m - 1, 1).getDay() + 6) % 7; // semana desde lunes

  const cargar = useCallback(async () => {
    const desde = `${mes}-01`;
    const hasta = `${mes}-${dosDigitos(dias)}`;
    const [ev, ped, pro, man, tar] = await Promise.all([
      supabase!.from("eventos").select("id, fecha, hora, titulo").gte("fecha", desde).lte("fecha", hasta),
      supabase!.from("pedidos").select("nombre, fecha_entrega").gte("fecha_entrega", desde).lte("fecha_entrega", hasta)
        .not("estado", "in", "(entregado,cancelado)"),
      supabase!.from("proyectos").select("nombre, fecha_entrega").gte("fecha_entrega", desde).lte("fecha_entrega", hasta)
        .not("etapa", "in", "(terminado,cancelado)"),
      supabase!.from("mantenimientos").select("cliente, proximo_cobro").eq("activo", true).gte("proximo_cobro", desde).lte("proximo_cobro", hasta),
      supabase!.from("tareas").select("texto, fecha").eq("hecha", false).gte("fecha", desde).lte("fecha", hasta),
    ]);
    setError(ev.error || ped.error ? "No se pudo cargar la agenda." : "");
    setItems([
      ...(ev.data ?? []),
      ...(ped.data ?? []).map((p) => ({ fecha: p.fecha_entrega, hora: null, titulo: `Entrega: ${p.nombre}` })),
      ...(pro.data ?? []).map((p) => ({ fecha: p.fecha_entrega, hora: null, titulo: `Freelance: ${p.nombre}` })),
      ...(man.data ?? []).map((m) => ({ fecha: m.proximo_cobro, hora: null, titulo: `Cobrar: ${m.cliente}` })),
      ...(tar.data ?? []).map((t) => ({ fecha: t.fecha, hora: null, titulo: `Tarea: ${t.texto}` })),
    ].sort((x, y) => (x.hora ?? "").localeCompare(y.hora ?? "")));
  }, [mes, dias]);

  useEffect(() => { cargar(); }, [cargar]);

  const cambiarMes = (n: number) => {
    const f = new Date(a, m - 1 + n, 1);
    const nuevo = `${f.getFullYear()}-${dosDigitos(f.getMonth() + 1)}`;
    setMes(nuevo);
    setDia(`${nuevo}-01`);
  };

  const agregar = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase!.from("eventos").insert({ fecha: dia, hora: hora || null, titulo });
    if (error) return setError("No se guardó, intenta otra vez.");
    setTitulo("");
    setHora("");
    cargar();
  };

  const borrar = async (i: Item) => {
    if (!confirm(`¿Borrar "${i.titulo}"?`)) return;
    const { error } = await supabase!.from("eventos").delete().eq("id", i.id!);
    if (error) return setError("No se borró, intenta otra vez.");
    cargar();
  };

  const delDia = items.filter((i) => i.fecha === dia);
  const nombreMes = new Date(a, m - 1, 1).toLocaleDateString("es-MX", { month: "long", year: "numeric" });

  return (
    <div className={panel} style={{ fontFamily: NR }}>
      <div className="flex items-center justify-between">
        <button className={boton} onClick={() => cambiarMes(-1)} aria-label="Mes anterior">←</button>
        <h2 className="uppercase" style={{ fontSize: "clamp(20px, 3vw, 32px)", fontWeight: 700 }}>{nombreMes}</h2>
        <button className={boton} onClick={() => cambiarMes(1)} aria-label="Mes siguiente">→</button>
      </div>

      <div className="grid grid-cols-7 border-l border-t border-black">
        {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
          <div key={d} className="border-r border-b border-black bg-[#d9d9d9] py-1 text-center uppercase" style={{ fontSize: 11, fontWeight: 700 }}>{d}</div>
        ))}
        {Array.from({ length: huecos }, (_, i) => <div key={`h${i}`} className="border-r border-b border-black" />)}
        {Array.from({ length: dias }, (_, i) => {
          const f = `${mes}-${dosDigitos(i + 1)}`;
          const lista = items.filter((x) => x.fecha === f);
          return (
            <button key={f} onClick={() => setDia(f)}
              className={`border-r border-b border-black min-h-[64px] sm:min-h-[96px] p-1 flex flex-col items-start gap-1 overflow-hidden text-left ${dia === f ? "bg-black text-white" : "hover:bg-[#d9d9d9]/50"}`}>
              <span style={{ fontSize: 13, fontWeight: f === hoy() ? 700 : 400 }}>{i + 1}{f === hoy() && " ☆"}</span>
              {lista.slice(0, 3).map((x, n) => (
                <span key={n} className="w-full truncate rounded-[3px] bg-[#d9d9d9] text-black px-1" style={{ fontSize: 11 }}>{x.titulo}</span>
              ))}
              {lista.length > 3 && <span style={{ fontSize: 11 }}>+{lista.length - 3}</span>}
            </button>
          );
        })}
      </div>

      <h3 style={{ fontSize: 18, fontWeight: 700 }}>{dia.split("-").reverse().join("/")}</h3>
      {!delDia.length && <p className="text-black/40">Nada agendado.</p>}
      {delDia.map((i, n) => (
        <div key={i.id ?? `p${n}`} className="flex gap-3 items-center border-b border-black/15 pb-2">
          <span className="w-14 text-black/50">{i.hora?.slice(0, 5) ?? "—"}</span>
          <span className="flex-1">{i.titulo}</span>
          {i.id && <button onClick={() => borrar(i)} className="text-black/30 hover:text-red-600" title="Borrar">✕</button>}
        </div>
      ))}

      <form onSubmit={agregar} className="grid grid-cols-1 sm:grid-cols-[1fr_140px_auto] gap-3 items-end" style={{ fontSize: 13 }}>
        <label className={etiqueta}>Nuevo en este día
          <input required maxLength={150} className={campo} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
        </label>
        <label className={etiqueta}>Hora (opcional)
          <input type="time" className={campo} value={hora} onChange={(e) => setHora(e.target.value)} />
        </label>
        <button type="submit" className={`${botonPrincipal} h-10`}>+ Agendar</button>
      </form>
      {error && <p className="text-red-600">{error}</p>}
    </div>
  );
}

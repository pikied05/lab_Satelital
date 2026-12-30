import { useEffect, useState } from "react";
import { supabase, ESTADOS, Estado } from "../../lib/supabase";
import { panel } from "./estilos";

const NR = "'Neue Regrade', sans-serif";
const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });

type Mov = { fecha: string; tipo: "ingreso" | "gasto"; linea: string; monto: number; facturable: boolean };
type Ped = { estado: Estado; origen: string };

// Los últimos 6 meses, del más viejo al actual
function ultimosMeses() {
  const [a, m] = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" }).split("-").map(Number);
  return Array.from({ length: 6 }, (_, i) => {
    const f = new Date(a, m - 6 + i, 1);
    return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}`;
  });
}

const contar = (lista: string[]) =>
  Object.entries(lista.reduce<Record<string, number>>((t, k) => ({ ...t, [k]: (t[k] ?? 0) + 1 }), {}))
    .sort((x, y) => y[1] - x[1]);

function Barras({ titulo, filas, formato }: { titulo: string; filas: [string, number][]; formato: (n: number) => string }) {
  const max = Math.max(1, ...filas.map((f) => Math.abs(f[1])));
  return (
    <div className="border border-black rounded-[8px] p-5 flex flex-col gap-2">
      <h3 style={{ fontSize: 16, fontWeight: 700 }}>{titulo}</h3>
      {!filas.length && <p className="text-black/40">Sin datos todavía.</p>}
      {filas.map(([nombre, n]) => (
        <div key={nombre} className="grid grid-cols-[110px_1fr_auto] gap-3 items-center" style={{ fontSize: 13 }}>
          <span className="truncate">{nombre}</span>
          <div className="h-3 bg-black/5"><div className={`h-3 ${n < 0 ? "bg-red-600" : "bg-black"}`} style={{ width: `${(Math.abs(n) / max) * 100}%` }} /></div>
          <span style={{ fontWeight: 700 }}>{formato(n)}</span>
        </div>
      ))}
    </div>
  );
}

export function ReportesPanel() {
  const [movs, setMovs] = useState<Mov[]>([]);
  const [peds, setPeds] = useState<Ped[]>([]);
  const [error, setError] = useState(false);
  const meses = ultimosMeses();

  useEffect(() => {
    Promise.all([
      supabase!.from("finanzas").select("fecha, tipo, linea, monto, facturable").gte("fecha", `${meses[0]}-01`),
      supabase!.from("pedidos").select("estado, origen"),
    ]).then(([f, p]) => {
      setError(!!(f.error || p.error));
      setMovs((f.data ?? []) as Mov[]);
      setPeds((p.data ?? []) as Ped[]);
    });
  }, []);

  const neto = (l: Mov[]) => l.reduce((t, x) => t + (x.tipo === "ingreso" ? 1 : -1) * Number(x.monto), 0);
  const porMes: [string, number][] = meses.map((m) => [
    new Date(`${m}-15`).toLocaleDateString("es-MX", { month: "short", year: "2-digit" }),
    neto(movs.filter((x) => x.fecha.startsWith(m))),
  ]);
  const porLinea: [string, number][] = [...new Set(movs.map((x) => x.linea))]
    .map((l): [string, number] => [l, neto(movs.filter((x) => x.linea === l))])
    .sort((x, y) => y[1] - x[1]);

  const abiertos = peds.filter((p) => p.estado !== "entregado" && p.estado !== "cancelado");
  const porCotizar = abiertos.filter((p) => p.estado === "por_cotizar").length;
  const anticipo = abiertos.filter((p) => p.estado === "esperando_anticipo").length;

  const sugerencias = [
    porCotizar > 0 && `Tienes ${porCotizar} pedido(s) sin cotizar: empieza por ahí.`,
    anticipo > 0 && `${anticipo} pedido(s) esperan anticipo: dales seguimiento.`,
    porLinea.length > 1 && porLinea[0][1] > 0 && `${porLinea[0][0]} es la línea que más te deja.`,
    ...porLinea.filter((l) => l[1] < 0).map((l) => `${l[0]} lleva más gastos que ingresos.`),
  ].filter(Boolean) as string[];

  return (
    <div className={panel} style={{ fontFamily: NR }}>
      {error && <p className="text-red-600">No se pudieron cargar los reportes.</p>}
      {sugerencias.length > 0 && (
        <div className="bg-[#d9d9d9] border border-black rounded-[8px] p-5">
          <h3 style={{ fontSize: 16, fontWeight: 700 }}>Para organizarte</h3>
          {sugerencias.map((s) => <p key={s} style={{ fontSize: 14 }}>☆ {s}</p>)}
        </div>
      )}
      <Barras titulo="Ganancia por mes" filas={porMes} formato={pesos} />
      <Barras titulo="Ganancia por línea (6 meses)" filas={porLinea} formato={pesos} />
      <Barras titulo="Pedidos abiertos por estado" filas={contar(abiertos.map((p) => ESTADOS[p.estado]))} formato={String} />
      <Barras titulo="De dónde llegan tus pedidos" filas={contar(peds.map((p) => p.origen.split(" · ")[0]))} formato={String} />
      <p style={{ fontSize: 14 }}>
        Gastos facturables en 6 meses: <strong>{pesos(movs.filter((x) => x.tipo === "gasto" && x.facturable).reduce((t, x) => t + Number(x.monto), 0))}</strong>
      </p>
    </div>
  );
}

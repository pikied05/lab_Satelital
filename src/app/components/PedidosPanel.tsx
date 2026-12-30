import { useCallback, useEffect, useState } from "react";
import { supabase, ESTADOS, Estado, Pedido } from "../../lib/supabase";

const NR = "'Neue Regrade', sans-serif";
const campo = "border-b border-black bg-transparent py-1 outline-none";
const boton = "border border-black rounded-[6px] px-4 py-1.5 hover:bg-black hover:text-white";

function hoyLocal() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
}

function linkWhatsApp(p: Pedido) {
  let tel = p.telefono.replace(/\D/g, "");
  if (tel.length === 10) tel = "52" + tel;
  const texto = `Hola ${p.nombre}, te escribo de Laboratorio Satelital sobre tu pedido.`;
  return `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`;
}

function Tarjeta({ p, guardar }: { p: Pedido; guardar: (id: string, c: Partial<Pedido>) => void }) {
  const cerrado = p.estado === "entregado" || p.estado === "cancelado";
  const urgente = !cerrado && !!p.fecha_entrega && p.fecha_entrega <= hoyLocal();
  return (
    <div className={`border border-black p-5 flex flex-col gap-3 ${urgente ? "bg-red-50" : "bg-white"}`}>
      <div className="flex justify-between gap-3 flex-wrap">
        <div>
          <p style={{ fontSize: 18, fontWeight: 700 }}>{p.nombre}</p>
          <p className="text-black/50" style={{ fontSize: 13 }}>
            {p.origen} · {p.servicio || "Sin servicio"} · recibido {new Date(p.creado).toLocaleDateString("es-MX")}
          </p>
        </div>
        <select value={p.estado} onChange={(e) => guardar(p.id, { estado: e.target.value as Estado })} className={campo}>
          {Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <p className="whitespace-pre-wrap" style={{ fontSize: 14 }}>{p.mensaje}</p>
      {p.tiraje && <p style={{ fontSize: 13 }}>Tiraje: {p.tiraje}</p>}
      <div className="flex gap-4 flex-wrap" style={{ fontSize: 13 }}>
        <label className="flex flex-col">
          Entrega {urgente && "⚠️"}
          <input type="date" value={p.fecha_entrega ?? ""} className={campo}
            onChange={(e) => guardar(p.id, { fecha_entrega: e.target.value || null })} />
        </label>
        <label className="flex flex-col">
          Precio
          <input defaultValue={p.precio} className={campo} onBlur={(e) => guardar(p.id, { precio: e.target.value })} />
        </label>
        <label className="flex flex-col flex-1 min-w-[180px]">
          Notas
          <input defaultValue={p.notas} className={campo} onBlur={(e) => guardar(p.id, { notas: e.target.value })} />
        </label>
      </div>
      <div className="flex gap-2" style={{ fontSize: 13, fontWeight: 600 }}>
        {p.telefono && <a href={linkWhatsApp(p)} target="_blank" rel="noopener noreferrer" className={boton}>WhatsApp</a>}
        {p.email.includes("@") && <a href={`mailto:${p.email}`} className={boton}>Correo</a>}
      </div>
    </div>
  );
}

// Para pedidos que llegan por WhatsApp, Instagram o en persona
function NuevoPedido({ alGuardar }: { alGuardar: () => void }) {
  const vacio = { origen: "WhatsApp", detalle: "", nombre: "", telefono: "", email: "", mensaje: "", fecha_entrega: "" };
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState(vacio);
  const [error, setError] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    const { origen, detalle, ...datos } = form;
    const { error } = await supabase!.from("pedidos").insert({
      ...datos, origen: detalle ? `${origen} · ${detalle}` : origen, email: form.email || "sin correo", fecha_entrega: form.fecha_entrega || null,
    });
    setGuardando(false);
    setError(!!error);
    if (error) return;
    setForm(vacio);
    setAbierto(false);
    alGuardar();
  };

  if (!abierto) {
    return <button onClick={() => setAbierto(true)} className={`${boton} self-start`}>+ Agregar pedido</button>;
  }

  return (
    <form onSubmit={enviar} className="border border-black p-5 flex flex-col gap-3" style={{ fontSize: 13 }}>
      <label className="flex flex-col">
        ¿De dónde vino?
        <select className={campo} value={form.origen}
          onChange={(e) => setForm({ ...form, origen: e.target.value, detalle: "" })}>
          <option>WhatsApp</option>
          <option>Instagram</option>
          <option>Otro</option>
        </select>
      </label>
      {form.origen !== "WhatsApp" && (
        <label className="flex flex-col">
          {form.origen === "Instagram" ? "Usuario de Instagram *" : "Especifica *"}
          <input required maxLength={100} className={campo} value={form.detalle}
            onChange={(e) => setForm({ ...form, detalle: e.target.value })} />
        </label>
      )}
      {([
        ["nombre", "Nombre *", "text", true],
        ["telefono", form.origen === "WhatsApp" ? "Teléfono * (10 dígitos)" : "Teléfono (opcional)", "tel", form.origen === "WhatsApp"],
        ["email", "Correo (opcional)", "email", false],
        ["mensaje", "Qué quiere *", "text", true],
        ["fecha_entrega", "Fecha de entrega", "date", false],
      ] as const).map(([k, etiqueta, tipo, requerido]) => (
        <label key={k} className="flex flex-col">
          {etiqueta}
          <input type={tipo} required={requerido} className={campo} value={form[k]}
            minLength={k === "telefono" ? 8 : undefined} maxLength={k === "telefono" ? 25 : undefined}
            onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
        </label>
      ))}
      {error && <p className="text-red-600">No se guardó, intenta otra vez.</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={guardando} className={boton}>Guardar</button>
        <button type="button" onClick={() => setAbierto(false)} className={boton}>Cancelar</button>
      </div>
    </form>
  );
}

export function PedidosPanel() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [filtro, setFiltro] = useState<Estado | "pendientes">("pendientes");
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    const { data, error } = await supabase!.from("pedidos").select("*").order("creado", { ascending: false });
    if (error) return setError("No se pudieron cargar los pedidos.");
    setError("");
    setPedidos(data as Pedido[]);
  }, []);

  useEffect(() => {
    cargar();
    const t = setInterval(cargar, 60_000);
    return () => clearInterval(t);
  }, [cargar]);

  const guardar = async (id: string, cambios: Partial<Pedido>) => {
    const { error } = await supabase!.from("pedidos").update(cambios).eq("id", id);
    if (error) return setError("No se guardó el cambio, intenta otra vez.");
    cargar();
  };

  const visibles = pedidos.filter((p) =>
    filtro === "pendientes" ? p.estado !== "entregado" && p.estado !== "cancelado" : p.estado === filtro);

  return (
    <div className="px-8 lg:px-16 py-6 flex flex-col gap-5" style={{ fontFamily: NR }}>
      <div className="flex gap-2 flex-wrap" style={{ fontSize: 13, fontWeight: 600 }}>
        {(["pendientes", ...Object.keys(ESTADOS)] as (Estado | "pendientes")[]).map((e) => (
          <button key={e} onClick={() => setFiltro(e)} className={`${boton} ${filtro === e ? "bg-black text-white" : ""}`}>
            {e === "pendientes" ? "Pendientes" : ESTADOS[e]} (
            {pedidos.filter((p) => e === "pendientes" ? p.estado !== "entregado" && p.estado !== "cancelado" : p.estado === e).length})
          </button>
        ))}
      </div>
      <NuevoPedido alGuardar={cargar} />
      {error && <p className="text-red-600">{error}</p>}
      {!visibles.length && !error && <p className="text-black/40">No hay pedidos aquí.</p>}
      {visibles.map((p) => <Tarjeta key={p.id} p={p} guardar={guardar} />)}
    </div>
  );
}

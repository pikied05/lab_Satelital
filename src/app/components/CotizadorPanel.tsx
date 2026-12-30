import { useEffect, useMemo, useState } from "react";
import { supabase, ESTADOS, Pedido } from "../../lib/supabase";
import { Arte, dibujar, Escala, Linea, pesos, precioEscala, Precios, saltoBarato, totalDe } from "../../lib/cotizacion";
import { panel, campo, etiqueta, boton, botonPrincipal } from "./estilos";

const NR = "'Neue Regrade', sans-serif";
const TARIFAS = { publico: "Público", ibero: "Estudiante" } as const;
type Clave = keyof typeof TARIFAS;

async function incrustar(ruta: string) {
  const r = await fetch(import.meta.env.BASE_URL + ruta);
  if (!r.ok) return "";
  const blob = await r.blob();
  return new Promise<string>((ok) => {
    const lector = new FileReader();
    lector.onload = () => ok(lector.result as string);
    lector.readAsDataURL(blob);
  });
}

// La vista previa y el PNG necesitan la tipografía incrustada
async function cargarFuentes() {
  const lista = [
    ["NeueRegrade-Light-Italic", 300, "italic"], ["NeueRegrade-Regular", 400, "normal"],
    ["NeueRegrade-Bold", 700, "normal"], ["NeueRegrade-Bold-Italic", 700, "italic"],
  ] as const;
  const reglas = await Promise.all(lista.map(async ([archivo, peso, estilo]) => {
    const url = await incrustar(`fonts/${archivo}.woff2`);
    return url && `@font-face{font-family:"Neue Regrade";font-weight:${peso};font-style:${estilo};src:url(${url})}`;
  }));
  return `<style>${reglas.join("")}</style>`;
}

const aUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

function descargar(href: string, nombre: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = nombre;
  a.click();
}

// Deja borrar y escribir libremente; si se queda vacío, al salir regresa el valor que tenía
function CampoNumero({ valor, cambiar, min = 0, paso = 1, nombre }: {
  valor: number; cambiar: (n: number) => void; min?: number; paso?: number; nombre?: string;
}) {
  const [texto, setTexto] = useState<string | null>(null);
  const [anterior, setAnterior] = useState(valor);
  return (
    <input type="number" inputMode="decimal" min={min} step={paso} aria-label={nombre} className={campo}
      value={texto ?? valor}
      onFocus={(e) => { setAnterior(valor); e.target.select(); }}
      onBlur={() => { if (texto === "" && valor !== anterior) cambiar(anterior); setTexto(null); }}
      onChange={(e) => {
        setTexto(e.target.value);
        const n = paso === 1 ? Math.round(Number(e.target.value)) : Number(e.target.value);
        if (e.target.value !== "" && n >= min) cambiar(n);
      }} />
  );
}

function Numero({ titulo, ...resto }: {
  titulo: string; valor: number; cambiar: (n: number) => void; min?: number; paso?: number;
}) {
  return <label className={etiqueta}>{titulo}<CampoNumero {...resto} /></label>;
}

function EditorPrecios({ inicial, guardar }: { inicial: Precios; guardar: (p: Precios) => Promise<boolean> }) {
  const [p, setP] = useState(inicial);
  const [aviso, setAviso] = useState("");
  const cambiar = (f: (copia: Precios) => void) => {
    const copia = structuredClone(p);
    f(copia);
    setP(copia);
    setAviso("");
  };
  const precio = (titulo: string, valor: number, poner: (c: Precios, n: number) => void) => (
    <Numero key={titulo} titulo={titulo} valor={valor} paso={0.5} cambiar={(n) => cambiar((c) => poner(c, n))} />
  );
  const escala = (k: Clave, cual: "master" | "pasada", nombre: string) => (
    <div className="flex flex-col gap-2">
      <p style={{ fontWeight: 700 }}>{nombre}</p>
      {p.tarifas[k][cual].map((e, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_32px] gap-2 items-end">
          {i === 0
            ? <label className={etiqueta}>Desde (piezas)<input disabled className={`${campo} opacity-50`} value={1} /></label>
            : <Numero titulo="Desde (piezas)" min={1} valor={e.desde}
                cambiar={(n) => cambiar((c) => { c.tarifas[k][cual][i].desde = Math.round(n); })} />}
          <Numero titulo="Precio c/u" valor={e.precio} paso={0.5}
            cambiar={(n) => cambiar((c) => { c.tarifas[k][cual][i].precio = n; })} />
          {i > 0 && (
            <button className="h-10 text-black/40 hover:text-red-600" title="Quitar rango"
              onClick={() => cambiar((c) => { c.tarifas[k][cual].splice(i, 1); })}>✕</button>
          )}
        </div>
      ))}
      <button className={`${boton} self-start`} onClick={() => cambiar((c) => {
        const ultimo = c.tarifas[k][cual][c.tarifas[k][cual].length - 1];
        c.tarifas[k][cual].push({ desde: ultimo.desde * 2, precio: ultimo.precio });
      })}>+ Rango</button>
    </div>
  );

  // Cada rango debe empezar en una cantidad mayor que el anterior
  const desordenado = (Object.keys(TARIFAS) as Clave[]).some((k) => (["master", "pasada"] as const).some((cual) =>
    p.tarifas[k][cual].some((e, i, lista) => i > 0 && e.desde <= lista[i - 1].desde)));

  const alGuardar = async () => {
    if (desordenado) return setAviso("Revisa los rangos: cada uno debe empezar en una cantidad mayor que el anterior.");
    setAviso((await guardar(p)) ? "Precios guardados." : "No se guardó, intenta otra vez.");
  };

  return (
    <div className="border border-black rounded-[8px] p-5 flex flex-col gap-4" style={{ fontSize: 13 }}>
      {(Object.keys(TARIFAS) as Clave[]).map((k) => (
        <div key={k} className="flex flex-col gap-2">
          <h3 style={{ fontSize: 16, fontWeight: 700 }}>{TARIFAS[k]}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-start">
            {escala(k, "master", "Masters")}
            {escala(k, "pasada", "Pasadas")}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            {p.tarifas[k].preprensa.map((x, i) =>
              precio(x.nombre, x.precio, (c, n) => { c.tarifas[k].preprensa[i].precio = n; }))}
          </div>
        </div>
      ))}
      <h3 style={{ fontSize: 16, fontWeight: 700 }}>Papeles (tabloide)</h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        {p.papeles.map((x, i) => precio(x.nombre, x.precio, (c, n) => { c.papeles[i].precio = n; }))}
      </div>
      <div className="flex gap-3 items-center">
        <button className={botonPrincipal} onClick={alGuardar}>Guardar precios</button>
        <span>{aviso}</span>
      </div>
    </div>
  );
}

export function CotizadorPanel({ pedidoInicial = "" }: { pedidoInicial?: string }) {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [pedidoId, setPedidoId] = useState("");
  const [avisoPedido, setAvisoPedido] = useState("");
  const [precios, setPrecios] = useState<Precios | null>(null);
  const [error, setError] = useState("");
  const [fuentes, setFuentes] = useState("");
  const [arte, setArte] = useState<Arte>({ logo: "", mago: "" });
  const [editando, setEditando] = useState(false);
  const [f, setF] = useState({
    tarifa: "publico" as Clave, trabajo: "", hojas: 1, frente: 2, vuelta: 0, ejemplares: 20,
    papel: 0, preprensa: -1, imagenes: 1, extra: "", extraMonto: 0,
  });
  // Precios cambiados a mano solo en esta cotización
  const [ajustes, setAjustes] = useState<Record<string, number>>({});
  const poner = (c: Partial<typeof f>) => setF((x) => ({ ...x, ...c }));

  const elegirPedido = (id: string, lista = pedidos) => {
    const p = lista.find((x) => x.id === id);
    setPedidoId(p ? id : "");
    setAvisoPedido("");
    setAjustes({});
    if (!p) return;
    const copias = Number(p.tiraje?.replace(/(\d),(?=\d{3})/g, "$1").match(/\d+/)?.[0]);
    poner({ trabajo: p.nombre.slice(0, 80), ...(copias > 0 ? { ejemplares: copias } : {}) });
  };

  useEffect(() => {
    supabase!.from("pedidos").select("*").not("estado", "in", "(entregado,cancelado)").order("creado", { ascending: false })
      .then(({ data, error }) => {
        if (error) return setAvisoPedido("No se pudieron cargar los pedidos.");
        setPedidos(data as Pedido[]);
        if (pedidoInicial) elegirPedido(pedidoInicial, data as Pedido[]);
      });
    supabase!.from("precios").select("datos").eq("id", 1).maybeSingle().then(({ data, error }) => {
      if (error || !data) setError("Falta crear la tabla de precios en Supabase, o no se pudo leer.");
      else setPrecios(data.datos as Precios);
    });
    cargarFuentes().then(setFuentes).catch(() => {});
    Promise.all([incrustar("cotizacion/logo.png"), incrustar("cotizacion/mago.png")])
      .then(([logo, mago]) => setArte({ logo, mago })).catch(() => {});
  }, []);

  const guardar = async (p: Precios) => {
    const { data, error } = await supabase!.from("precios").update({ datos: p }).eq("id", 1).select("id");
    if (error || !data?.length) return false;
    setPrecios(p);
    return true;
  };

  const { lineas, avisos } = useMemo(() => {
    const lineas: (Linea & { clave: string })[] = [];
    const avisos: string[] = [];
    if (!precios) return { lineas, avisos };
    const t = precios.tarifas[f.tarifa];
    const masters = f.hojas * (f.frente + f.vuelta);
    const pasadas = masters * f.ejemplares;
    const papel = precios.papeles[f.papel];
    const agregar = (clave: string, producto: string, cantidad: number, unitario: number) =>
      lineas.push({ clave, producto, cantidad, unitario: ajustes[clave] ?? unitario });

    agregar("master", "Master (Uno por color)", masters, precioEscala(t.master, masters));
    agregar("pasada", "Impresiones (Pasadas de papel)", pasadas, precioEscala(t.pasada, pasadas));
    if (papel) agregar("papel", papel.nombre, f.hojas * f.ejemplares, papel.precio);
    const pre = t.preprensa[f.preprensa];
    if (pre) agregar("preprensa", pre.nombre, f.imagenes, pre.precio);
    if (f.extra) agregar("extra", f.extra, 1, f.extraMonto);

    if (f.ejemplares < 20) avisos.push("Tu tiraje mínimo es de 20 copias.");
    const revisar = (clave: string, nombre: string, escala: Escala, n: number) => {
      const s = clave in ajustes ? null : saltoBarato(escala, n);
      if (s) avisos.push(`${n} ${nombre} cuestan más que ${s.desde} (${pesos(s.desde * s.precio)}). Puedes ajustar el precio abajo.`);
    };
    revisar("master", "masters", t.master, masters);
    revisar("pasada", "pasadas", t.pasada, pasadas);
    return { lineas, avisos };
  }, [precios, f, ajustes]);

  if (error) return <div className={panel}><p className="text-red-600">{error}</p></div>;
  if (!precios) return <div className={panel}>Cargando…</div>;

  const fecha = new Date().toLocaleDateString("es-MX", {
    day: "2-digit", month: "long", year: "numeric", timeZone: "America/Mexico_City",
  }).replace(/ de /g, " ");
  const descripcion = [
    f.trabajo,
    `Impresión ${f.hojas} ${f.hojas === 1 ? "tabloide" : "tabloides"} ${f.frente}x${f.vuelta}`,
    `${f.ejemplares} ejemplares`,
    f.preprensa >= 0 ? "Con preprensa (separación de color)" : "",
  ].filter(Boolean);
  const svg = dibujar(fecha, descripcion, lineas, arte);
  const conFuentes = dibujar(fecha, descripcion, lineas, arte, fuentes);
  const archivo = `cotizacion ${f.trabajo}`.trim().replace(/[^\p{L}\d _-]/gu, "");

  const bajarSvg = () => {
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    descargar(url, `${archivo}.svg`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const bajarPng = () => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width * 2;
      c.height = img.height * 2;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      descargar(c.toDataURL("image/png"), `${archivo}.png`);
    };
    img.src = aUrl(conFuentes);
  };

  const pedido = pedidos.find((p) => p.id === pedidoId);
  const guardarEnPedido = async () => {
    if (!pedido) return;
    const cambios = {
      precio: pesos(totalDe(lineas)),
      ...(pedido.estado === "por_cotizar" ? { estado: "esperando_anticipo" as const } : {}),
    };
    const { data, error } = await supabase!.from("pedidos").update(cambios).eq("id", pedido.id).select("id");
    if (error || !data?.length) return setAvisoPedido("No se guardó, intenta otra vez.");
    setPedidos((l) => l.map((p) => (p.id === pedido.id ? { ...p, ...cambios } : p)));
    setAvisoPedido(`Guardado en el pedido de ${pedido.nombre}: ${cambios.precio}.`);
  };

  return (
    <div className={panel} style={{ fontFamily: NR }}>
      <div className="flex flex-col gap-2" style={{ fontSize: 13 }}>
        <label className={etiqueta}>Traer de un pedido (opcional)
          <select className={campo} value={pedidoId} onChange={(e) => elegirPedido(e.target.value)}>
            <option value="">Cotización sin pedido</option>
            {pedidos.map((p) => <option key={p.id} value={p.id}>{p.nombre} · {ESTADOS[p.estado]} · {p.mensaje.slice(0, 50)}</option>)}
          </select>
        </label>
        {pedido && (
          <p className="whitespace-pre-wrap bg-[#d9d9d9] rounded-[6px] p-3" style={{ fontSize: 14 }}>
            {pedido.mensaje}{pedido.servicio && `\nServicio: ${pedido.servicio}`}{pedido.tiraje && `\nTiraje: ${pedido.tiraje}`}
          </p>
        )}
      </div>
      <div className="border border-black rounded-[8px] p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 items-end" style={{ fontSize: 13 }}>
        <label className={`${etiqueta} col-span-2`}>Trabajo o cliente (sale en la cotización)
          <input className={campo} maxLength={80} value={f.trabajo} onChange={(e) => poner({ trabajo: e.target.value })} />
        </label>
        <label className={`${etiqueta} col-span-2`}>Tarifa
          <select className={campo} value={f.tarifa} onChange={(e) => { poner({ tarifa: e.target.value as Clave }); setAjustes({}); }}>
            {Object.entries(TARIFAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <Numero titulo="Tabloides distintos" min={1} valor={f.hojas} cambiar={(hojas) => poner({ hojas })} />
        <Numero titulo="Colores al frente" min={1} valor={f.frente} cambiar={(frente) => poner({ frente })} />
        <Numero titulo="Colores atrás" valor={f.vuelta} cambiar={(vuelta) => poner({ vuelta })} />
        <Numero titulo="Ejemplares" min={1} valor={f.ejemplares} cambiar={(ejemplares) => poner({ ejemplares })} />
        <label className={`${etiqueta} col-span-2`}>Papel
          <select className={campo} value={f.papel} onChange={(e) => { poner({ papel: Number(e.target.value) }); setAjustes(({ papel: _, ...r }) => r); }}>
            {precios.papeles.map((p, i) => <option key={p.nombre} value={i}>{p.nombre} · {pesos(p.precio)}</option>)}
            <option value={-1}>El cliente trae su papel</option>
          </select>
        </label>
        <label className={etiqueta}>Preprensa
          <select className={campo} value={f.preprensa} onChange={(e) => { poner({ preprensa: Number(e.target.value) }); setAjustes(({ preprensa: _, ...r }) => r); }}>
            <option value={-1}>Sin preprensa</option>
            {precios.tarifas[f.tarifa].preprensa.map((p, i) => <option key={p.nombre} value={i}>{p.nombre}</option>)}
          </select>
        </label>
        <Numero titulo="Imágenes a preparar" min={1} valor={f.imagenes} cambiar={(imagenes) => poner({ imagenes })} />
        <label className={`${etiqueta} col-span-2`}>Extra (opcional)
          <input className={campo} maxLength={60} placeholder="ej. Engrapado, envío" value={f.extra} onChange={(e) => poner({ extra: e.target.value })} />
        </label>
        <Numero titulo="Costo del extra" paso={0.5} valor={f.extraMonto} cambiar={(extraMonto) => poner({ extraMonto })} />
      </div>

      {avisos.map((a) => <p key={a} style={{ fontSize: 14 }}>☆ {a}</p>)}

      <div className="flex flex-col divide-y divide-black/15" style={{ fontSize: 14 }}>
        {lineas.map((l) => (
          <div key={l.clave} className="grid grid-cols-[1fr_auto_90px_100px] gap-3 items-center py-2">
            <span>{l.producto}</span>
            <span className="text-black/50">{l.cantidad} ×</span>
            <CampoNumero nombre={`Precio unitario de ${l.producto}`} paso={0.5} valor={l.unitario}
              cambiar={(n) => l.clave === "extra" ? poner({ extraMonto: n }) : setAjustes((x) => ({ ...x, [l.clave]: n }))} />
            <span className="text-right" style={{ fontWeight: 700 }}>{pesos(l.cantidad * l.unitario)}</span>
          </div>
        ))}
        <div className="flex justify-between py-3" style={{ fontSize: 20, fontWeight: 700 }}>
          <span>Total</span><span>{pesos(totalDe(lineas))}</span>
        </div>
      </div>

      {pedido && (
        <button className={`${botonPrincipal} self-start`} style={{ fontSize: 14 }} onClick={guardarEnPedido}>
          Guardar total en el pedido{pedido.estado === "por_cotizar" && " y pasar a Esperando anticipo"}
        </button>
      )}
      {avisoPedido && <p style={{ fontSize: 14 }}>{avisoPedido}</p>}

      <div className="flex gap-2 flex-wrap" style={{ fontSize: 14 }}>
        <button className={botonPrincipal} onClick={bajarPng} disabled={!fuentes || !arte.logo}>Descargar PNG</button>
        <button className={botonPrincipal} onClick={bajarSvg} disabled={!arte.logo}>Descargar para Illustrator (SVG)</button>
        {Object.keys(ajustes).length > 0 && <button className={boton} onClick={() => setAjustes({})}>Volver a precios de lista</button>}
        <button className={boton} onClick={() => setEditando(!editando)}>{editando ? "Cerrar precios" : "Editar precios"}</button>
      </div>
      {editando && <EditorPrecios inicial={precios} guardar={guardar} />}
      <img src={aUrl(conFuentes)} alt="Vista previa de la cotización" className="w-full border border-black/15" />
    </div>
  );
}

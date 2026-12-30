// Cálculo y dibujo de cotizaciones. Los precios viven en Supabase, no aquí.
export type Escala = { desde: number; precio: number }[];
export type Tarifa = { master: Escala; pasada: Escala; preprensa: { nombre: string; precio: number }[] };
export type Precios = {
  tarifas: { publico: Tarifa; ibero: Tarifa };
  papeles: { nombre: string; precio: number }[];
};
export type Linea = { producto: string; cantidad: number; unitario: number };

export function precioEscala(escala: Escala, cantidad: number) {
  const orden = [...escala].sort((a, b) => a.desde - b.desde);
  return (orden.filter((e) => e.desde <= cantidad).pop() ?? orden[0]).precio;
}

// Si comprar más piezas sale más barato, devuelve ese escalón
export function saltoBarato(escala: Escala, cantidad: number) {
  const total = cantidad * precioEscala(escala, cantidad);
  return escala.find((e) => e.desde > cantidad && e.desde * e.precio < total) ?? null;
}

export const totalDe = (lineas: Linea[]) => lineas.reduce((t, l) => t + l.cantidad * l.unitario, 0);

export const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });

const esc = (t: string) =>
  t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function partir(t: string, max: number) {
  const renglones = [""];
  for (const p of t.split(/\s+/)) {
    const i = renglones.length - 1;
    if (renglones[i] && (renglones[i] + " " + p).length > max) renglones.push(p);
    else renglones[i] = (renglones[i] + " " + p).trim();
  }
  return renglones;
}

// Imágenes incrustadas (data URL) para que el SVG y el PNG no dependan de otros archivos
export type Arte = { logo: string; mago: string };

export function dibujar(fecha: string, descripcion: string[], lineas: Linea[], arte: Arte, fuentes = "") {
  const X = [153, 420, 595, 802, 1072]; // bordes de columnas
  const texto = (x: number, y: number, t: string, peso: number, tam: number, extra = "") =>
    `<text x="${x}" y="${y}" font-family="Neue Regrade" font-weight="${peso}" font-size="${tam}" ${extra}>${esc(t)}</text>`;
  const der = 'text-anchor="end"';
  const med = 'text-anchor="middle"';
  const p: string[] = [];

  p.push(texto(82, 146, "Cotización", 700, 88, 'font-style="italic"'));
  p.push(texto(1098, 146, fecha, 300, 27, `font-style="italic" ${der}`));
  const notas = descripcion.flatMap((d) => partir(d, 70));
  notas.forEach((d, i) => p.push(texto(83, 216 + i * 32, d, 300, 27, 'font-style="italic"')));

  let y = Math.max(364, 216 + notas.length * 32 + 24);
  p.push(`<rect x="${X[0]}" y="${y}" width="${X[4] - X[0]}" height="46" fill="#a3c2c7"/>`);
  p.push(texto(X[0] + 10, y + 32, "Producto", 700, 26));
  p.push(texto((X[1] + X[2]) / 2, y + 32, "Cantidad", 700, 26, med));
  p.push(texto((X[2] + X[3]) / 2, y + 32, "Precio Unitario", 700, 26, med));
  p.push(texto(X[4] - 50, y + 32, "Precio total", 700, 26, der));
  y += 46;

  for (const l of lineas) {
    const nombre = partir(l.producto, 19);
    const alto = nombre.length * 32 + 16;
    const base = y + alto / 2 + 9;
    p.push(`<rect x="${X[0]}" y="${y}" width="${X[1] - X[0]}" height="${alto}" fill="#c3d6cb"/>`);
    nombre.forEach((n, i) => p.push(texto(X[0] + 10, y + 33 + i * 32, n, 700, 26)));
    p.push(texto((X[1] + X[2]) / 2, base, l.cantidad.toLocaleString("es-MX"), 400, 27, med));
    p.push(texto((X[2] + X[3]) / 2, base, pesos(l.unitario), 400, 27, med));
    p.push(texto(X[4] - 50, base, pesos(l.cantidad * l.unitario), 400, 27, der));
    y += alto;
    p.push(`<path d="M${X[0]} ${y}H${X[4]}" stroke="#a3c2c7" stroke-width="1.5"/>`);
  }
  p.push(texto(X[4] - 50, y + 44, pesos(totalDe(lineas)), 700, 32, der));

  const alto = Math.max(910, y + 285); // deja lugar para el logo y el dibujo
  const imagen = (href: string, x: number, w: number, h: number, ajuste: string) =>
    href && `<image href="${href}" xlink:href="${href}" x="${x}" y="${alto - h - 14}" width="${w}" height="${h}" preserveAspectRatio="${ajuste}"/>`;
  p.push(imagen(arte.logo, 38, 180, 190, "xMinYMax meet"), imagen(arte.mago, 920, 220, 240, "xMaxYMax meet"));
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1180" height="${alto}" viewBox="0 0 1180 ${alto}">${fuentes}` +
    `<rect width="1180" height="${alto}" fill="#dcebd3"/>${p.join("")}</svg>`;
}

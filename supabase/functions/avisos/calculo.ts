export type Insumo = {
  id: string;
  nombre: string;
  unidad: string;
  stock: number;
  minimo: number;
  dias_entrega: number;
  movimientos: { cantidad: number; fecha: string }[];
};

const DIA = 86_400_000;

// Cuánto comprar y cuándo, según lo consumido en los últimos 90 días
export function calcular(i: Insumo, ahora = Date.now()) {
  const usos = i.movimientos.filter((m) => m.cantidad < 0 && ahora - Date.parse(m.fecha) <= 90 * DIA);
  let porDia = 0;
  // Con menos de 2 consumos o 14 días de historia no hay estimación confiable
  if (usos.length >= 2) {
    const dias = (ahora - Math.min(...usos.map((m) => Date.parse(m.fecha)))) / DIA;
    if (dias >= 14) porDia = -usos.reduce((t, m) => t + m.cantidad, 0) / dias;
  }
  const duraDias = porDia ? Math.floor(i.stock / porDia) : null;
  // 7 días de margen además de lo que tarda en llegar
  const pedirEnDias = duraDias === null ? null : duraDias - i.dias_entrega - 7;
  const urgente = i.stock <= i.minimo || (pedirEnDias !== null && pedirEnDias <= 0);
  // Meta: cubrir 60 días y no quedar por debajo del doble del mínimo
  const comprar = Math.max(0, Math.ceil(Math.max(i.minimo * 2, porDia * 60) - i.stock));
  return { duraDias, pedirEnDias, urgente, comprar: urgente ? Math.max(1, comprar) : comprar };
}

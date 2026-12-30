import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// null mientras no se configure Supabase (ver CONFIGURAR.md)
export const supabase = url && key ? createClient(url, key) : null;

export const ESTADOS = {
  por_cotizar: "Por cotizar",
  esperando_anticipo: "Esperando anticipo",
  en_produccion: "En producción",
  listo: "Listo",
  entregado: "Entregado",
  cancelado: "Cancelado",
} as const;

export type Estado = keyof typeof ESTADOS;

export type Pedido = {
  id: string;
  creado: string;
  nombre: string;
  email: string;
  telefono: string;
  origen: string;
  servicio: string;
  tiraje: string;
  mensaje: string;
  fecha_entrega: string | null;
  estado: Estado;
  precio: string;
  notas: string;
};

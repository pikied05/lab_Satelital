// Estilos compartidos del panel de administración
export const panel = "max-w-[1000px] mx-auto w-full px-5 py-6 flex flex-col gap-5";
export const campo = "border border-black/25 rounded-[6px] bg-white px-3 h-10 w-full outline-none focus:border-black";
export const etiqueta = "flex flex-col gap-1 text-black/60 font-semibold";
export const boton = "border border-black rounded-[6px] px-4 py-1.5 hover:bg-black hover:text-white disabled:opacity-30";
export const botonPrincipal = "bg-black text-white border border-black rounded-[6px] px-5 py-2 font-semibold disabled:opacity-40";

// Cinta adhesiva con orillas rasgadas, en colores de tinta Riso
export function cinta(fondo: string, texto = "#000") {
  return {
    backgroundColor: fondo,
    color: texto,
    clipPath: "polygon(0 0, 100% 0, calc(100% - 5px) 17%, 100% 33%, calc(100% - 5px) 50%, 100% 67%, calc(100% - 5px) 83%, 100% 100%, 0 100%, 5px 83%, 0 67%, 5px 50%, 0 33%, 5px 17%)",
  };
}

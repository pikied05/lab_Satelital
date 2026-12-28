import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { supabase } from "../../lib/supabase";
import { productos as productosIniciales, Producto } from "../components/tiendaData";

type AdminContextType = {
  isLoggedIn: boolean;
  login: (u: string, p: string) => Promise<boolean>;
  logout: () => void;
  productos: Producto[];
  cargandoTienda: boolean;
  addProducto: (p: Omit<Producto, "id">) => void;
  updateProducto: (id: string, changes: Partial<Producto>) => void;
  deleteProducto: (id: string) => void;
  tiendaActiva: boolean;
  setTiendaActiva: (v: boolean) => void;
};

const AdminContext = createContext<AdminContextType | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setIsLoggedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setIsLoggedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);

  // Sin Supabase configurado se muestran los productos de ejemplo
  const [productos, setProductos] = useState<Producto[]>(supabase ? [] : productosIniciales);
  const [tiendaActiva, setTiendaActivaState] = useState(true);
  const [cargandoTienda, setCargandoTienda] = useState(!!supabase);

  const cargarTienda = useCallback(async () => {
    if (!supabase) return;
    const [prods, ajustes] = await Promise.all([
      supabase.from("productos").select("id, datos").order("creado"),
      supabase.from("ajustes").select("tienda_activa").single(),
    ]);
    if (prods.data) setProductos(prods.data.map((r) => ({ ...r.datos, id: r.id }) as Producto));
    if (ajustes.data) setTiendaActivaState(ajustes.data.tienda_activa);
    setCargandoTienda(false);
  }, []);

  useEffect(() => {
    cargarTienda();
  }, [cargarTienda]);

  const login = async (email: string, password: string) => {
    if (!supabase) return false;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return !error;
  };

  const logout = () => {
    supabase?.auth.signOut();
  };

  // Guarda en Supabase y vuelve a leer, para mostrar solo lo que sí se guardó
  const confirmar = async (cambio: PromiseLike<{ error: unknown }> | undefined) => {
    const res = await cambio;
    if (!res || res.error) alert("No se guardó el cambio. Revisa tu conexión e intenta otra vez.");
    await cargarTienda();
  };

  const addProducto = (datos: Omit<Producto, "id">) => {
    confirmar(supabase?.from("productos").insert({ datos }));
  };

  const updateProducto = (id: string, changes: Partial<Producto>) => {
    const actual = productos.find((p) => p.id === id);
    if (!actual) return;
    const { id: _id, ...datos } = { ...actual, ...changes };
    confirmar(supabase?.from("productos").update({ datos }).eq("id", id));
  };

  const deleteProducto = (id: string) => {
    confirmar(supabase?.from("productos").delete().eq("id", id));
  };

  const setTiendaActiva = (v: boolean) => {
    confirmar(supabase?.from("ajustes").update({ tienda_activa: v }).eq("id", 1));
  };

  return (
    <AdminContext.Provider
      value={{
        isLoggedIn, login, logout,
        productos, cargandoTienda, addProducto, updateProducto, deleteProducto,
        tiendaActiva, setTiendaActiva,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin fuera de AdminProvider");
  return ctx;
}

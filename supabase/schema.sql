create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  nombre text not null check (char_length(nombre) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200),
  telefono text not null check (char_length(telefono) between 8 and 25),
  servicio text not null default '' check (char_length(servicio) <= 100),
  tiraje text not null default '' check (char_length(tiraje) <= 200),
  mensaje text not null check (char_length(mensaje) between 1 and 3000),
  fecha_entrega date,
  estado text not null default 'por_cotizar' check (estado in
    ('por_cotizar','esperando_anticipo','en_produccion','listo','entregado','cancelado')),
  precio text not null default '',
  notas text not null default ''
);

alter table public.pedidos enable row level security;

-- Cualquier visitante puede mandar un pedido, pero no leer ninguno
create policy "enviar pedido" on public.pedidos for insert to anon, authenticated
  with check (estado = 'por_cotizar' and precio = '' and notas = '');

-- Solo tu cuenta puede ver y editar
create policy "ver pedidos" on public.pedidos for select to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');

create policy "editar pedidos" on public.pedidos for update to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');

-- ───── Tienda ─────
create table public.productos (
  id text primary key default gen_random_uuid()::text,
  creado timestamptz not null default now(),
  datos jsonb not null
);
create table public.ajustes (
  id int primary key check (id = 1),
  tienda_activa boolean not null default true
);
insert into public.ajustes (id) values (1);

alter table public.productos enable row level security;
alter table public.ajustes enable row level security;

create policy "ver productos" on public.productos for select to anon, authenticated using (true);
create policy "ver ajustes" on public.ajustes for select to anon, authenticated using (true);
create policy "administrar productos" on public.productos for all to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');
create policy "administrar ajustes" on public.ajustes for update to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');

-- Productos que hoy muestra la página
insert into public.productos (id, creado, datos) values
  ('01', now() + interval '0 seconds', '{"nombre":"Órbita Común #1","tipo":"Fanzine","paginas":"32 págs.","colores":"2 colores — Azul + Negro","tiraje":"Tirada de 150 ejemplares","precio":"$4.500","disponible":true,"imagen":"https://images.unsplash.com/photo-1586188726762-b64569ad86a7?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080","descripcion":"Publicación colectiva producida durante una residencia de dos semanas en el laboratorio. Reúne obras de doce artistas de distintas disciplinas alrededor del concepto de órbita: trayectorias, repetición, desvío. Cada página es una impresión independiente que dialoga con las demás.","papel":"Munken Lynx 100g (interior) / Colorplan 270g (tapa)","dimensiones":"14 × 20 cm","año":"2025","extras":["Costura japonesa","Numerado a mano","Con insert suelto"]}'::jsonb),
  ('02', now() + interval '1 seconds', '{"nombre":"Mapa de lo Invisible","tipo":"Afiche","paginas":"A2","colores":"3 colores — Rojo + Amarillo + Negro","tiraje":"Tirada de 80 ejemplares","precio":"$3.200","disponible":true,"imagen":"https://images.unsplash.com/photo-1568756600820-ab7372450cd6?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080","descripcion":"Afiche de gran formato producto del proyecto de cartografía afectiva desarrollado junto a la comunidad. El mapa registra lugares invisibles de la ciudad: espacios de encuentro, afecto y memoria colectiva. Impresión en tres pasadas con registro levemente corrido, propio de la riso.","papel":"Biotop 80g natural","dimensiones":"42 × 59,4 cm","año":"2024","extras":["Doblado en cuatro","Firmado por el colectivo"]}'::jsonb),
  ('03', now() + interval '2 seconds', '{"nombre":"Archivo Desbordado #3","tipo":"Fanzine","paginas":"24 págs.","colores":"2 colores — Rosa + Negro","tiraje":"Tirada de 100 ejemplares","precio":"$3.800","disponible":true,"imagen":"https://images.unsplash.com/photo-1643485839726-c9d4fac1c9bd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080","descripcion":"Tercer número de la serie Archivo Desbordado, en colaboración con la artista visual C. Rojas. Este número explora el archivo doméstico: fotografías familiares, listas de compras, recibos y anotaciones al margen como materia prima política y afectiva.","papel":"Papel de diario 52g (interior) / Kraft 90g (tapa)","dimensiones":"15 × 21 cm","año":"2024","extras":["Grapa central","Encarte con texto curatorial"]}'::jsonb),
  ('04', now() + interval '3 seconds', '{"nombre":"Tinta & Territorio","tipo":"Libro","paginas":"64 págs.","colores":"4 colores","tiraje":"Tirada de 120 ejemplares","precio":"$8.900","disponible":false,"imagen":"https://images.unsplash.com/photo-1567262439913-3c8f66cfe6e4?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080","descripcion":"Publicación resultado de la residencia Tinta & Territorio, que reunió a ocho artistas durante dos semanas para crear en torno al paisaje y sus tensiones. El libro cruza fotografía, ilustración, texto poético y cartografía experimental en 64 páginas de cuatro colores.","papel":"Munken Lynx 100g (interior) / Colorplan 270g (tapa)","dimensiones":"17 × 24 cm","año":"2023","extras":["Encuadernación rústica","Tapa blanda con solapas","Agotado — consultar reimpresión"]}'::jsonb),
  ('05', now() + interval '4 seconds', '{"nombre":"Archivo Desbordado #1","tipo":"Fanzine","paginas":"16 págs.","colores":"1 color — Verde","tiraje":"Tirada de 100 ejemplares","precio":"$2.800","disponible":false,"imagen":"https://images.unsplash.com/photo-1684131144440-5be53eb889ce?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080","descripcion":"El primer número de la serie Archivo Desbordado, punto de partida de un proyecto editorial que explora el archivo personal. Monocromático en tinta verde sobre papel de diario, con textura y densidad variables según la zona de impresión.","papel":"Papel de diario 52g","dimensiones":"15 × 21 cm","año":"2023","extras":["Grapa central","Agotado — sin reimpresión prevista"]}'::jsonb),
  ('06', now() + interval '5 seconds', '{"nombre":"Satélite Póster","tipo":"Afiche","paginas":"A3","colores":"2 colores — Violeta + Amarillo","tiraje":"Tirada de 60 ejemplares","precio":"$2.500","disponible":true,"imagen":"https://images.unsplash.com/photo-1586188717643-ce2ae3b74c0e?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080","descripcion":"Afiche de diseño propio del laboratorio para marcar el primer año de Laboratorio Satelital. Composición tipográfica experimental en dos colores con registro desplazado. Edición especial, sin reimpresión.","papel":"Munken Lynx 120g","dimensiones":"29,7 × 42 cm","año":"2024","extras":["Sin doblar","Firmado y numerado"]}'::jsonb);

-- ───── Inventario ─────
create table public.insumos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  unidad text not null default 'tubos',
  stock numeric not null default 0 check (stock >= 0),
  minimo numeric not null default 1 check (minimo >= 0),
  dias_entrega int not null default 7 check (dias_entrega >= 0)
);
create table public.movimientos (
  id bigint generated always as identity primary key,
  insumo_id uuid not null references public.insumos(id) on delete cascade,
  cantidad numeric not null check (cantidad <> 0),
  fecha timestamptz not null default now()
);

-- Cada movimiento actualiza las existencias
create function public.aplicar_movimiento() returns trigger language plpgsql as $$
begin
  update public.insumos set stock = stock + new.cantidad where id = new.insumo_id;
  return new;
end $$;
create trigger al_mover after insert on public.movimientos
  for each row execute function public.aplicar_movimiento();

alter table public.insumos enable row level security;
alter table public.movimientos enable row level security;
create policy "inventario" on public.insumos for all to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');
create policy "movimientos" on public.movimientos for all to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');

-- ───── Origen del pedido y teléfono opcional ─────
alter table public.pedidos
  add column origen text not null default 'Página web' check (char_length(origen) <= 120);
alter table public.pedidos drop constraint pedidos_telefono_check;
alter table public.pedidos add constraint pedidos_telefono_check
  check (telefono = '' or char_length(telefono) between 8 and 25);

-- ───── Finanzas ─────
create table public.finanzas (
  id bigint generated always as identity primary key,
  fecha date not null default current_date,
  tipo text not null check (tipo in ('ingreso','gasto')),
  linea text not null,
  concepto text not null check (char_length(concepto) between 1 and 200),
  monto numeric(12,2) not null check (monto > 0)
);
alter table public.finanzas enable row level security;
create policy "finanzas" on public.finanzas for all to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');

-- ───── Agenda y gastos facturables ─────
alter table public.finanzas add column if not exists facturable boolean not null default false;

create table public.eventos (
  id bigint generated always as identity primary key,
  fecha date not null,
  hora time,
  titulo text not null check (char_length(titulo) between 1 and 150)
);
alter table public.eventos enable row level security;
create policy "agenda" on public.eventos for all to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');

-- ───── Cotizador (los precios se cargan aparte: este repo es público) ─────
create table public.precios (
  id int primary key check (id = 1),
  datos jsonb not null
);
alter table public.precios enable row level security;
create policy "precios" on public.precios for all to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');

-- ───── Categorías del inventario ─────
alter table public.insumos add column if not exists categoria text not null default 'Otros'
  check (categoria in ('Tintas', 'Papel', 'Masters', 'Vinil y adhesivos', 'Otros'));

update public.insumos set categoria = case
  when nombre ilike '%tinta%' then 'Tintas'
  when nombre ilike '%master%' or nombre ilike '%máster%' then 'Masters'
  when nombre ilike '%vinil%' or nombre ilike '%adhesiv%' or nombre ilike '%sticker%' then 'Vinil y adhesivos'
  when nombre ilike any (array['%papel%', '%bond%', '%bristol%', '%rives%', '%cartoncillo%', '%opalina%', '%couch%', '%sulfatad%']) then 'Papel'
  else 'Otros' end
where categoria = 'Otros';

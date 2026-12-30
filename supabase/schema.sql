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
  ('01', now() + interval '0 seconds', '{"nombre":"Órbita Común #1","tipo":"Fanzine","paginas":"32 págs.","colores":"2 colores — Azul + Negro","tiraje":"Tiraje de 150 ejemplares","precio":"$4.500","disponible":true,"imagen":"https://images.unsplash.com/photo-1586188726762-b64569ad86a7?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080","descripcion":"Publicación colectiva producida durante una residencia de dos semanas en el laboratorio. Reúne obras de doce artistas de distintas disciplinas alrededor del concepto de órbita: trayectorias, repetición, desvío. Cada página es una impresión independiente que dialoga con las demás.","papel":"Munken Lynx 100g (interior) / Colorplan 270g (portada)","dimensiones":"14 × 20 cm","año":"2025","extras":["Costura japonesa","Numerado a mano","Con insert suelto"]}'::jsonb),
  ('02', now() + interval '1 seconds', '{"nombre":"Mapa de lo Invisible","tipo":"Cartel","paginas":"A2","colores":"3 colores — Rojo + Amarillo + Negro","tiraje":"Tiraje de 80 ejemplares","precio":"$3.200","disponible":true,"imagen":"https://images.unsplash.com/photo-1568756600820-ab7372450cd6?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080","descripcion":"Cartel de gran formato producto del proyecto de cartografía afectiva desarrollado junto a la comunidad. El mapa registra lugares invisibles de la ciudad: espacios de encuentro, afecto y memoria colectiva. Impresión en tres pasadas con registro levemente corrido, propio de la riso.","papel":"Biotop 80g natural","dimensiones":"42 × 59.4 cm","año":"2024","extras":["Doblado en cuatro","Firmado por el colectivo"]}'::jsonb),
  ('03', now() + interval '2 seconds', '{"nombre":"Archivo Desbordado #3","tipo":"Fanzine","paginas":"24 págs.","colores":"2 colores — Rosa + Negro","tiraje":"Tiraje de 100 ejemplares","precio":"$3.800","disponible":true,"imagen":"https://images.unsplash.com/photo-1643485839726-c9d4fac1c9bd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080","descripcion":"Tercer número de la serie Archivo Desbordado, en colaboración con la artista visual C. Rojas. Este número explora el archivo doméstico: fotografías familiares, listas de compras, recibos y anotaciones al margen como materia prima política y afectiva.","papel":"Papel periódico 52g (interior) / Kraft 90g (portada)","dimensiones":"15 × 21 cm","año":"2024","extras":["Grapa central","Encarte con texto curatorial"]}'::jsonb),
  ('04', now() + interval '3 seconds', '{"nombre":"Tinta & Territorio","tipo":"Libro","paginas":"64 págs.","colores":"4 colores","tiraje":"Tiraje de 120 ejemplares","precio":"$8.900","disponible":false,"imagen":"https://images.unsplash.com/photo-1567262439913-3c8f66cfe6e4?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080","descripcion":"Publicación resultado de la residencia Tinta & Territorio, que reunió a ocho artistas durante dos semanas para crear en torno al paisaje y sus tensiones. El libro cruza fotografía, ilustración, texto poético y cartografía experimental en 64 páginas de cuatro colores.","papel":"Munken Lynx 100g (interior) / Colorplan 270g (portada)","dimensiones":"17 × 24 cm","año":"2023","extras":["Encuadernación rústica","Pasta blanda con solapas","Agotado — consultar reimpresión"]}'::jsonb),
  ('05', now() + interval '4 seconds', '{"nombre":"Archivo Desbordado #1","tipo":"Fanzine","paginas":"16 págs.","colores":"1 color — Verde","tiraje":"Tiraje de 100 ejemplares","precio":"$2.800","disponible":false,"imagen":"https://images.unsplash.com/photo-1684131144440-5be53eb889ce?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080","descripcion":"El primer número de la serie Archivo Desbordado, punto de partida de un proyecto editorial que explora el archivo personal. Monocromático en tinta verde sobre papel periódico, con textura y densidad variables según la zona de impresión.","papel":"Papel periódico 52g","dimensiones":"15 × 21 cm","año":"2023","extras":["Grapa central","Agotado — sin reimpresión prevista"]}'::jsonb),
  ('06', now() + interval '5 seconds', '{"nombre":"Satélite Póster","tipo":"Cartel","paginas":"A3","colores":"2 colores — Violeta + Amarillo","tiraje":"Tiraje de 60 ejemplares","precio":"$2.500","disponible":true,"imagen":"https://images.unsplash.com/photo-1586188717643-ce2ae3b74c0e?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080","descripcion":"Cartel de diseño propio del laboratorio para marcar el primer año de Laboratorio Satelital. Composición tipográfica experimental en dos colores con registro desplazado. Edición especial, sin reimpresión.","papel":"Munken Lynx 120g","dimensiones":"29.7 × 42 cm","año":"2024","extras":["Sin doblar","Firmado y numerado"]}'::jsonb);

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

-- ───── Freelance ─────
create table public.proyectos (
  id uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  nombre text not null check (char_length(nombre) between 1 and 120),
  cliente text not null check (char_length(cliente) between 1 and 120),
  etapa text not null default 'propuesta' check (etapa in
    ('propuesta','esperando_anticipo','en_proceso','revision','terminado','cancelado')),
  fecha_entrega date,
  total numeric(12,2) not null default 0 check (total >= 0),
  notas text not null default ''
);
create table public.pagos_freelance (
  id bigint generated always as identity primary key,
  proyecto_id uuid not null references public.proyectos(id) on delete cascade,
  fecha date not null default current_date,
  monto numeric(12,2) not null check (monto > 0),
  concepto text not null default '' check (char_length(concepto) <= 100)
);
alter table public.proyectos enable row level security;
alter table public.pagos_freelance enable row level security;
create policy "proyectos" on public.proyectos for all to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');
create policy "pagos freelance" on public.pagos_freelance for all to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');

-- ───── Historial de pedidos ─────
create table public.historial_pedidos (
  id bigint generated always as identity primary key,
  pedido_id uuid not null references public.pedidos(id) on delete cascade,
  fecha timestamptz not null default now(),
  estado text,
  nota text not null default '' check (char_length(nota) <= 500)
);
create index on public.historial_pedidos (pedido_id);
alter table public.historial_pedidos enable row level security;
create policy "historial" on public.historial_pedidos for all to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');

-- Anota sola cada etapa, también en los pedidos que llegan de la página
create function public.anotar_etapa()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.estado is distinct from old.estado then
    insert into public.historial_pedidos (pedido_id, estado) values (new.id, new.estado);
  end if;
  return new;
end $$;
create trigger al_cambiar_etapa after insert or update on public.pedidos
  for each row execute function public.anotar_etapa();

-- Pedidos que ya existían: solo se conoce la fecha de los que siguen por cotizar
insert into public.historial_pedidos (pedido_id, fecha, estado, nota)
select id,
  case when estado = 'por_cotizar' then creado else now() end,
  estado,
  case when estado = 'por_cotizar' then '' else '(el historial empezó aquí)' end
from public.pedidos;

-- ───── Mantenimiento y tareas ─────
create table public.mantenimientos (
  id uuid primary key default gen_random_uuid(),
  cliente text not null check (char_length(cliente) between 1 and 120),
  servicio text not null default 'Mantenimiento' check (char_length(servicio) <= 160),
  monto numeric(12,2) not null check (monto > 0),
  cada_meses int not null default 1 check (cada_meses between 1 and 12),
  dia int not null check (dia between 1 and 31),
  proximo_cobro date not null,
  activo boolean not null default true,
  notas text not null default ''
);
create table public.pagos_mantenimiento (
  id bigint generated always as identity primary key,
  mantenimiento_id uuid not null references public.mantenimientos(id) on delete cascade,
  periodo date not null,
  fecha date not null default current_date,
  monto numeric(12,2) not null check (monto > 0)
);
create table public.tareas (
  id bigint generated always as identity primary key,
  proyecto_id uuid references public.proyectos(id) on delete cascade,
  mantenimiento_id uuid references public.mantenimientos(id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 300),
  fecha date,
  hecha boolean not null default false,
  check (num_nonnulls(proyecto_id, mantenimiento_id) = 1)
);

-- Al registrar un pago avanza el próximo cobro; al deshacerlo, regresa
create function public.mover_cobro()
returns trigger language plpgsql set search_path = '' as $$
declare
  m public.mantenimientos;
  mes date;
begin
  if tg_op = 'DELETE' then
    update public.mantenimientos set proximo_cobro = old.periodo where id = old.mantenimiento_id;
    return old;
  end if;
  select * into strict m from public.mantenimientos where id = new.mantenimiento_id for update;
  new.periodo := m.proximo_cobro;
  mes := (date_trunc('month', m.proximo_cobro) + make_interval(months => m.cada_meses))::date;
  update public.mantenimientos
    set proximo_cobro = least(mes + m.dia - 1, (mes + interval '1 month' - interval '1 day')::date)
    where id = m.id;
  return new;
end $$;
create trigger al_pagar before insert on public.pagos_mantenimiento
  for each row execute function public.mover_cobro();
create trigger al_deshacer_pago after delete on public.pagos_mantenimiento
  for each row execute function public.mover_cobro();

alter table public.mantenimientos enable row level security;
alter table public.pagos_mantenimiento enable row level security;
alter table public.tareas enable row level security;
create policy "mantenimientos" on public.mantenimientos for all to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');
create policy "pagos mantenimiento" on public.pagos_mantenimiento for all to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');
create policy "tareas" on public.tareas for all to authenticated
  using ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lab.satelital@gmail.com');

-- ───── Costo de los insumos ─────
alter table public.insumos add column if not exists costo numeric check (costo >= 0);

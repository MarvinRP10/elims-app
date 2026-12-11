-- =====================================================================
--  Elim's · Base de datos para Supabase
--  Cómo usarlo: Supabase → SQL Editor → New query → pega TODO → Run.
--  Se puede correr más de una vez sin duplicar nada.
-- =====================================================================

-- ---------- Tablas ----------
create table if not exists productos (
  id        text primary key default gen_random_uuid()::text,
  categoria text not null,
  nombre    text not null,
  precio    integer not null check (precio >= 0),
  opciones  jsonb not null default '[]'::jsonb,   -- sabores, ej. ["Coco","Maní"]
  activo    boolean not null default true,
  orden     integer not null default 0
);

create table if not exists ventas (
  id               text primary key default gen_random_uuid()::text,
  fecha            timestamptz not null default now(),
  sucursal         text not null,
  items            jsonb not null,                 -- [{producto_id,nombre,opcion,precio,cantidad}]
  total            integer not null check (total >= 0),
  metodo           text not null,
  usuario          text default (auth.jwt() ->> 'email'),
  anulada          boolean not null default false,
  motivo_anulacion text
);
create index if not exists ventas_fecha_idx    on ventas (fecha);
create index if not exists ventas_suc_fecha_idx on ventas (sucursal, fecha);

create table if not exists gastos (
  id               text primary key default gen_random_uuid()::text,
  fecha            date not null,
  sucursal         text not null,                  -- una sucursal o 'General (todas)'
  categoria        text not null,
  descripcion      text,
  monto            integer not null check (monto > 0),
  metodo           text,
  usuario          text default (auth.jwt() ->> 'email'),
  anulada          boolean not null default false,
  motivo_anulacion text,
  creado           timestamptz not null default now()
);
create index if not exists gastos_fecha_idx on gastos (fecha);

create table if not exists insumos (
  id      text primary key default gen_random_uuid()::text,
  nombre  text not null,
  unidad  text not null,
  minimo  numeric not null default 0,
  activo  boolean not null default true
);

create table if not exists movimientos (
  id        text primary key default gen_random_uuid()::text,
  fecha     timestamptz not null default now(),
  sucursal  text not null,
  insumo_id text not null references insumos(id),
  tipo      text not null check (tipo in ('entrada','salida','conteo')),
  cantidad  numeric not null check (cantidad >= 0),
  costo     integer,
  nota      text,
  usuario   text default (auth.jwt() ->> 'email')
);
create index if not exists mov_suc_idx on movimientos (sucursal, fecha);

-- ---------- Seguridad ----------
-- Solo personas que iniciaron sesión pueden leer, crear y editar.
-- Nadie puede BORRAR desde la app: los errores se "anulan" y queda el rastro.
do $$
declare t text;
begin
  foreach t in array array['productos','ventas','gastos','insumos','movimientos'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "leer_autenticados" on %I', t);
    execute format('drop policy if exists "crear_autenticados" on %I', t);
    execute format('drop policy if exists "editar_autenticados" on %I', t);
    execute format('create policy "leer_autenticados" on %I for select to authenticated using (true)', t);
    execute format('create policy "crear_autenticados" on %I for insert to authenticated with check (true)', t);
    execute format('create policy "editar_autenticados" on %I for update to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- ---------- Menú inicial (del menú impreso) ----------
insert into productos (id, categoria, nombre, precio, opciones, orden) values
  ('p01','Chocobananos','Sencillo',700,'[]',1),
  ('p02','Chocobananos','Especial',1500,'[]',2),
  ('p03','Chocobananos','Explosivo',2000,'[]',3),
  ('p04','Chocobananos','Chocovolcán',3000,'[]',4),
  ('p05','Chocobananos','Volcán Explosivo',2000,'[]',5),
  ('p06','Chocobananos','Choco-Dog',1500,'[]',6),
  ('p07','Banana Cream','Banana Cream 8oz',1000,'[]',7),
  ('p08','Banana Cream','Banana Cream 10oz',1500,'[]',8),
  ('p09','Banana Cream','Banana Cream 12oz',2000,'[]',9),
  ('p10','Fresa Cream','Fresa Cream 8oz',1500,'[]',10),
  ('p11','Fresa Cream','Fresa Cream 10oz',2500,'[]',11),
  ('p12','Fresa Cream','Fresa Cream 12oz',3000,'[]',12),
  ('p13','Mango y Tajín','Helado de Mango',700,'[]',13),
  ('p14','Mango y Tajín','Mangogomis',3000,'[]',14),
  ('p15','Mango y Tajín','Mangonada',2500,'[]',15),
  ('p16','Granizados','Gomilocas',1000,'[]',16),
  ('p17','Granizados','Copo',1000,'[]',17),
  ('p18','Granizados','Churchill',1500,'[]',18),
  ('p19','Elotes','Esquites',2500,'[]',19),
  ('p20','Elotes','Elote Loco',2000,'[]',20),
  ('p21','Elotes','Revoltoso',3500,'[]',21),
  ('p22','Fresa Ice','Cremosas',2000,'[]',22),
  ('p23','Fresa Ice','Fresa Churchill',2500,'[]',23),
  ('p24','Fresa Ice','Fresa Nevada',2000,'[]',24),
  ('p25','Apretados','Apretado',550,'["Coco","Maní","Chocolate","Mango","Churchill","Galletas","Frutas","Mora","Cas","Crema"]',25)
on conflict (id) do nothing;

-- ---------- Insumos sugeridos (ajústalos en la app) ----------
insert into insumos (id, nombre, unidad) values
  ('i01','Banano','unidad'), ('i02','Fresa','kg'), ('i03','Chocolate para cobertura','kg'),
  ('i04','Leche condensada','lata'), ('i05','Crema batida','unidad'), ('i06','Mango','unidad'),
  ('i07','Tajín','frasco'), ('i08','Chamoy','botella'), ('i09','Elote','unidad'), ('i10','Hielo','bolsa'),
  ('i11','Vaso 8oz','unidad'), ('i12','Vaso 10oz','unidad'), ('i13','Vaso 12oz','unidad'),
  ('i14','Palitos','unidad'), ('i15','Bolsas para apretados','paquete'), ('i16','Servilletas','paquete')
on conflict (id) do nothing;

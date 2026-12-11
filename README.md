# Elim's · Control de sucursales

App web para llevar **ventas, gastos e inventario** de las sucursales de Elim's (Desamparados, León XIII y San Rafael de Alajuela), con resumen de utilidad por sucursal y descarga a Excel.

- **Vender:** menú con precios, sabores para los apretados, efectivo / SINPE Móvil / tarjeta y cálculo de vuelto.
- **Gastos:** por sucursal o "General (todas)", con categoría y método de pago.
- **Inventario:** stock por sucursal con entradas, salidas, traslados entre sucursales, conteos físicos y alerta de "Reponer".
- **Resumen:** ingresos, gastos, utilidad, ticket promedio, productos más vendidos, métodos de pago y detalle por día.
- **Ajustes:** cambiar precios, agregar productos o insumos y descargar respaldos.

Nada se borra: si alguien se equivoca, el registro se **anula** con un motivo y deja de sumar, pero queda el rastro.

---

## Archivos

| Archivo | Para qué es |
|---|---|
| `index.html` | La pantalla de la app |
| `app.js` | La lógica |
| `config.js` | **Lo único que vas a editar**: sucursales y conexión a la base de datos |
| `schema.sql` | Crea las tablas en Supabase, con el menú ya cargado |
| `README.md` | Esta guía |

---

## Paso 1 · Pruébala en tu computadora (5 min)

1. Descomprime la carpeta.
2. Doble clic en `index.html`: se abre en el navegador en **Modo local**.
3. Haz ventas, gastos y movimientos de prueba para conocerla.

> En modo local los datos quedan **solo en ese navegador**. Sirve para probar, no para operar las 3 sucursales.

## Paso 2 · Crea el repositorio en GitHub (10 min)

1. Entra a [github.com](https://github.com) y crea tu cuenta (o ingresa).
2. Arriba a la derecha: **+ → New repository**.
3. Nombre: `elims-app`. Visibilidad: **Public** (GitHub Pages gratis lo requiere).
   - Lo único público es el código. Los datos del negocio quedan en Supabase, protegidos con usuario y contraseña.
4. Clic en **Create repository**.

## Paso 3 · Sube los archivos y publica la app (5 min)

1. En el repositorio nuevo: **Add file → Upload files**.
2. Arrastra los 5 archivos (`index.html`, `app.js`, `config.js`, `schema.sql`, `README.md`) → **Commit changes**.
3. Ve a **Settings → Pages**.
4. En *Build and deployment*: Source = **Deploy from a branch**, Branch = **main** y carpeta **/ (root)** → **Save**.
5. Espera 1–2 minutos y recarga. Aparece tu enlace:
   `https://TU-USUARIO.github.io/elims-app/`

La app ya está en internet, pero todavía en modo local. El paso 4 hace que las 3 sucursales compartan los datos.

## Paso 4 · Base de datos compartida en Supabase (15 min)

**4.1 Crea el proyecto**
1. Entra a [supabase.com](https://supabase.com), crea tu cuenta y haz clic en **New project**.
2. Nombre: `elims`. Guarda la contraseña de la base de datos en un lugar seguro. Región: la más cercana a Costa Rica (una de EE. UU. este).
3. Espera a que el proyecto termine de crearse (1–2 min).

**4.2 Crea las tablas**
1. Menú izquierdo: **SQL Editor → New query**.
2. Abre `schema.sql`, copia **todo**, pégalo y haz clic en **Run**.
3. Debe decir *Success*. En **Table Editor** vas a ver `productos` (25 productos del menú), `ventas`, `gastos`, `insumos` y `movimientos`.

**4.3 Crea los usuarios (uno por persona)**
1. **Authentication → Users → Add user → Create new user**.
2. Escribe el correo y la contraseña de cada persona y marca **Auto Confirm User**.
3. Crea un usuario por persona, no uno compartido. Así cada venta queda firmada por quien la hizo.
4. Cierra el registro público: **Authentication → Sign In / Providers** y desactiva **Allow new users to sign up**. Así nadie puede crearse una cuenta por su cuenta. (Los nombres del menú pueden variar un poco.)

**4.4 Conecta la app**
1. En Supabase, **Project Settings → API Keys**: copia la **Publishable key** (empieza con `sb_publishable_`). En proyectos viejos se llama *anon key*; también sirve.
2. Copia también la **Project URL** (`https://xxxxx.supabase.co`). La encuentras con el botón **Connect** o en **Project Settings → Data API**.
3. En GitHub abre `config.js` → ícono de lápiz ✏️ → pega los dos valores:
   ```js
   supabaseUrl: "https://xxxxx.supabase.co",
   supabaseKey: "sb_publishable_xxxxxxxx",
   ```
4. **Commit changes**. Espera 1–2 min y abre tu enlace: ahora pide correo y contraseña y la etiqueta dice **En línea**.

> ⚠️ **Nunca** pegues la *Secret key* ni la *service_role* en `config.js`: esas sí dan acceso total y el repositorio es público.

## Paso 5 · Instálala en los celulares de cada sucursal

1. Abre el enlace en el celular.
   - **Android (Chrome):** menú ⋮ → *Agregar a pantalla principal*.
   - **iPhone (Safari):** Compartir → *Agregar a inicio*.
2. Ingresa con el usuario de esa persona.
3. Arriba, elige la **sucursal** de ese celular. Queda guardada.

## Paso 6 · Rutina diaria sugerida

| Momento | Qué hacer |
|---|---|
| Primer día | **Inventario → Conteo** de cada insumo en cada sucursal (es el punto de partida del stock). |
| Durante el día | Cada venta en **Vender**. Compras de insumos en **Inventario → Entrada** (crea el gasto solo). Otros gastos en **Gastos**. |
| Cierre | **Resumen → Hoy → sucursal**: compara el efectivo de la caja contra "Ingresos por método de pago → Efectivo". |
| Semanal | Un **Conteo** de los insumos principales y **Ajustes → Descargar respaldo**. |
| Mensual | **Resumen → Mes pasado → Descargar para Excel**. |

---

## Limitaciones de esta versión (léelas antes de operar)

1. **No es facturación electrónica.** La app no emite comprobantes electrónicos ante Hacienda. Si necesitas facturar, eso va por tu sistema o proveedor de facturación.
2. **Sin internet no guarda.** En modo en línea, si se cae la conexión la venta no se registra y aparece un error en rojo. Anota en papel y regístrala cuando vuelva la conexión.
3. **El inventario no se descuenta solo con las ventas.** Para eso se necesitan las recetas (cuánto banano o chocolate lleva cada producto). Mientras tanto se usan Salidas y Conteos. Es la siguiente mejora natural.
4. **Todos los usuarios ven y editan todo**, incluidos los precios y las 3 sucursales. No hay roles (dueño / cajero) todavía.
5. **No le cambies el nombre a una sucursal** que ya tiene datos, porque el historial queda con el nombre viejo. Agregar una sucursal nueva en `config.js` sí está bien.
6. **Supabase gratis** pausa los proyectos que pasan alrededor de una semana sin uso. Con uso diario no pasa, y si pasa, se reactiva desde el panel sin perder datos.
7. La "utilidad" es **ingresos − gastos registrados**. Si un gasto no se registra, la utilidad sale inflada.

## Siguientes mejoras posibles

- Recetas por producto, para que cada venta descuente el inventario automáticamente.
- Roles: la cajera solo ve su sucursal y no puede cambiar precios.
- Cierre de caja con conteo de efectivo y diferencia.
- Modo sin conexión que guarde las ventas y las suba cuando vuelva el internet.

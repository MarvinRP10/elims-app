/* =====================================================================
   Elim's · Control de ventas, gastos e inventario por sucursal
   App de una sola página, sin instalación. Funciona en dos modos:
   - MODO LOCAL: datos en el navegador (para probar).
   - EN LÍNEA: datos compartidos en Supabase, con usuario y contraseña.
   ===================================================================== */
'use strict';

const CFG = window.ELIMS_CONFIG || {};
const SUCURSALES = CFG.sucursales && CFG.sucursales.length ? CFG.sucursales : ['Desamparados', 'León XIII', 'San Rafael de Alajuela'];
const EN_LINEA = !!(CFG.supabaseUrl && CFG.supabaseKey);
const VERSION = '1.0';

const METODOS_VENTA = ['Efectivo', 'SINPE Móvil', 'Tarjeta'];
const METODOS_GASTO = ['Efectivo', 'SINPE Móvil', 'Transferencia', 'Tarjeta'];
const CATS_GASTO = ['Insumos', 'Empaque y desechables', 'Alquiler', 'Planilla', 'Servicios (luz, agua, internet)',
  'Transporte', 'Mantenimiento', 'Publicidad', 'Permisos e impuestos', 'Otros'];
const GENERAL = 'General (todas)';

/* ---------- Menú inicial (tomado del menú impreso) ---------- */
const MENU_INICIAL = [
  ['Chocobananos', 'Sencillo', 700], ['Chocobananos', 'Especial', 1500], ['Chocobananos', 'Explosivo', 2000],
  ['Chocobananos', 'Chocovolcán', 3000], ['Chocobananos', 'Volcán Explosivo', 2000], ['Chocobananos', 'Choco-Dog', 1500],
  ['Banana Cream', 'Banana Cream 8oz', 1000], ['Banana Cream', 'Banana Cream 10oz', 1500], ['Banana Cream', 'Banana Cream 12oz', 2000],
  ['Fresa Cream', 'Fresa Cream 8oz', 1500], ['Fresa Cream', 'Fresa Cream 10oz', 2500], ['Fresa Cream', 'Fresa Cream 12oz', 3000],
  ['Mango y Tajín', 'Helado de Mango', 700], ['Mango y Tajín', 'Mangogomis', 3000], ['Mango y Tajín', 'Mangonada', 2500],
  ['Granizados', 'Gomilocas', 1000], ['Granizados', 'Copo', 1000], ['Granizados', 'Churchill', 1500],
  ['Elotes', 'Esquites', 2500], ['Elotes', 'Elote Loco', 2000], ['Elotes', 'Revoltoso', 3500],
  ['Fresa Ice', 'Cremosas', 2000], ['Fresa Ice', 'Fresa Churchill', 2500], ['Fresa Ice', 'Fresa Nevada', 2000],
  ['Apretados', 'Apretado', 550, ['Coco', 'Maní', 'Chocolate', 'Mango', 'Churchill', 'Galletas', 'Frutas', 'Mora', 'Cas', 'Crema']],
].map(([categoria, nombre, precio, opciones], i) => ({
  id: 'p' + String(i + 1).padStart(2, '0'), categoria, nombre, precio, opciones: opciones || [], activo: true, orden: i + 1,
}));

/* Lista SUGERIDA de insumos: edítala en Ajustes. Mínimos en 0 hasta que los definas. */
const INSUMOS_INICIALES = [
  ['Banano', 'unidad'], ['Fresa', 'kg'], ['Chocolate para cobertura', 'kg'], ['Leche condensada', 'lata'],
  ['Crema batida', 'unidad'], ['Mango', 'unidad'], ['Tajín', 'frasco'], ['Chamoy', 'botella'], ['Elote', 'unidad'],
  ['Hielo', 'bolsa'], ['Vaso 8oz', 'unidad'], ['Vaso 10oz', 'unidad'], ['Vaso 12oz', 'unidad'],
  ['Palitos', 'unidad'], ['Bolsas para apretados', 'paquete'], ['Servilletas', 'paquete'],
].map(([nombre, unidad], i) => ({ id: 'i' + String(i + 1).padStart(2, '0'), nombre, unidad, minimo: 0, activo: true }));

/* ---------- Utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => { const v = Math.round(Number(n) || 0); return (v < 0 ? '−₡' : '₡') + Math.abs(v).toLocaleString('es-CR'); };
const num = n => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('es-CR');
const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
  : 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hoy = () => ymd(new Date());
const inicioDia = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const sumarDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const hora = iso => new Date(iso).toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' });
const fechaCorta = iso => new Date(iso).toLocaleDateString('es-CR', { day: '2-digit', month: 'short' });
const fechaYmdCorta = s => inicioDia(s).toLocaleDateString('es-CR', { day: '2-digit', month: 'short' });
const suma = (arr, f) => arr.reduce((a, x) => a + (Number(typeof f === 'function' ? f(x) : x[f]) || 0), 0);
const agrupar = (arr, f) => arr.reduce((m, x) => { const k = f(x); (m[k] = m[k] || []).push(x); return m; }, {});
const etiquetaItem = it => it.nombre + (it.opcion ? ' · ' + it.opcion : '');

function toast(msg, error = false) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'show' + (error ? ' error' : '');
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.className = ''), error ? 4500 : 2200);
}

/* Modal genérico: devuelve los datos del formulario, el valor elegido (data-pick) o null si se cierra. */
function modal(html) {
  const m = $('#modal');
  $('.modal-box', m).innerHTML = html;
  m.classList.remove('hidden');
  return new Promise(resolve => {
    const cerrar = v => { m.classList.add('hidden'); m.onclick = null; resolve(v); };
    m.onclick = e => {
      if (e.target === m || e.target.closest('[data-cerrar]')) return cerrar(null);
      const pick = e.target.closest('[data-pick]');
      if (pick) cerrar(pick.dataset.pick);
    };
    const f = $('form', m);
    if (f) {
      f.onsubmit = e => {
        e.preventDefault();
        const datos = Object.fromEntries(new FormData(f));
        f.querySelectorAll('input[type=checkbox]').forEach(c => (datos[c.name] = c.checked));
        cerrar(datos);
      };
      const primero = f.querySelector('input:not([type=hidden]),select');
      if (primero) setTimeout(() => primero.focus(), 50);
    }
  });
}

/* ---------- Capa de datos ---------- */
// Filtros soportados: { campo, desde (>=), hasta (<), sucursal, sucursales:[...] }
function filtrar(rows, o = {}) {
  const campo = o.campo || 'fecha';
  return rows.filter(r =>
    (!o.desde || String(r[campo]) >= o.desde) &&
    (!o.hasta || String(r[campo]) < o.hasta) &&
    (!o.sucursal || r.sucursal === o.sucursal) &&
    (!o.sucursales || o.sucursales.includes(r.sucursal)));
}

const LocalDB = {
  clave: t => 'elims_' + t,
  leer(t) { try { return JSON.parse(localStorage.getItem(this.clave(t)) || '[]'); } catch { return []; } },
  guardar(t, rows) { localStorage.setItem(this.clave(t), JSON.stringify(rows)); },
  async list(t, o) { return filtrar(this.leer(t), o); },
  async insert(t, filas) {
    const rows = this.leer(t);
    rows.push(...(Array.isArray(filas) ? filas : [filas]));
    this.guardar(t, rows);
  },
  async update(t, id, cambios) {
    const rows = this.leer(t);
    const r = rows.find(x => x.id === id);
    if (!r) throw new Error('Registro no encontrado');
    Object.assign(r, cambios);
    this.guardar(t, rows);
  },
};

let sb = null;
const NubeDB = {
  // Supabase entrega máximo 1000 filas por consulta: se pide por páginas para no perder datos.
  async list(t, o = {}) {
    const campo = o.campo || 'fecha', TAM = 1000;
    let todo = [], desde = 0;
    for (;;) {
      let q = sb.from(t).select('*').order('id').range(desde, desde + TAM - 1);
      if (o.desde) q = q.gte(campo, o.desde);
      if (o.hasta) q = q.lt(campo, o.hasta);
      if (o.sucursal) q = q.eq('sucursal', o.sucursal);
      if (o.sucursales) q = q.in('sucursal', o.sucursales);
      const { data, error } = await q;
      if (error) throw error;
      todo = todo.concat(data);
      if (data.length < TAM) break;
      desde += TAM;
    }
    return todo;
  },
  async insert(t, filas) { const { error } = await sb.from(t).insert(filas); if (error) throw error; },
  async update(t, id, cambios) { const { error } = await sb.from(t).update(cambios).eq('id', id); if (error) throw error; },
};

const DB = EN_LINEA ? NubeDB : LocalDB;

function sembrarLocal() {
  if (!localStorage.getItem('elims_productos')) LocalDB.guardar('productos', MENU_INICIAL);
  if (!localStorage.getItem('elims_insumos')) LocalDB.guardar('insumos', INSUMOS_INICIALES);
}

/* ---------- Estado ---------- */
const S = {
  sucursal: SUCURSALES.includes(localStorage.getItem('elims_sucursal')) ? localStorage.getItem('elims_sucursal') : SUCURSALES[0],
  tab: 'vender',
  usuario: 'local',
  productos: [], insumos: [],
  carrito: [], metodo: 'Efectivo',
  resumen: { periodo: 'hoy', sucursal: '', d1: hoy(), d2: hoy() },
};
const view = () => $('#view');

async function cargarCatalogos() {
  S.productos = (await DB.list('productos')).sort((a, b) => (a.orden || 0) - (b.orden || 0));
  S.insumos = (await DB.list('insumos')).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

async function ir(tab) {
  S.tab = tab;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  view().onclick = null; view().oninput = null; view().onchange = null; view().onsubmit = null;
  view().innerHTML = '<p class="muted">Cargando…</p>';
  try {
    await ({ vender: vVender, gastos: vGastos, inventario: vInventario, resumen: vResumen, ajustes: vAjustes })[tab]();
  } catch (e) {
    console.error(e);
    view().innerHTML = `<div class="card"><h2>No se pudo cargar</h2><p>${esc(e.message || e)}</p>
      <button class="btn" onclick="location.reload()">Reintentar</button></div>`;
  }
}

/* =====================================================================
   VENDER
   ===================================================================== */
async function vVender() {
  const activos = S.productos.filter(p => p.activo !== false);
  const cats = agrupar(activos, p => p.categoria);
  const d = inicioDia(hoy());
  const ventas = (await DB.list('ventas', { desde: d.toISOString(), hasta: sumarDias(d, 1).toISOString(), sucursal: S.sucursal }))
    .sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha));
  const validas = ventas.filter(v => !v.anulada);

  view().innerHTML = `
    <div class="pos">
      <section>
        ${Object.entries(cats).map(([c, ps]) => `
          <h3>${esc(c)}</h3>
          <div class="grid">${ps.map(p => `
            <button class="prod" data-add="${esc(p.id)}">
              <span>${esc(p.nombre)}</span>
              ${p.opciones && p.opciones.length ? `<small>${p.opciones.length} sabores</small>` : ''}
              <b>${money(p.precio)}</b>
            </button>`).join('')}
          </div>`).join('') || '<p class="muted">No hay productos activos. Agrégalos en Ajustes.</p>'}
      </section>
      <aside class="card carrito" id="carrito"></aside>
    </div>
    <button id="barra-orden" data-ver-orden></button>
    <section class="card" style="margin-top:14px">
      <div class="row-between">
        <h3>Ventas de hoy · ${esc(S.sucursal)}</h3>
        <b>${money(suma(validas, 'total'))} · ${validas.length} venta${validas.length === 1 ? '' : 's'}</b>
      </div>
      ${ventas.length ? `<div class="tabla-scroll"><table>
        <tr><th>Hora</th><th>Detalle</th><th>Pago</th><th class="num">Total</th><th></th></tr>
        ${ventas.map(v => `<tr class="${v.anulada ? 'anulada' : ''}">
          <td>${hora(v.fecha)}</td>
          <td>${v.items.map(i => `${i.cantidad}× ${esc(etiquetaItem(i))}`).join(', ')}
            ${v.anulada ? `<div class="small">Anulada: ${esc(v.motivo_anulacion || '')}</div>` : ''}</td>
          <td>${esc(v.metodo)}</td>
          <td class="num">${money(v.total)}</td>
          <td>${v.anulada ? '' : `<button class="btn peligro mini" data-anular="${esc(v.id)}">Anular</button>`}</td>
        </tr>`).join('')}
      </table></div>` : '<p class="muted">Todavía no hay ventas hoy en esta sucursal.</p>'}
    </section>`;
  pintarCarrito();

  view().onclick = async e => {
    const t = e.target;
    const add = t.closest('[data-add]'); if (add) return agregarProducto(add.dataset.add);
    const inc = t.closest('[data-inc]'); if (inc) return cambiarCantidad(+inc.dataset.inc, 1);
    const dec = t.closest('[data-dec]'); if (dec) return cambiarCantidad(+dec.dataset.dec, -1);
    const met = t.closest('[data-metodo]'); if (met) { S.metodo = met.dataset.metodo; return pintarCarrito(); }
    if (t.closest('[data-vaciar]')) { S.carrito = []; return pintarCarrito(); }
    if (t.closest('[data-ver-orden]')) return $('#carrito').scrollIntoView({ behavior: 'smooth', block: 'end' });
    if (t.closest('[data-cobrar]')) return cobrar(t.closest('[data-cobrar]'));
    const an = t.closest('[data-anular]'); if (an) return anular('ventas', an.dataset.anular, vVender);
  };
  view().oninput = e => { if (e.target.id === 'paga-con') pintarVuelto(); };
}

async function agregarProducto(id) {
  const p = S.productos.find(x => x.id === id);
  if (!p) return;
  let opcion = null;
  if (p.opciones && p.opciones.length) {
    opcion = await modal(`<h2>${esc(p.nombre)} · ${money(p.precio)}</h2><p class="muted">¿Qué sabor?</p>
      <div class="opciones">${p.opciones.map(o => `<button data-pick="${esc(o)}">${esc(o)}</button>`).join('')}</div>
      <button class="btn sec" data-cerrar style="width:100%">Cancelar</button>`);
    if (!opcion) return;
  }
  const linea = S.carrito.find(l => l.producto_id === p.id && l.opcion === opcion);
  if (linea) linea.cantidad++;
  else S.carrito.push({ producto_id: p.id, nombre: p.nombre, opcion, precio: Number(p.precio), cantidad: 1 });
  pintarCarrito();
}

function cambiarCantidad(i, delta) {
  const l = S.carrito[i]; if (!l) return;
  l.cantidad += delta;
  if (l.cantidad <= 0) S.carrito.splice(i, 1);
  pintarCarrito();
}

const totalCarrito = () => suma(S.carrito, l => l.precio * l.cantidad);

function pintarCarrito() {
  const c = $('#carrito'); if (!c) return;
  const total = totalCarrito();
  const barra = $('#barra-orden'), n = suma(S.carrito, 'cantidad');
  if (barra) {
    barra.classList.toggle('con-items', n > 0);
    barra.innerHTML = `<span>Ver orden (${n})</span><span>${money(total)} →</span>`;
  }
  c.innerHTML = `
    <div class="row-between"><h3 style="margin:0">Orden actual</h3>
      ${S.carrito.length ? '<button class="link small" data-vaciar>Vaciar</button>' : ''}</div>
    ${S.carrito.length ? S.carrito.map((l, i) => `
      <div class="linea">
        <div class="n">${esc(etiquetaItem(l))}<div class="small muted">${money(l.precio)} c/u</div></div>
        <div class="qty"><button data-dec="${i}">−</button><b>${l.cantidad}</b><button data-inc="${i}">+</button></div>
        <div style="width:72px;text-align:right">${money(l.precio * l.cantidad)}</div>
      </div>`).join('') : '<p class="muted">Toca un producto para agregarlo.</p>'}
    <div class="total">${money(total)}</div>
    <div class="metodos">${METODOS_VENTA.map(m => `<button data-metodo="${m}" class="${S.metodo === m ? 'on' : ''}">${m}</button>`).join('')}</div>
    ${S.metodo === 'Efectivo' && S.carrito.length ? `
      <div class="row" style="margin-bottom:10px">
        <div><label>Paga con (opcional)</label><input id="paga-con" type="number" inputmode="numeric" min="0" step="50"></div>
        <div><label>Vuelto</label><div id="vuelto" style="font-weight:700;padding:9px 0">—</div></div>
      </div>` : ''}
    <button class="btn grande" data-cobrar ${S.carrito.length ? '' : 'disabled'}>Cobrar ${money(total)}</button>`;
}

function pintarVuelto() {
  const paga = Number($('#paga-con').value) || 0, total = totalCarrito(), v = $('#vuelto');
  if (!paga) v.textContent = '—';
  else if (paga < total) { v.textContent = 'Faltan ' + money(total - paga); v.style.color = 'var(--rojo)'; }
  else { v.textContent = money(paga - total); v.style.color = 'var(--verde)'; }
}

async function cobrar(btn) {
  if (!S.carrito.length) return;
  btn.disabled = true; // evita ventas duplicadas por doble toque
  const venta = {
    id: uid(), fecha: new Date().toISOString(), sucursal: S.sucursal,
    items: S.carrito.map(l => ({ ...l })), total: totalCarrito(), metodo: S.metodo,
    usuario: S.usuario, anulada: false,
  };
  try {
    await DB.insert('ventas', venta);
    S.carrito = [];
    S.metodo = 'Efectivo'; // cada orden nueva arranca en efectivo, para no arrastrar el método anterior
    toast('Venta registrada: ' + money(venta.total));
    await vVender();
  } catch (e) {
    console.error(e); btn.disabled = false;
    toast('No se guardó la venta: ' + (e.message || e), true);
  }
}

async function anular(tabla, id, recargar) {
  const r = await modal(`<form><h2>Anular registro</h2>
    <p class="muted small">No se borra: queda marcado como anulado y deja de sumar en los totales.</p>
    <label>Motivo</label><input name="motivo" required placeholder="Ej.: se cobró dos veces">
    <div class="row" style="margin-top:12px"><button type="button" class="btn sec" data-cerrar>Cancelar</button>
    <button class="btn peligro">Anular</button></div></form>`);
  if (!r) return;
  try {
    await DB.update(tabla, id, { anulada: true, motivo_anulacion: `${r.motivo} (${S.usuario})` });
    toast('Registro anulado');
    await recargar();
  } catch (e) { toast('No se pudo anular: ' + (e.message || e), true); }
}

/* =====================================================================
   GASTOS
   ===================================================================== */
async function vGastos() {
  const t = inicioDia(hoy());
  const desde = ymd(new Date(t.getFullYear(), t.getMonth(), 1));
  const gastos = (await DB.list('gastos', { desde, hasta: ymd(sumarDias(t, 1)), sucursales: [S.sucursal, GENERAL] }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.creado || '').localeCompare(String(a.creado || '')));
  const validos = gastos.filter(g => !g.anulada);

  view().innerHTML = `
    <form class="card" id="form-gasto">
      <h2>Registrar gasto</h2>
      <div class="row">
        <div><label>Fecha</label><input type="date" name="fecha" value="${hoy()}" max="${hoy()}" required></div>
        <div><label>Sucursal</label><select name="sucursal">
          ${SUCURSALES.map(s => `<option ${s === S.sucursal ? 'selected' : ''}>${esc(s)}</option>`).join('')}
          <option>${GENERAL}</option></select></div>
        <div><label>Categoría</label><select name="categoria">${CATS_GASTO.map(c => `<option>${esc(c)}</option>`).join('')}</select></div>
      </div>
      <div class="row" style="margin-top:10px">
        <div style="flex:2 1 220px"><label>Descripción</label><input name="descripcion" required placeholder="Ej.: 2 cajas de banano, Feria de Desamparados"></div>
        <div><label>Monto (₡)</label><input name="monto" type="number" inputmode="numeric" min="1" step="1" required></div>
        <div><label>Pagado con</label><select name="metodo">${METODOS_GASTO.map(m => `<option>${m}</option>`).join('')}</select></div>
      </div>
      <p class="small muted">Tip: las compras de insumos regístralas mejor desde <b>Inventario → Entrada</b>; así suben el stock y crean el gasto en un solo paso.</p>
      <button class="btn">Guardar gasto</button>
    </form>
    <section class="card">
      <div class="row-between"><h3>Gastos del mes · ${esc(S.sucursal)} y generales</h3><b>${money(suma(validos, 'monto'))}</b></div>
      ${gastos.length ? `<div class="tabla-scroll"><table>
        <tr><th>Fecha</th><th>Sucursal</th><th>Categoría</th><th>Descripción</th><th class="num">Monto</th><th></th></tr>
        ${gastos.map(g => `<tr class="${g.anulada ? 'anulada' : ''}">
          <td>${fechaYmdCorta(g.fecha)}</td><td>${esc(g.sucursal)}</td><td>${esc(g.categoria)}</td>
          <td>${esc(g.descripcion)}<div class="small muted">${esc(g.metodo || '')}${g.anulada ? ' · Anulado: ' + esc(g.motivo_anulacion || '') : ''}</div></td>
          <td class="num">${money(g.monto)}</td>
          <td>${g.anulada ? '' : `<button class="btn peligro mini" data-anular="${esc(g.id)}">Anular</button>`}</td>
        </tr>`).join('')}</table></div>` : '<p class="muted">Sin gastos este mes.</p>'}
    </section>`;

  view().onsubmit = async e => {
    if (e.target.id !== 'form-gasto') return;
    e.preventDefault();
    const btn = e.target.querySelector('button'); btn.disabled = true;
    const f = Object.fromEntries(new FormData(e.target));
    const monto = Math.round(Number(f.monto));
    if (!(monto > 0)) { btn.disabled = false; return toast('El monto debe ser mayor a 0', true); }
    try {
      await DB.insert('gastos', { id: uid(), fecha: f.fecha, sucursal: f.sucursal, categoria: f.categoria,
        descripcion: f.descripcion.trim(), monto, metodo: f.metodo, usuario: S.usuario, anulada: false, creado: new Date().toISOString() });
      toast('Gasto guardado: ' + money(monto));
      await vGastos();
    } catch (err) { btn.disabled = false; toast('No se guardó: ' + (err.message || err), true); }
  };
  view().onclick = e => { const an = e.target.closest('[data-anular]'); if (an) anular('gastos', an.dataset.anular, vGastos); };
}

/* =====================================================================
   INVENTARIO
   Stock = suma de movimientos. "Conteo" fija el valor real contado.
   ===================================================================== */
function calcularStock(movs) {
  const st = {};
  movs.slice().sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha)).forEach(m => {
    const c = Number(m.cantidad) || 0;
    if (m.tipo === 'entrada') st[m.insumo_id] = (st[m.insumo_id] || 0) + c;
    else if (m.tipo === 'salida') st[m.insumo_id] = (st[m.insumo_id] || 0) - c;
    else if (m.tipo === 'conteo') st[m.insumo_id] = c;
  });
  return st;
}

async function vInventario() {
  const movs = await DB.list('movimientos', { sucursal: S.sucursal });
  const stock = calcularStock(movs);
  const activos = S.insumos.filter(i => i.activo !== false);
  const bajos = activos.filter(i => Number(i.minimo) > 0 && (stock[i.id] || 0) <= Number(i.minimo));
  const recientes = movs.sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha)).slice(0, 40);
  const nombreInsumo = id => (S.insumos.find(i => i.id === id) || {}).nombre || '¿?';

  view().innerHTML = `
    ${bajos.length ? `<div class="aviso">⚠️ <b>${bajos.length} insumo${bajos.length > 1 ? 's' : ''} en o bajo el mínimo:</b>
      ${bajos.map(i => esc(i.nombre)).join(', ')}</div>` : ''}
    <section class="card">
      <h2>Inventario · ${esc(S.sucursal)}</h2>
      <p class="small muted"><b>Entrada</b> = compra o recibido · <b>Salida</b> = uso, merma o traslado · <b>Conteo</b> = lo que hay físicamente (corrige el sistema).</p>
      <div class="tabla-scroll"><table>
        <tr><th>Insumo</th><th class="num">Stock</th><th class="num">Mínimo</th><th>Estado</th><th></th></tr>
        ${activos.map(i => {
          const s = stock[i.id] || 0, bajo = Number(i.minimo) > 0 && s <= Number(i.minimo);
          return `<tr><td>${esc(i.nombre)}<div class="small muted">${esc(i.unidad)}</div></td>
            <td class="num"><b>${num(s)}</b></td><td class="num">${num(i.minimo)}</td>
            <td>${Number(i.minimo) > 0 ? `<span class="tag ${bajo ? 'bajo' : 'ok'}">${bajo ? 'Reponer' : 'OK'}</span>` : '<span class="tag">Sin mínimo</span>'}</td>
            <td style="white-space:nowrap">
              <button class="btn mini" data-mov="entrada" data-id="${esc(i.id)}">+ Entrada</button>
              <button class="btn sec mini" data-mov="salida" data-id="${esc(i.id)}">− Salida</button>
              <button class="btn sec mini" data-mov="conteo" data-id="${esc(i.id)}">Conteo</button>
            </td></tr>`;
        }).join('')}
      </table></div>
    </section>
    <section class="card">
      <h3>Últimos movimientos</h3>
      ${recientes.length ? `<div class="tabla-scroll"><table>
        <tr><th>Fecha</th><th>Insumo</th><th>Tipo</th><th class="num">Cantidad</th><th>Nota</th></tr>
        ${recientes.map(m => `<tr><td>${fechaCorta(m.fecha)} ${hora(m.fecha)}</td><td>${esc(nombreInsumo(m.insumo_id))}</td>
          <td>${esc(m.tipo)}</td><td class="num">${m.tipo === 'salida' ? '−' : m.tipo === 'entrada' ? '+' : '='}${num(m.cantidad)}</td>
          <td class="small">${esc(m.nota || '')}${m.costo ? ' · ' + money(m.costo) : ''}<div class="muted">${esc(m.usuario || '')}</div></td></tr>`).join('')}
      </table></div>` : '<p class="muted">Sin movimientos todavía. Empieza con un <b>Conteo</b> de lo que hay hoy.</p>'}
    </section>`;

  view().onclick = e => {
    const b = e.target.closest('[data-mov]');
    if (b) registrarMovimiento(b.dataset.mov, b.dataset.id, stock[b.dataset.id] || 0);
  };
}

async function registrarMovimiento(tipo, insumoId, stockActual) {
  const ins = S.insumos.find(i => i.id === insumoId);
  const otras = SUCURSALES.filter(s => s !== S.sucursal);
  const titulos = { entrada: 'Entrada (compra / recibido)', salida: 'Salida', conteo: 'Conteo físico' };
  const r = await modal(`<form><h2>${titulos[tipo]}</h2>
    <p class="muted">${esc(ins.nombre)} · ${esc(S.sucursal)} · stock en sistema: <b>${num(stockActual)} ${esc(ins.unidad)}</b></p>
    <label>${tipo === 'conteo' ? 'Cantidad contada' : 'Cantidad'} (${esc(ins.unidad)})</label>
    <input name="cantidad" type="number" inputmode="decimal" min="0" step="any" required>
    ${tipo === 'entrada' ? `
      <div class="row" style="margin-top:10px">
        <div><label>Costo total (₡, opcional)</label><input name="costo" type="number" inputmode="numeric" min="0" step="1"></div>
        <div><label>Pagado con</label><select name="metodo">${METODOS_GASTO.map(m => `<option>${m}</option>`).join('')}</select></div>
      </div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:10px;color:var(--texto)">
        <input type="checkbox" name="crear_gasto" checked> Registrar el costo también como gasto (Insumos)</label>` : ''}
    ${tipo === 'salida' ? `
      <div style="margin-top:10px"><label>Motivo</label><select name="motivo" id="sel-motivo">
        <option>Uso en producción</option><option>Merma / se dañó</option><option>Traslado a otra sucursal</option><option>Otro</option></select></div>
      <div style="margin-top:10px"><label>Destino (solo si es traslado)</label><select name="destino">
        ${otras.map(s => `<option>${esc(s)}</option>`).join('')}</select></div>` : ''}
    <div style="margin-top:10px"><label>Nota (opcional)</label><input name="nota" placeholder="Ej.: proveedor, factura #"></div>
    <div class="row" style="margin-top:14px"><button type="button" class="btn sec" data-cerrar>Cancelar</button><button class="btn">Guardar</button></div>
  </form>`);
  if (!r) return;

  const cantidad = Number(r.cantidad);
  if (!(cantidad >= 0)) return toast('Cantidad inválida', true);
  if (tipo !== 'conteo' && cantidad === 0) return toast('La cantidad debe ser mayor a 0', true);
  const ahora = new Date().toISOString();
  const base = { fecha: ahora, insumo_id: ins.id, cantidad, usuario: S.usuario };
  const movs = [], gastos = [];

  if (tipo === 'entrada') {
    const costo = Math.round(Number(r.costo) || 0);
    movs.push({ ...base, id: uid(), sucursal: S.sucursal, tipo, costo: costo || null, nota: r.nota || '' });
    if (costo > 0 && r.crear_gasto) gastos.push({ id: uid(), fecha: hoy(), sucursal: S.sucursal, categoria: 'Insumos',
      descripcion: `Compra ${ins.nombre} (${num(cantidad)} ${ins.unidad})${r.nota ? ' · ' + r.nota : ''}`,
      monto: costo, metodo: r.metodo, usuario: S.usuario, anulada: false, creado: ahora });
  } else if (tipo === 'salida') {
    const traslado = r.motivo === 'Traslado a otra sucursal';
    if (cantidad > stockActual && !confirm(`El sistema solo tiene ${num(stockActual)} ${ins.unidad}. ¿Registrar la salida igual? (Conviene hacer un Conteo después.)`)) return;
    movs.push({ ...base, id: uid(), sucursal: S.sucursal, tipo: 'salida',
      nota: traslado ? `Traslado a ${r.destino}` : `${r.motivo}${r.nota ? ' · ' + r.nota : ''}` });
    if (traslado) movs.push({ ...base, id: uid(), sucursal: r.destino, tipo: 'entrada', nota: `Traslado desde ${S.sucursal}` });
  } else {
    movs.push({ ...base, id: uid(), sucursal: S.sucursal, tipo: 'conteo',
      nota: `Sistema tenía ${num(stockActual)}${r.nota ? ' · ' + r.nota : ''}` });
  }

  try {
    await DB.insert('movimientos', movs);
    if (gastos.length) await DB.insert('gastos', gastos);
    toast('Movimiento guardado' + (gastos.length ? ' + gasto registrado' : ''));
    await vInventario();
  } catch (e) { toast('No se guardó: ' + (e.message || e), true); }
}

/* =====================================================================
   RESUMEN
   ===================================================================== */
function rango(p, d1, d2) {
  const t = inicioDia(hoy());
  switch (p) {
    case 'ayer': return [sumarDias(t, -1), t];
    case '7d': return [sumarDias(t, -6), sumarDias(t, 1)];
    case 'mes': return [new Date(t.getFullYear(), t.getMonth(), 1), sumarDias(t, 1)];
    case 'mesant': return [new Date(t.getFullYear(), t.getMonth() - 1, 1), new Date(t.getFullYear(), t.getMonth(), 1)];
    case 'custom': {
      const a = inicioDia(d1 || hoy()), b = inicioDia(d2 || hoy());
      return a <= b ? [a, sumarDias(b, 1)] : [b, sumarDias(a, 1)];
    }
    default: return [t, sumarDias(t, 1)];
  }
}

function tablaBarras(filas, colValor, fmt = money) {
  const max = Math.max(1, ...filas.map(f => f[colValor]));
  return filas.map(f => `<tr><td>${esc(f.label)}${f.sub ? `<div class="small muted">${esc(f.sub)}</div>` : ''}
    <div class="barra"><i style="width:${(100 * f[colValor] / max).toFixed(1)}%"></i></div></td>
    <td class="num">${fmt(f[colValor])}</td></tr>`).join('');
}

async function vResumen() {
  const R = S.resumen;
  const [a, b] = rango(R.periodo, R.d1, R.d2);
  const suc = R.sucursal || null;
  const [ventasT, gastosT] = await Promise.all([
    DB.list('ventas', { desde: a.toISOString(), hasta: b.toISOString(), sucursal: suc }),
    DB.list('gastos', { desde: ymd(a), hasta: ymd(b), sucursal: suc }),
  ]);
  const ventas = ventasT.filter(v => !v.anulada), gastos = gastosT.filter(g => !g.anulada);
  const ing = suma(ventas, 'total'), gas = suma(gastos, 'monto'), util = ing - gas;
  const nAnuladas = ventasT.length - ventas.length;

  // Por sucursal
  const filasSuc = [...SUCURSALES, GENERAL].filter(s => !suc || s === suc).map(s => {
    const i = suma(ventas.filter(v => v.sucursal === s), 'total'), g = suma(gastos.filter(x => x.sucursal === s), 'monto');
    return { s, i, g, u: i - g, n: ventas.filter(v => v.sucursal === s).length };
  }).filter(f => f.s !== GENERAL || f.g > 0);

  // Productos
  const prod = {};
  ventas.forEach(v => v.items.forEach(it => {
    const k = etiquetaItem(it);
    prod[k] = prod[k] || { label: k, cant: 0, monto: 0 };
    prod[k].cant += it.cantidad; prod[k].monto += it.cantidad * it.precio;
  }));
  const topProd = Object.values(prod).sort((x, y) => y.monto - x.monto).map(p => ({ ...p, sub: `${p.cant} vendidos` }));

  // Métodos de pago y categorías de gasto
  const porMetodo = Object.entries(agrupar(ventas, v => v.metodo)).map(([label, vs]) => ({ label, v: suma(vs, 'total'), sub: `${vs.length} ventas` }))
    .sort((x, y) => y.v - x.v);
  const porCat = Object.entries(agrupar(gastos, g => g.categoria)).map(([label, gs]) => ({ label, v: suma(gs, 'monto') }))
    .sort((x, y) => y.v - x.v);

  // Por día
  const dias = [];
  for (let d = new Date(a); d < b; d = sumarDias(d, 1)) {
    const k = ymd(d);
    const i = suma(ventas.filter(v => ymd(new Date(v.fecha)) === k), 'total'), g = suma(gastos.filter(x => x.fecha === k), 'monto');
    dias.push({ k, i, g, u: i - g });
  }

  view().innerHTML = `
    <section class="card">
      <div class="row">
        <div><label>Periodo</label><select id="r-periodo">
          ${[['hoy', 'Hoy'], ['ayer', 'Ayer'], ['7d', 'Últimos 7 días'], ['mes', 'Este mes'], ['mesant', 'Mes pasado'], ['custom', 'Personalizado']]
            .map(([v, t]) => `<option value="${v}" ${R.periodo === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div><label>Sucursal</label><select id="r-sucursal"><option value="">Todas</option>
          ${SUCURSALES.map(s => `<option ${R.sucursal === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
        ${R.periodo === 'custom' ? `
          <div><label>Desde</label><input type="date" id="r-d1" value="${R.d1}"></div>
          <div><label>Hasta</label><input type="date" id="r-d2" value="${R.d2}"></div>` : ''}
      </div>
      <p class="small muted" style="margin-bottom:0">${a.toLocaleDateString('es-CR')} al ${sumarDias(b, -1).toLocaleDateString('es-CR')}
        ${nAnuladas ? ` · ${nAnuladas} venta(s) anulada(s) excluida(s)` : ''}
        ${suc ? ' · Los gastos "General (todas)" no se incluyen al filtrar una sucursal.' : ''}</p>
    </section>

    <div class="kpis">
      <div class="kpi"><div class="l">Ingresos</div><div class="v">${money(ing)}</div></div>
      <div class="kpi"><div class="l">Gastos</div><div class="v">${money(gas)}</div></div>
      <div class="kpi"><div class="l">Utilidad (ingresos − gastos)</div><div class="v ${util < 0 ? 'neg' : ''}">${money(util)}</div></div>
      <div class="kpi"><div class="l">Ventas</div><div class="v">${ventas.length}</div></div>
      <div class="kpi"><div class="l">Ticket promedio</div><div class="v">${money(ventas.length ? ing / ventas.length : 0)}</div></div>
    </div>

    <section class="card"><h3>Por sucursal</h3><div class="tabla-scroll"><table>
      <tr><th>Sucursal</th><th class="num">Ventas</th><th class="num">Ingresos</th><th class="num">Gastos</th><th class="num">Utilidad</th></tr>
      ${filasSuc.map(f => `<tr><td>${esc(f.s)}</td><td class="num">${f.n}</td><td class="num">${money(f.i)}</td><td class="num">${money(f.g)}</td>
        <td class="num" style="color:${f.u < 0 ? 'var(--rojo)' : 'inherit'}"><b>${money(f.u)}</b></td></tr>`).join('')}
    </table></div></section>

    <div class="dos-col">
      <section class="card"><h3>Productos más vendidos (por ₡)</h3>
        ${topProd.length ? `<table>${tablaBarras(topProd.slice(0, 15), 'monto')}</table>` : '<p class="muted">Sin ventas en el periodo.</p>'}</section>
      <div>
        <section class="card"><h3>Ingresos por método de pago</h3>
          ${porMetodo.length ? `<table>${tablaBarras(porMetodo, 'v')}</table>` : '<p class="muted">—</p>'}</section>
        <section class="card"><h3>Gastos por categoría</h3>
          ${porCat.length ? `<table>${tablaBarras(porCat, 'v')}</table>` : '<p class="muted">—</p>'}</section>
      </div>
    </div>

    ${dias.length > 1 ? `<section class="card"><h3>Por día</h3><div class="tabla-scroll"><table>
      <tr><th>Día</th><th class="num">Ingresos</th><th class="num">Gastos</th><th class="num">Utilidad</th></tr>
      ${dias.map(d => `<tr><td>${fechaYmdCorta(d.k)}</td><td class="num">${money(d.i)}</td><td class="num">${money(d.g)}</td>
        <td class="num" style="color:${d.u < 0 ? 'var(--rojo)' : 'inherit'}">${money(d.u)}</td></tr>`).join('')}
    </table></div></section>` : ''}

    <section class="card"><h3>Descargar para Excel</h3>
      <div class="row"><button class="btn sec" data-csv="ventas">Ventas (detalle por producto)</button>
      <button class="btn sec" data-csv="gastos">Gastos</button></div></section>`;

  view().onchange = e => {
    if (e.target.id === 'r-periodo') R.periodo = e.target.value;
    else if (e.target.id === 'r-sucursal') R.sucursal = e.target.value;
    else if (e.target.id === 'r-d1') R.d1 = e.target.value;
    else if (e.target.id === 'r-d2') R.d2 = e.target.value;
    else return;
    vResumen();
  };
  view().onclick = e => {
    const c = e.target.closest('[data-csv]'); if (!c) return;
    const nombre = `elims_${c.dataset.csv}_${ymd(a)}_${ymd(sumarDias(b, -1))}${suc ? '_' + suc.replace(/\s+/g, '-') : ''}.csv`;
    if (c.dataset.csv === 'ventas') {
      descargarCSV(nombre, ['Fecha', 'Hora', 'Sucursal', 'Venta', 'Producto', 'Sabor', 'Cantidad', 'Precio', 'Subtotal', 'Método', 'Usuario', 'Anulada'],
        ventasT.flatMap(v => v.items.map(it => [ymd(new Date(v.fecha)), hora(v.fecha), v.sucursal, v.id.slice(0, 8), it.nombre, it.opcion || '',
          it.cantidad, it.precio, it.cantidad * it.precio, v.metodo, v.usuario || '', v.anulada ? 'Sí' : 'No'])));
    } else {
      descargarCSV(nombre, ['Fecha', 'Sucursal', 'Categoría', 'Descripción', 'Monto', 'Método', 'Usuario', 'Anulado'],
        gastosT.map(g => [g.fecha, g.sucursal, g.categoria, g.descripcion, g.monto, g.metodo || '', g.usuario || '', g.anulada ? 'Sí' : 'No']));
    }
  };
}

function descargarCSV(nombre, encabezados, filas) {
  const celda = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = '﻿' + [encabezados, ...filas].map(f => f.map(celda).join(';')).join('\r\n');
  descargar(nombre, new Blob([csv], { type: 'text/csv;charset=utf-8' }));
}

function descargar(nombre, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* =====================================================================
   AJUSTES
   ===================================================================== */
async function vAjustes() {
  await cargarCatalogos();
  const cats = [...new Set(S.productos.map(p => p.categoria))];
  view().innerHTML = `
    <section class="card">
      <h2>Productos y precios</h2>
      <p class="small muted">Cambiar un precio no altera ventas pasadas (cada venta guarda el precio con que se cobró). Para quitar un producto del menú, desmarca "Activo".</p>
      <div class="tabla-scroll"><table>
        <tr><th>Categoría</th><th>Producto</th><th class="num">Precio ₡</th><th>Sabores (separados por coma)</th><th>Activo</th><th></th></tr>
        ${S.productos.map(p => `<tr data-fila="${esc(p.id)}">
          <td><input name="categoria" value="${esc(p.categoria)}" style="min-width:110px"></td>
          <td><input name="nombre" value="${esc(p.nombre)}" style="min-width:130px"></td>
          <td><input name="precio" type="number" min="0" step="50" value="${Number(p.precio)}" style="width:90px"></td>
          <td><input name="opciones" value="${esc((p.opciones || []).join(', '))}" style="min-width:150px"></td>
          <td><input name="activo" type="checkbox" ${p.activo !== false ? 'checked' : ''}></td>
          <td><button class="btn mini" data-guardar-prod="${esc(p.id)}">Guardar</button></td></tr>`).join('')}
      </table></div>
      <h3>Agregar producto</h3>
      <form id="form-prod" class="row">
        <div><label>Categoría</label><input name="categoria" list="lista-cats" required></div>
        <datalist id="lista-cats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
        <div><label>Nombre</label><input name="nombre" required></div>
        <div><label>Precio ₡</label><input name="precio" type="number" min="0" step="50" required></div>
        <div><label>Sabores (opcional)</label><input name="opciones" placeholder="Fresa, Mora"></div>
        <div style="flex:0 0 auto"><button class="btn">Agregar</button></div>
      </form>
    </section>

    <section class="card">
      <h2>Insumos</h2>
      <p class="small muted">El <b>mínimo</b> dispara la alerta de "Reponer" en cada sucursal. La lista inicial es una sugerencia: ajústala a tus recetas reales.</p>
      <div class="tabla-scroll"><table>
        <tr><th>Insumo</th><th>Unidad</th><th class="num">Mínimo</th><th>Activo</th><th></th></tr>
        ${S.insumos.map(i => `<tr data-fila="${esc(i.id)}">
          <td><input name="nombre" value="${esc(i.nombre)}" style="min-width:150px"></td>
          <td><input name="unidad" value="${esc(i.unidad)}" style="width:100px"></td>
          <td><input name="minimo" type="number" min="0" step="any" value="${Number(i.minimo)}" style="width:90px"></td>
          <td><input name="activo" type="checkbox" ${i.activo !== false ? 'checked' : ''}></td>
          <td><button class="btn mini" data-guardar-ins="${esc(i.id)}">Guardar</button></td></tr>`).join('')}
      </table></div>
      <h3>Agregar insumo</h3>
      <form id="form-ins" class="row">
        <div><label>Nombre</label><input name="nombre" required></div>
        <div><label>Unidad</label><input name="unidad" required placeholder="kg, unidad, paquete"></div>
        <div><label>Mínimo</label><input name="minimo" type="number" min="0" step="any" value="0"></div>
        <div style="flex:0 0 auto"><button class="btn">Agregar</button></div>
      </form>
    </section>

    <section class="card">
      <h2>Datos</h2>
      <p>Modo: <b>${EN_LINEA ? 'En línea (Supabase) — datos compartidos entre sucursales' : 'Local — los datos viven solo en este navegador'}</b> · Usuario: ${esc(S.usuario)} · v${VERSION}</p>
      ${EN_LINEA ? '' : '<div class="aviso">En modo local, si borras los datos del navegador o cambias de teléfono, se pierde todo. Descarga respaldos seguido o pasa a modo en línea (Paso 4 del README).</div>'}
      <div class="row">
        <button class="btn sec" data-respaldo>Descargar respaldo completo (.json)</button>
        ${EN_LINEA ? '' : '<label class="btn sec" style="text-align:center;margin:0;color:var(--cafe);font-size:inherit">Restaurar respaldo<input type="file" id="importar" accept=".json" class="hidden"></label>'}
      </div>
    </section>`;

  view().onclick = async e => {
    const gp = e.target.closest('[data-guardar-prod]');
    const gi = e.target.closest('[data-guardar-ins]');
    if (gp || gi) {
      const fila = e.target.closest('tr');
      const v = n => fila.querySelector(`[name=${n}]`);
      try {
        if (gp) {
          const precio = Math.round(Number(v('precio').value));
          if (!(precio >= 0) || !v('nombre').value.trim()) return toast('Revisa nombre y precio', true);
          await DB.update('productos', gp.dataset.guardarProd, {
            categoria: v('categoria').value.trim(), nombre: v('nombre').value.trim(), precio,
            opciones: v('opciones').value.split(',').map(s => s.trim()).filter(Boolean), activo: v('activo').checked });
        } else {
          await DB.update('insumos', gi.dataset.guardarIns, {
            nombre: v('nombre').value.trim(), unidad: v('unidad').value.trim(),
            minimo: Number(v('minimo').value) || 0, activo: v('activo').checked });
        }
        await cargarCatalogos(); toast('Cambios guardados');
      } catch (err) { toast('No se guardó: ' + (err.message || err), true); }
      return;
    }
    if (e.target.closest('[data-respaldo]')) {
      const tablas = ['productos', 'insumos', 'ventas', 'gastos', 'movimientos'];
      const datos = { app: 'elims', version: VERSION, exportado: new Date().toISOString() };
      for (const t of tablas) datos[t] = await DB.list(t);
      descargar(`elims_respaldo_${hoy()}.json`, new Blob([JSON.stringify(datos)], { type: 'application/json' }));
    }
  };

  view().onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    try {
      if (e.target.id === 'form-prod') {
        await DB.insert('productos', { id: uid(), categoria: f.categoria.trim(), nombre: f.nombre.trim(),
          precio: Math.round(Number(f.precio)) || 0, opciones: (f.opciones || '').split(',').map(s => s.trim()).filter(Boolean),
          activo: true, orden: Math.max(0, ...S.productos.map(p => p.orden || 0)) + 1 });
      } else if (e.target.id === 'form-ins') {
        await DB.insert('insumos', { id: uid(), nombre: f.nombre.trim(), unidad: f.unidad.trim(), minimo: Number(f.minimo) || 0, activo: true });
      } else return;
      toast('Agregado'); await vAjustes();
    } catch (err) { toast('No se guardó: ' + (err.message || err), true); }
  };

  view().onchange = async e => {
    if (e.target.id !== 'importar' || !e.target.files[0]) return;
    try {
      const datos = JSON.parse(await e.target.files[0].text());
      if (datos.app !== 'elims') throw new Error('El archivo no es un respaldo de Elim\'s');
      if (!confirm('Esto REEMPLAZA todos los datos de este navegador por los del respaldo. ¿Continuar?')) return;
      ['productos', 'insumos', 'ventas', 'gastos', 'movimientos'].forEach(t => Array.isArray(datos[t]) && LocalDB.guardar(t, datos[t]));
      toast('Respaldo restaurado'); await vAjustes();
    } catch (err) { toast('No se pudo restaurar: ' + (err.message || err), true); }
  };
}

/* =====================================================================
   ARRANQUE
   ===================================================================== */
function iniciarApp() {
  $('#login').classList.add('hidden');
  $('#app').classList.remove('hidden');
  const sel = $('#sel-sucursal');
  sel.innerHTML = SUCURSALES.map(s => `<option ${s === S.sucursal ? 'selected' : ''}>${esc(s)}</option>`).join('');
  sel.onchange = () => { S.sucursal = sel.value; localStorage.setItem('elims_sucursal', S.sucursal); S.carrito = []; ir(S.tab); };
  const badge = $('#badge-modo');
  badge.textContent = EN_LINEA ? 'En línea' : 'Modo local';
  badge.className = 'badge' + (EN_LINEA ? '' : ' local');
  $('#lbl-usuario').textContent = EN_LINEA ? S.usuario : '';
  if (EN_LINEA) {
    const b = $('#btn-salir'); b.classList.remove('hidden');
    b.onclick = async () => { await sb.auth.signOut(); location.reload(); };
  }
  $('#tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) ir(b.dataset.tab); };
  cargarCatalogos().then(() => ir('vender')).catch(e => {
    view().innerHTML = `<div class="card"><h2>No se pudo conectar</h2><p>${esc(e.message || e)}</p>
      <p class="small muted">Revisa la configuración en config.js y que ejecutaste schema.sql en Supabase.</p></div>`;
  });
}

function mostrarLogin() {
  $('#login').classList.remove('hidden');
  $('#form-login').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    $('#login-error').textContent = '';
    const { data, error } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
    if (error) { $('#login-error').textContent = 'No se pudo ingresar: revisa correo y contraseña.'; return; }
    S.usuario = data.user.email;
    iniciarApp();
  };
}

(async function arrancar() {
  if (!EN_LINEA) { sembrarLocal(); return iniciarApp(); }
  if (!window.supabase) {
    document.body.innerHTML = '<div class="card" style="margin:20px">No se pudo cargar la conexión a la base de datos. Revisa el internet y recarga la página.</div>';
    return;
  }
  sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey);
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return mostrarLogin();
  S.usuario = session.user.email;
  iniciarApp();
})();

/* Módulo NOVEDADES sobre la planta del piso 2 (dentro del área espacial del gemelo).
   Marcadores agrupados por cercanía en pantalla, filtros, panel de detalle (fotos, comentarios, responsables,
   historial), registro "+ Nueva novedad" eligiendo el punto en el modelo y línea de tiempo por día (Bogotá). */
import type { Stage } from './stage';
import { ESPECIALIDADES, CAT_TXT } from './config';
import { novedades, alCambiarNovedades, crearNovedad, actualizarNov, comentarNov, historial, adjuntar, urlAdjunto, nombreDe, abierta,
  TIPO_TXT, TIPO_COL, ESTADO_TXT, PRIO_TXT, fechaHoraBog, horaBog, diaBog, hoyBog, TZ, type Nov, type TipoNov, type EstadoNov, type PrioNov, type Hist } from '../app/novedades';
import { perfil, puedeEditar } from '../app/auth';
import { informarUbicacion } from '../app/presence';
import { esc, ic, toast } from '../app/ui';
import { listaPersonal, enHabitacion, fotoDe, alCambiarPersonal, asignar, quitarAsignacion, dentroAhora, habitacionesDe, sinUbicar, iniciales, espPersona, ESP_PERSONA, type Persona } from '../app/personal';

type Periodo = 'todo' | 'dia' | 'semana' | 'mes';
export interface FiltroNov { tipos: Set<TipoNov>; estado: 'abiertas' | 'todas' | EstadoNov; esp: string; hab: string; resp: string; periodo: Periodo; fecha: string }
export const filtro: FiltroNov = { tipos: new Set(), estado: 'todas', esp: '', hab: '', resp: '', periodo: 'todo', fecha: hoyBog() };

let stage: Stage | null = null;
let ui: HTMLElement | null = null;
let pins: HTMLElement | null = null;
let activo = false;
let sel: string | null = null;
let creando: null | { paso: 'ubicar' | 'form'; pos: [number, number, number] | null; hab: string | null; cat: string | null } = null;
let raf = 0; let firma = '';
let quitarSub: (() => void) | null = null;
export type TabMovil = 'planta' | 'bitacora' | 'filtros';
export let tabMovil: TabMovil = 'planta';
let detModalAbierto = false;
const navegar = (h: string) => { if (location.hash !== h) history.replaceState(null, '', h); dispatchEvent(new CustomEvent('twin:ruta')); };

/* ---------------- filtros ---------------- */
function enPeriodo(iso: string): boolean {
  if (filtro.periodo === 'todo') return true;
  const d = diaBog(iso);
  if (filtro.periodo === 'dia') return d === filtro.fecha;
  const f = new Date(filtro.fecha + 'T12:00:00-05:00');
  if (filtro.periodo === 'mes') return d.slice(0, 7) === filtro.fecha.slice(0, 7);
  const dow = (f.getUTCDay() + 6) % 7; const ini = new Date(f.getTime() - dow * 864e5); const fin = new Date(ini.getTime() + 6 * 864e5);
  return d >= diaBog(ini) && d <= diaBog(fin);
}
export function filtradas(): Nov[] {
  return novedades().filter((n) =>
    (!filtro.tipos.size || filtro.tipos.has(n.tipo)) &&
    (filtro.estado === 'todas' || (filtro.estado === 'abiertas' ? abierta(n) : n.estado === filtro.estado)) &&
    (!filtro.esp || n.especialidad === filtro.esp) &&
    (!filtro.hab || n.habitacion === filtro.hab) &&
    (!filtro.resp || (n.responsable ?? '') === filtro.resp) &&
    enPeriodo(n.created_at));
}

/* ---------------- ciclo de vida ---------------- */
export function activarNovedades(s: Stage, host: HTMLElement, sub: string[]): void {
  stage = s; ui = host;
  if (!activo) {
    activo = true;
    const q1 = alCambiarNovedades(() => { if (activo) render(); });
    const q2 = alCambiarPersonal(() => { firmaGente = ''; if (activo) render(); });
    quitarSub = () => { q1(); q2(); };
    loop();
  }
  // subrutas: novedades/hab/216 · novedades/n/N-0001 · novedades/nueva/216
  if (sub[0] === 'hab' && sub[1]) { filtro.hab = sub[1]; margenFirma = ''; }
  if (sub[0] === 'n' && sub[1]) { const n = novedades().find((x) => x.codigo === sub[1]); if (n) { detModalAbierto = true; void seleccionar(n.id); } }
  if (sub[0] === 'nueva') { tabMovil = 'planta'; creando = { paso: 'ubicar', pos: null, hab: sub[1] ?? null, cat: null }; pedirPunto(); }
  informarUbicacion({ vista: 'Novedades · Piso 2', lugar: filtro.hab ? 'HAB-' + filtro.hab : '', elemento: '' });
  render();
}
export function desactivarNovedades(): void {
  activo = false; cancelAnimationFrame(raf); quitarSub?.(); quitarSub = null; stage?.setMargen(null); margenFirma = ''; ajustado = false;
  stage?.elegirPunto(null); creando = null; tabMovil = 'planta'; detModalAbierto = false;
  pins?.remove(); pins = null; gente?.remove(); gente = null; firmaGente = ''; personaSel = null;
}
export const novedadesActivo = () => activo;
/** clic en una habitación de la planta mientras el módulo está activo */
export function habitacionTocada(num: string | null): void {
  if (creando?.paso === 'ubicar') return;
  filtro.hab = num ?? ''; sel = null; margenFirma = '';
  navegar(num ? '#novedades/hab/' + num : '#novedades');
  informarUbicacion({ vista: 'Novedades · Piso 2', lugar: num ? 'HAB-' + num : '', elemento: '' });
  render();
}

/* ---------------- marcadores agrupados ---------------- */
/* ---------------- personas sobre la planta ---------------- */
let gente: HTMLElement | null = null; let firmaGente = ''; let personaSel: string | null = null;
const colorPersona = (p: Persona) => espPersona(p.especialidad).c;
const avatarStyle = (p: Persona) => { const f = fotoDe(p); return f ? `background-image:url('${f}')` : ''; };
const centroHab = (num: string): [number, number, number] | null => {
  const h = stage?.habitaciones.find((x) => x.numero === num); if (!h) return null;
  const n = h.contorno.length; return [h.contorno.reduce((a, q) => a + q[0], 0) / n, 3.1, h.contorno.reduce((a, q) => a + q[1], 0) / n];
};
function dibujarGente(): void {
  if (!stage || !ui) return;
  if (!gente || !gente.isConnected) { gente = document.createElement('div'); gente.className = 'nv-gente'; ui.parentElement?.insertBefore(gente, ui); gente.addEventListener('click', (ev) => { const t = ev.target as HTMLElement; const pod = t.closest<HTMLElement>('.nv-pod'); if (pod && !pod.classList.contains('abierto')) { habitacionTocada(pod.dataset.hab!); return; } const b = t.closest<HTMLElement>('[data-per]'); if (b) { personaSel = b.dataset.per!; sel = null; render(); } }); }
  const grupos = stage.habitaciones.map((h) => ({ num: h.numero, gente: enHabitacion(h.numero), c: centroHab(h.numero) })).filter((g) => g.gente.length && g.c);
  const f = grupos.map((g) => g.num + ':' + g.gente.map((x) => x.p.id + x.estado + (fotoDe(x.p) ? 1 : 0)).join(',')).join('|') + '#' + personaSel + '#' + filtro.hab;
  if (f !== firmaGente) {
    firmaGente = f;
    gente.innerHTML = grupos.map((g) => {
      const abierto = g.num === filtro.hab; const vis = abierto ? g.gente : g.gente.slice(0, 3); const resto = g.gente.length - vis.length;
      const dentro = g.gente.filter((x) => x.estado === 'dentro').length;
      return `<div class="nv-pod ${abierto ? 'abierto' : ''}" data-hab="${g.num}">${vis.map(({ p, estado }) => `<button class="nv-per ${estado} ${p.id === personaSel ? 'on' : ''}" data-per="${p.id}" style="--ring:${colorPersona(p)}" title="${esc(p.nombre)} · ${esc(espPersona(p.especialidad).n)} · ${estado === 'dentro' ? 'en la habitación (check-in hoy)' : 'asignado'}"><span class="av" style="${avatarStyle(p)}">${fotoDe(p) ? '' : esc(iniciales(p.nombre))}</span>${estado === 'dentro' ? '<span class="ok"></span>' : ''}<span class="lb">${espPersona(p.especialidad).corto}</span>${abierto ? `<span class="nm">${esc(p.nombre.split(' ')[0])}</span>` : ''}</button>`).join('')}${resto > 0 ? `<span class="nv-mas">+${resto}</span>` : ''}${!abierto && dentro ? `<span class="nv-podtx">${dentro} en obra</span>` : ''}</div>`;
    }).join('');
  }
  // cada grupo bajo el número de su habitación
  gente.querySelectorAll<HTMLElement>('.nv-pod').forEach((el) => {
    const pr = stage!.proyectarHab(el.dataset.hab!); if (!pr) return;
    el.style.display = pr.visible ? '' : 'none';
    el.style.transform = `translate(${pr.x}px, ${pr.y + 30}px) translateX(-50%)`;
  });
}
function caraHtml(p: Persona, estado: 'dentro' | 'asignado', extra = ''): string {
  return `<button class="nv-cara ${estado}" data-nv="persona" data-v="${p.id}" style="--ring:${colorPersona(p)}"><i style="${avatarStyle(p)}">${fotoDe(p) ? '' : esc(iniciales(p.nombre))}</i>${esc(p.nombre.split(' ').slice(0, 2).join(' '))}<small>${esc(espPersona(p.especialidad).n)}${estado === 'dentro' ? ' · en obra' : ''}${extra}</small></button>`;
}
function uiEquipo(): string {
  const todos = listaPersonal();
  if (!todos.length) return '';
  const ed = puedeEditar(perfil);
  if (filtro.hab) {
    const g = enHabitacion(filtro.hab);
    const libres = todos.filter((p) => !g.some((x) => x.p.id === p.id));
    return `<section class="nv-equipo"><span class="tw-lbl">Equipo · habitación ${esc(filtro.hab)}<em class="nv-st st-${g.some((x) => x.estado === 'dentro') ? 'resuelta' : 'cerrada'}">${g.filter((x) => x.estado === 'dentro').length} en obra</em></span>
      <div class="nv-caras">${g.length ? g.map(({ p, estado }) => caraHtml(p, estado)).join('') : '<small class="tw-muted">Nadie asignado ni con check-in hoy.</small>'}</div>
      ${ed ? `<select data-nvf="asignar" data-hab="${esc(filtro.hab)}"><option value="">+ Asignar persona a la ${esc(filtro.hab)}…</option>${libres.map((p) => `<option value="${p.id}">${esc(p.nombre)} · ${esc(p.area || 'sin área')}</option>`).join('')}</select>` : ''}</section>`;
  }
  const dentro = todos.filter((p) => dentroAhora(p.id)).length;
  const asig = todos.filter((p) => !dentroAhora(p.id) && habitacionesDe(p.id).length).length;
  const libres = sinUbicar();
  return `<section class="nv-equipo"><span class="tw-lbl">Equipo en obra hoy</span>
    <div class="nv-leyenda">${Object.values(ESP_PERSONA).filter((e) => todos.some((p) => espPersona(p.especialidad).n === e.n)).map((e) => `<span><i style="background:${e.c}"></i>${e.n}</span>`).join('')}</div>
    <div class="nv-leyenda"><span><i style="background:#1E9A62"></i>${dentro} con check-in</span><span><i style="background:#B8C0C8"></i>${asig} asignados</span><span><i style="background:#E5E8EC;border:1px solid #B8C0C8"></i>${libres.length} sin ubicar</span></div>
    ${libres.length ? `<div class="nv-caras">${libres.slice(0, 8).map((p) => caraHtml(p, 'asignado')).join('')}${libres.length > 8 ? `<small class="tw-muted">+${libres.length - 8} más</small>` : ''}</div>` : ''}
    <small class="tw-muted">Toca una habitación para ver su equipo${puedeEditar(perfil) ? ' y asignar personas' : ''}. El check-in se hace con el QR de cada habitación.</small></section>`;
}
function uiPersona(): string {
  const p = listaPersonal().find((x) => x.id === personaSel); if (!p) return '';
  const hab = dentroAhora(p.id); const asigs = habitacionesDe(p.id); const ed = puedeEditar(perfil);
  const habs = stage?.habitaciones.map((h) => h.numero) ?? [];
  return `<aside class="tw-card tw-panel nv-det">
    <div class="tw-phead"><div><span class="tw-over">Equipo de obra</span></div><button class="tw-ico sm" data-nv="cerrarPersona" aria-label="Cerrar">${ic('x')}</button></div>
    <div class="nv-perfil"><span class="foto" style="${avatarStyle(p)}">${fotoDe(p) ? '' : esc(iniciales(p.nombre))}</span><div><h3>${esc(p.nombre)}</h3><p class="tw-muted" style="margin:0">${esc(p.area || 'Área sin registrar en el listado')}</p></div></div>
    <dl class="tw-dl">
      <div><dt>Especialidad</dt><dd><span class="tw-chip"><i style="background:${colorPersona(p)}"></i>${esc(espPersona(p.especialidad).n)}</span></dd></div>
      <div><dt>Contratista</dt><dd>${esc(p.contratista || '—')}</dd></div>
      <div><dt>Ahora</dt><dd>${hab ? `<b style="color:#16774B">En la habitación ${esc(hab)}</b> (check-in de hoy)` : '<span class="tw-muted">Sin check-in hoy</span>'}</dd></div>
      <div><dt>Asignado a</dt><dd>${asigs.length ? asigs.map((h) => `Hab. ${esc(h)}${ed ? ` <button class="tw-btn ghost" style="padding:0 4px;font-size:11px" data-nv="quitarAsig" data-v="${p.id}|${esc(h)}">quitar</button>` : ''}`).join(' · ') : '—'}</dd></div>
    </dl>
    ${ed ? `<select class="nv-equipo" data-nvf="asignar" data-pid="${p.id}"><option value="">+ Asignar a una habitación…</option>${habs.filter((h) => !asigs.includes(h)).map((h) => `<option value="${h}">Habitación ${h}</option>`).join('')}</select>` : ''}
  </aside>`;
}

function loop(): void {
  if (!activo) return;
  raf = requestAnimationFrame(loop);
  if (!stage || !ui) return;
  if (!ajustado && stage.modo === 'planta') { ajustado = true; margenFirma = ''; ajustarMargen(); }
  dibujarGente();
  if (!pins || !pins.isConnected) { pins = document.createElement('div'); pins.className = 'nv-pins'; ui.parentElement?.insertBefore(pins, ui); pins.addEventListener('click', onPin); }
  const lista = filtradas().map((n) => ({ n, pos: n.pos || (n.habitacion ? centroHab(n.habitacion) : null) })).filter((x): x is { n: Nov; pos: [number, number, number] } => !!x.pos);
  const pts = lista.map(({ n, pos }) => ({ n, pos, p: stage!.proyectar(pos) })).filter((x) => x.p.visible);
  const R = 30; const grupos: { x: number; y: number; ns: Nov[]; pos: [number, number, number] }[] = [];
  for (const { n, pos, p } of pts) {
    const g = grupos.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < R);
    if (g) { g.ns.push(n); g.x = (g.x * (g.ns.length - 1) + p.x) / g.ns.length; g.y = (g.y * (g.ns.length - 1) + p.y) / g.ns.length; }
    else grupos.push({ x: p.x, y: p.y, ns: [n], pos });
  }
  const f = grupos.map((g) => g.ns.map((n) => n.id + n.estado + n.tipo).join(',')).join('|') + '#' + sel;
  if (f !== firma) {
    firma = f;
    pins.innerHTML = grupos.map((g) => {
      if (g.ns.length === 1) {
        const n = g.ns[0]; const res = !abierta(n);
        return `<button class="nv-pin ${res ? 'res' : ''} ${n.id === sel ? 'on' : ''}" data-id="${n.id}" style="--c:${TIPO_COL[n.tipo]}" title="${esc(n.codigo)} · ${esc(TIPO_TXT[n.tipo])} · ${esc(n.titulo)}"><i>${res ? ic('check', 3) : n.tipo === 'retraso' ? ic('clock', 2.4) : n.tipo === 'imprevisto' ? '!' : n.tipo === 'avance' ? ic('arrow', 2.4) : ''}</i></button>`;
      }
      const tipos = [...new Set(g.ns.map((n) => n.tipo))];
      return `<button class="nv-cluster" data-ids="${g.ns.map((n) => n.id).join(',')}" title="${g.ns.length} novedades"><b>${g.ns.length}</b><span>${tipos.map((t) => `<i style="background:${TIPO_COL[t]}"></i>`).join('')}</span></button>`;
    }).join('');
  }
  [...pins.children].forEach((el, i) => { const g = grupos[i]; if (g) (el as HTMLElement).style.transform = `translate(${g.x}px, ${g.y}px)`; });
}
function onPin(ev: Event): void {
  const b = (ev.target as HTMLElement).closest<HTMLElement>('.nv-pin,.nv-cluster'); if (!b) return;
  if (b.dataset.id) { void seleccionar(b.dataset.id); return; }
  const ids = (b.dataset.ids ?? '').split(',');
  const ns = novedades().map((n) => ({ n, pos: n.pos || (n.habitacion ? centroHab(n.habitacion) : null) })).filter((x) => ids.includes(x.n.id) && x.pos);
  if (!ns.length || !stage) return;
  const c: [number, number, number] = [0, 1, 2].map((k) => ns.reduce((a, x) => a + x.pos![k], 0) / ns.length) as [number, number, number];
  void stage.enfocarPunto(c, 6);
}

async function seleccionar(id: string | null): Promise<void> {
  sel = id; creando = null; stage?.elegirPunto(null);
  const n = id ? novedades().find((x) => x.id === id) : null;
  navegar(n ? '#novedades/n/' + n.codigo : filtro.hab ? '#novedades/hab/' + filtro.hab : '#novedades');
  informarUbicacion({ vista: 'Novedades · Piso 2', lugar: n?.habitacion ? 'HAB-' + n.habitacion : '', elemento: n ? n.codigo : '' });
  render();
  if (n && stage) {
    if (n.habitacion) stage.resaltarHabitacion(n.habitacion);
    const pos = n.pos || (n.habitacion ? centroHab(n.habitacion) : null);
    if (pos) await stage.enfocarPunto(pos, 4.5);
    void pintarDetalle(n);
  }
}

function pedirPunto(): void {
  stage?.elegirPunto((r) => {
    if (!creando) return;
    if (!r) { toast('No se encontró un punto del piso 2 ahí. Intenta de nuevo.'); pedirPunto(); return; }
    creando = { paso: 'form', pos: r.pos, hab: r.habitacion ?? creando.hab, cat: r.categoria };
    if (r.habitacion) stage?.resaltarHabitacion(r.habitacion);
    render();
  });
}

/* ---------------- interfaz ---------------- */
const ESPS = ESPECIALIDADES;
const espTxt = (id: string) => ESPS.find((e) => e.id === id)?.nombre ?? id;
const espCol = (id: string) => ESPS.find((e) => e.id === id)?.color ?? '#8f9daa';

export function render(): void {
  if (!ui || !activo) return;
  const todas = novedades(); const lista = filtradas();
  const habs = [...new Set(stage?.habitaciones.map((h) => h.numero) ?? [])];
  const resps = [...new Set(todas.map((n) => n.responsable).filter(Boolean))] as string[];
  const abiertas = todas.filter(abierta);
  const kRet = abiertas.filter((n) => n.tipo === 'retraso').length, kImp = abiertas.filter((n) => n.tipo === 'imprevisto').length;
  const kObra = listaPersonal().filter((p) => dentroAhora(p.id)).length;
  const kpi = (k: string, n: number, t: string, c: string, on: boolean) => `<button class="nv-kpi ${on ? 'on' : ''}" data-nv="kpi" data-v="${k}" style="--c:${c}"><b>${n}</b><small>${t}</small></button>`;
  const hayFiltro = filtro.tipos.size || filtro.estado !== 'todas' || filtro.esp || filtro.hab || filtro.resp || filtro.periodo !== 'todo';
  // bitácora agrupada por día (Bogotá)
  const porDia = new Map<string, Nov[]>(); lista.forEach((n) => { const d = diaBog(n.created_at); if (!porDia.has(d)) porDia.set(d, []); porDia.get(d)!.push(n); });
  const ayer = diaBog(Date.now() - 864e5);
  const tituloDia = (d: string) => d === hoyBog() ? 'Hoy' : d === ayer ? 'Ayer' : new Date(d + 'T12:00:00-05:00').toLocaleDateString('es-CO', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
  const tarjeta = (n: Nov) => `<button class="nv-c ${n.id === sel ? 'on' : ''}" data-nv="sel" data-v="${n.id}" style="--c:${TIPO_COL[n.tipo]}">
      <span class="nv-c-top"><em class="nv-c-tag">${esc(TIPO_TXT[n.tipo])}</em><span class="nv-c-cod">${esc(n.codigo)}</span><em class="nv-st st-${n.estado}">${ESTADO_TXT[n.estado]}</em></span>
      <b>${esc(n.titulo)}</b>
      <span class="nv-c-meta"><span>${ic('area', 1.6)}${n.habitacion ? 'Hab. ' + esc(n.habitacion) : 'Piso 2'}</span><span>${ic('layers', 1.6)}${esc(espTxt(n.especialidad))}</span><span>${horaBog(n.created_at)}</span>${n.adjuntos?.length ? `<span>${ic('camera', 1.6)}${n.adjuntos.length}</span>` : ''}</span>
    </button>`;
  const hostEl = ui.parentElement;
  const esMovil = (typeof window !== 'undefined' && window.innerWidth <= 768) || (hostEl ? hostEl.clientWidth <= 768 : false);
  ui.classList.toggle('es-movil', esMovil);

  if (esMovil) {
    const selNov = sel ? todas.find((x) => x.id === sel) : null;
    const mobNav = `
      <nav class="nv-mob-nav" role="tablist" aria-label="Secciones de novedades">
        <button class="nv-mob-tab ${tabMovil === 'planta' ? 'on' : ''}" data-nv="tabMovil" data-v="planta" role="tab" aria-selected="${tabMovil === 'planta'}">
          ${ic('area', 1.8)}<span>Planta 3D</span>
        </button>
        <button class="nv-mob-tab ${tabMovil === 'bitacora' ? 'on' : ''}" data-nv="tabMovil" data-v="bitacora" role="tab" aria-selected="${tabMovil === 'bitacora'}">
          ${ic('novedades', 1.8)}<span>Bitácora</span><b class="nv-mob-badge">${lista.length}</b>
        </button>
        <button class="nv-mob-tab ${tabMovil === 'filtros' ? 'on' : ''}" data-nv="tabMovil" data-v="filtros" role="tab" aria-selected="${tabMovil === 'filtros'}">
          ${ic('filter', 1.8)}<span>Filtros</span>${hayFiltro ? '<i class="nv-mob-dot"></i>' : ''}
        </button>
      </nav>`;

    const mobPlantaTop = `
      <div class="nv-mob-planta-top">
        <div class="nv-mob-tag">${ic('pin', 1.5)} <span>${filtro.hab ? 'Habitación ' + esc(filtro.hab) : 'Piso 2 · Todo el piso'}</span></div>
        ${filtro.hab ? `<button class="nv-mob-tag-btn" data-nv="encuadrar">Ver todo</button>` : `<button class="tw-ico sm" data-nv="encuadrar" title="Encuadrar">${ic('area')}</button>`}
      </div>`;

    const mobPlantaBar = `
      <div class="nv-mob-planta-bar">
        <button class="nv-mob-pill-btn" data-nv="tabMovil" data-v="bitacora">
          ${ic('novedades', 1.6)}
          <span><b>${lista.length}</b> novedades <small>(${abiertas.length} abiertas)</small></span>
          <i>${ic('arrowR', 1.4)}</i>
        </button>
        <button class="tw-btn pri nv-mob-fab" data-nv="nueva" ${perfil ? '' : 'disabled'}>
          ${ic('plus', 2)} Nueva
        </button>
      </div>`;

    const mobPreviewCard = selNov && !creando && !detModalAbierto ? `
      <div class="nv-mob-card" style="--c:${TIPO_COL[selNov.tipo]}">
        <div class="nv-mob-card-head">
          <span class="nv-c-tag">${esc(TIPO_TXT[selNov.tipo])}</span>
          <span class="nv-c-cod">${esc(selNov.codigo)}</span>
          <span class="nv-st st-${selNov.estado}">${ESTADO_TXT[selNov.estado]}</span>
          <button class="tw-ico sm" data-nv="cerrarDet" aria-label="Cerrar">${ic('x')}</button>
        </div>
        <b class="nv-mob-card-tit">${esc(selNov.titulo)}</b>
        <div class="nv-c-meta">
          <span>${ic('area', 1.4)} ${selNov.habitacion ? 'Hab. ' + esc(selNov.habitacion) : 'Piso 2'}</span>
          <span>${ic('layers', 1.4)} ${esc(espTxt(selNov.especialidad))}</span>
          ${selNov.adjuntos?.length ? `<span>${ic('camera', 1.4)} ${selNov.adjuntos.length} fotos</span>` : ''}
        </div>
        <div class="nv-mob-card-actions">
          <button class="tw-btn pri sm" data-nv="abrirDetModal">${ic('eye', 1.6)} Ver detalle completo y fotos</button>
          <button class="tw-btn ghost sm" data-nv="cerrarDet">Cerrar</button>
        </div>
      </div>` : '';

    let contenidoMovil = '';
    if (creando) {
      contenidoMovil = uiCrear();
    } else if (personaSel) {
      contenidoMovil = uiPersona();
    } else if (sel && detModalAbierto) {
      contenidoMovil = `<aside class="tw-card tw-panel nv-det nv-det-mob" id="nvDet"></aside>`;
    } else if (tabMovil === 'planta') {
      contenidoMovil = `${mobPlantaTop}${mobPreviewCard || mobPlantaBar}`;
    } else if (tabMovil === 'bitacora') {
      contenidoMovil = `
        <aside class="tw-card nv-listap nv-listap-mob">
          <div class="nv-lh">
            <div><span class="tw-over">${filtro.hab ? 'Habitación ' + esc(filtro.hab) : 'Piso 2 · Torre Suites'}</span><h3>Bitácora <small>(${lista.length} de ${todas.length})</small></h3></div>
            <button class="tw-btn pri sm" data-nv="nueva" ${perfil ? '' : 'disabled'}>${ic('plus', 2)} Nueva</button>
          </div>
          <div class="nv-kpis">${kpi('abiertas', abiertas.length, 'Abiertas', '#0E3064', filtro.estado === 'abiertas')}${kpi('retraso', kRet, 'Retrasos', TIPO_COL.retraso, filtro.tipos.has('retraso'))}${kpi('imprevisto', kImp, 'Imprevistos', TIPO_COL.imprevisto, filtro.tipos.has('imprevisto'))}${kpi('obra', kObra, 'En obra hoy', '#1E9A62', false)}</div>
          <div class="nv-list">${!lista.length ? `<div class="nv-vacio">${ic('pin', 1.6)}<b>${todas.length ? 'Nada con estos filtros' : 'Sin novedades todavía'}</b><small>${todas.length ? 'Cambia o limpia los filtros para ver más.' : 'Toca “Nueva”, marca el punto en la planta y describe lo que pasó.'}</small></div>` :
            [...porDia].map(([d, ns]) => `<div class="nv-dia"><span>${tituloDia(d)}</span><i>${ns.length}</i></div>${ns.map(tarjeta).join('')}`).join('')}</div>
        </aside>`;
    } else if (tabMovil === 'filtros') {
      contenidoMovil = `
        <aside class="tw-card nv-side nv-side-mob">
          <div class="nv-h">
            <div><span class="tw-over">Novedades · Piso 2</span><h2>Filtros y Equipo</h2></div>
            ${hayFiltro ? `<button class="nv-limpiar" data-nv="limpiar">Limpiar</button>` : ''}
          </div>
          <div class="nv-kpis">${kpi('abiertas', abiertas.length, 'Abiertas', '#0E3064', filtro.estado === 'abiertas')}${kpi('retraso', kRet, 'Retrasos', TIPO_COL.retraso, filtro.tipos.has('retraso'))}${kpi('imprevisto', kImp, 'Imprevistos', TIPO_COL.imprevisto, filtro.tipos.has('imprevisto'))}${kpi('obra', kObra, 'En obra hoy', '#1E9A62', false)}</div>
          <div class="nv-sec"><span class="tw-lbl">Tipo</span><div class="nv-chips">${(Object.keys(TIPO_TXT) as TipoNov[]).map((t) => `<button data-nv="tipo" data-v="${t}" aria-pressed="${filtro.tipos.has(t)}" style="--c:${TIPO_COL[t]}"><i></i>${TIPO_TXT[t]}</button>`).join('')}</div></div>
          <div class="nv-sec"><span class="tw-lbl">Filtrar novedades</span><div class="nv-filt">
            <select data-nvf="estado"><option value="todas">Todos los estados</option><option value="abiertas" ${filtro.estado === 'abiertas' ? 'selected' : ''}>Abiertas</option>${(Object.keys(ESTADO_TXT) as EstadoNov[]).map((e) => `<option value="${e}" ${filtro.estado === e ? 'selected' : ''}>${ESTADO_TXT[e]}</option>`).join('')}</select>
            <select data-nvf="esp"><option value="">Especialidad</option>${ESPS.map((e) => `<option value="${e.id}" ${filtro.esp === e.id ? 'selected' : ''}>${e.nombre}</option>`).join('')}</select>
            <select data-nvf="hab"><option value="">Habitación</option>${habs.map((h) => `<option value="${h}" ${filtro.hab === h ? 'selected' : ''}>${h}</option>`).join('')}</select>
            <select data-nvf="resp"><option value="">Responsable</option>${resps.map((r) => `<option ${filtro.resp === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>
          </div></div>
          ${uiEquipo()}
          <div class="nv-mob-filter-apply">
            <button class="tw-btn pri lg" data-nv="tabMovil" data-v="planta">${ic('area', 1.8)} Ver en Planta 3D</button>
            <button class="tw-btn lg" data-nv="tabMovil" data-v="bitacora">${ic('novedades', 1.8)} Ver Bitácora (${lista.length})</button>
          </div>
        </aside>`;
    }

    ui.innerHTML = `${mobNav}${contenidoMovil}`;
  } else {
    ui.innerHTML = `
    <aside class="tw-card nv-side">
      <div class="nv-h"><span class="tw-over">Novedades · Piso 2 · Torre Suites</span><h2>Bitácora de obra</h2></div>
      <div class="nv-kpis">${kpi('abiertas', abiertas.length, 'Abiertas', '#0E3064', filtro.estado === 'abiertas')}${kpi('retraso', kRet, 'Retrasos', TIPO_COL.retraso, filtro.tipos.has('retraso'))}${kpi('imprevisto', kImp, 'Imprevistos', TIPO_COL.imprevisto, filtro.tipos.has('imprevisto'))}${kpi('obra', kObra, 'En obra hoy', '#1E9A62', false)}</div>
      <div class="nv-sec"><span class="tw-lbl">Tipo</span><div class="nv-chips">${(Object.keys(TIPO_TXT) as TipoNov[]).map((t) => `<button data-nv="tipo" data-v="${t}" aria-pressed="${filtro.tipos.has(t)}" style="--c:${TIPO_COL[t]}"><i></i>${TIPO_TXT[t]}</button>`).join('')}</div></div>
      <div class="nv-sec"><span class="tw-lbl">Filtrar ${hayFiltro ? '<button class="nv-limpiar" data-nv="limpiar">Limpiar</button>' : ''}</span><div class="nv-filt">
        <select data-nvf="estado"><option value="todas">Todos los estados</option><option value="abiertas" ${filtro.estado === 'abiertas' ? 'selected' : ''}>Abiertas</option>${(Object.keys(ESTADO_TXT) as EstadoNov[]).map((e) => `<option value="${e}" ${filtro.estado === e ? 'selected' : ''}>${ESTADO_TXT[e]}</option>`).join('')}</select>
        <select data-nvf="esp"><option value="">Especialidad</option>${ESPS.map((e) => `<option value="${e.id}" ${filtro.esp === e.id ? 'selected' : ''}>${e.nombre}</option>`).join('')}</select>
        <select data-nvf="hab"><option value="">Habitación</option>${habs.map((h) => `<option value="${h}" ${filtro.hab === h ? 'selected' : ''}>${h}</option>`).join('')}</select>
        <select data-nvf="resp"><option value="">Responsable</option>${resps.map((r) => `<option ${filtro.resp === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>
      </div></div>
      ${uiEquipo()}
    </aside>
    <div class="nv-tools">
      <button class="tw-ico" data-nv="encuadrar" title="Ver todo el piso">${ic('area')}</button>
    </div>
    ${!personaSel && !creando && !sel ? `<aside class="tw-card nv-listap">
      <div class="nv-lh"><div><span class="tw-over">${filtro.hab ? 'Habitación ' + esc(filtro.hab) : 'Todo el piso'}</span><h3>${lista.length} ${lista.length === 1 ? 'novedad' : 'novedades'}${lista.length !== todas.length ? ` <small>de ${todas.length}</small>` : ''}</h3></div>
        <button class="tw-btn pri" data-nv="nueva" ${perfil ? '' : 'disabled'}>${ic('plus', 2)} Nueva</button></div>
      <div class="nv-list">${!lista.length ? `<div class="nv-vacio">${ic('pin', 1.6)}<b>${todas.length ? 'Nada con estos filtros' : 'Sin novedades todavía'}</b><small>${todas.length ? 'Cambia o limpia los filtros para ver más.' : 'Toca “Nueva”, marca el punto en la planta y describe lo que pasó.'}</small></div>` :
        [...porDia].map(([d, ns]) => `<div class="nv-dia"><span>${tituloDia(d)}</span><i>${ns.length}</i></div>${ns.map(tarjeta).join('')}`).join('')}</div>
    </aside>` : ''}
    ${personaSel ? uiPersona() : creando ? uiCrear() : `<aside class="tw-card tw-panel nv-det" id="nvDet" ${sel ? '' : 'hidden'}></aside>`}
    ${uiTimeline()}`;
  }
  if (sel && !creando) { const n = novedades().find((x) => x.id === sel); if (n) void pintarDetalle(n); }
  requestAnimationFrame(ajustarMargen);
}
/** la planta se encuadra en la zona que no tapan el panel, el detalle ni la línea de tiempo */
let margenFirma = ''; let ajustado = false;
function ajustarMargen(): void {
  if (!stage || !ui || !activo) return;
  const host = ui.parentElement!.getBoundingClientRect(); if (!host.width) return;
  const esMovil = (typeof window !== 'undefined' && window.innerWidth <= 768) || host.width <= 768;
  if (esMovil) {
    const m = { l: 12, r: 12, t: 72, b: 84 };
    const k = JSON.stringify(m);
    if (k !== margenFirma) {
      const primera = !margenFirma; margenFirma = k; stage.setMargen(m);
      if (stage.modo === 'planta') { if (filtro.hab) void stage.acercarHabitacion(filtro.hab); else stage.ajustarPlanta(!primera); }
    }
    return;
  }
  const r = (q: string) => { const e = ui!.querySelector<HTMLElement>(q); return e && !e.hidden && e.offsetParent ? e.getBoundingClientRect() : null; };
  const side = r('.nv-side'), tl = r('.nv-tl'), det = r('.nv-listap,.nv-det:not([hidden]),.nv-form-p,.nv-perfil-p');
  const m = { l: side ? side.right - host.left + 12 : 20, r: det ? host.right - det.left + 12 : 24, t: 90, b: tl ? host.bottom - tl.top + 12 : 20 };
  const k = JSON.stringify(m); if (k === margenFirma) return; const primera = !margenFirma; margenFirma = k; stage.setMargen(m);
  if (stage.modo === 'planta') { if (filtro.hab) void stage.acercarHabitacion(filtro.hab); else stage.ajustarPlanta(!primera); }
}
addEventListener('resize', () => {
  margenFirma = '';
  if (activo) render();
  requestAnimationFrame(ajustarMargen);
});


function uiTimeline(): string {
  // días visibles: según periodo/fecha; por defecto las últimas 2 semanas hasta hoy
  const base = new Date(filtro.fecha + 'T12:00:00-05:00').getTime();
  const n = filtro.periodo === 'mes' ? 31 : filtro.periodo === 'semana' ? 7 : 21;
  let ini = base - (n - 1) * 864e5;
  if (filtro.periodo === 'semana') { const dow = (new Date(base).getUTCDay() + 6) % 7; ini = base - dow * 864e5; }
  if (filtro.periodo === 'mes') { ini = new Date(filtro.fecha.slice(0, 7) + '-01T12:00:00-05:00').getTime(); }
  const dias: string[] = []; for (let t = ini, k = 0; k < n; t += 864e5, k++) { const d = diaBog(t); if (filtro.periodo === 'mes' && d.slice(0, 7) !== filtro.fecha.slice(0, 7)) break; dias.push(d); }
  const sinPeriodo = { ...filtro, periodo: 'todo' as Periodo };
  const lista = novedades().filter((x) => { const f = filtro; const keep = (!f.tipos.size || f.tipos.has(x.tipo)) && (f.estado === 'todas' || (f.estado === 'abiertas' ? abierta(x) : x.estado === f.estado)) && (!f.esp || x.especialidad === f.esp) && (!f.hab || x.habitacion === f.hab) && (!f.resp || (x.responsable ?? '') === f.resp); return keep; });
  void sinPeriodo;
  const por = new Map<string, Nov[]>(); lista.forEach((x) => { const d = diaBog(x.created_at); if (!por.has(d)) por.set(d, []); por.get(d)!.push(x); });
  const hoy = hoyBog();
  return `<section class="tw-card nv-tl" aria-label="Línea de tiempo">
    <div class="nv-tlhead"><span class="tw-over">Línea de tiempo</span>
      <div class="tw-seg">${(['dia', 'semana', 'mes', 'todo'] as Periodo[]).map((p) => `<button data-nv="periodo" data-v="${p}" aria-pressed="${filtro.periodo === p}">${{ dia: 'Día', semana: 'Semana', mes: 'Mes', todo: 'Todo' }[p]}</button>`).join('')}</div>
      <input type="date" data-nvf="fecha" value="${filtro.fecha}" max="${hoy}"></div>
    <div class="nv-days">${dias.slice().reverse().map((d) => { const xs = por.get(d) ?? []; const dt = new Date(d + 'T12:00:00-05:00');
      return `<button class="nv-day ${filtro.periodo === 'dia' && filtro.fecha === d ? 'on' : ''} ${d === hoy ? 'hoy' : ''} ${xs.length ? 'con' : ''}" data-nv="dia" data-v="${d}" title="${xs.map((x) => esc(TIPO_TXT[x.tipo] + ' · ' + x.titulo)).join('\n')}">
        <small>${dt.toLocaleDateString('es-CO', { timeZone: TZ, weekday: 'short' }).replace('.', '')}</small><b>${dt.toLocaleDateString('es-CO', { timeZone: TZ, day: 'numeric' })}</b>
        <span class="nv-dots">${xs.slice(0, 5).map((x) => `<i style="background:${TIPO_COL[x.tipo]}"></i>`).join('')}${xs.length > 5 ? `<em>+${xs.length - 5}</em>` : ''}</span></button>`; }).join('')}</div>
  </section>`;
}

function uiCrear(): string {
  const c = creando!;
  if (c.paso === 'ubicar') return `<div class="nv-pick">${ic('pin', 2)}<span><b>Toca el punto del piso 2 donde ocurre la novedad</b><small>Puedes rotar con “3D” o elegir solo la habitación.</small></span>
    <select data-nvf="habSolo"><option value="">Solo habitación…</option>${(stage?.habitaciones ?? []).map((h) => `<option value="${h.numero}" ${c.hab === h.numero ? 'selected' : ''}>${h.numero}</option>`).join('')}</select>
    <button class="tw-btn ghost" data-nv="cancelar">Cancelar</button></div>`;
  const ahora = new Date().toISOString();
  return `<aside class="tw-card tw-panel nv-form-p"><form class="tw-form nv-form" id="nvForm">
    <div class="tw-phead"><div><span class="tw-over">Nueva novedad · Piso 2</span><h3>${c.hab ? 'Habitación ' + esc(c.hab) : 'Piso 2'}</h3></div><button type="button" class="tw-ico sm" data-nv="cancelar" aria-label="Cancelar">${ic('x')}</button></div>
    <dl class="tw-dl">
      <div><dt>Ubicación BIM</dt><dd>La Fontana · Torre Suites · Piso 2${c.hab ? ' · Hab. ' + esc(c.hab) : ''}${c.cat ? `<br><small class="tw-muted">Categoría Revit tocada: ${esc(CAT_TXT[c.cat] ?? c.cat)} (sin ID de elemento)</small>` : ''}${c.pos ? `<br><small class="tw-muted">Punto x ${c.pos[0].toFixed(2)} · z ${c.pos[2].toFixed(2)} m</small>` : ''}</dd></div>
      <div><dt>Fecha y hora</dt><dd>${fechaHoraBog(ahora)} <small class="tw-muted">(se fija al guardar, America/Bogota)</small></dd></div>
      <div><dt>Registra</dt><dd>${esc(perfil?.nombre ?? '')}</dd></div>
    </dl>
    <button type="button" class="tw-btn ghost" data-nv="reubicar">${ic('pin', 1.8)} Cambiar ubicación</button>
    <label>Título<input name="titulo" required minlength="3" maxlength="160" placeholder="Ej.: Interferencia del desagüe con la viga"></label>
    <label>Descripción<textarea name="descripcion" placeholder="Qué pasa, dónde y qué se necesita"></textarea></label>
    <div class="nv-2"><label>Tipo<select name="tipo">${(Object.keys(TIPO_TXT) as TipoNov[]).map((t) => `<option value="${t}">${TIPO_TXT[t]}</option>`).join('')}</select></label>
      <label>Especialidad<select name="especialidad">${ESPS.map((e) => `<option value="${e.id}">${e.nombre}</option>`).join('')}</select></label></div>
    <div class="nv-2"><label>Prioridad<select name="prioridad">${(Object.keys(PRIO_TXT) as PrioNov[]).map((p) => `<option value="${p}" ${p === 'media' ? 'selected' : ''}>${PRIO_TXT[p]}</option>`).join('')}</select></label>
      <label>Estado<select name="estado">${(Object.keys(ESTADO_TXT) as EstadoNov[]).map((e) => `<option value="${e}">${ESTADO_TXT[e]}</option>`).join('')}</select></label></div>
    <div class="nv-2"><label>Responsable<input name="responsable" placeholder="Pendiente de asignación"></label>
      <label>Fecha prevista de solución<input type="date" name="fecha_prevista" min="${hoyBog()}"></label></div>
    <label>Fotografías y documentos<input type="file" name="adjuntos" multiple accept="image/*,application/pdf,.doc,.docx,.xlsx,.dwg"></label>
    <label>Comentario inicial<textarea name="comentario" placeholder="Opcional"></textarea></label>
    <button class="tw-btn pri lg">Registrar novedad</button>
  </form></aside>`;
}

async function pintarDetalle(n: Nov): Promise<void> {
  const box = ui?.querySelector<HTMLElement>('#nvDet'); if (!box) return;
  box.hidden = false;
  const ed = puedeEditar(perfil) || n.created_by === perfil?.id;
  const cuerpo = (h: Hist[] | null, urls: (string | null)[]) => `
    <div class="tw-phead"><div><span class="tw-over" style="color:${TIPO_COL[n.tipo]}">${esc(TIPO_TXT[n.tipo])} · ${esc(n.codigo)}</span><h3>${esc(n.titulo)}</h3></div><button class="tw-ico sm" data-nv="cerrarDet" aria-label="Cerrar">${ic('x')}</button></div>
    <div class="nv-det-bar-mob">
      <button type="button" class="tw-btn pri nv-btn-ver3d" data-nv="verEn3D" data-v="${n.id}">${ic('area', 1.8)} Ver y centrar en Planta 3D</button>
    </div>
    ${n.descripcion ? `<p>${esc(n.descripcion)}</p>` : ''}
    <div class="tw-chips"><span class="nv-st st-${n.estado}">${ESTADO_TXT[n.estado]}</span><span class="tw-chip"><i style="background:${espCol(n.especialidad)}"></i>${esc(espTxt(n.especialidad))}</span><span class="tw-chip">Prioridad ${PRIO_TXT[n.prioridad]}</span></div>
    <dl class="tw-dl">
      <div><dt>Ubicación</dt><dd>Hotel Estelar La Fontana · Torre Suites · ${esc(n.piso)}${n.habitacion ? ` · <a href="#fontana/piso-2/${esc(n.habitacion)}">Hab. ${esc(n.habitacion)}</a>` : ''}</dd></div>
      <div><dt>Elemento BIM</dt><dd>${n.element_id ? esc(n.element_id.startsWith('cat:') ? 'Categoría ' + (CAT_TXT[n.element_id.slice(4)] ?? n.element_id.slice(4)) + ' (sin ID)' : n.element_id) : '—'}</dd></div>
      <div><dt>Registrada</dt><dd>${fechaHoraBog(n.created_at)} · ${esc(nombreDe(n.created_by))}</dd></div>
      <div><dt>Responsable</dt><dd>${n.responsable ? esc(n.responsable) : '<span class="tw-muted">Pendiente de asignación</span>'}</dd></div>
      <div><dt>Solución prevista</dt><dd>${n.fecha_prevista ? esc(n.fecha_prevista) : '—'}</dd></div>
      <div><dt>Última modificación</dt><dd>${fechaHoraBog(n.updated_at)}${n.updated_by ? ' · ' + esc(nombreDe(n.updated_by)) : ''}</dd></div>
    </dl>
    <div class="tw-sec"><span class="tw-lbl">Fotografías y documentos (${n.adjuntos.length})</span>
      ${n.adjuntos.length ? `<div class="nv-adj">${n.adjuntos.map((a, i) => urls[i] ? (a.tipo.startsWith('image/') ? `<a href="${urls[i]}" target="_blank" rel="noopener"><img src="${urls[i]}" alt="${esc(a.nombre)}"></a>` : `<a class="tw-chip" href="${urls[i]}" target="_blank" rel="noopener">${ic('doc', 1.6)} ${esc(a.nombre)}</a>`) : `<span class="tw-chip">${esc(a.nombre)}</span>`).join('')}</div>` : '<p class="tw-muted">Sin adjuntos</p>'}
      ${perfil ? `<label class="tw-btn ghost nv-up">${ic('camera', 1.8)} Agregar fotos o documentos<input type="file" multiple hidden data-nvf="adjuntar" accept="image/*,application/pdf,.doc,.docx,.xlsx,.dwg"></label>` : ''}</div>
    ${ed ? `<form class="tw-form" id="nvEdit"><span class="tw-lbl">Actualizar (queda en el historial)</span>
      <div class="nv-2"><label>Estado<select name="estado">${(Object.keys(ESTADO_TXT) as EstadoNov[]).map((e) => `<option value="${e}" ${n.estado === e ? 'selected' : ''}>${ESTADO_TXT[e]}</option>`).join('')}</select></label>
      <label>Prioridad<select name="prioridad">${(Object.keys(PRIO_TXT) as PrioNov[]).map((p) => `<option value="${p}" ${n.prioridad === p ? 'selected' : ''}>${PRIO_TXT[p]}</option>`).join('')}</select></label></div>
      <div class="nv-2"><label>Responsable<input name="responsable" value="${esc(n.responsable ?? '')}" placeholder="Pendiente de asignación"></label>
      <label>Solución prevista<input type="date" name="fecha_prevista" value="${n.fecha_prevista ?? ''}"></label></div>
      <label>Tipo<select name="tipo">${(Object.keys(TIPO_TXT) as TipoNov[]).map((t) => `<option value="${t}" ${n.tipo === t ? 'selected' : ''}>${TIPO_TXT[t]}</option>`).join('')}</select></label>
      <button class="tw-btn pri">Guardar cambios</button></form>` : `<p class="tw-note">${ic('key', 1.6)} Solo quien la registró o los roles de gestión pueden cambiarla. Puedes comentar.</p>`}
    <form class="tw-form" id="nvCom"><span class="tw-lbl">Comentario</span><textarea name="txt" required placeholder="Escribe un comentario…"></textarea><button class="tw-btn">Comentar</button></form>
    <div class="tw-sec"><span class="tw-lbl">Historial</span>${h === null ? '<p class="tw-muted">Cargando…</p>' : `<ul class="tw-hist">${h.map(lineaHist).join('')}</ul>`}</div>`;
  box.innerHTML = cuerpo(null, []);
  const [h, urls] = await Promise.all([historial(n.id), Promise.all(n.adjuntos.map(urlAdjunto))]);
  if (sel !== n.id) return;
  box.innerHTML = cuerpo(h, urls);
}
const CAMPO: Record<string, string> = { titulo: 'Título', descripcion: 'Descripción', tipo: 'Tipo', especialidad: 'Especialidad', prioridad: 'Prioridad', estado: 'Estado', responsable: 'Responsable', fecha_prevista: 'Solución prevista', habitacion: 'Habitación', element_id: 'Elemento', pos: 'Ubicación' };
const valTxt = (k: string, v: unknown) => v == null || v === '' ? '—' : k === 'estado' ? ESTADO_TXT[v as EstadoNov] ?? String(v) : k === 'tipo' ? TIPO_TXT[v as TipoNov] ?? String(v) : k === 'prioridad' ? PRIO_TXT[v as PrioNov] ?? String(v) : k === 'especialidad' ? espTxt(String(v)) : k === 'pos' ? 'punto' : String(v);
function lineaHist(x: Hist): string {
  const quien = esc(nombreDe(x.user_id)); const t = fechaHoraBog(x.ts);
  if (x.tipo === 'creacion') return `<li class="t-estado"><b>${quien}</b> <span>registró la novedad</span><small>${t}</small></li>`;
  if (x.tipo === 'comentario') return `<li><b>${quien}</b> <span>${esc(x.comentario)}</span><small>${t} · comentario</small></li>`;
  if (x.tipo === 'adjunto') return `<li><b>${quien}</b> <span>agregó adjuntos</span><small>${t}</small></li>`;
  return `<li class="t-responsable"><b>${quien}</b> <span>${Object.entries(x.cambios ?? {}).map(([k, [a, b]]) => `${CAMPO[k] ?? k}: ${esc(valTxt(k, a))} → ${esc(valTxt(k, b))}`).join(' · ')}</span><small>${t} · cambio</small></li>`;
}

/* ---------------- eventos (los registra workspace sobre su contenedor) ---------------- */
export async function onClickNov(ev: Event): Promise<boolean> {
  const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-nv]'); if (!b || !activo) return false;
  const v = b.dataset.v ?? '';
  switch (b.dataset.nv) {
    case 'tabMovil':
      tabMovil = v as TabMovil;
      if (tabMovil === 'planta' && detModalAbierto) detModalAbierto = false;
      render();
      break;
    case 'abrirDetModal':
      detModalAbierto = true;
      render();
      break;
    case 'verEn3D': {
      tabMovil = 'planta';
      detModalAbierto = false;
      const n = novedades().find((x) => x.id === v);
      if (n && stage) {
        if (n.habitacion) stage.resaltarHabitacion(n.habitacion);
        if (n.pos) void stage.enfocarPunto(n.pos, 4.5);
      }
      toast('Ubicación centrada en la planta 3D');
      render();
      break;
    }
    case 'nueva':
      sel = null;
      detModalAbierto = false;
      tabMovil = 'planta';
      creando = { paso: 'ubicar', pos: null, hab: filtro.hab || null, cat: null };
      pedirPunto();
      render();
      break;
    case 'cancelar':
      creando = null;
      stage?.elegirPunto(null);
      render();
      break;
    case 'reubicar':
      if (creando) {
        creando.paso = 'ubicar';
        tabMovil = 'planta';
        pedirPunto();
        render();
      }
      break;
    case 'tipo': filtro.tipos.has(v as TipoNov) ? filtro.tipos.delete(v as TipoNov) : filtro.tipos.add(v as TipoNov); render(); break;
    case 'sel': {
      const nuevoSel = v === sel ? null : v;
      void seleccionar(nuevoSel);
      const hostEl = ui?.parentElement;
      const esMov = (typeof window !== 'undefined' && window.innerWidth <= 768) || (hostEl ? hostEl.clientWidth <= 768 : false);
      if (nuevoSel && esMov) {
        detModalAbierto = true;
      }
      break;
    }
    case 'cerrarDet':
      void seleccionar(null);
      detModalAbierto = false;
      render();
      break;
    case 'persona': personaSel = v; sel = null; render(); break;
    case 'cerrarPersona': personaSel = null; render(); break;
    case 'quitarAsig': { const [pid, hab] = v.split('|'); toast((await quitarAsignacion(pid, hab)) ?? 'Asignación retirada'); break; }
    case 'encuadrar': filtro.hab = ''; margenFirma = ''; navegar('#novedades'); render(); break;
    case 'kpi': if (v === 'abiertas') filtro.estado = filtro.estado === 'abiertas' ? 'todas' : 'abiertas'; else if (v === 'obra') { /* el equipo en obra se ve en la planta */ } else { const t = v as TipoNov; filtro.tipos.has(t) ? filtro.tipos.delete(t) : filtro.tipos.add(t); } render(); break;
    case 'limpiar': filtro.tipos.clear(); filtro.estado = 'todas'; filtro.esp = ''; filtro.resp = ''; filtro.periodo = 'todo'; filtro.fecha = hoyBog(); if (filtro.hab) { filtro.hab = ''; margenFirma = ''; navegar('#novedades'); } render(); break;
    case 'periodo': filtro.periodo = v as Periodo; render(); break;
    case 'dia': filtro.periodo = 'dia'; filtro.fecha = v; render(); break;
    default: return false;
  }
  return true;
}
export async function onChangeNov(ev: Event): Promise<boolean> {
  const t = ev.target as HTMLInputElement; const k = t.dataset.nvf; if (!k || !activo) return false;
  if (k === 'estado') filtro.estado = t.value as FiltroNov['estado'];
  else if (k === 'esp') filtro.esp = t.value;
  else if (k === 'hab') { filtro.hab = t.value; if (t.value) stage?.resaltarHabitacion(t.value); }
  else if (k === 'resp') filtro.resp = t.value;
  else if (k === 'asignar' && t.value) { const hab = t.dataset.hab || filtro.hab; const pid = t.dataset.pid || t.value; const h2 = t.dataset.pid ? t.value : hab; toast((await asignar(pid, h2)) ?? 'Persona asignada a la habitación ' + h2); return true; }
  else if (k === 'fecha') { if (!t.value) return true; filtro.fecha = t.value; if (filtro.periodo === 'todo') filtro.periodo = 'dia'; }
  else if (k === 'habSolo' && creando && t.value) { creando = { paso: 'form', pos: null, hab: t.value, cat: null }; stage?.elegirPunto(null); stage?.resaltarHabitacion(t.value); const c = stage?.centroHabitacion(t.value); if (c) creando.pos = [+c.x.toFixed(3), +(c.y).toFixed(3), +c.z.toFixed(3)]; }
  else if (k === 'adjuntar') {
    const n = novedades().find((x) => x.id === sel); if (!n || !t.files?.length) return true;
    toast('Subiendo adjuntos…'); const r = await adjuntar(n, [...t.files]); toast(r.error ?? 'Adjuntos agregados');
    const nn = novedades().find((x) => x.id === sel); if (nn) void pintarDetalle(nn); return true;
  } else return false;
  render(); return true;
}
export async function onSubmitNov(ev: Event): Promise<boolean> {
  const f = ev.target as HTMLFormElement; if (!activo || !['nvForm', 'nvEdit', 'nvCom'].includes(f.id)) return false;
  ev.preventDefault();
  const d = new FormData(f); const s = (k: string) => String(d.get(k) ?? '').trim();
  const btn = f.querySelector<HTMLButtonElement>('button:not([type=button])'); if (btn) btn.disabled = true;
  if (f.id === 'nvForm' && creando) {
    const archivos = (d.getAll('adjuntos') as File[]).filter((x) => x && x.size);
    const r = await crearNovedad({ titulo: s('titulo'), descripcion: s('descripcion'), tipo: s('tipo') as TipoNov, especialidad: s('especialidad'), prioridad: s('prioridad') as PrioNov,
      estado: s('estado') as EstadoNov, responsable: s('responsable') || null, fecha_prevista: s('fecha_prevista') || null, habitacion: creando.hab, element_id: creando.cat ? 'cat:' + creando.cat : null, pos: creando.pos }, archivos);
    if (r.error || !r.nov) { toast(r.error ?? 'No se pudo registrar'); if (btn) btn.disabled = false; return true; }
    if (s('comentario')) await comentarNov(r.nov.id, s('comentario'));
    toast(`Novedad ${r.nov.codigo} registrada · ${fechaHoraBog(r.nov.created_at)}`);
    creando = null; await seleccionar(r.nov.id);
  } else if (f.id === 'nvEdit' && sel) {
    const err = await actualizarNov(sel, { estado: s('estado') as EstadoNov, prioridad: s('prioridad') as PrioNov, responsable: s('responsable') || null, fecha_prevista: s('fecha_prevista') || null, tipo: s('tipo') as TipoNov });
    toast(err ?? 'Novedad actualizada · cambio registrado en el historial');
    const n = novedades().find((x) => x.id === sel); if (n) void pintarDetalle(n);
  } else if (f.id === 'nvCom' && sel) {
    const err = await comentarNov(sel, s('txt')); toast(err ?? 'Comentario agregado');
    const n = novedades().find((x) => x.id === sel); if (n) void pintarDetalle(n);
  }
  if (btn) btn.disabled = false;
  return true;
}

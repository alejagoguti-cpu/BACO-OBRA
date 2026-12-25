/* Importar: recibe los archivos, los lee en un hilo aparte y guarda lo que sale: pisos, redes, cuartos, láminas y 3D */
(function(){
'use strict';
const P=Plano,IMG=/^(png|jpe?g|webp|gif|bmp|svg|avif|heic|heif)$/,ext=f=>((String(f.name||'').match(/\.([a-z0-9]+)$/i)||[])[1]||'').toLowerCase(),pause=()=>new Promise(r=>setTimeout(r,0));
const nm=n=>String(n).replace(/\.\w+$/,''),n0=v=>Math.round(v).toLocaleString('es-CO');
/* mismo archivo en otra versión: HLF_v3, HLF rev B, HLF (2), HLF 2026-12-20 */
const same=n=>{let k=nm(n).toLowerCase(),o;do{o=k;k=k.replace(/[\s._-]*(\(\d+\)|v(er(si[oó]n)?)?[\s._-]*\d+|rev[\s._-]*[a-z0-9]{0,2}|\d{4}[-_.]?\d{2}[-_.]?\d{2}|final|nuev[oa]|copia|actualizad[oa])$/,'')}while(k!==o&&k);return k||nm(n).toLowerCase()};

/* ---------- Hilo de lectura ---------- */
const CODE=`let B='',api=null;onmessage=async e=>{const q=e.data;try{if(!B){B=q.base;importScripts(...['lib/geom.js','geo.js','redes.js','modelo.js',q.kind==='dxf'?'dxf.js':'lector.js'].map(x=>B+x));if(q.kind!=='dxf')importScripts(B+'lib/web-ifc-api-iife.js');await Lib.S.ready;Lib.S.useExperimentalFeatures=true}
self.onavance=(p,m)=>postMessage({p,m});let r;if(q.kind==='dxf')r=await Dxf.leer(q.file,q.opt);else{if(!api){api=new WebIFC.IfcAPI();await api.Init(p=>B+'lib/'+p,true);api.SetLogLevel(6)}r=await Lector.leer(q.file,WebIFC,api,q.opt)}postMessage({r})}catch(x){postMessage({e:String(x&&x.message||x)})}}`;
let wk=null,stop=null;
function read(file,kind,opt,step){return new Promise((ok,no)=>{const w=wk=new Worker(URL.createObjectURL(new Blob([CODE],{type:'text/javascript'})));const end=()=>{w.terminate();if(wk===w)wk=null;stop=null};stop=()=>{end();no({cancel:1})};
  w.onmessage=e=>{const d=e.data;if('p'in d)step(d.p,d.m);else if(d.r){end();ok(d.r)}else{end();no(Error(/memory|alloc|out of bounds|unreachable|abort/i.test(d.e)?big(file):d.e))}};w.onerror=e=>{end();no(Error(/memory/i.test(e.message)?big(file):'No se pudo leer el archivo. '+(e.message||'')))};w.postMessage({base:new URL('.',location.href).href,file,kind,opt})})}
const big=f=>`Este archivo es muy pesado para este equipo (${size(f.size)}). Ábrelo desde un computador, o en Revit exporta por partes: un piso o una especialidad a la vez.`;

/* ---------- Ventana ---------- */
let rows=[],open=false;
const dlg=(h,b,a)=>{$('imH').textContent=h;$('imB').innerHTML=b;$('imA').innerHTML=a;if(!$('dImp').open)$('dImp').showModal()};
const btn=(id,t,c)=>`<button type="button" id="${id}" class="${c||''}">${t}</button>`;
function show(m){const cur=rows.find(r=>r.s==='on'),p=cur?cur.p||0:0;dlg('Armando tus planos',`<div>${rows.map(r=>`<div class="fl1"><span>${esc(r.f.name)}</span><b class="mute" style="font-weight:500;white-space:nowrap">${r.s==='ok'?'Listo':r.s==='bad'?'No se pudo':r.s==='on'?Math.round(r.p||0)+'%':'En espera'}</b></div>`).join('')}</div><div class="meter"><i style="width:${p}%"></i></div><p class="mute" role="status">${esc(m||'Empezando…')}</p>`,btn('imX','Cancelar'));$('imX').onclick=()=>{off=true;if(stop)stop()}}
let off=false,busy=false,tm=0;
const step=(r,p,m)=>{r.p=p;const t=Date.now();if(t-tm<90&&p<100)return;tm=t;const i=$('imB').querySelector('.meter i'),s=$('imB').querySelector('[role=status]'),b=$('imB').querySelectorAll('.fl1 b')[rows.indexOf(r)];if(i)i.style.width=p+'%';if(s)s.textContent=m||'';if(b)b.textContent=Math.round(p)+'%'};
$('dImp').addEventListener('cancel',e=>{if(busy)e.preventDefault()});

/* Revit y AutoCAD guardan en formatos cerrados: se explica cómo sacar el archivo que sí se lee */
function help(k){const rvt=k!=='dwg';dlg(rvt?'Saca el modelo de Revit así':'Guarda el dibujo como DXF',rvt?`<p>El archivo .rvt es cerrado y solo Revit lo abre. Expórtalo a IFC, que lleva el modelo completo: muros, puertas, cuartos y redes.</p><ol class="steps"><li>En Revit, abre una vista 3D donde se vea todo lo que quieres traer.</li><li>Entra a <b>Archivo, Exportar, IFC</b>.</li><li>Elige <b>IFC2x3 Coordination View 2.0</b>. En “Modificar configuración”, pestaña “Contenido adicional”, marca <b>solo los elementos visibles en la vista</b> y <b>habitaciones en vistas 3D</b>.</li><li>Exporta y sube aquí el archivo .ifc.</li></ol><p class="mute">Si las redes están en otro archivo de Revit, haz lo mismo con ese y súbelos juntos. La app los une piso por piso.</p>`
  :`<p>El archivo .dwg es cerrado. En AutoCAD usa <b>Guardar como</b> y elige <b>DXF</b>. Luego súbelo aquí.</p>`,`<button type="button" data-x>Cerrar</button>`+btn('imF',rvt?'Elegir el archivo IFC':'Elegir el archivo DXF','go'));$('imF').onclick=()=>{$('dImp').close();$('plF').click()}}

/* ---------- Guardar ---------- */
const save=async(blob,type)=>{if(store){const a=await store.upload(blob,{type});return a.id}const id='local-'+uid();Planos.mem[id]=local[id]=URL.createObjectURL(blob);Planos.mem['a:'+id]=local[id];return id};
const why2=e=>e&&e.code==='quota_or_state'?'No queda espacio para guardar más archivos. Borra para siempre un proyecto viejo y vuelve a intentar.':e&&e.code==='too_large'?'Un piso de este modelo pesa más de lo que se puede guardar. En Revit, exporta menos cosas (sin mobiliario detallado).':e&&e.message||'No se pudo guardar. Revisa tu conexión.';

/* ¿Este archivo ya estaba? Por nombre o porque trae las mismas piezas de Revit */
async function twin(ctx,f,r){const F=ctx.files;for(const id in F)if(same(F[id].n)===same(f.name))return id;const ids=new Set();for(const l of r.levels)for(const e of l.els)ids.add(e);if(ids.size<20)return null;let best=null,b=.3;
  for(const id in F){let n=0,t=0;for(const d of ctx.docs.values())for(const ref of[d.bf===id?d.base:null,...(d.mep||[]).filter((_,i)=>(d.mf||[])[i]===id)])if(ref)try{const B=await Planos.getBase(ref);for(const e of B.els){t++;if(ids.has(e.i))n++}}catch(e){}if(t&&n/t>b){b=n/t;best=id}}return best}
const strip=(d,id,dead)=>{if(d.bf===id){dead.push(d.base);d.base=null;d.bf=null}const k=(d.mep||[]).map((_,i)=>i).filter(i=>(d.mf||[])[i]!==id||(dead.push(d.mep[i]),false));d.mep=k.map(i=>d.mep[i]);d.mf=k.map(i=>(d.mf||[])[i]||null)};

async function ifc(row,ctx,wait){const f=row.f,floors=[...ctx.docs].filter(([,d])=>!d.deleted).map(([id,d])=>({id,name:d.name,elev:d.y||0}));
  const r=await read(f,'ifc',{org:ctx.org,floors,box:ctx.box,wait},(p,m)=>step(row,p*.92,m));if(r.wait)return r;
  for(const l of r.levels){l.els=[];const j=JSON.parse(l.json);for(const e of j.els)l.els.push(e.i);l.j=j}
  const old=await twin(ctx,f,r),fid=old||uid();if(old)for(const d of ctx.docs.values())strip(d,old,ctx.dead);let k=0;
  for(const l of r.levels){step(row,92+7*k++/r.levels.length,'Guardando '+l.name);const id=await save(new Blob([l.json],{type:'application/json'}),'application/json'),ref='a:'+id;Planos.bases.set(ref,Promise.resolve(P.Base(l.j)));l.j=l.json=null;if(off)throw{cancel:1};
    const key=l.key||uid(),d=ctx.docs.get(key)||{name:l.name,els:{},fl:1,y:l.elev,h:l.h};d.fl=1;d.at=Date.now();delete d.deleted;delete d.id;if(r.walls&&!d.base){d.base=ref;d.bf=fid;d.h=l.h;if(!l.key)d.name=l.name}else{d.mep=[...(d.mep||[]),ref];d.mf=[...(d.mf||d.mep.slice(1).map(()=>null)),fid]}
    ctx.docs.set(key,d);ctx.hit.add(key);if(l.box)ctx.box=ctx.box?[Math.min(ctx.box[0],l.box[0]),Math.min(ctx.box[1],l.box[1]),Math.max(ctx.box[2],l.box[2]),Math.max(ctx.box[3],l.box[3])]:l.box;ctx.len+=l.len;await pause()}
  ctx.org=ctx.org||r.org;ctx.files[fid]={n:f.name,s:f.size,at:Date.now(),t:r.walls?'arq':'red'};if(old)ctx.notes.push(`${nm(f.name)} reemplazó a la versión anterior. Tus cambios se conservan.`);if(r.moved===2)ctx.notes.push(`${nm(f.name)} venía en otro sitio y lo centré sobre el edificio. Revisa que haya quedado bien.`);if(r.skipped)ctx.notes.push(`${n0(r.skipped)} de ${n0(r.n)} piezas de ${nm(f.name)} no se pudieron dibujar.`);return r}

/* al final: miniaturas, especialidades y cuartos de cada piso, y la portada del proyecto */
async function finish(ctx){const l=[...ctx.hit];let k=0,rooms=0;const lib=await fetch('data/lib.json').then(r=>r.json()).then(j=>P.Base(j)).catch(()=>null);
  for(const id of l){const d=ctx.docs.get(id);note(`Dibujando ${d.name}`,k++/l.length*70);await pause();if(!d.base&&!(d.mep||[]).length&&!Object.values(d.els||{}).some(Boolean)){d.deleted=true;continue}
    try{const b=await Planos.getAll(d),els={};for(const i in d.els||{})if(d.els[i])try{els[i]=JSON.parse(d.els[i])}catch(e){}const M=P.Modelo(b,els,lib),th=Planos.thumbOf(M);if(th)d.th=th;d.rd=Planos.has(M);const r=b.rooms.length?b.rooms:M.rooms().filter(r=>r.a>1.5).map(r=>[r.num,r.n,0,0,r.a]);d.q={n:r.length,a:Math.round(r.reduce((a,x)=>a+(+x[4]||0),0))};rooms+=r.length}catch(e){console.error(e)}}
  ctx.rooms=rooms;for(const id of new Set([...l,...ctx.docs.keys()])){const d=ctx.docs.get(id);if(ctx.hit.has(id)||JSON.stringify(d)!==ctx.was.get(id))await put('planos',id,d,ctx.pid)}
  note('Haciendo la portada en 3D',80);await pause();const F=[...ctx.docs.values()].filter(d=>!d.deleted&&d.fl);let cov=null;try{const b=await cover(F,lib);if(b)cov=await save(b,b.type)}catch(e){console.error(e)}
  const old=(obras[ctx.pid]||{}).cov;await setMeta({at:Date.now(),org:ctx.org||null,box:ctx.box||null,files:ctx.files,nf:F.length,...(cov?{cov}:{})},ctx.pid);if(store){const use=new Set([...ctx.docs.values()].flatMap(d=>[d.base,...(d.mep||[])]));for(const i of new Set([...ctx.dead.filter(r=>r&&/^a:/.test(r)&&!use.has(r)).map(r=>r.slice(2)),...(cov&&old&&!/^data\//.test(old)?[old]:[])]))store.delete(i).catch(()=>{})}}
const note=(m,p)=>{const i=$('imB').querySelector('.meter i'),s=$('imB').querySelector('[role=status]');if(i)i.style.width=p+'%';if(s)s.textContent=m};
/* maqueta blanca del edificio completo */
async function cover(F,lib){if(!F.length)return null;F=F.slice().sort((a,b)=>(a.y||0)-(b.y||0));const cv=document.createElement('canvas');cv.style.cssText='position:fixed;left:-3000px;top:0;width:960px;height:600px';document.body.append(cv);const V=Vista3D(cv,{});if(!V){cv.remove();return null}
  try{const B=[];for(const d of F)B.push(await Planos.getAll(d));const i=Math.max(0,F.findIndex(d=>(d.y||0)>=-100)),only=!B.some(b=>b&&b.els.some(e=>e.c==='muro')),lay={};if(only)for(const n of Planos.NET)lay['red:'+n[0]]=true;V.size();V.O.a=.62;V.O.b=1.08;V.load(P.Modelo(B[i],{},lib),lay);V.rest(B.map((b,k)=>({base:b,y:(F[k].y||0)-(F[i].y||0)})).filter((_,k)=>k!==i));if(only){V.show(lay)}V.fit();
    const c=V.shot(1200,750);return await new Promise(r=>c.toBlob(r,'image/webp',.86))}finally{V.kill();cv.remove()}}

/* ---------- Entrada ---------- */
const RANK=f=>/arq|arch|estruct|struct|modelo/i.test(f.name)?0:/red|elec|el[eé]c|hidr|sanit|mep|mec|plumb|\brci\b|incend|ilumin|gas/i.test(f.name)?2:1;
async function run(files){if(busy||!files.length)return;if(db&&!store){toast('Tu permiso en esta app no deja subir archivos. Pídele al dueño que te haga editor.');return}
  const cad=files.filter(f=>/^(rvt|rfa|rte|dwg)$/.test(ext(f))),odd=files.filter(f=>!/^(ifc|ifczip|dxf|pdf|rvt|rfa|rte|dwg)$/.test(ext(f))&&!IMG.test(ext(f))),L=files.filter(f=>!cad.includes(f)&&!odd.includes(f)).sort((a,b)=>RANK(a)-RANK(b)||b.size-a.size);
  if(!L.length){if(cad.length)help(ext(cad[0])==='dwg'?'dwg':'rvt');else toast('Ese tipo de archivo no se puede abrir. Sube IFC, DXF, PDF o una imagen.');return}
  busy=true;off=false;const pid=PID,ctx={pid,docs:new Map(Planos.floors().map(d=>{const{id,...x}=d;return[id,JSON.parse(JSON.stringify(x))]})),hit:new Set(),files:{...(meta().files||{})},org:meta().org||null,box:meta().box||null,len:0,notes:[],rooms:0,extra:[],dead:[],was:new Map()};for(const[id,d]of ctx.docs)ctx.was.set(id,JSON.stringify(d));
  if(!ctx.org&&ctx.docs.size)ctx.org={x:0,y:0,a:0,z0:0};rows=L.map(f=>({f,s:'',p:0}));show();
  try{const Q=rows.slice(),late=new Set();while(Q.length){const row=Q.shift(),x=ext(row.f);row.s='on';show('Abriendo '+row.f.name);
      try{if(/^ifc/.test(x)){const r=await ifc(row,ctx,!late.has(row)&&![...ctx.docs.values()].some(d=>d.base)&&Q.some(q=>/^ifc/.test(ext(q.f))));if(r.wait){late.add(row);row.s='';Q.push(row);continue}}else if(x==='dxf')await dxf(row,ctx);else await sheet(row,ctx,x);row.s='ok'}
      catch(e){if(e&&e.cancel||off)throw{cancel:1};row.s='bad';row.e=why2(e);console.error(e);if(e&&e.code==='quota_or_state')break}}
    if(ctx.hit.size){show('Dibujando los pisos');await finish(ctx)}busy=false;done(ctx,cad)}
  catch(e){busy=false;if(e&&e.cancel){$('dImp').close();toast('Cancelaste la subida.')}else{console.error(e);dlg('No se pudo terminar',`<p>${esc(why2(e))}</p>`,'<button type="button" class="go" data-x>Cerrar</button>')}}
  finally{busy=false;if(PID===pid)render()}}
function done(ctx,cad){const bad=rows.filter(r=>r.s==='bad'),F=[...ctx.docs.values()].filter(d=>!d.deleted),rd=new Set(F.flatMap(d=>d.rd||[])),es=Redes.ESP.filter(e=>rd.has(e.k)&&e.k!=='otras').map(e=>e.n),R=[];
  if(ctx.hit.size){R.push(['Pisos',F.length]);if(ctx.rooms)R.push(['Cuartos',n0(ctx.rooms)]);if(es.length)R.push(['Especialidades',es.join(', ')]);if(ctx.len>1)R.push(['Tubería y ductos',n0(ctx.len)+' m'])}for(const x of ctx.extra)R.push(x);
  const good=R.length>0,err=bad.map(r=>`<p class="err">${esc(r.f.name)}: ${esc(r.e)}</p>`).join('')+(cad.length?`<p>${cad.length===1?'El archivo':'Los archivos'} ${esc(cad.map(f=>f.name).join(', '))} ${cad.length===1?'es cerrado y se exporta':'son cerrados y se exportan'} primero. <button type="button" class="quiet" id="imR" style="padding:0;min-height:44px">Ver cómo</button></p>`:'');
  dlg(good?(bad.length?'Quedó listo en parte':'Todo listo'):'No se pudo abrir',`${good?`<div class="rl im">${R.map(([a,b])=>`<div><span>${a}</span><span>${esc(b)}</span></div>`).join('')}</div>`:''}${ctx.notes.map(n=>`<p class="mute">${esc(n)}</p>`).join('')}${err}`,`${good?(ctx.hit.size?btn('im3','Ver en 3D'):'')+btn('imV',ctx.go?'Abrir':'Ver los planos','go'):'<button type="button" class="go" data-x>Cerrar</button>'}`);
  if($('imV'))$('imV').onclick=()=>{$('dImp').close();location.hash=ctx.go||'planos'};if($('im3'))$('im3').onclick=()=>{$('dImp').close();location.hash=(Planos.brief().v3||'#planos').slice(1)};if($('imR'))$('imR').onclick=()=>help(ext(cad[0])==='dwg'?'dwg':'rvt')}
async function dxf(){throw Error('Todavía no se puede abrir este archivo.')}
async function sheet(){throw Error('Todavía no se puede abrir este archivo.')}
window.Importar={run,help,background(){},cover,same};
})();

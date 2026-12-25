/* Trazo de obra: proyectos, tareas, inventario, fotos e historial.
   Cada proyecto guarda lo suyo aparte: obras/<proyecto> y obras/<proyecto>/{acts,logs,inv,movs,planos} */
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const D=s=>Date.parse(s+'T00:00:00'),DAY=864e5;
const iso=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const nice=s=>isFinite(D(s))?new Date(D(s)).toLocaleDateString('es',{day:'numeric',month:'short',year:'numeric'}):'sin fecha';
const still=matchMedia('(prefers-reduced-motion: reduce)').matches,uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const EX=[['a01','Diseño arquitectónico','2026-06-01','2026-08-15',5,100],['a02','Licencia de construcción','2026-07-15','2026-09-15',3,100],['a03','Preliminares y excavación','2026-09-01','2026-10-10',7,100],['a04','Cimentación','2026-10-05','2026-11-25',14,100],['a05','Estructura, 5 pisos','2026-11-15','2027-03-20',27,20],['a06','Mampostería','2027-01-15','2027-04-30',10,0],['a07','Redes hidráulicas y eléctricas','2027-02-01','2027-05-30',14,0],['a08','Acabados y fachada','2027-04-01','2027-07-15',17,0],['a09','Entrega y recibo','2027-07-15','2027-07-30',3,0]]
.map(([id,name,start,end,weight,pct])=>({id,name,start,end,weight,pct}));
const EXLOG=[['2026-09-30',11,'Inicio de excavación sin novedades.'],['2026-10-31',22,'Fundida de zapatas, eje A al C.'],['2026-11-30',31,'Cimentación terminada. Arranca estructura.']].map(([date,total,note])=>({date,total,note,who:'Ejemplo'}));
/* etapa, inicio y fin como fracción de la obra, costo */
const TYP=[['Diseños y planos',0,.2,5],['Licencia de construcción',.1,.28,3],['Preliminares y excavación',.25,.35,7],['Cimentación',.32,.45,14],['Estructura',.42,.65,27],['Muros',.55,.74,10],['Redes de agua, luz y gas',.6,.82,14],['Acabados y fachada',.75,.97,17],['Entrega',.96,1,3]];
const CHECKS=['Estudio de suelos','Levantamiento topográfico','Diseños coordinados (arquitectura, estructura, redes)','Presupuesto aprobado','Licencia de construcción','Plan de seguridad en obra'];

/* ---------- Proyectos ---------- */
const KINDS=['acts','logs','inv','movs','planos'],empty=()=>({acts:{},logs:{},inv:{},movs:{},planos:{}});
/* vienen con la app: el hotel, con su modelo real, y un ejemplo con tareas y materiales inventados */
const BUILT={hotel:{name:'Hotel La Fotona',cov:'data/hotel.webp',nf:7},ejemplo:{name:'Edificio Alameda',ex:1}};
const BOX={},box=id=>BOX[id]||(BOX[id]=empty());
let obras={},known=false,PID=null,saved=empty(),db=null,store=null,ready=false,subs=[];
const prj=id=>{const a=BUILT[id],b=obras[id];return a||b?{...a,...b,id}:null},meta=()=>prj(PID)||{},own=()=>PID!=='ejemplo';
function enter(id){if(PID===id)return;subs.forEach(u=>u());subs=[];PID=id;saved=box(id);ready=known&&!db||!!saved.ok;shown=0;try{localStorage.setItem('proyecto',id)}catch(e){}if(db)listen(id);render()}
function acts(){const m={};if(!own())EX.forEach(a=>m[a.id]=a);for(const k in saved.acts)m[k]={...m[k],...saved.acts[k],id:k};return Object.values(m).filter(a=>!a.deleted).sort((a,b)=>String(a.start).localeCompare(b.start))}
function logs(){return[...(own()?[]:EXLOG),...Object.entries(saved.logs).map(([id,l])=>({...l,id})).filter(l=>!l.deleted)].sort((a,b)=>String(b.date).localeCompare(a.date)||(b.at||0)-(a.at||0))}
const EXINV=[['m1','Cemento gris','bultos',140,50],['m2','Varilla de acero 1/2"','unidades',60,80],['m3','Arena de río','m³',12,5],['m4','Ladrillo estructural','unidades',3200,1000],['m5','Tubería PVC 4"','unidades',0,10]].map(([id,name,unit,base,min])=>({id,name,unit,base,min}));
const EXMOV=[{item:'m1',qty:-60,date:'2026-12-22',note:'Placa del piso 2'},{item:'m2',qty:-40,date:'2026-12-21',note:'Columnas del piso 2'},{item:'m1',qty:40,date:'2026-12-18',note:'Llegó pedido'}];
function movs(){return[...(own()?[]:EXMOV),...Object.values(saved.movs).filter(m=>!m.deleted)].sort((a,b)=>String(b.date).localeCompare(a.date)||(b.at||0)-(a.at||0))}
/* Lo que queda = cantidad inicial + entradas - salidas */
function mats(){const m={};if(!own())EXINV.forEach(a=>m[a.id]=a);for(const k in saved.inv)m[k]={...m[k],...saved.inv[k],id:k};const mv=movs();
  return Object.values(m).filter(a=>!a.deleted).map(a=>({...a,left:Math.round((mv.reduce((s,x)=>x.item===a.id?s+(+x.qty||0):s,+a.base||0))*1000)/1000})).sort((a,b)=>lvl(b)-lvl(a)||String(a.name).localeCompare(b.name))}
const lvl=a=>a.left<=0?2:a.left<=(+a.min||0)?1:0,num=v=>(+v).toLocaleString('es',{maximumFractionDigits:3});
const pc=a=>Math.max(0,Math.min(100,+a.pct||0));
const planned=(a,t)=>{const s=D(a.start),e=D(a.end)+DAY;return e>s?Math.max(0,Math.min(100,(t-s)/(e-s)*100)):0};
const total=(l,f)=>{const w=l.reduce((s,a)=>s+(+a.weight||0),0);return w?l.reduce((s,a)=>s+(+a.weight||0)*f(a),0)/w:0};
const real=()=>total(acts(),pc),R0=v=>Math.round(v);
const late=a=>pc(a)<100&&planned(a,Date.now())-pc(a)>10;
const state=a=>pc(a)>=100?['ok','Terminada']:late(a)?['bad','Atrasada']:D(a.start)>Date.now()?['','Por empezar']:['','En curso'];

const say=m=>{$('status').textContent=m;$('status').hidden=!m};
/* una escritura a la vez por documento */
const where=(kind,id,pid)=>'obras/'+(pid||PID)+(kind==='meta'?'':'/'+kind+'/'+id),turn={};
function write(p,fn){const r=(turn[p]||Promise.resolve()).catch(()=>{}).then(fn);turn[p]=r;return r}
async function put(kind,id,data,pid){pid=pid||PID;data=JSON.parse(JSON.stringify(data));
  if(kind==='meta')obras[pid]=data;else box(pid)[kind][id]=data;
  render();if(kind==='acts')tally(pid);if(!db)return false;
  try{const p=where(kind,id,pid);await write(p,()=>db.doc(p).set(data));return true}
  catch(e){say(e&&e.code==='quota_exceeded'?'No queda espacio para guardar. Borra proyectos viejos para siempre y vuelve a intentar.':'No se pudo guardar. Revisa tu conexión o tus permisos e intenta de nuevo.');return false}
}
const setMeta=(x,pid)=>{pid=pid||PID;return put('meta',null,{...obras[pid],...x},pid)};
/* el avance también se ve en la lista de proyectos */
let tl=0;function tally(pid){clearTimeout(tl);tl=setTimeout(()=>{if(PID!==pid)return;const p=R0(real());if((meta().pct??-1)!==p)setMeta({pct:p})},500)}
const fill=(id,h)=>{const e=$(id);if(e.dataset.h!==h){e.dataset.h=h;e.innerHTML=h}};
let tt;
function toast(msg,undo){const t=$('toast');t.innerHTML='<span></span>';t.firstChild.textContent=msg;if(undo){const b=document.createElement('button');b.textContent='Deshacer';b.onclick=()=>{t.hidden=true;undo()};t.append(b)}t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,7000)}
const can=()=>ready||(toast('Espera un momento, estamos cargando tus datos.'),false);

const meter=(p,q)=>`<i style="width:${p}%"></i>${q>0&&q<100?`<u style="left:${q}%" title="Donde debería ir hoy"></u>`:''}`;
function row(a,edit){
  const[c,t]=state(a),q=R0(planned(a,Date.now())),p=R0(pc(a));
  const txt=p>=100?`Terminó. Estaba prevista para el ${nice(a.end)}`:D(a.start)>Date.now()?`Empieza el ${nice(a.start)}`:`Va en ${p}%. Hoy debería ir en ${q}%.`;
  return `<div class="row"><div><h3>${esc(a.name)}<span class="chip ${c}">${t}</span></h3><div class="meter">${meter(p,q)}</div><p class="mute">${edit?`${p}% hecho, del ${nice(a.start)} al ${nice(a.end)}`:txt}</p></div><button data-${edit?'edit':'up'}="${esc(a.id)}" aria-label="${edit?'Editar':'Actualizar'} ${esc(a.name)}" ${edit||t==='Por empezar'?'':'class="go"'}>${edit?'Editar':'Actualizar'}</button></div>`;
}
function render(){
  projects();if(!PID)return;const m=meta(),pl=window.Planos?Planos.brief():null;
  $('brT').innerHTML=here()==='proyectos'?'Trazo de obra':`<small>‹ Tus proyectos</small>${esc(m.name||'')}`;
  const l=acts(),r=real(),q=total(l,a=>planned(a,Date.now())),d=R0(q)-R0(r);
  const none=!l.length;$('pname').textContent=m.name||'';$('big').hidden=$('meter').hidden=$('nowT').hidden=none;$('mkT').hidden=!none||!ready;
  $('cov').hidden=!m.cov;$('tower').hidden=!!m.cov;if(m.cov){const u=src(m.cov);if($('covI').getAttribute('src')!==u)$('covI').src=u;$('cov').href=pl&&pl.v3||'#planos'}
  $('plC').hidden=!pl||!pl.n;$('plC0').hidden=!pl||!!pl.n||!ready;if(pl&&pl.n){$('plCi').hidden=!pl.th;if(pl.th&&$('plCi').getAttribute('src')!==pl.th)$('plCi').src=pl.th;$('plCt').textContent=pl.t}
  $('big').textContent=R0(r)+'%';$('meter').innerHTML=meter(r,q);goal=r;
  $('lead').textContent=none?(ready?'Todavía no tiene plan de tareas. Créalo para saber qué toca cada semana.':'Cargando…'):r>=100?'La obra está terminada.':d>0?`La obra va un poco atrasada: hoy debería ir en ${R0(q)}%.`.replace('un poco ',d>8?'':'un poco '):'La obra va a tiempo.';
  const open=l.filter(a=>pc(a)<100),on=open.filter(a=>D(a.start)<=Date.now()).sort((a,b)=>late(b)-late(a)),next=open.filter(a=>D(a.start)>Date.now());
  $('now').innerHTML=[...on,...next.slice(0,on.length?1:2)].map(a=>row(a)).join('')||'<p class="mute" style="padding:12px 0">No hay actividades pendientes. Puedes agregar más en Tareas.</p>';
  $('plan').innerHTML=l.map(a=>row(a,1)).join('')||'<p class="mute" style="padding:12px 0">Todavía no hay actividades. Toca “Agregar actividad”.</p>';
  const ck=i=>m.checks?.[i]??(!own()&&i<5),n=CHECKS.filter((_,i)=>ck(i)).length;
  $('cksum').textContent=`Requisitos antes de construir: ${n} de ${CHECKS.length} listos`;
  $('checks').innerHTML=CHECKS.map((c,i)=>`<label class="check"><input type="checkbox" id="chk${i}" data-c="${i}" ${ck(i)?'checked':''}>${c}</label>`).join('');
  $('logs').innerHTML=logs().map(x=>`<div class="log"><p class="mute">${esc(nice(x.date))}${x.who?', '+esc(x.who):''}</p><h3>${x.activity?`${esc(x.activity)}: ${+x.pct||0}%`:x.photos?.length?'Fotos de la obra':`Obra total: ${R0(+x.total||0)}%`}</h3>${x.note?`<p>${esc(x.note)}</p>`:''}${x.photos?.length?`<div class="pics">${x.photos.map(p=>thumb(x,p)).join('')}</div>`:''}</div>`).join('')||'<p class="mute" style="padding:12px 0">Aquí aparecerá cada avance que guardes.</p>';
  inventory();gallery();dates(l);curve(l);if(window.Planos)Planos.sync();
}
function span(l){const s=Math.min(...l.map(a=>D(a.start)).filter(isFinite)),e=Math.max(...l.map(a=>D(a.end)+DAY).filter(isFinite));return l.length&&e>s?[s,e]:null}
const mon=t=>new Date(t).toLocaleDateString('es',{month:'short',year:'numeric'});
function dates(l){
  const sp=span(l);if(!sp){$('gantt').innerHTML='<p class="mute">Agrega actividades para ver las fechas.</p>';return}
  const[s,e]=sp,P=t=>(t-s)/(e-s)*100,n=P(Date.now());
  $('gantt').innerHTML=`<p class="leg" style="margin-top:12px"><span><i style="background:var(--blue)"></i>Hecho</span><span><i style="background:#b9ccff"></i>Por hacer</span><span><i style="background:var(--red)"></i>Atrasada</span><span><i style="background:var(--ink);width:3px"></i>Hoy</span></p><div class="months"><span>${mon(s)}</span><span>${mon(e-DAY)}</span></div>`+
  l.map(a=>`<div class="g ${late(a)?'late':''}"><span>${esc(a.name)} <span class="mute" style="font-size:14px">${nice(a.start)} a ${nice(a.end)}</span></span><div><b style="left:${P(D(a.start))||0}%;width:${Math.max(1.5,P(D(a.end)+DAY)-P(D(a.start)))||1.5}%"><i style="width:${pc(a)}%"></i></b>${n>=0&&n<=100?`<u style="left:${n}%"></u>`:''}</div></div>`).join('');
}
function curve(l){
  const sp=span(l);if(!sp){$('curve').innerHTML='<p class="mute">Agrega actividades en Tareas para ver la gráfica.</p>';return}
  const[s,e]=sp,W=Math.max(270,Math.min(980,$('curve').clientWidth||600)),H=250,X=t=>40+(t-s)/(e-s)*(W-54),Y=v=>H-26-v/100*(H-40),now=Math.min(e,Math.max(s,Date.now()));
  const pl=Array.from({length:41},(_,i)=>{const t=s+(e-s)*i/40;return X(t)+','+Y(total(l,a=>planned(a,t)))}).join(' ');
  const re=[[s,0],...logs().slice().reverse().filter(x=>D(x.date)>=s&&D(x.date)<now-DAY).map(x=>[D(x.date),+x.total||0]),[now,real()]].map(([t,v])=>X(t)+','+Y(v)).join(' ');
  $('curve').innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block" font-size="13" fill="#596173" role="img" aria-label="Avance hecho comparado con el plan">${[0,50,100].map(v=>`<line x1="40" x2="${W-14}" y1="${Y(v)}" y2="${Y(v)}" stroke="#dce1eb"/><text x="0" y="${Y(v)+4}">${v}%</text>`).join('')}
  <polyline points="${pl}" fill="none" stroke="#0c0e14" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round"/><polyline points="${re}" fill="none" stroke="#1d4dff" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(now)}" cy="${Y(real())}" r="8" fill="#1d4dff" stroke="#fff" stroke-width="3"/>
  <text x="40" y="${H-4}">${mon(s)}</text><text x="${W-14}" y="${H-4}" text-anchor="end">${mon(e-DAY)}</text></svg><p class="leg" style="margin-top:8px"><span><i style="background:var(--blue)"></i>Lo que va hecho</span><span><i style="background:var(--ink)"></i>Lo planeado</span></p>`;
}

/* Inventario */
function inventory(){
  const l=mats(),bad=l.filter(lvl),nm=Object.fromEntries(l.map(a=>[a.id,a]));
  $('low').hidden=!bad.length;$('lowT').innerHTML=bad.length?`<b>${bad.length===1?'Falta comprar 1 material':`Falta comprar ${bad.length} materiales`}:</b> ${esc(bad.slice(0,3).map(a=>a.name).join(', '))}${bad.length>3?' y otros':''}`:'';
  $('invS').textContent=!l.length?'':bad.length?`${l.length} materiales. ${bad.length===1?'1 necesita':bad.length+' necesitan'} compra.`:`${l.length===1?'1 material':l.length+' materiales'}. Hay suficiente de todo.`;
  $('mats').innerHTML=l.map(a=>{const v=lvl(a);return `<div class="mat"><div><button class="name" data-mat="${esc(a.id)}" aria-label="Editar ${esc(a.name)}">${esc(a.name)}</button>${v?`<span class="chip ${v===2?'bad':'low'}">${v===2?'Agotado':'Por acabarse'}</span>`:''}</div><div class="q"><b>${num(a.left)}</b> ${esc(a.unit)}</div><div class="two"><button data-in="${esc(a.id)}" aria-label="Entró ${esc(a.name)}">Entró</button><button data-out="${esc(a.id)}" aria-label="Salió ${esc(a.name)}" ${a.left>0?'':'disabled style="opacity:.45"'}>Salió</button></div></div>`}).join('')||'<p class="mute" style="padding:12px 0">Todavía no hay materiales. Toca “Agregar material” para empezar.</p>';
  $('movs').innerHTML=movs().filter(x=>nm[x.item]).slice(0,60).map(x=>`<div class="log"><p class="mute">${esc(nice(x.date))}</p><h3>${x.qty>0?'Entraron':'Salieron'} ${num(Math.abs(x.qty))} ${esc(nm[x.item].unit)} de ${esc(nm[x.item].name)}</h3>${x.note?`<p>${esc(x.note)}</p>`:''}</div>`).join('')||'<p class="mute" style="padding:12px 0">Aquí aparecerá lo que entre y salga.</p>';
}
let mat=null,mSure=false,dir=1;
function openMat(id){if(!can())return;mat=mats().find(a=>a.id===id)||null;mSure=false;$('mtD').hidden=!mat;$('mtD').textContent='Quitar';$('mtH').textContent=mat?'Editar material':'Nuevo material';
  $('mtN').value=mat?.name||'';$('mtU').value=mat?.unit||'';$('mtL').value=mat?.min??'';$('mtQ').value=mat?.left??'';$('dMat').showModal()}
$('addM').onclick=()=>openMat();
const bare=({left,...a})=>a;
$('fMat').onsubmit=async e=>{e.preventDefault();$('dMat').close();const q=+$('mtQ').value||0,name=$('mtN').value.trim(),o=mat?bare(mat):{base:q},id=mat?.id||uid();
  const jobs=[put('inv',id,{...o,name,unit:$('mtU').value.trim(),min:+$('mtL').value||0})];
  if(mat&&q!==mat.left)jobs.push(put('movs',uid(),{item:id,qty:q-mat.left,date:iso(Date.now()),at:Date.now(),note:'Corrección de inventario'}));
  if((await Promise.all(jobs)).every(Boolean)||!db)toast(`${name}: cambios listos.`)};
$('mtD').onclick=()=>{if(!mSure){mSure=true;$('mtD').textContent='Toca otra vez para quitar';return}const o=bare(mat);$('dMat').close();put('inv',o.id,{...o,deleted:true});toast(`Quitaste ${o.name}.`,()=>put('inv',o.id,{...o,deleted:false}))};
function openMov(id,d){if(!can())return;mat=mats().find(a=>a.id===id);if(!mat)return;dir=d;$('mvH').textContent=mat.name;$('mvS').textContent=`Hoy hay ${num(mat.left)} ${mat.unit}.`;$('mvL').textContent=`¿Cuánto ${d>0?'entró':'salió'}? (${mat.unit})`;$('mvT').placeholder=d>0?'Ejemplo: llegó pedido del proveedor':'Ejemplo: placa del piso 3';$('mvB').textContent=d>0?'Guardar entrada':'Guardar salida';$('mvQ').value=$('mvT').value='';$('mvX').textContent='';$('dMov').showModal()}
$('fMov').onsubmit=async e=>{e.preventDefault();const q=+$('mvQ').value,m=mats().find(a=>a.id===mat.id);if(!m)return;
  if(!(q>0)){$('mvX').textContent='Escribe una cantidad mayor que cero.';return}
  if(dir<0&&q>m.left){$('mvX').textContent=`Solo hay ${num(m.left)} ${m.unit}. Revisa la cantidad.`;return}
  $('dMov').close();const id=uid(),x={item:m.id,qty:dir*q,date:iso(Date.now()),at:Date.now(),note:$('mvT').value.trim()};
  if(await put('movs',id,x)||!db)toast(`${m.name}: quedan ${num(m.left+dir*q)} ${m.unit}.`+(db?'':' Aquí no se guarda.'),()=>put('movs',id,{...x,deleted:true}))};

/* Fotos: se reducen en el dispositivo, se suben, y el registro guarda su id */
const local={},src=p=>/^data\//.test(p)?p:local[p]||'/_blob/'+encodeURIComponent(p);
const thumb=(x,p,cap)=>`<button type="button" data-log="${esc(x.id)}" data-pic="${esc(p)}" aria-label="Ver foto de ${esc(x.activity||'la obra')}, ${nice(x.date)}"><img src="${esc(src(p))}" alt="" loading="lazy">${cap?`<span>${esc(x.activity||'Obra')}<br>${nice(x.date)}</span>`:''}</button>`;
function gallery(){const all=logs().flatMap(x=>(x.photos||[]).map(p=>[x,p]));
  const h=all.length?`<div class="pics">${all.slice(0,8).map(([x,p])=>thumb(x,p,1)).join('')}</div>${all.length>8?'<p style="margin-top:14px"><a href="#bitacora">Ver todas en Historial</a></p>':''}`:'<p class="mute" style="margin-top:8px">Todavía no hay fotos. Sube la primera desde tu celular o computador.</p>';
  if($('gal').dataset.h!==h){$('gal').dataset.h=h;$('gal').innerHTML=h}
  $('addP').hidden=$('upB').hidden=ready&&!!db&&!store}
async function shrink(f){
  const u=URL.createObjectURL(f);
  try{const i=new Image();i.src=u;await i.decode();const k=Math.min(1,1600/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(i.naturalWidth*k);c.height=Math.round(i.naturalHeight*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);
    const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.84));if(!b)throw 0;return b}
  catch(e){throw Error(`No se pudo abrir “${f.name}”. Usa una foto JPG o PNG.`)}finally{URL.revokeObjectURL(u)}
}
async function send(blobs){const ids=[];
  for(const b of blobs){if(store){ids.push((await store.upload(b)).id)}else{const id='local-'+uid();local[id]=URL.createObjectURL(b);ids.push(id)}}return ids}
const why=e=>e?.message||'No se pudieron subir las fotos. Revisa tu conexión e intenta de nuevo.';
async function read(input){const out=[];for(const f of[...input.files]){try{out.push(await shrink(f))}catch(e){toast(e.message)}}input.value='';return out}
$('addP').onclick=()=>{if(can())$('hoF').click()};
$('hoF').onchange=async()=>{const b=$('addP');b.disabled=true;b.textContent='Subiendo…';
  try{const bl=await read($('hoF'));if(bl.length){const photos=await send(bl);const ok=await put('logs',uid(),{date:iso(Date.now()),at:Date.now(),who:'',note:'',total:real(),photos});if(ok||!db)toast((photos.length===1?'Foto agregada.':photos.length+' fotos agregadas.')+(db?'':' Aquí no se guardan.'))}}
  catch(e){toast(why(e))}finally{b.disabled=false;b.textContent='Subir fotos'}};
let pend=[];
const drawP=()=>{$('upP').innerHTML='';pend.forEach((x,i)=>{const b=document.createElement('button'),m=new Image();b.type='button';b.setAttribute('aria-label','Quitar foto '+(i+1));m.src=x.u;m.alt='';const s=document.createElement('span');s.textContent='Quitar';b.append(m,s);b.onclick=()=>{URL.revokeObjectURL(x.u);pend.splice(i,1);drawP()};$('upP').append(b)})};
$('upF').onchange=async()=>{const bl=await read($('upF'));pend.push(...bl.map(b=>({b,u:URL.createObjectURL(b)})));drawP()};
let pic=null,pSure=false;
function openPic(l,p){const x=logs().find(x=>x.id===l);if(!x)return;pic=[l,p];pSure=false;$('pcD').textContent='Quitar foto';$('pcI').src=src(p);$('pcI').alt='Foto de '+(x.activity||'la obra');$('pcT').textContent=x.activity?`${x.activity}: ${+x.pct||0}%`:'Obra';$('pcN').textContent=[nice(x.date),x.who,x.note].filter(Boolean).join(', ');$('pcD').hidden=!!db&&!store;$('dPic').showModal()}
$('pcD').onclick=async()=>{if(!pSure){pSure=true;$('pcD').textContent='Se borra para siempre. Toca otra vez';return}
  const[l,p]=pic,x=saved.logs[l];$('dPic').close();const photos=(x.photos||[]).filter(q=>q!==p),empty=!photos.length&&!x.activity&&!x.note;
  const ok=await put('logs',l,{...x,photos,...(empty?{deleted:true}:{})});if(db&&!ok)return;
  try{if(store)await store.delete(p)}catch(e){}toast('Foto quitada.')};

/* Actualizar avance */
let cur=null;
const setV=v=>{v=Math.max(0,Math.min(100,v));$('upR').value=v;$('upV').textContent=v+'%'};
function openUp(id){if(!can())return;cur=acts().find(a=>a.id===id);if(!cur)return;$('upN').textContent=cur.name;setV(pc(cur));$('upT').value='';pend=[];drawP();$('upE').textContent='';try{$('upW').value=localStorage.getItem('quien')||''}catch(e){}$('dUp').showModal()}
$('less').onclick=()=>setV(+$('upR').value-5);$('more').onclick=()=>setV(+$('upR').value+5);$('upR').oninput=()=>setV(+$('upR').value);
$('fUp').onsubmit=async e=>{e.preventDefault();const old=cur,pct=+$('upR').value,who=$('upW').value.trim(),id=uid();try{localStorage.setItem('quien',who)}catch(e){}
  let photos=[];if(pend.length){const b=$('upS');b.disabled=true;b.textContent='Subiendo fotos…';try{photos=await send(pend.map(x=>x.b))}catch(e){$('upE').textContent=why(e);return}finally{b.disabled=false;b.textContent='Guardar avance'}}
  $('dUp').close();const a=put('acts',old.id,{...old,pct}),log={date:iso(Date.now()),at:Date.now(),activity:old.name,pct,who,note:$('upT').value.trim(),total:real(),photos},b=put('logs',id,log);
  const ok=(await a)&(await b);if(db&&!ok)return;
  toast(`${old.name} quedó en ${pct}%.`+(db?'':' Aquí no se guarda.'),()=>{put('acts',old.id,{...acts().find(x=>x.id===old.id),pct:old.pct});put('logs',id,{...log,deleted:true})})};

/* Agregar o editar actividad */
let ed=null,sure=false;
function openEd(id){if(!can())return;ed=acts().find(a=>a.id===id)||null;sure=false;$('edD').textContent='Quitar';$('edD').hidden=!ed;$('edX').textContent='';
  $('edH').textContent=ed?'Editar actividad':'Nueva actividad';$('edN').value=ed?.name||'';$('edS').value=ed?.start||iso(Date.now());$('edE').value=ed?.end||iso(Date.now()+30*DAY);$('edW').value=ed?.weight??5;$('dEd').showModal()}
$('add').onclick=()=>openEd();
$('fEd').onsubmit=async e=>{e.preventDefault();if($('edE').value<$('edS').value){$('edX').textContent='La fecha en que termina debe ser después de la fecha en que empieza.';return}
  $('dEd').close();const name=$('edN').value.trim();if(await put('acts',ed?.id||uid(),{pct:0,...ed,name,start:$('edS').value,end:$('edE').value,weight:+$('edW').value||0})||!db)toast(`${name}: cambios listos.`)};
$('edD').onclick=()=>{if(!sure){sure=true;$('edD').textContent='Toca otra vez para quitar';return}const o=ed;$('dEd').close();put('acts',o.id,{...o,deleted:true});toast(`Quitaste ${o.name}.`,()=>put('acts',o.id,{...o,deleted:false}))};

/* ---------- Lista de proyectos ---------- */
const HOUSE='<svg viewBox="0 0 120 80" fill="none" stroke="#9fb0dc" stroke-width="1.6" stroke-linejoin="round"><path d="M34 62V30l26-12 26 12v32zM60 18v44M34 41l26-8 26 8M34 52l26-6 26 6M22 62h76"/></svg>';
function projects(){const all=[...new Set([...Object.keys(obras),...Object.keys(BUILT)])].map(prj),l=all.filter(p=>!p.deleted).sort((a,b)=>(!!a.ex)-(!!b.ex)||(b.at||0)-(a.at||0)),gone=all.filter(p=>p.deleted);
  fill('prL',l.map(p=>{const n=p.pct??(p.ex?R0(total(EX,pc)):null);return`<button class="card" data-prj="${esc(p.id)}">${p.cov?`<img src="${esc(src(p.cov))}" alt="" loading="lazy">`:`<span class="no-img">${HOUSE}</span>`}<span>${esc(p.name||'Sin nombre')}${p.ex?'<span class="chip">Ejemplo</span>':''}<small>${[p.nf?(p.nf===1?'1 piso':p.nf+' pisos'):'',n==null?'':n+'% hecho'].filter(Boolean).join(', ')||'Sin modelo todavía'}</small></span></button>`}).join(''));
  $('prD').hidden=!gone.length;fill('prX',gone.map(p=>`<div class="fl1"><span>${esc(p.name)}</span><div class="hb" style="width:auto"><button data-back="${esc(p.id)}">Recuperar</button>${BUILT[p.id]||!db?'':`<button data-kill="${esc(p.id)}" style="color:var(--red)">Borrar para siempre</button>`}</div></div>`).join(''))}
/* borra del todo un proyecto: sus datos, sus planos y sus fotos */
async function purge(id){const ids=new Set(),docs=[],add=x=>{if(typeof x==='string'&&x&&!/^(data\/|local-)/.test(x))ids.add(x.replace(/^a:/,''))};
  for(const k of KINDS){const q=await db.collection(where(k,'x',id).replace(/\/x$/,'')).get();for(const d of q.docs){const x=d.data();docs.push(where(k,d.id,id));(x.photos||[]).forEach(add);[x.base,...(x.mep||[]),x.u].forEach(add);for(const i in x.els||{})if(/"k":"fondo"/.test(x.els[i]||''))try{add(JSON.parse(x.els[i]).u)}catch(e){}}}
  add((obras[id]||{}).cov);for(const p of docs)await db.doc(p).delete();await db.doc('obras/'+id).delete();delete BOX[id];if(store)for(const i of ids)try{await store.delete(i)}catch(e){}}

/* proyecto nuevo: un archivo y un nombre bastan. La misma ventana crea el plan de tareas de un proyecto que no lo tiene */
let nwL=[],nwP=false;
const can0=()=>known||(toast('Espera un momento, estamos cargando tus proyectos.'),false),size=n=>n>=1e9?(n/1e9).toFixed(1).replace('.',',')+' GB':n>1e6?(n/1e6).toFixed(n<1e7?1:0).replace('.',',')+' MB':Math.max(1,Math.round(n/1e3))+' KB';
const drawNew=()=>{$('nwL').innerHTML=nwL.map((f,i)=>`<div class="fl1"><span>${esc(f.name)} <span class="mute">${size(f.size)}</span></span><button type="button" data-nf="${i}">Quitar</button></div>`).join('');$('nwL').querySelectorAll('[data-nf]').forEach(b=>b.onclick=()=>{nwL.splice(+b.dataset.nf,1);drawNew()})};
function askNew(plan){nwP=plan;nwL=[];drawNew();$('nwH').textContent=plan?'Plan de tareas':'Proyecto nuevo';$('nwU').hidden=plan||!!db&&!store;$('nwN').parentNode.hidden=plan;$('nwN').required=!plan;$('nwN').value='';$('nwS').value=iso(Date.now());$('nwD').open=plan;$('nwB').textContent=plan?'Crear plan':'Crear proyecto';$('dNew').showModal()}
$('prN').onclick=()=>{if(can0())askNew(false)};$('mkT').onclick=()=>{if(can())askNew(true)};
const pretty=n=>{n=n.replace(/\.\w+$/,'').replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim();return n===n.toUpperCase()&&n.length>5?n[0]+n.slice(1).toLowerCase():n};
$('nwF').onchange=()=>{nwL.push(...$('nwF').files);$('nwF').value='';drawNew();if(nwL.length&&!$('nwN').value)$('nwN').value=pretty(nwL[0].name)};
const plan=(s,len)=>TYP.map(([n,a,b,w])=>put('acts',uid(),{name:n,start:iso(s+a*len),end:iso(s+b*len),weight:w,pct:0}));
$('fNew').onsubmit=async e=>{e.preventDefault();$('dNew').close();const s=D($('nwS').value),len=+$('nwM').value*30.4*DAY,files=nwL;nwL=[];
  if(nwP){location.hash='planeacion';const ok=(await Promise.all(plan(s,len))).every(Boolean);if(ok||!db)toast('El plan está listo. Revisa las fechas y edita lo que quieras.');return}
  const id=uid(),name=$('nwN').value.trim();Object.assign(box(id),{ok:true});obras[id]={name,at:Date.now(),checks:{},pct:0};enter(id);location.hash=files.length?'planos':'resumen';
  const jobs=[put('meta',null,obras[id]),...plan(s,len)];if(files.length)Importar.run(files);else{const ok=(await Promise.all(jobs)).every(Boolean);if(ok||!db)toast(`${name} está listo.`)}};
let pjS=false;
$('prE').onclick=()=>{if(!can())return;pjS=false;$('pjD').textContent='Borrar proyecto';$('pjN').value=meta().name||'';$('dPrj').showModal()};
$('fPrj').onsubmit=e=>{e.preventDefault();$('dPrj').close();const name=$('pjN').value.trim();if(name&&name!==meta().name)setMeta({name})};
$('pjD').onclick=()=>{if(!pjS){pjS=true;$('pjD').textContent='Toca otra vez para borrar';return}const id=PID,n=meta().name;$('dPrj').close();setMeta({deleted:true},id);location.hash='proyectos';toast(`Borraste ${n}.`,()=>setMeta({deleted:false},id))};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-prj],[data-back],[data-kill],[data-up1],[data-new1]');if(!b)return;const q=b.dataset;
  if(q.prj){enter(q.prj);location.hash='resumen'}else if(q.back)setMeta({deleted:false},q.back);else if('up1'in q)$('plUp').click();else if('new1'in q)$('plNew').click();
  else if(q.kill){if(!q.ok){q.ok=1;b.textContent='No se puede deshacer. Toca otra vez';return}b.disabled=true;b.textContent='Borrando…';try{await purge(q.kill);toast('Proyecto borrado para siempre.')}catch(x){toast('No se pudo borrar todo. Intenta de nuevo.');b.disabled=false;b.textContent='Borrar para siempre';q.ok=''}}});

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.up)openUp(b.dataset.up);else if(b.dataset.edit)openEd(b.dataset.edit);else if(b.dataset.mat)openMat(b.dataset.mat);else if(b.dataset.in)openMov(b.dataset.in,1);else if(b.dataset.out)openMov(b.dataset.out,-1);else if(b.dataset.pic)openPic(b.dataset.log,b.dataset.pic);else if('x'in b.dataset)b.closest('dialog').close()});
$('checks').onchange=e=>{if(can())setMeta({checks:{...meta().checks,[e.target.dataset.c]:e.target.checked}})};

const SEC=['resumen','planos','planeacion','inventario','bitacora'],here=()=>{const q=location.hash.slice(1);return/^plano\//.test(q)?'planos':q==='cronograma'?'planeacion':SEC.includes(q)?q:'proyectos'};
function route(){let h=here();
  /* al recargar dentro de un proyecto, sigue en el último que se abrió */
  if(h!=='proyectos'&&!PID){let l=null;try{l=localStorage.getItem('proyecto')}catch(e){}if(/^#plano\/h\d/.test(location.hash))l='hotel';if(l&&(prj(l)||!known))enter(l);else{location.replace('#proyectos');h='proyectos'}}
  document.querySelectorAll('section').forEach(s=>s.hidden=s.id!==h);$('nav').hidden=h==='proyectos';document.body.classList.toggle('has-nav',h!=='proyectos');
  document.querySelectorAll('nav a').forEach(a=>a.getAttribute('href')==='#'+h?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));render();scrollTo(0,0)}
let goal=0,shown=0;
addEventListener('hashchange',route);addEventListener('resize',()=>{if(PID)curve(acts())});route();
(()=>{
  const T=window.THREE,cv=$('tower');if(!T)return;let R;
  try{R=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true})}catch(e){return}
  R.setPixelRatio(Math.min(2,devicePixelRatio||1));R.outputEncoding=T.sRGBEncoding;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
  const S=new T.Scene(),C=new T.PerspectiveCamera(24,1,.1,100),W=new T.Group();S.add(W);
  S.add(new T.HemisphereLight(0xffffff,0x8aa8ff,.75));const sun=new T.DirectionalLight(0xfff4e0,.85);sun.position.set(6,11,7);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.radius=4;sun.shadow.bias=-.0006;
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:8,bottom:-6});S.add(sun);
  const M=(c,o)=>new T.MeshStandardMaterial({color:new T.Color(c).convertSRGBToLinear(),roughness:.5,...o});
  const white=M('#ffffff'),glass=M('#1746e8',{roughness:.15,metalness:.25}),lit=M('#ffd94a',{roughness:.4}),yel=M('#f3e23c'),red=M('#ff4a1c'),grn=M('#9fe676'),ink=M('#0c0e14');
  const box=(g,w,h,d,x,y,z,m)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o};
  box(W,6.6,.3,5.4,0,-.15,0,white);box(W,6.6,.12,.9,0,.01,2.2,M('#c9d6f5'));
  const N=5,H=.92,fl=[];
  for(let i=0;i<N;i++){
    const g=new T.Group();g.position.y=i*H;W.add(g);
    box(g,3.3,H-.12,2.3,-.3,(H-.12)/2,-.3,glass);
    for(let k=0;k<=6;k++)for(const z of[-1.47,.87])box(g,.07,H-.12,.07,-1.95+k*.55,(H-.12)/2,z,white);
    for(let k=0;k<=4;k++)for(const x of[-1.97,1.37])box(g,.07,H-.12,.07,x,(H-.12)/2,-1.43+k*.565,white);
    for(const k of[(i*2)%6,(i*3+1)%6])box(g,.46,H-.34,.03,-1.675+k*.55,(H-.12)/2,.862,lit);
    box(g,3.75,.12,2.75,-.3,H-.06,-.3,white);
    const e=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(3.6,H,2.6)),new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.6}));e.position.set(-.3,i*H+H/2,-.3);W.add(e);fl.push([g,e]);
  }
  const top=N*H+1.3;box(W,.2,top,.2,2.35,top/2,-1.7,yel);box(W,.42,.4,.42,2.35,top-.1,-1.7,ink);
  const jib=new T.Group();jib.position.set(2.35,top+.15,-1.7);W.add(jib);box(jib,4.3,.14,.14,-1.35,0,0,yel);box(jib,.5,.45,.35,.7,-.12,0,red);
  const cable=box(jib,.025,1,.025,-2.6,-.5,0,ink),load=box(jib,.7,.16,.4,-2.6,-1,0,red);
  for(const[x,z,r]of[[-2.75,1.25,.36],[-2.2,1.5,.26],[2.5,1.2,.34],[2.75,.3,.27]]){box(W,.07,.4,.07,x,.2,z,ink);const o=new T.Mesh(new T.SphereGeometry(r,24,18),grn);o.position.set(x,.4+r*.8,z);o.castShadow=true;W.add(o)}
  let rot=-.6,drag=null;
  cv.onpointerdown=e=>{drag=e.clientX;cv.setPointerCapture(e.pointerId)};cv.onpointermove=e=>{if(drag!==null){rot+=(e.clientX-drag)*.008;drag=e.clientX}};cv.onpointerup=cv.onpointercancel=()=>drag=null;
  let w=0,h=0;
  (function f(t){requestAnimationFrame(f);const a=cv.clientWidth,b=cv.clientHeight;if(!a||document.hidden)return;
    if(a!==w||b!==h){w=a;h=b;R.setSize(w,h,false);C.aspect=w/h;const z=Math.max(1,1.02/C.aspect);C.position.set(0,9.4*z,22*z);C.lookAt(0,2.75,0);C.updateProjectionMatrix()}
    shown=still?goal:shown+(goal-shown)*.06;const q=shown/100*N;
    fl.forEach(([g,e],i)=>{const k=Math.max(0,Math.min(1,q-i));g.visible=k>.01;g.scale.y=Math.max(.01,k);e.visible=k<.99});
    W.rotation.y=rot+(still?0:Math.sin(t/3200)*.12);jib.rotation.y=still?.35:.35+Math.sin(t/2600)*.3;
    const len=Math.max(.5,top+.15-q*H-.75);cable.scale.y=len;cable.position.y=-len/2;load.position.y=-len;
    R.render(S,C)})(0);
})();
const fail=()=>say('No se pudieron leer tus datos. Cierra la app y vuelve a abrirla.');let slow=0;
function listen(id){const got=new Set(),b=box(id);clearTimeout(slow);slow=setTimeout(()=>{if(PID===id&&!ready)say('Tus datos están tardando en llegar. Revisa tu conexión.')},10000);
  for(const k of KINDS)subs.push(db.collection('obras/'+id+'/'+k).onSnapshot(q=>{b[k]={};q.docs.forEach(d=>b[k][d.id]={...d.data()});got.add(k);if(got.size===KINDS.length)b.ok=true;if(PID===id){if(b.ok&&!ready){ready=true;say('')}render()}},fail))}
(async()=>{
  try{db=await window.claude?.use('db')||null}catch(e){db=null}
  if(!db){known=ready=true;say('Los cambios que hagas aquí no se guardan. Abre la app con tu sesión de Claude para guardarlos.');route();return}
  window.claude.use('assets').then(a=>{store=a;render()},()=>{});
  db.collection('obras').onSnapshot(q=>{const o={};q.docs.forEach(d=>o[d.id]={...d.data()});obras=o;known=true;if(PID&&!prj(PID)){PID=null;location.hash='proyectos'}render()},fail);
  if(PID)listen(PID);
})();

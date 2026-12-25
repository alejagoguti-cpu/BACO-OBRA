/* Láminas: hojas ya dibujadas (PDF o imagen). Se ven grandes, se organizan solas y se puede dibujar encima */
(function(){
'use strict';
/* las del hotel vienen con la app: data/lam/<tipo>-<habitación>-<número>.webp */
const KIND={arq:'Arquitectura',ele:'Eléctrica',agu:'Agua fría y caliente',san:'Sanitaria',rci:'Incendio'},R=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i),HOTEL=[
  ...R(214,225).flatMap(h=>h===214||h>222?[['arq',h,1],['arq',h,2]]:[['arq',h,1],['arq',h,'presentacion']]),['ele','01',1],...R(214,221).flatMap(h=>[['ele',h,1],['ele',h,2]]),...R(222,225).map(h=>['ele',h,1]),...R(214,225).map(h=>['agu',h,1]),['san','01',1],...R(214,225).map(h=>['san',h,1]),['rci','01',1],...R(214,223).map(h=>['rci',h,1]),['rci',225,1]]
  .map(([k,h,n])=>{const f=`data/lam/${k}-${h}-${n}`;return{id:`${k}-${h}-${n}`,fix:1,name:h==='01'?'Plano general':n==='presentacion'?`Habitación ${h}, presentación`:(k==='arq'||k==='ele'&&h<222)&&n!=='presentacion'&&(k==='ele'||h===214||h>222)?`Habitación ${h}, plano ${n}`:`Habitación ${h}`,g:KIND[k],u:f+'.webp',th:f+'-t.webp'}});
const all=()=>{const l=[];if(PID==='hotel')l.push(...HOTEL);for(const id in saved.planos){const d=saved.planos[id];if(d.k==='lam'&&!d.deleted)l.push({...d,id})}return l.map((d,i)=>[d,i]).sort((a,b)=>(!!b[0].fix)-(!!a[0].fix)||(a[0].at||0)-(b[0].at||0)||(a[0].n||0)-(b[0].n||0)||a[1]-b[1]).map(x=>x[0])};
let G=null,GP=null,chose=false,full=false,cur=null,L=[];
const url=u=>/^(data\/|blob:)/.test(u)?u:src(u);
function draw(){const l=all(),b=$('plSh');b.hidden=!l.length;if(!l.length)return;if(GP!==PID){GP=PID;chose=full=false}const gs=[...new Set(l.map(d=>d.g||'Otras láminas'))].sort((a,b)=>(a==='Otras láminas')-(b==='Otras láminas'));if(!chose||!gs.includes(G))G=gs[0];
  $('shT').textContent=`${l.length===1?'1 lámina':l.length+' láminas'}. Toca una para verla en grande o dibujar encima.`;$('shG').hidden=gs.length<2;fill('shG',gs.map(g=>`<button data-sg="${esc(g)}" aria-pressed="${g===G}">${esc(g)}</button>`).join(''));L=l.filter(d=>(d.g||'Otras láminas')===G);const v=full?L:L.slice(0,12);
  fill('shL',v.map(d=>`<button class="card lam" data-sh="${esc(d.id)}">${d.th?`<img src="${esc(d.th)}" alt="" loading="lazy">`:'<span class="no-img"></span>'}<span>${esc(d.name)}${d.e?`<small>Escala 1:${d.e}</small>`:''}</span></button>`).join(''));$('shM').hidden=L.length<=v.length;$('shM').textContent=`Ver ${L.length-v.length} más`}
$('plSh').addEventListener('click',e=>{const b=e.target.closest('[data-sg],[data-sh],#shM');if(!b)return;if(b.id==='shM'){full=true;draw()}else if(b.dataset.sg){G=b.dataset.sg;chose=true;full=false;draw()}else open(b.dataset.sh)});

/* ---------- Visor ---------- */
const box=$('shB');let I=null,k=1,x=0,y=0,k0=1;const P=new Map();
const place=()=>{if(I)I.style.transform=`translate(${x}px,${y}px) scale(${k})`},fit=()=>{if(!I||!I.naturalWidth)return;const w=box.clientWidth,h=box.clientHeight;k0=k=Math.min(w/I.naturalWidth,h/I.naturalHeight);x=(w-I.naturalWidth*k)/2;y=(h-I.naturalHeight*k)/2;place()};
const zoom=(f,cx,cy)=>{const n=Math.max(k0*.6,Math.min(k0*24,k*f));x=cx-(cx-x)*n/k;y=cy-(cy-y)*n/k;k=n;place()};
function open(id){const d=all().find(q=>q.id===id);if(!d)return;cur=d;$('shH').textContent=d.name;box.innerHTML='<p class="mute" style="padding:20px;margin:0">Abriendo…</p>';I=null;const i=new Image();i.alt=d.name;i.draggable=false;i.onload=()=>{if(cur!==d)return;box.innerHTML='';box.append(i);I=i;fit()};i.onerror=()=>{if(cur===d)box.innerHTML='<p class="mute" style="padding:20px;margin:0">No se pudo abrir esta lámina. Revisa tu conexión.</p>'};i.src=url(d.u);
  $('shE').hidden=$('shX').hidden=!!d.fix;const n=L.findIndex(q=>q.id===id);$('shP').hidden=$('shN').hidden=L.length<2||n<0;if(!$('dSheet').open)$('dSheet').showModal()}
const step=s=>{const n=L.findIndex(q=>q.id===cur.id);if(n>=0)open(L[(n+s+L.length)%L.length].id)};$('shP').onclick=()=>step(-1);$('shN').onclick=()=>step(1);$('shF').onclick=fit;addEventListener('resize',()=>{if($('dSheet').open)fit()});
$('dSheet').addEventListener('close',()=>{cur=null;I=null;box.innerHTML='';P.clear()});
$('dSheet').addEventListener('keydown',e=>{if(e.key==='ArrowRight')step(1);else if(e.key==='ArrowLeft')step(-1);else if(e.key==='+')zoom(1.3,box.clientWidth/2,box.clientHeight/2);else if(e.key==='-')zoom(1/1.3,box.clientWidth/2,box.clientHeight/2);else return;e.preventDefault()});
const at=e=>{const r=box.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
box.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*(e.ctrlKey?.01:.0016)),...at(e))},{passive:false});
box.addEventListener('pointerdown',e=>{box.setPointerCapture(e.pointerId);P.set(e.pointerId,at(e))});box.addEventListener('dblclick',e=>k>k0*1.5?fit():zoom(3.2,...at(e)));
box.addEventListener('pointermove',e=>{const a=P.get(e.pointerId);if(!a)return;const b=at(e);if(P.size===1){x+=b[0]-a[0];y+=b[1]-a[1];P.set(e.pointerId,b);place();return}const o=[...P].find(([i])=>i!==e.pointerId)[1],d0=Math.hypot(a[0]-o[0],a[1]-o[1])||1,d1=Math.hypot(b[0]-o[0],b[1]-o[1]),m0=[(a[0]+o[0])/2,(a[1]+o[1])/2],m1=[(b[0]+o[0])/2,(b[1]+o[1])/2];x+=m1[0]-m0[0];y+=m1[1]-m0[1];P.set(e.pointerId,b);zoom(d1/d0,...m1)});
for(const n of['pointerup','pointercancel'])box.addEventListener(n,e=>P.delete(e.pointerId));
$('shE').onclick=()=>{const id=cur.id;$('dSheet').close();Planos.rename(id)};
$('shX').onclick=()=>{const{id,name}=cur,d=saved.planos[id];if(!can())return;$('dSheet').close();Planos.save(id,{...d,deleted:true});toast(`Borraste ${name}.`,()=>Planos.save(id,{...d,deleted:false}))};

/* ---------- Dibujar encima ---------- */
$('shD').onclick=()=>{if(!can())return;const d=cur;$('dSheet').close();trace(d)};
/* w y h: tamaño en píxeles. pw: ancho del papel en mm, si se conoce */
async function trace(d){let w=d.w,h=d.h;if(!w){const i=new Image();i.src=url(d.u);try{await i.decode()}catch(e){toast('No se pudo abrir esta lámina. Revisa tu conexión.');return}w=i.naturalWidth;h=i.naturalHeight}
  const go=(real,ask)=>{$('dEsc').close();const id=uid(),f={k:'fondo',u:d.u,w:Math.round(real),h:Math.round(real*h/w),p:[0,0],q:.55};Planos.save(id,{name:d.name,base:null,els:{f1:JSON.stringify(f)},at:Date.now(),...(d.th&&d.th.length<30000?{th:d.th}:{})});location.hash='plano/'+id;Planos.after(id,()=>{if(ask){Planos.tool('escala')}else toast(`Quedó a escala 1:${ask===0?d.e:Math.round(real/d.pw)}. Si algo no mide lo que es, usa “Ajustar escala”.`)})};
  if(!d.pw){go(20000,1);return}
  $('esB').innerHTML=[50,75,100,125,150,200].map(s=>`<button type="button" class="${s===d.e?'go':''}" data-s="${s}">1:${s}</button>`).join('')+`${d.e&&![50,75,100,125,150,200].includes(d.e)?`<button type="button" class="go w" data-s="${d.e}">1:${d.e}, como dice la lámina</button>`:''}<button type="button" class="w" data-s="0">No sé. La mido en el plano</button>`;$('esB').onclick=e=>{const b=e.target.closest('[data-s]');if(b)+b.dataset.s?go(d.pw*b.dataset.s):go(20000,1)};$('dEsc').showModal()}
window.Laminas={count:()=>all().length,draw,open,trace,all};
})();

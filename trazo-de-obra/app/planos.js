/* Planos: lista del proyecto, editor en planta y 3D en vivo.
   Usa los ayudantes de obra.js ($, esc, uid, toast, saved, put, db, store, ready, PID) */
(function(){
'use strict';
const G=Geo,P=Plano,{fr,at,loc}=P,H=Math.hypot,R=Math.round,PI=Math.PI;
const HOTEL=[['h1','Piso 1'],['h2','Piso 2'],['h3','Piso 3'],['h4','Piso 4'],['h5','Piso 5'],['h6','Piso 6'],['h7','Cubierta']];
const Rd=Redes,NET=Rd.NET;
const LAY=[['muro','Muros y columnas'],['puerta','Puertas y ventanas'],['mueble','Muebles y baños'],['acabado','Acabados'],['cuartos','Nombres y áreas'],['medida','Medidas y textos'],['cambios','Resaltar mis cambios']];
const svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const IC={mover:'M5 3l6.4 16 2.4-6.8L20.6 10z',cuarto:'M4 4h16v16H4zM7.5 7.5h9v9h-9z',muro:'M3 9h18v6H3zM8 9l-2 6M13 9l-2 6M18 9l-2 6',puerta:'M5 20V4.5h2.6V20M7.6 4.5A12.5 12.5 0 0 1 20 17M3 20h18',ventana:'M3 9h18v6H3zM3 12h18M12 9v6',mueble:'M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3M3 12.5a2 2 0 0 1 4 0V15h10v-2.500a2 2 0 0 1 4 0V18H3zM6 18v2M18 18v2',columna:'M8 5h8v14H8zM5 5h14M5 19h14',medida:'M3 7v10M21 7v10M3 12h18M6.500 9L3.500 12l3 3M17.500 9l3 3-3 3',texto:'M5 7V4.500h14V7M12 4.500V20M9 20h6',tubo:'M5 20V9a4 4 0 0 1 4-4h11M2.5 20h5M20 2.500v5',mas:'M5 12h.01M12 12h.01M19 12h.01M5 11.500v1M12 11.500v1M19 11.500v1',capas:'M12 3.500l9 5-9 5-9-5zM3 13l9 5 9-5',atras:'M15 5l-7 7 7 7',undo:'M8 5L4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-4',redo:'M16 5l4 4-4 4M20 9H10a5.500 5.500 0 0 0 0 11h4',bajar:'M12 4v11M7.500 11l4.500 4.500L16.500 11M5 20h14',areas:'M4 4h16v16H4zM4 13h9M13 4v16',imagen:'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01'};
const TOOLS=[['mover','Mover'],['cuarto','Cuarto'],['muro','Muro'],['puerta','Puerta'],['ventana','Ventana'],['mueble','Mueble'],['columna','Columna',1],['medida','Medida',1],['texto','Texto',1],['capas','Capas',1],['mas','Más',2]];
/* cada especialidad cambia la barra por sus propias herramientas; el dibujo del botón es el mismo símbolo del plano */
const SHORT={dato:'Datos',aplique:'Aplique',agua:'Salida',sifon:'Sifón',caja:'Caja',equipo:'Equipo'};
const sym=t=>{const q=Rd.SYM[t](),a=[1/0,1/0,-1/0,-1/0];for(const l of[q.f,q.k,q.l])for(const r of l||[])for(let i=0;i<r.length;i+=2){a[0]=Math.min(a[0],r[i]);a[1]=Math.min(a[1],r[i+1]);a[2]=Math.max(a[2],r[i]);a[3]=Math.max(a[3],r[i+1])}const k=19/Math.max(a[2]-a[0],a[3]-a[1]),d=l=>(l||[]).map(r=>{let o='';for(let i=0;i<r.length;i+=2)o+=(i?'L':'M')+(12+(r[i]-(a[0]+a[2])/2)*k).toFixed(1)+' '+(12+(r[i+1]-(a[1]+a[3])/2)*k).toFixed(1);return o}).join('');return`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d(q.k)}" style="fill:currentColor"/><path d="${d(q.l)}"/></svg>`};
const pipeName=e=>e.tubo==='ductos'?'Ducto':'Tubería';
function toolList(){const e=Rd.EK[E&&E.esp||'arq'];if(e.k==='arq')return TOOLS;if(!e.tools.length)return[TOOLS[0],['medida','Medida'],['texto','Texto'],['capas','Capas']];let n=0;return[TOOLS[0],...e.tools.map(t=>t==='tubo'?['tubo',pipeName(e)]:['p:'+t,SHORT[t]||Rd.PT[t].n,++n>4?1:0]),['medida','Medida',1],['texto','Texto',1],['capas','Capas',1],['mas','Más',2]]}
const tIcon=k=>k.startsWith('p:')?sym(k.slice(2)):svg(IC[k]);
const num=s=>parseFloat(String(s).replace(',','.'));
const mt=v=>(v/1000).toFixed(2).replace('.',','),mm=(s,max)=>{const v=parseFloat(String(s).replace(',','.'));if(!isFinite(v))return NaN;return R((v>(max||100)?v/100:v)*1000)},m2=a=>a.toFixed(a<100?1:0).replace('.',',')+' m²',cm=v=>mt(v)+' m';
const sum=l=>l.reduce((a,b)=>a+b,0);

/* ---------- Datos ---------- */
const bases=new Map(),mem={};let libP=null;
async function json(u){const r=await fetch(u);if(!r.ok)throw Error('No se pudo abrir el archivo del plano.');return r.json()}
const refs=d=>[d.base,...(d.mep||[])].filter(Boolean),sheetKey=d=>refs(d).join()+'|'+(d.wh||'');
/* un piso puede juntar varios archivos: arquitectura y redes */
function getAll(d){if(d.wh)return getAll({...d,wh:0}).then(B=>P.tall(B,d.wh));const l=refs(d),k=l.join('+');if(l.length<2)return getBase(l[0]);let p=bases.get(k);if(!p){p=Promise.all(l.map(getBase)).then(P.union);bases.set(k,p);p.catch(()=>bases.delete(k))}return p}
function getBase(ref){if(!ref)return Promise.resolve(null);let p=bases.get(ref);if(!p){p=json(ref.startsWith('a:')?mem[ref]||'/_blob/'+encodeURIComponent(ref.slice(2)):'data/'+ref+'.json').then(P.Base);bases.set(ref,p);p.catch(()=>bases.delete(ref))}return p}
const getLib=()=>libP||(libP=json('data/lib.json').then(j=>P.Base(j)).catch(e=>{libP=null;throw e}));
const docs=()=>saved.planos||(saved.planos={});
const live=id=>docs()[id]&&!docs()[id].deleted?docs()[id]:null;
const HN=Object.fromEntries(HOTEL),HY=[0,3600,7070,10500,13930,17360,20900],hot=id=>PID==='hotel'&&HN[id];
/* un piso del hotel existe aunque nadie lo haya cambiado: su modelo viene con la app */
const info=id=>{const d=live(id);if(!hot(id))return d;const k=HOTEL.findIndex(h=>h[0]===id);return{name:HN[id],base:id,els:{},...(id==='h2'?{q:{n:12,a:318},mep:['r2'],rd:['ele','af','ac','san','rci','aire','otras']}:{}),th:'data/'+id+'.webp',...(d||{}),fl:1,y:HY[k]}};
/* todo lo que hay en el proyecto: pisos del modelo y otros planos */
const all=()=>[...(PID==='hotel'?HOTEL.map(h=>h[0]):[]),...Object.keys(docs()).filter(i=>!hot(i))].map(i=>({...info(i),id:i})).filter(d=>d.name!==undefined&&d.k!=='lam');
const floors=()=>all().filter(d=>d.fl).sort((a,b)=>(a.y||0)-(b.y||0)),others=()=>all().filter(d=>!d.fl).sort((a,b)=>(b.at||0)-(a.at||0));
const parse=e=>{const o={};for(const k in e||{})if(e[k]!=null)try{o[k]=typeof e[k]==='string'?JSON.parse(e[k]):e[k]}catch(x){}return o};

/* ---------- Dibujo en planta ---------- */
const ORDER=['losa','piso','zocalo','escalera','mueble','bano','otro','elec','baranda','acabado','ventana','puerta','muro','columna','medida','texto'];
const ST={losa:{},piso:{f:'#f6f1e7'},escalera:{l:'#6c7384',w:.9},mueble:{f:'#ffffff',l:'#7d8494',w:.8},bano:{f:'#ffffff',l:'#6c7384',w:.8},otro:{l:'#b3b9c6',w:.7},elec:{l:'#b98a12',w:.7},baranda:{l:'#4a5162',w:.9},acabado:{f:'#d8cdb9'},ventana:{f:'#e4edff',s:'#1d4dff',l:'#1d4dff',w:.9},puerta:{f:'#ffffff',s:'#0c0e14',l:'#0c0e14',w:.9},muro:{f:'#3d424e',s:'#0c0e14',w:1.5},columna:{f:'#0c0e14'},medida:{l:'#c9300a',w:1.1},linea:{l:'#3d424e',w:.9}};
const layer=c=>c==='tubo'||c==='punto'?'red':c==='bano'||c==='elec'||c==='otro'||c==='mueble'?'mueble':c==='zocalo'||c==='acabado'?'acabado':c==='puerta'||c==='ventana'?'puerta':c==='medida'||c==='texto'?'medida':'muro';
/* los trazos se guardan listos. Para el PDF se usan otros, que recuerdan sus puntos (vector) */
let PC=new WeakMap,NP=new WeakMap,KP=new WeakMap,P2D=window.Path2D;
function vector(C,fn){const o=[PC,NP,KP,P2D];PC=new WeakMap;NP=new WeakMap;KP=new WeakMap;P2D=C;try{return fn()}finally{[PC,NP,KP,P2D]=o}}
function pth(s){let p=PC.get(s);if(!p){const f=new P2D,l=new P2D;for(const r of s.fill){f.moveTo(r[0],r[1]);for(let i=2;i<r.length;i+=2)f.lineTo(r[i],r[i+1]);f.closePath()}for(const r of s.line){l.moveTo(r[0],r[1]);for(let i=2;i<r.length;i+=2)l.lineTo(r[i],r[i+1])}PC.set(s,p={f,l})}return p}
/* la hoja cerrada no se dibuja si ya se ve abierta */
function clean(s){if(s.sw&&!s.cl){s.cl=1;const w=Math.max(s.bb[2]-s.bb[0],s.bb[3]-s.bb[1]);s.fill=s.fill.filter(r=>{let a=1/0,b=1/0,c=-1/0,d=-1/0;for(let i=0;i<r.length;i+=2){a=Math.min(a,r[i]);c=Math.max(c,r[i]);b=Math.min(b,r[i+1]);d=Math.max(d,r[i+1])}return H(c-a,d-b)<w*.5})}return s}
function shapes(M){const by={};for(const id of M.ids()){const s=M.shape(id);if(!s)continue;clean(s);(by[s.c]=by[s.c]||[]).push(s)}for(const c of['mueble','bano','elec','otro','acabado'])if(by[c])by[c].sort((a,b)=>(a.top||0)-(b.top||0));return by}
const imgs=new Map();
function img(u){let i=imgs.get(u);if(!i){i=new Image();i.onload=()=>{if(E)redraw()};i.src=/^(data\/|blob:)/.test(u)?u:mem[u]||'/_blob/'+encodeURIComponent(u);imgs.set(u,i)}return i}
/* v: {x,y,k,w,h}. Dibuja todo en milímetros con la escala k (px por mm) */
function paint(c,v,o){
  const{M,by,rooms,lay={},skip}=o,x1=v.x+v.w/v.k,y1=v.y+v.h/v.k,k=v.k,z=o.z||1;
  c.save();c.scale(k,k);c.translate(-v.x,-v.y);c.lineJoin='round';c.lineCap='round';
  for(const s of by.fondo||[]){const i=img(s.img.u);if(!i.complete||!i.naturalWidth)continue;c.save();c.globalAlpha=s.img.q??.55;c.translate(s.img.p[0],s.img.p[1]);c.rotate(s.img.r||0);c.drawImage(i,0,0,s.img.w,s.img.h);c.restore()}
  if(!M.base||M.base.flat)for(const r of rooms||[]){c.beginPath();for(let i=0;i<r.f.length;i+=2)i?c.lineTo(r.f[i],r.f[i+1]):c.moveTo(r.f[0],r.f[1]);c.closePath();c.fillStyle='#f6f1e7';c.fill()}
  if(!o.print){let g=[100,500,1000,5000,10000].find(g=>g*k>=13)||20000;const gs=(st,col)=>{c.beginPath();for(let x=Math.ceil(v.x/st)*st;x<x1;x+=st){c.moveTo(x,v.y);c.lineTo(x,y1)}for(let y=Math.ceil(v.y/st)*st;y<y1;y+=st){c.moveTo(v.x,y);c.lineTo(x1,y)}c.strokeStyle=col;c.lineWidth=1/k;c.stroke()};gs(g,'#0c0e140b');gs(g*(g===500||g===5000?2:g===100?10:5),'#0c0e1410')}
  const seen=s=>s.bb[2]>=v.x&&s.bb[0]<=x1&&s.bb[3]>=v.y&&s.bb[1]<=y1&&!(skip&&skip.has(s.id));
  for(const cl of[...ORDER,...Object.keys(by).filter(q=>!ORDER.includes(q)&&!['fondo','cuarto','tubo','punto'].includes(q))]){const l=by[cl];if(!l||lay[layer(cl)]===false)continue;const st=ST[cl]||ST.linea;if(!st.f&&!st.s&&!st.l)continue;
    if(cl==='muro'){c.strokeStyle=st.s;c.lineWidth=st.w*2*z/k;for(const s of l)if(!s.low&&seen(s))c.stroke(pth(s).f);c.fillStyle=st.f;for(const s of l)if(!s.low&&seen(s))c.fill(pth(s).f);c.strokeStyle='#8a91a1';c.lineWidth=.8*z/k;for(const s of l)if(s.low&&seen(s)){const p=pth(s);c.stroke(p.l);c.stroke(p.f)}continue}
    for(const s of l){if(!seen(s)||s.text)continue;const d=Math.max(s.bb[2]-s.bb[0],s.bb[3]-s.bb[1])*k;if(d<2.5&&cl!=='columna')continue;const p=pth(s);
      if(st.f&&s.fill.length){c.fillStyle=st.f;c.fill(p.f)}if(st.s&&s.fill.length){c.strokeStyle=st.s;c.lineWidth=st.w*z/k;c.stroke(p.f)}
      if(st.l&&s.line.length&&(d>13||cl==='baranda'||cl==='linea')){c.strokeStyle=st.l;c.lineWidth=(d<60?.6:st.w)*z/k;if(s.dash)c.setLineDash([60,45]);c.stroke(p.l);if(s.dash)c.setLineDash([])}}}
  /* especialidad: la arquitectura se aclara y la red queda encima */
  const sp=o.esp&&o.esp!=='arq'?Rd.EK[o.esp]:null;
  if(sp&&!o.over){c.fillStyle='#ffffffb8';c.fillRect(v.x,v.y,v.w/k,v.h/k);const f=sp.k==='ele'?['elec']:sp.k==='todas'?['elec','bano']:['af','ac','san'].includes(sp.k)?['bano']:[];for(const cl of f)for(const s of by[cl]||[]){if(!seen(s))continue;c.strokeStyle=cl==='elec'?Rd.COL.aparatos:'#59617a';c.lineWidth=(cl==='elec'?1.2:.8)*z/k;const p=pth(s);c.stroke(p.f);if(s.line.length)c.stroke(p.l)}}
  drawNet(c,M,lay,k,z);drawOwn(c,by,lay,k,z,seen);
  c.restore();
  if(sp||o.over)netLabels(c,v,M,by,lay,z,seen);
  /* letreros, en tamaño de pantalla */
  const X=(x,y)=>[(x-v.x)*k,(y-v.y)*k],halo=(t,x,y,w)=>{c.strokeStyle='#ffffffe6';c.lineWidth=(w||4)*z;c.lineJoin='round';c.strokeText(t,x,y);c.fillText(t,x,y)};
  c.textAlign='center';c.textBaseline='middle';
  if(lay.cuartos!==false)for(const r of rooms||[]){const wd=r.w*2*k,big=r.num||(M.base&&r.n==='HABITACIÓN'?'':r.n),a=m2(shown(r));if(!big&&(sp||r.a<1.6||wd<62*z)||big&&wd<20*z)continue;const[x,y]=X(r.p[0],r.p[1]);if(x<-80||y<-40||x>v.w+80||y>v.h+40)continue;c.fillStyle='#0c0e14';const two=wd>50*z&&!sp;if(big){let fz=(two?14:12.5)*z;c.font=`600 ${fz}px ${FONT}`;/* el nombre que no cabe en su cuarto se achica o se quita */const w1=c.measureText(big).width;if(w1>wd*1.45){fz=Math.max(10*z,fz*wd*1.45/w1);if(w1*fz/((two?14:12.5)*z)>wd*1.6)continue;c.font=`600 ${fz}px ${FONT}`}halo(big,x,y-(two?8*z:0));if(two){c.font=`500 ${12.5*z}px ${FONT}`;c.fillStyle='#434a5a';halo(a,x,y+9*z)}}else{c.font=`500 ${12.5*z}px ${FONT}`;c.fillStyle='#434a5a';halo(a,x,y)}}
  if(lay.medida!==false){for(const s of by.medida||[]){if(skip&&skip.has(s.id))continue;const q=s.label,[x,y]=X(q.p[0],q.p[1]);/* una medida que no cabe en su raya estorba */if(q.l*k<30*z&&M.given&&M.given(s.id))continue;let g=q.g;if(g>PI/2-.01)g-=PI;else if(g<=-PI/2-.01)g+=PI;c.save();c.translate(x,y);c.rotate(g);c.font=`600 ${12.5*z}px ${FONT}`;c.fillStyle='#a92808';halo(q.t,0,-9*z);c.restore()}
    for(const s of by.texto||[]){if(skip&&skip.has(s.id))continue;const q=s.text,[x,y]=X(q.p[0],q.p[1]),f=q.z*k;if(f<(M.given&&M.given(s.id)?8.5*z:4))continue;if(x<-900||y<-900||x>v.w+900||y>v.h+900)continue;const own=!M.given||!M.given(s.id);c.font=`${own?600:500} ${f}px ${FONT}`;c.fillStyle=own?'#0c0e14':sp?'#9aa1b0':'#434a5a';const put1=(x,y)=>q.t.forEach((t,i)=>halo(t,x,y+(i-(q.t.length-1)/2)*f*1.2,Math.min(5,f*.25)));if(q.g){c.save();c.translate(x,y);c.rotate(q.g);put1(0,0);c.restore()}else put1(x,y)}}
}
const FONT='"Host Grotesk","Helvetica Neue",Arial,sans-serif';
/* redes del modelo: tubos con su diámetro y piezas. Los que se cambiaron se dibujan aparte */
function netPaths(N,M){let key='';for(const i in M.els)if(i[0]==='~')key+=i;let q=NP.get(N);if(q&&q.key===key)return q.p;const P2={};
  for(const k in N.cats){const c=N.cats[k],S=c.S,by={},dots=new P2D;for(let i=0,j=0;j<c.id.length;i+=7,j++){if(key&&c.id[j]in M.els)continue;const w=S[i+6];if(H(S[i]-S[i+3],S[i+2]-S[i+5])<20){dots.moveTo(S[i]+w/2+12,S[i+2]);dots.arc(S[i],S[i+2],w/2+12,0,7);continue}const p=by[w]||(by[w]=new P2D);p.moveTo(S[i],S[i+2]);p.lineTo(S[i+3],S[i+5])}
    let m=null;for(const g of c.ms){m=m||new P2D;const p=g.p,x=g.x,o=g.o,q=g.q||1;for(let i=0;i<x.length;i+=3){const a=x[i]*3,b=x[i+1]*3,d=x[i+2]*3,A=[p[a]*q+o[0],p[a+2]*q+o[2]],B=[p[b]*q+o[0],p[b+2]*q+o[2]],D=[p[d]*q+o[0],p[d+2]*q+o[2]];if(Math.abs((B[0]-A[0])*(D[1]-A[1])-(B[1]-A[1])*(D[0]-A[0]))<30)continue;m.moveTo(A[0],A[1]);m.lineTo(B[0],B[1]);m.lineTo(D[0],D[1]);m.closePath()}}P2[k]={by,dots,m}}
  NP.set(N,{key,p:P2});return P2}
function drawNet(c,M,lay,k,z){const N=M.base&&M.base.nets;if(!N||!NET.some(n=>lay['red:'+n[0]]))return;const p=netPaths(N,M);for(const[n,,col]of NET){if(!lay['red:'+n]||!p[n])continue;c.strokeStyle=c.fillStyle=col;c.globalAlpha=.9;if(p[n].m)c.fill(p[n].m,'nonzero');c.fill(p[n].dots);for(const w in p[n].by){c.lineWidth=Math.max(+w,1.7*z/k);c.stroke(p[n].by[w])}c.globalAlpha=1}}
/* los símbolos se agrandan al alejarse, para que siempre se lean */
const big1=(k,z)=>Math.max(1,Math.min(3,.075*(z||1)/k));
function drawOwn(c,by,lay,k,z,seen){
  for(const s of by.tubo||[]){if(!lay['red:'+s.r]||!seen(s))continue;c.strokeStyle=Rd.COL[s.r];c.lineWidth=Math.max(s.tube,2.2*z/k);c.stroke(pth(s).l)}
  const q=big1(k,z);for(const s of by.punto||[]){if(!lay['red:'+s.r]||!seen(s))continue;const col=Rd.COL[s.r],p=pth(s);let kp=KP.get(s);if(!kp){KP.set(s,kp=new P2D);for(const r of s.ink||[]){kp.moveTo(r[0],r[1]);for(let i=2;i<r.length;i+=2)kp.lineTo(r[i],r[i+1]);kp.closePath()}}c.save();c.translate(s.at[0],s.at[1]);c.scale(q,q);c.translate(-s.at[0],-s.at[1]);c.fillStyle='#fff';c.fill(p.f);c.fillStyle=c.strokeStyle=col;c.fill(kp);c.lineWidth=1.7*z/k/q;c.stroke(p.l);c.restore()}}
/* diámetro sobre cada tubo que se alcance a leer */
function netLabels(c,v,M,by,lay,z,seen){const k=v.k,N=M.base&&M.base.nets,one=(r,d,a,b,x)=>{const l=H(b[0]-a[0],b[1]-a[1])*k;if(!d||l<74*z)return;const X=((a[0]+b[0])/2-v.x)*k,Y=((a[1]+b[1])/2-v.y)*k;if(X<-40||Y<-20||X>v.w+40||Y>v.h+20)return;let g=Math.atan2(b[1]-a[1],b[0]-a[0]);if(g>PI/2-.01)g-=PI;else if(g<=-PI/2-.01)g+=PI;c.save();c.translate(X,Y);c.rotate(g);c.font=`600 ${11.5*z}px ${FONT}`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=3.5*z;c.lineJoin='round';c.strokeStyle='#ffffffe6';c.fillStyle=Rd.COL[r];const t=Rd.nom(r,d)+(x||''),h=-Math.max(Rd.wd(d)*k/2,1)-7.5*z;c.strokeText(t,0,h);c.fillText(t,0,h);c.restore()};
  if(k<.012)return;for(const s of by.tubo||[]){if(!lay['red:'+s.r]||!seen(s))continue;const o=M.els&&M.els[s.id]||{},l=s.line[0];let bi=0,bl=0;for(let i=0;i<l.length-2;i+=2){const q=H(l[i+2]-l[i],l[i+3]-l[i+1]);if(q>bl){bl=q;bi=i}}one(s.r,o.d||s.tube,[l[bi],l[bi+1]],[l[bi+2],l[bi+3]],o.s?'  '+String(o.s).replace('.',',')+'%':'')}
  if(N)for(const r in N.cats){if(!lay['red:'+r])continue;const c1=N.cats[r],S=c1.S;for(let i=0,j=0;j<c1.id.length;i+=7,j++)if((S[i]-S[i+3])**2+(S[i+2]-S[i+5])**2>(74*z/k)**2&&!(c1.id[j]in M.els))one(r,S[i+6],[S[i],S[i+2]],[S[i+3],S[i+5]])}}

/* ---------- Editor ---------- */
let E=null,V3=null;const T0='mover';
const shown=r=>r.ref&&E&&E.A0&&E.A0[r.num]?r.ref+(r.a-E.A0[r.num]):r.a;
const HTML=`<div class="top2"><button class="ib" id="edB" aria-label="Volver a Planos">${svg(IC.atras)}<span class="w">Planos</span></button><select id="edF" aria-label="Plano abierto"></select><span id="edSt" role="status"></span><span class="sp"></span>
<button class="ib" id="edU" aria-label="Deshacer">${svg(IC.undo)}</button><button class="ib" id="edR" aria-label="Rehacer">${svg(IC.redo)}</button><button class="ib" id="edDl" aria-label="Descargar el plano">${svg(IC.bajar)}<span class="w">Descargar</span></button></div>
<div class="esp" id="es" role="group" aria-label="Especialidad"></div>
<div class="vp" id="vp"><canvas id="cv"></canvas><canvas id="ov" tabindex="0" aria-label="Plano. Arrastra para mover la vista, usa la rueda o dos dedos para acercar"></canvas><button class="back" id="edP2">Volver al plano</button></div>
<div class="v3" id="v3"><canvas id="c3" aria-label="Vista 3D del plano"></canvas><button id="ed3">Ampliar 3D</button><div class="fl"><button id="v3f">Ver todo</button><button id="v3t">Desde arriba</button><button id="v3a" aria-pressed="false">Todo el edificio</button><button id="v3p" class="only">Volver al plano</button></div></div>
<div class="tools" id="tb" role="toolbar" aria-label="Herramientas"></div>
<div class="hint" id="hi" role="status"><span id="hiT"></span><input id="hiL" inputmode="decimal" autocomplete="off" aria-label="Largo en metros" hidden><span id="hiX" hidden>×</span><input id="hiW" inputmode="decimal" autocomplete="off" aria-label="Fondo en metros" hidden><select id="hiD" aria-label="Diámetro" hidden></select><button id="hiB">Listo</button></div>
<div class="zoom"><button id="zI" aria-label="Acercar">+</button><button id="zO" aria-label="Alejar">−</button><button id="zF" aria-label="Ver todo el plano" style="font-size:13px">Todo</button></div>
<aside class="pn idle" id="pn" aria-label="Propiedades"></aside><div class="wait" id="wt" hidden></div>`;
function shell(){let d=$('ed');if(d)return d;d=document.createElement('div');d.id='ed';d.className='ed';d.hidden=true;d.innerHTML=HTML;document.body.append(d);wire();return d}
const wait=(m,p)=>{const w=$('wt');w.hidden=!m;if(m)w.innerHTML=esc(m)+(p==null?'':`<div class="meter"><i style="width:${p}%"></i></div>`)};
const phone=()=>matchMedia('(max-width:900px)').matches;

/* algo que hacer apenas abra un plano */
const NEXT=new Map(),after=(id,f)=>NEXT.set(id,f);
async function open(id,esp){const big=esp==='3d';if(big)esp='';
  const d=info(id);if(!d||d.k==='lam'){location.hash='planos';return}
  shell().hidden=false;document.documentElement.style.overflow='hidden';if(E)close();
  $('ed').classList.remove('big');wait('Abriendo '+d.name+'…');const my=E={id,pid:PID,name:d.name,ref:d.base||null,rk:sheetKey(d),esp:Rd.EK[esp]?esp:'arq',undo:[],redo:[],sel:[],room:null,tool:T0,lay:{},v:{x:-3000,y:-3000,k:.1,w:1,h:1},pend:{},pane:null};
  head();bar();chips();
  try{const[b,l]=await Promise.all([getAll(d),getLib()]);if(E!==my)return;const els=parse(d.els);my.M=P.Modelo(b,els,l);/* un muro nuevo nace tan alto como los demás */mem2.h=P.common(Object.fromEntries(my.M.walls().map(w=>[w.id,{k:'muro',h:w.h}])))||2500;
    if(b){if(Object.keys(els).length){my.A0={};for(const r of P.Modelo(b,{},l).rooms())if(r.num)my.A0[r.num]=r.a}else{my.A0={};for(const r of my.M.rooms())if(r.num)my.A0[r.num]=r.a}}
    my.by=shapes(my.M);if(!esp&&b&&b.nets&&!my.M.walls().length)my.esp='todas';espLay();bar();chips();sizes();fit();wait('');redraw();
    if(!V3){V3=Vista3D($('c3'),{pick:i=>{if(E&&!E.tool3){select(i?[i]:[])}}})||{};if(V3.ok)requestAnimationFrame(function f(){requestAnimationFrame(f);if(E&&!document.hidden)V3.tick()});else $('v3').innerHTML='<p style="padding:16px">Este navegador no muestra 3D.</p>'}
    await new Promise(r=>setTimeout(r,30));if(E!==my)return;if(V3.ok){V3.ghost(my.esp!=='arq');V3.load(my.M,my.lay)}
    if(!b&&!Object.keys(els).length&&my.esp==='arq')tool('cuarto');else tool(T0);status(db?'':'No se guarda aquí');const nx=NEXT.get(id);if(nx){NEXT.delete(id);nx()}if(big&&V3.ok){swap(true);if(!$('v3a').hidden)whole()}
  }catch(e){if(E===my){wait(e.message||'No se pudo abrir el plano.');console.error(e)}}
}
/* ---------- Especialidades ---------- */
function espLay(){const e=Rd.EK[E.esp];for(const[n]of NET)E.lay['red:'+n]=e.red.includes(n)}
function chips(){const b=$('es'),x=b.scrollLeft,M=E.M;b.innerHTML=Rd.ESP.filter(e=>e.k!=='otras'||M&&Rd.has(M,e)).map(e=>`<button data-e="${e.k}" aria-pressed="${E.esp===e.k}">${e.k==='arq'||e.k==='todas'?'':`<i class="${M&&Rd.has(M,e)?'':'no'}" style="--c:${e.col}"></i>`}${e.n}</button>`).join('');b.scrollLeft=x;b.querySelectorAll('button').forEach(q=>q.onclick=()=>setEsp(q.dataset.e));const on=b.querySelector('[aria-pressed=true]');if(on&&(on.offsetLeft<b.scrollLeft||on.offsetLeft+on.offsetWidth>b.scrollLeft+b.clientWidth))b.scrollLeft=on.offsetLeft-16}
function setEsp(k){if(!E||!E.M||E.esp===k)return;if(E.tool!==T0)tool(T0);E.esp=k;espLay();E.sel=[];E.room=null;E.pane=null;E.hov=null;E.jn=null;bar();chips();if(V3&&V3.ok){V3.mark([]);V3.ghost(k!=='arq');V3.show(E.lay)}history.replaceState(null,'','#plano/'+encodeURIComponent(E.id)+(k==='arq'?'':'/'+k));tool(T0);redraw()}
function bar(){const t=$('tb');t.innerHTML=toolList().map(([k,n,x])=>`<button data-t="${k}" class="${x===1?'wide':x===2?'only':''}" aria-pressed="${E.tool===k}">${tIcon(k)}${n}</button>`).join('');
  t.querySelectorAll('button').forEach(b=>{const go=()=>{if(E&&E.M)tool(b.dataset.t===E.tool&&!E.pane?T0:b.dataset.t)};b.onclick=go;b.addEventListener('touchend',e=>{const t=e.changedTouches[0],r=b.getBoundingClientRect();e.preventDefault();if(t.clientX>=r.left&&t.clientX<=r.right&&t.clientY>=r.top&&t.clientY<=r.bottom)go()},{passive:false})})}
function close(){if(!E)return;flush(true);E=null;const w=$('wt');if(w)w.hidden=true}
function leave(){close();const e=$('ed');if(e)e.hidden=true;document.documentElement.style.overflow='';list()}
const status=t=>{$('edSt').textContent=t};
/* lista de pisos del mismo grupo */
function head(){const d=info(E.id),l=(d.fl?floors():others()).map(x=>[x.id,x.name]);if(!l.some(x=>x[0]===E.id))l.unshift([E.id,d.name]);
  $('edF').innerHTML=l.map(([i,n])=>`<option value="${esc(i)}" ${i===E.id?'selected':''}>${esc(n)}</option>`).join('');$('v3a').hidden=!d.fl||l.length<2;$('v3a').setAttribute('aria-pressed','false');btns()}
function btns(){$('edU').disabled=!E.undo.length;$('edR').disabled=!E.redo.length}

/* guardar: solo lo que cambió, una escritura a la vez */
let timer=0,busy=false;
function queue(ids){for(const i of ids)E.pend[i]=1;status(db?'Guardando…':'No se guarda aquí');clearTimeout(timer);timer=setTimeout(flush,700)}
async function flush(end){
  const e=E;if(!e||!e.M)return;const ids=Object.keys(e.pend);if(!ids.length&&!e.meta)return;if(busy&&!end){timer=setTimeout(flush,400);return}
  e.pend={};const els={};for(const i of ids){const v=e.M.mine(i);els[i]=v==null?null:JSON.stringify(v)}
  const D=box(e.pid).planos,old=D[e.id],now=Date.now(),th=thumb(e),rd=has(e.M),d={...(old&&!old.deleted?old:{name:e.name,base:e.ref}),els:{...((old&&!old.deleted&&old.els)||{}),...els},at:now,rd,deleted:false};if(th)d.th=th;D[e.id]=d;if(!db)return;
  busy=true;const w=where('planos',e.id,e.pid);try{await write(w,()=>old&&!old.deleted?db.doc(w).update({els,at:now,rd,...(th?{th}:{})}):db.doc(w).set(d));if(E===e)status('Guardado')}
  catch(x){for(const i of ids)e.pend[i]=1;if(E===e)status('Sin guardar');toast(x&&x.code==='invalid_argument'?'Este plano ya tiene demasiados cambios. Crea otro plano para seguir.':'No se pudo guardar el plano. Revisa tu conexión.');if(E===e)timer=setTimeout(flush,8000)}finally{busy=false}
}
/* especialidades que tienen algo dibujado en este piso */
const has=M=>Rd.ESP.filter(e=>e.k!=='arq'&&e.k!=='todas'&&Rd.has(M,e)).map(e=>e.k);
/* miniatura de un piso en una especialidad */
function tiny(M,by,k,w,h){const c=document.createElement('canvas');c.width=w=w||420;c.height=h=h||280;const x=c.getContext('2d'),e=Rd.EK[k||'arq'],lay={cuartos:false,medida:false,elec:false},b=extent(by,M);for(const[n]of NET)lay['red:'+n]=e.red.includes(n);x.fillStyle='#fff';x.fillRect(0,0,w,h);if(!b)return c;const q=Math.min(w*.943/(b[2]-b[0]),h*.914/(b[3]-b[1]));
  paint(x,{x:(b[0]+b[2])/2-w/2/q,y:(b[1]+b[3])/2-h/2/q,k:q,w,h},{M,by,rooms:M.base&&!M.base.flat?[]:M.rooms(),lay,print:1,z:.55,esp:e.k});return c}
const thumbOf=(M,by,k)=>{try{const c=tiny(M,by||shapes(M),k);for(const q of[.72,.5]){const u=c.toDataURL('image/webp',q);if(u.length<30000)return u}return null}catch(x){return null}},thumb=e=>thumbOf(e.M,e.by);
/* cambios que llegan de otra pantalla */
function sync(){if(!E||!E.M||busy||Object.keys(E.pend).length||g)return;const d=docs()[E.id];if(!d||!d.els)return;/* subieron una versión nueva de este piso desde otra pantalla */if(sheetKey(d)!==E.rk){toast('Este piso se actualizó.');open(E.id,E.esp==='arq'?'':E.esp);return}const p={};for(const i of new Set([...Object.keys(d.els),...Object.keys(E.M.els)])){const a=d.els[i]==null?undefined:d.els[i],m=E.M.mine(i),b=m==null?undefined:JSON.stringify(m);if(a!==b)p[i]=a===undefined?undefined:JSON.parse(a)}if(Object.keys(p).length)commit(p,true)}

/* cambios */
function commit(p,quiet){const ch=E.M.apply(p);E.by=shapes(E.M);E.snap=E.jn=null;/* si el 3D todavía no carga este piso, lo leerá completo al cargar */if(V3&&V3.ok&&V3.has(E.M))V3.update(ch);E.sel=E.sel.filter(i=>E.M.item(i));if(Object.keys(p).some(i=>i[0]==='~'||NK(p[i])))chips();redraw();if(!quiet)queue(Object.keys(p))}
const NK=o=>o===null||o&&(o.k==='tubo'||o.k==='punto');
function edit(p){const k=Object.keys(p);if(!k.length)return false;const rec={};for(const i of k)rec[i]=[E.M.mine(i),p[i]];E.undo.push(rec);if(E.undo.length>200)E.undo.shift();E.redo=[];commit(p);btns();panel();return true}
function step(a,b,n){const r=E[a].pop();if(!r)return;E[b].push(r);const p={};for(const i in r)p[i]=r[i][n];cancel();commit(p);btns();select(E.sel)}
const undo=()=>step('undo','redo',0),redo=()=>step('redo','undo',1);
/* arrastre: el cambio se ve en vivo y al soltar queda como un solo paso */
let L0=null;
function liveSet(fn){if(!L0)L0={};const back={};for(const i in L0)back[i]=L0[i];if(Object.keys(back).length)E.M.apply(back);const p=fn()||{};const q={...back};for(const i in p){if(!(i in L0))L0[i]=E.M.mine(i);q[i]=p[i]}const ch=E.M.apply(p);for(const i in back)ch.add(i);E.M.touch(ch);E.lift=new Set([...(E.lift||[]),...ch]);if(V3&&V3.ok)V3.update(ch,true);const n=E.lift.size;if(n!==E.liftN){E.liftN=n;base()}over()}
function liveEnd(){if(!L0)return;const rec={},p={};let any=false;for(const i in L0){const m=E.M.mine(i);if(JSON.stringify(L0[i])===JSON.stringify(m))continue;rec[i]=[L0[i],m];p[i]=m;any=true}L0=null;E.lift=null;E.liftN=0;if(any){E.undo.push(rec);E.redo=[];E.by=shapes(E.M);E.snap=E.jn=null;if(V3&&V3.ok)V3.update(Object.keys(p));queue(Object.keys(p))}btns();redraw();panel()}
function liveStop(){if(!L0)return;const b=L0;L0=null;E.lift=null;E.liftN=0;commit(b,true)}

/* ---------- Pantalla ---------- */
let raf=0,need=0;
function sizes(){const p=$('vp'),r=Math.min(2.5,devicePixelRatio||1),w=p.clientWidth,h=p.clientHeight;for(const c of[$('cv'),$('ov')]){c.width=Math.max(1,R(w*r));c.height=Math.max(1,R(h*r))}E.v.w=w;E.v.h=h;E.dpr=r}
const S=(x,y)=>[(x-E.v.x)*E.v.k,(y-E.v.y)*E.v.k],W=(x,y)=>[x/E.v.k+E.v.x,y/E.v.k+E.v.y];
/* sin nada que mostrar en 3D, una pista */
const FLAT={fondo:1,medida:1,texto:1,linea:1,zona:1,trazo:1},bare=()=>{const n=!!E&&!!E.M&&!E.M.base&&!Object.values(E.M.els).some(e=>e&&!FLAT[e.k]);if($('v3').classList.contains('nada')!==n)$('v3').classList.toggle('nada',n)};
function redraw(){need=3;bare();if(!raf)raf=requestAnimationFrame(frame)}function over(){need|=2;if(!raf)raf=requestAnimationFrame(frame)}function base(){need|=1;if(!raf)raf=requestAnimationFrame(frame)}
/* mientras se mueve la vista se desliza la imagen; al parar se dibuja nítida */
let cost=8,shot=null,lazy=0;
function frame(){raf=0;const n=need;need=0;if(!E||!E.by)return;
  if(n&1){const c=$('cv'),v=E.v;if(n&4&&cost>13&&shot){const s=v.k/shot.k;c.style.transform=`translate(${(shot.x-v.x)*v.k}px,${(shot.y-v.y)*v.k}px) scale(${s})`;c.style.transformOrigin='0 0';clearTimeout(lazy);lazy=setTimeout(()=>base(),110)}
    else{const t=performance.now(),x=c.getContext('2d');c.style.transform='';x.setTransform(E.dpr,0,0,E.dpr,0,0);x.clearRect(0,0,v.w,v.h);paint(x,v,{M:E.M,by:E.by,rooms:L0?E.RM:E.RM=E.M.rooms(),lay:$('ed').classList.contains('big')?{...E.lay,medida:false}:E.lay,skip:E.lift,esp:E.esp,z:$('ed').classList.contains('big')?.75:1});cost=performance.now()-t;shot={x:v.x,y:v.y,k:v.k}}}
  if(n&2||n&1)draw2()}
function pan(){need|=7;if(!raf)raf=requestAnimationFrame(frame)}
function bounds(by){let a=[1/0,1/0,-1/0,-1/0];for(const c in by)if(c!=='cuarto')for(const s of by[c]){a[0]=Math.min(a[0],s.bb[0]);a[1]=Math.min(a[1],s.bb[1]);a[2]=Math.max(a[2],s.bb[2]);a[3]=Math.max(a[3],s.bb[3])}return isFinite(a[0])?a:null}
function netBox(N){const a=[1/0,1/0,-1/0,-1/0];for(const k in N.cats){const S=N.cats[k].S;for(let i=0;i<S.length;i+=7)for(const o of[0,3]){a[0]=Math.min(a[0],S[i+o]);a[2]=Math.max(a[2],S[i+o]);a[1]=Math.min(a[1],S[i+o+2]);a[3]=Math.max(a[3],S[i+o+2])}}return isFinite(a[0])?a:null}
const extent=(by,M)=>{const a=bounds(by),n=M&&M.base&&M.base.nets&&!(by.muro||[]).length?netBox(M.base.nets):null;return a&&n?[Math.min(a[0],n[0]),Math.min(a[1],n[1]),Math.max(a[2],n[2]),Math.max(a[3],n[3])]:a||n||[-4000,-3000,4000,3000]};
function fit(b,m){const v=E.v,big=!$('ed').classList.contains('big');b=b||extent(big||!(E.by.muro||[]).length?E.by:{...E.by,medida:[],texto:[]},E.M);const ph=phone(),top=big?(ph?70:64):8,bot=big?(ph?92:96):8,sd=big?28:8,w=v.w-sd*2,h=v.h-top-bot;v.k=Math.max(.0004,Math.min(1.2,w/(b[2]-b[0]),h/(b[3]-b[1]))*(m||1));v.x=(b[0]+b[2])/2-(sd+w/2)/v.k;v.y=(b[1]+b[3])/2-(top+h/2)/v.k;redraw()}
function zoom(f,x,y){const v=E.v,[a,b]=W(x,y);v.k=Math.max(.0004,Math.min(3,v.k*f));v.x=a-x/v.k;v.y=b-y/v.k;pan()}

/* ---------- Imán ---------- */
function snaps(){if(E.snap)return E.snap;const p=[],put=(x,y,k)=>p.push([R(x),R(y),k]);for(const w of E.M.walls()){const f=fr(w),h=w.e/2;put(w.a[0],w.a[1],3);put(w.b[0],w.b[1],3);for(const s of[0,f.l])for(const c of[-h,h])put(...at(w,f,s,c),w.own?1:2)}
  for(const s of E.by.columna||[])for(const r of s.fill)if(r.length<24)for(let i=0;i<r.length;i+=2)put(r[i],r[i+1],1);for(const s of E.by.linea||[])for(const r of s.line)for(let i=0;i<r.length;i+=2)put(r[i],r[i+1],1);return E.snap=p}
function wallAt(p,t){let b=null,bd=1e9;for(const w of E.M.walls()){const f=fr(w),[s,c]=loc(w,f,p),d=Math.max(Math.abs(c)-w.e/2,-s,s-f.l);if(d<t&&d+Math.abs(c)*.02<bd){bd=d+Math.abs(c)*.02;b={w,f,s,c}}}return b}
/* devuelve punto exacto, guías y qué lo atrajo. from = punto anterior (rectas a 0, 45 y 90°) */
function snap(p,from,o){o=o||{};const k=E.v.k,t=(E.touch?20:11)/k,q=(k>.25?10:50),rn=x=>R(x/q)*q,L=[];let b=null,bd=t;
  for(const[x,y,w]of snaps()){if(o.axis&&w!==3)continue;const d=H(x-p[0],y-p[1])/(w===3?1.25:1);if(d<bd){bd=d;b=[x,y]}}
  if(b)return{p:b,dot:1,L};
  const wa=wallAt(p,o.axis?t:t*.6);
  if(from){const dx=p[0]-from[0],dy=p[1]-from[1],l=H(dx,dy),a=Math.atan2(dy,dx),C=[0,45,90,135].map(x=>x*PI/180),w0=wallAt(from,30);if(w0){const g=Math.atan2(w0.f.uz,w0.f.ux);C.push(g,g+PI/2)}if(E.dir!=null)C.push(E.dir,E.dir+PI/2);let bA=null,bE=7*PI/180;for(const c of C){let e=Math.abs(((a-c)%PI+PI*1.5)%PI-PI/2);if(e<bE){bE=e;bA=c}}
    if(bA!==null){const u=[Math.cos(bA),Math.sin(bA)];let s=dx*u[0]+dy*u[1],hit=false;L.push([from,u]);
      if(wa&&o.axis){const x=P.meet(from,u,wa.w.a,[wa.f.ux,wa.f.uz]);if(x&&H(x[0]-p[0],x[1]-p[1])<t*1.6)return{p:x.map(R),dot:1,L}}
      for(const[x,y]of snaps()){const e=(x-from[0])*u[0]+(y-from[1])*u[1];if(Math.abs(e-s)<t*.8&&Math.abs(e)>60){s=e;hit=[x,y];break}}
      if(hit)L.push([hit,[-u[1],u[0]]]);else s=rn(s);return{p:[from[0]+u[0]*s,from[1]+u[1]*s].map(R),L}}
    if(wa&&o.axis)return{p:at(wa.w,wa.f,Math.max(0,Math.min(wa.f.l,rn(wa.s))),0).map(R),dot:1,L};const s=rn(l);return{p:[from[0]+dx/l*s||from[0],from[1]+dy/l*s||from[1]].map(R),L}}
  if(wa&&o.axis)return{p:at(wa.w,wa.f,Math.max(0,Math.min(wa.f.l,rn(wa.s))),0).map(R),dot:1,L};
  let x=rn(p[0]),y=rn(p[1]),gx=null,gy=null;for(const[a,c]of snaps()){if(Math.abs(a-p[0])<t*.6&&!gx){x=a;gx=[a,c]}if(Math.abs(c-p[1])<t*.6&&!gy){y=c;gy=[a,c]}}if(gx)L.push([gx,[0,1]]);if(gy)L.push([gy,[1,0]]);return{p:[x,y],L}}
/* uniones de la especialidad abierta: aparatos, vértices y puntas de tubo */
const esp=()=>Rd.EK[E.esp],onE=r=>esp().red.includes(r);
function joints(){if(E.jn)return E.jn;const o=[],M=E.M,N=M.base&&M.base.nets;for(const id in M.els){const q=M.els[id];if(!q||!onE(q.r))continue;if(q.k==='punto')o.push({p:q.p,y:q.y||0,id,pt:1});else if(q.k==='tubo'){const Y=Rd.heights(q);q.p.forEach((p,i)=>o.push({p,y:Y[i],id,r:q.r}))}}
  if(N)for(const r of esp().red){const c=N.cats[r];if(!c||E.lay['red:'+r]===false)continue;for(let i=0,j=0;j<c.id.length;i+=7,j++){if(c.id[j]in M.els)continue;const S=c.S;o.push({p:[S[i],S[i+2]],y:S[i+1],id:c.id[j],r},{p:[S[i+3],S[i+5]],y:S[i+4],id:c.id[j],r})}}return E.jn=o}
/* tubo más cercano: recorre lo dibujado y lo que trae el modelo */
function tubeAt(p,t,skip){let b=null,bd=t;const M=E.M,N=M.base&&M.base.nets,seg=(ax,ay,az,bx,by,bz,d,id,r,i)=>{const ex=bx-ax,ez=bz-az,l=ex*ex+ez*ez,u=l?Math.max(0,Math.min(1,((p[0]-ax)*ex+(p[1]-az)*ez)/l)):0,q=Math.max(0,H(p[0]-ax-u*ex,p[1]-az-u*ez)-d/2);if(q<bd){bd=q;b={id,r,i,d:q,p:[ax+u*ex,az+u*ez],y:ay+(by-ay)*u,a:[ax,az],u:l?[ex/Math.sqrt(l),ez/Math.sqrt(l)]:[1,0],w:d}}};
  for(const id in M.els){const o=M.els[id];if(!o||o.k!=='tubo'||id===skip||!E.lay['red:'+o.r])continue;const Y=Rd.heights(o);for(let i=1;i<o.p.length;i++)seg(o.p[i-1][0],Y[i-1],o.p[i-1][1],o.p[i][0],Y[i],o.p[i][1],Rd.wd(o.d),id,o.r,i)}
  if(N)for(const r in N.cats){if(!E.lay['red:'+r])continue;const c=N.cats[r],S=c.S;for(let i=0,j=0;j<c.id.length;i+=7,j++)if(!(c.id[j]in M.els))seg(S[i],S[i+1],S[i+2],S[i+3],S[i+4],S[i+5],S[i+6],c.id[j],r,1)}return b}
/* imán para tubos: primero aparatos y puntas, luego un tubo a mitad de camino, luego recto a 45 y 90° */
function nsnap(p,from){const k=E.v.k,t=(E.touch?22:13)/k;let b=null,bd=t;for(const q of joints()){if(from&&H(q.p[0]-from[0],q.p[1]-from[1])<20)continue;const d=H(q.p[0]-p[0],q.p[1]-p[1])*(q.pt?.75:1);if(d<bd){bd=d;b=q}}if(b)return{p:b.p.slice(),y:b.y,on:b.id,pt:b.pt,dot:1,L:[]};
  const w=tubeAt(p,t*.7,from&&TL.tubo.id);if(w&&onE(w.r)){let q=w.p;if(from){for(const g of[0,PI/2,PI/4,-PI/4,w.u&&Math.atan2(w.u[1],w.u[0])+PI/2]){const x=P.meet(from,[Math.cos(g),Math.sin(g)],w.a,w.u);if(x&&H(x[0]-p[0],x[1]-p[1])<t*1.3){q=x;break}}}return{p:q.map(R),y:R(w.y),on:w.id,dot:1,L:[]}}
  const s=snap(p,from);return s}
/* sitio de un aparato: contra el muro mirando al cuarto, sobre su tubo, o en el centro del cuarto */
function spot(t,p){const D=Rd.PT[t],k=E.v.k,q=k>.12?10:50,rn=x=>R(x/q)*q;
  if(t==='llave'){const w=tubeAt(p,(E.touch?26:18)/k);if(w)return{p:w.p.map(R),g:+Math.atan2(w.u[1],w.u[0]).toFixed(4),y:R(w.y),r:w.r,L:[],dot:1}}
  if(D.w){const w=wallAt(p,Math.max(700,(E.touch?44:34)/k));if(w){const c=w.c>=0?1:-1,s=Math.max(60,Math.min(w.f.l-60,rn(w.s)));return{p:at(w.w,w.f,s,c*w.w.e/2).map(R),g:+(Math.atan2(w.f.uz,w.f.ux)+(c>0?0:PI)).toFixed(4),w,s,L:[]}}}
  const L=[];let x=rn(p[0]),y=rn(p[1]),gx,gy;const T=(E.touch?20:12)/k,r=E.M.rooms().find(r=>G.inside(p[0],p[1],r.f)),C=[];if(r&&!D.w){let b=[1/0,1/0,-1/0,-1/0];for(let i=0;i<r.f.length;i+=2){b[0]=Math.min(b[0],r.f[i]);b[1]=Math.min(b[1],r.f[i+1]);b[2]=Math.max(b[2],r.f[i]);b[3]=Math.max(b[3],r.f[i+1])}C.push([(b[0]+b[2])/2,(b[1]+b[3])/2])}
  for(const i in E.M.els){const o=E.M.els[i];if(o&&o.k==='punto'&&(o.t===t||Rd.PT[o.t].w!==1&&onE(o.r)))C.push(o.p)}
  for(const c of C){if(!gx&&Math.abs(c[0]-p[0])<T){x=R(c[0]);gx=c}if(!gy&&Math.abs(c[1]-p[1])<T){y=R(c[1]);gy=c}}if(gx)L.push([gx,[0,1]]);if(gy)L.push([gy,[1,0]]);return{p:[x,y],g:0,L,dot:!!(gx&&gy)}}
/* un mueble se pega al muro que tenga cerca y le da la espalda */
function stick(p,d,r){const w=wallAt(p,d[1]/2+Math.max(160,18/E.v.k));if(!w)return{p:p.map(x=>R(x/10)*10),r};const s=w.c>=0?1:-1,a=Math.atan2(w.f.uz,w.f.ux)+(s>0?0:PI),q=Math.max(0,Math.min(w.f.l,w.s));return{p:at(w.w,w.f,R(q/10)*10,s*(w.w.e/2+d[1]/2+4)).map(R),r:+Math.atan2(Math.sin(a),Math.cos(a)).toFixed(5),w}}

/* ---------- Capa de encima ---------- */
const BL='#1d4dff';
function draw2(){const c=$('ov').getContext('2d'),v=E.v;c.setTransform(E.dpr,0,0,E.dpr,0,0);c.clearRect(0,0,v.w,v.h);if($('ed').classList.contains('big'))return;
  const mmx=f=>{c.save();c.scale(v.k,v.k);c.translate(-v.x,-v.y);f();c.restore()};
  if(E.lift){const by={};for(const i of E.lift){const s=E.M.shape(i);if(s)(by[s.c]=by[s.c]||[]).push(clean(s))}paint(c,v,{M:{base:1,els:E.M.els},by,rooms:[],lay:E.lay,print:1,over:E.esp!=='arq'})}
  if(E.lay.cambios)mmx(()=>{c.lineWidth=2/v.k;for(const i of Object.keys(E.M.els)){const o=E.M.els[i];if(!o||o.k==='cuarto'||o.k==='fondo')continue;const b=E.M.base&&E.M.base.by.get(i);if(b&&(o.x||o.m||o.k)){const r=E.M.base.rings(b);c.beginPath();for(const l of r.fill.length?r.fill:r.line)l.forEach((_,j)=>j%2||(j?c.lineTo(l[j],l[j+1]):c.moveTo(l[0],l[1])));c.setLineDash([90,60]);c.strokeStyle='#c9300a';c.stroke();c.setLineDash([])}if(!o.x){const s=E.M.shape(i);if(s){c.strokeStyle='#0a9a4a';c.stroke(pth(s).f);if(!s.fill.length)c.stroke(pth(s).l)}}}});
  if(E.room)mmx(()=>{const f=E.room.f;c.beginPath();for(let i=0;i<f.length;i+=2)i?c.lineTo(f[i],f[i+1]):c.moveTo(f[0],f[1]);c.closePath();c.fillStyle='#1d4dff1c';c.fill();c.strokeStyle=BL;c.lineWidth=2/v.k;c.stroke()});
  if(E.hov&&!E.sel.includes(E.hov)){const s=E.M.shape(E.hov);if(s)mmx(()=>{c.strokeStyle='#1d4dff88';c.lineWidth=2/v.k;c.stroke(s.fill.length?pth(s).f:pth(s).l)})}
  if(E.sel.length)mmx(()=>{for(const i of E.sel){const s=E.M.shape(i);if(!s)continue;const p=pth(s);c.fillStyle='#1d4dff2e';c.fill(p.f);c.strokeStyle=BL;const fine=s.fill.length+s.line.length>14;c.lineWidth=(fine?1:2.2)/v.k;c.globalAlpha=fine?.55:1;c.stroke(s.fill.length?p.f:p.l);c.globalAlpha=1}});
  for(const h of handles()){const[x,y]=S(h.p[0],h.p[1]);if(h.from){const[a,b]=S(h.from[0],h.from[1]);c.strokeStyle=BL;c.lineWidth=1.5;c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke()}c.beginPath();c.arc(x,y,E.touch?10:7,0,7);c.fillStyle='#fff';c.fill();c.strokeStyle=BL;c.lineWidth=2.5;c.stroke()}
  const w1=E.sel.length===1&&E.M.wall(E.sel[0]);if(w1&&E.M.item(E.sel[0]).c==='muro')dim(c,w1.a,w1.b,w1.e/2);
  const t=TL[E.tool];if(t&&t.draw)t.draw(c,mmx);if(g&&g.box){c.strokeStyle=BL;c.fillStyle='#1d4dff1c';c.lineWidth=1.5;const q=[Math.min(g.x0,g.x),Math.min(g.y0,g.y),Math.abs(g.x-g.x0),Math.abs(g.y-g.y0)];c.fillRect(...q);c.strokeRect(...q)}
}
/* cota rápida en pantalla */
function dim(c,a,b,o,t,far){const A=S(a[0],a[1]),B=S(b[0],b[1]),l=H(B[0]-A[0],B[1]-A[1]);if(l<26)return;let n=[-(B[1]-A[1])/l,(B[0]-A[0])/l];if(far){const F=S(far[0],far[1]);if((A[0]-F[0])*n[0]+(A[1]-F[1])*n[1]<0)n=[-n[0],-n[1]]}else if(n[1]>0||n[1]===0&&n[0]>0)n=[-n[0],-n[1]];const k=(o||0)*E.v.k+(Math.abs(n[0])>.7?40:20),x=(A[0]+B[0])/2+n[0]*k,y=(A[1]+B[1])/2+n[1]*k;pill(c,x,y,t||cm(H(b[0]-a[0],b[1]-a[1])))}
function pill(c,x,y,t){c.font=`600 14px ${FONT}`;const w=c.measureText(t).width+18;c.fillStyle=BL;c.beginPath();c.roundRect?c.roundRect(x-w/2,y-13,w,26,13):c.rect(x-w/2,y-13,w,26);c.fill();c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y+1)}
function guides(c,L){c.strokeStyle='#1d4dff66';c.lineWidth=1;c.setLineDash([5,5]);for(const[p,u]of L||[]){const[x,y]=S(p[0],p[1]);c.beginPath();c.moveTo(x-u[0]*4000,y-u[1]*4000);c.lineTo(x+u[0]*4000,y+u[1]*4000);c.stroke()}c.setLineDash([])}
function mark(c,s){const[x,y]=S(s.p[0],s.p[1]);c.beginPath();if(s.dot)c.arc(x,y,6,0,7);else{c.moveTo(x-9,y);c.lineTo(x+9,y);c.moveTo(x,y-9);c.lineTo(x,y+9)}c.strokeStyle=BL;c.lineWidth=2;if(s.dot){c.fillStyle='#fff';c.fill()}c.stroke()}
const ringPath=(c,r)=>{for(let i=0;i<r.length;i+=2)i?c.lineTo(r[i],r[i+1]):c.moveTo(r[0],r[1]);c.closePath()};
function ghost(mmx,c,els){const M=P.Modelo(E.M.base,{...E.M.els,...els},E.M.lib),o=[];for(const i in els){const s=M.shape(i);if(s)o.push(s)}mmx(()=>{for(const s of o){const p=pth(s);c.fillStyle='#1d4dff30';c.fill(p.f);c.strokeStyle=BL;c.lineWidth=1.8/E.v.k;c.stroke(p.f);c.stroke(p.l)}})}

/* ---------- Elegir ---------- */
function pick(p){if(E.esp!=='arq'){const t=(E.touch?16:7)/E.v.k,q=big1(E.v.k,1);let b=null,bd=t;for(const s of E.by.punto||[]){if(!E.lay['red:'+s.r])continue;const x=s.at[0]+(p[0]-s.at[0])/q,y=s.at[1]+(p[1]-s.at[1])/q,c=s.bb,d=H(Math.max(c[0]-x,0,x-c[2]),Math.max(c[1]-y,0,y-c[3]))*q;if(d<bd){bd=d;b=s.id}}if(b)return b;
    const w=tubeAt(p,t);if(w)return w.id;for(const s of[...(E.by.texto||[]),...(E.by.medida||[])]){const c=s.bb;if(p[0]>c[0]-t&&p[0]<c[2]+t&&p[1]>c[1]-t&&p[1]<c[3]+t&&(s.text||near1(s,p)<t))return s.id}
    if(E.esp==='ele'||E.esp==='todas')for(const s of E.by.elec||[]){const c=s.bb;if(p[0]>c[0]-t&&p[0]<c[2]+t&&p[1]>c[1]-t&&p[1]<c[3]+t)return s.id}return null}
  const t=(E.touch?14:6)/E.v.k,near=[];const cls=['texto','medida','columna','puerta','ventana','muro','elec','bano','mueble','baranda','escalera','otro','acabado','linea'];
  for(const c of[...cls,...Object.keys(E.by).filter(c=>!cls.includes(c)&&!['losa','piso','zocalo','fondo','cuarto'].includes(c))]){if(E.lay[layer(c)]===false)continue;const l=E.by[c]||[];for(let i=l.length-1;i>=0;i--){const s=l[i],b=s.bb;if(p[0]<b[0]-t||p[0]>b[2]+t||p[1]<b[1]-t||p[1]>b[3]+t)continue;
      if(s.text||s.fill.some(r=>G.inside(p[0],p[1],r)))return s.id;let d=1e9;for(const r of[...s.fill,...s.line])for(let k=0,n=r.length;k<n-2;k+=2){const ex=r[k+2]-r[k],ey=r[k+3]-r[k+1],q=ex*ex+ey*ey,u=q?Math.max(0,Math.min(1,((p[0]-r[k])*ex+(p[1]-r[k+1])*ey)/q)):0;d=Math.min(d,H(p[0]-r[k]-u*ex,p[1]-r[k+1]-u*ey))}if(d<t)near.push([d+(c==='elec'?t*.4:0),s.id])}}
  near.sort((a,b)=>a[0]-b[0]);return near.length?near[0][1]:null}
const near1=(s,p)=>{let d=1e9;for(const r of s.line)for(let k=0;k<r.length-2;k+=2){const ex=r[k+2]-r[k],ey=r[k+3]-r[k+1],q=ex*ex+ey*ey,u=q?Math.max(0,Math.min(1,((p[0]-r[k])*ex+(p[1]-r[k+1])*ey)/q)):0;d=Math.min(d,H(p[0]-r[k]-u*ex,p[1]-r[k+1]-u*ey))}return d};
function select(ids,room){if(!E)return;E.sel=ids;E.room=room||null;if(V3&&V3.ok)V3.mark(ids);E.pane=null;over();panel()}
/* agarres: puntas del muro y giro */
function handles(){if(E.tool!=='mover'||E.sel.length!==1||L0&&!(g&&g.h))return[];const id=E.sel[0],it=E.M.item(id);if(!it)return[];if(it.c==='muro'){const w=E.M.wall(id);return w?[{p:w.a,k:'end',e:0},{p:w.b,k:'end',e:1}]:[]}if(it.k==='medida')return[{p:it.a,k:'da'},{p:it.b,k:'db'}];if(it.c==='tubo')return it.p.map((q,i)=>({p:q,k:'vx',i})).filter((h,i,l)=>!i||H(h.p[0]-l[i-1].p[0],h.p[1]-l[i-1].p[1])>20);if(it.k==='punto')return[];
  if(it.k==='mueble'||it.k==='columna'||it.k==='pieza'&&!['puerta','ventana','baranda','escalera','acabado','linea'].includes(it.c)){const c=E.M.center(id),a=it.k==='pieza'?(it.m||[0,0,0])[2]:it.r||0,s=E.M.shape(id),r=Math.max(s.bb[2]-s.bb[0],s.bb[3]-s.bb[1])/2+30/E.v.k;return[{p:[c[0]+Math.sin(a)*r,c[1]-Math.cos(a)*r],from:c,k:'rot'}]}return[]}

/* ---------- Gestos ---------- */
const ptr=new Map();let g=null,space=false;
function down(e){if(!E||!E.M)return;const o=$('ov'),b=o.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;if(document.activeElement&&document.activeElement!==o&&document.activeElement.blur)document.activeElement.blur();o.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[x,y]);E.touch=e.pointerType!=='mouse';
  if(ptr.size===2){if(g&&g.live)liveStop();TL[E.tool].abort&&TL[E.tool].abort();const[a,c]=[...ptr.values()];g={pinch:H(a[0]-c[0],a[1]-c[1]),cx:(a[0]+c[0])/2,cy:(a[1]+c[1])/2};return}if(ptr.size>2)return;
  g={x0:x,y0:y,x,y,p0:W(x,y)};if(e.button===1||e.button===2||space){g.pan=1;return}
  if(E.tool==='mover'){const h=handles().find(h=>{const q=S(h.p[0],h.p[1]);return H(q[0]-x,q[1]-y)<(E.touch?24:13)});if(h){g.h=h;return}if(e.shiftKey&&!E.touch){g.box=1;return}g.hit=pick(g.p0);if(g.hit&&E.sel.includes(g.hit))g.drag=1;else g.pan=1}else TL[E.tool].down&&TL[E.tool].down(g.p0,e)}
function move(e){if(!E||!E.M)return;const b=$('ov').getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
  if(!ptr.has(e.pointerId)){if(e.pointerType!=='mouse')return;E.touch=false;const p=W(x,y);E.mouse=[x,y];if(E.tool==='mover'){const h=pick(p);const hh=handles().some(h=>{const q=S(h.p[0],h.p[1]);return H(q[0]-x,q[1]-y)<13});$('ov').style.cursor=hh?'crosshair':h?(E.sel.includes(h)?'move':'pointer'):'grab';if(h!==E.hov){E.hov=h;over()}}else TL[E.tool].hover&&TL[E.tool].hover(p,e);return}
  const o=ptr.get(e.pointerId);ptr.set(e.pointerId,[x,y]);if(!g)return;
  if(g.pinch){if(ptr.size<2)return;const[a,c]=[...ptr.values()],d=H(a[0]-c[0],a[1]-c[1]),mx=(a[0]+c[0])/2,my=(a[1]+c[1])/2;E.v.x-=(mx-g.cx)/E.v.k;E.v.y-=(my-g.cy)/E.v.k;zoom(d/g.pinch,mx,my);g.pinch=d;g.cx=mx;g.cy=my;return}
  if(!g.moved&&H(x-g.x0,y-g.y0)>(E.touch?9:4))g.moved=1;if(!g.moved)return;g.x=x;g.y=y;const p=W(x,y);
  if(g.h){g.live=1;hold(1);grip(g.h,p,e);return}
  if(g.box){over();return}
  if(g.drag){g.live=1;hold(1);dragSel(p,e);return}
  if(g.pan){E.v.x-=(x-o[0])/E.v.k;E.v.y-=(y-o[1])/E.v.k;pan();return}
  TL[E.tool].drag&&TL[E.tool].drag(p,e)}
function up(e){if(!E||!ptr.has(e.pointerId))return;ptr.delete(e.pointerId);const q=g;if(!q)return;if(q.pinch){if(!ptr.size)g=null;base();return}g=null;if(!E.M)return;
  if(e.type==='pointercancel'){if(q.live)liveStop();hold(0);return}
  if(q.live){hold(0);liveEnd();return}
  if(q.box&&E.esp!=='arq'){const a=W(Math.min(q.x0,q.x),Math.min(q.y0,q.y)),b=W(Math.max(q.x0,q.x),Math.max(q.y0,q.y)),l=[],N=E.M.base&&E.M.base.nets,on=(x,y)=>x>=a[0]&&x<=b[0]&&y>=a[1]&&y<=b[1];for(const c of['punto','tubo'])for(const s of E.by[c]||[])if(E.lay['red:'+s.r]&&on(s.bb[0],s.bb[1])&&on(s.bb[2],s.bb[3]))l.push(s.id);if(N)for(const r of esp().red){const c=N.cats[r];if(c)c.id.forEach((id,j)=>{const S=c.S,i=j*7;if(!(id in E.M.els)&&on(S[i],S[i+2])&&on(S[i+3],S[i+5]))l.push(id)})}select(l);return}
  if(q.box){const a=W(Math.min(q.x0,q.x),Math.min(q.y0,q.y)),b=W(Math.max(q.x0,q.x),Math.max(q.y0,q.y)),l=[];for(const c in E.by)if(!['losa','piso','zocalo','fondo','cuarto'].includes(c)&&E.lay[layer(c)]!==false)for(const s of E.by[c])if(s.bb[0]>=a[0]&&s.bb[1]>=a[1]&&s.bb[2]<=b[0]&&s.bb[3]<=b[1])l.push(s.id);select(l);return}
  if(q.pan&&q.moved){base();return}
  if(E.tool==='mover'){if(q.moved)return;const p=W(q.x0,q.y0),h=q.hit||pick(p);if(h){select(e.shiftKey&&E.sel.length?(E.sel.includes(h)?E.sel.filter(i=>i!==h):[...E.sel,h]):[h])}else select([],E.esp==='arq'&&E.lay.cuartos!==false&&E.M.rooms().find(r=>G.inside(p[0],p[1],r.f)));return}
  if(q.pan)return;TL[E.tool].up&&TL[E.tool].up(W(q.moved?q.x:q.x0,q.moved?q.y:q.y0),q.moved,e)}
const hold=v=>$('pn').classList.toggle('drag',!!v);
/* arrastrar lo elegido */
const rq=()=>E.v.k>.12?10:50;
function dragSel(p,e){const dx=p[0]-g.p0[0],dy=p[1]-g.p0[1],q=rq(),rn=x=>R(x/q)*q,M=E.M;
  if(E.sel.length>1){liveSet(()=>M.moveBy(E.sel.filter(i=>{const o=M.item(i);return o&&!(o.w)}),rn(dx),rn(dy)));return}
  const id=E.sel[0];if(!L0){const it=M.item(id);g.it=it;if(it.c==='muro'){const w=M.wall(id);if(w){const f=fr(w);g.f=f;g.free=!M.walls().some(v=>{if(v.id===id)return false;const h=fr(v);return[w.a,w.b].some(P=>{const[s,c]=loc(v,h,P);return Math.abs(c)<=v.e/2+50&&s>-v.e/2-50&&s<h.l+v.e/2+50})||[v.a,v.b].some(P=>{const[s,c]=loc(w,f,P);return Math.abs(c)<=w.e/2+50&&s>-50&&s<f.l+50})})}else g.free=1}else if(it.w||it.k==='pieza'&&(it.c==='puerta'||it.c==='ventana')&&M.slot(it.b))g.gap=it.w?fr(M.wall(it.w)):M.slot(it.b).f;g.c=M.center(id)}
  const it=g.it;
  if(it.k==='punto'){const s=spot(it.t,[g.c[0]+dx,g.c[1]+dy]);g.L=s.L;liveSet(()=>{const q=M.moveJoint(id,0,s.p);q[id]={...q[id],...(s.w||it.t==='llave'?{g:s.g}:{})};return q});return}
  if(it.c==='muro'&&!g.free){const k=rn(dx*g.f.nx+dy*g.f.nz);g.say=cm(Math.abs(k));liveSet(()=>M.moveWall(id,k));return}
  if(g.gap){const s=rn(dx*g.gap.ux+dy*g.gap.uz);liveSet(()=>M.moveGap(id,s));return}
  if(it.k==='medida'){const f=fr(it);liveSet(()=>({[id]:{...strip(it),o:R(((p[0]-it.a[0])*f.nx+(p[1]-it.a[1])*f.nz)/50)*50}}));return}
  if(it.k==='mueble'&&!e.altKey){const l=M.lib.by.get(it.i),d=it.d||[l.d[0],l.d[2]],s=stick([g.c[0]+dx,g.c[1]+dy],d,it.r||0);liveSet(()=>({[id]:{...strip(it),p:s.p,r:s.r}}));return}
  liveSet(()=>M.moveBy([id],rn(dx),rn(dy)))}
const strip=it=>({...(E.M.els[it.id]||E.M.tube(it.id))});
function grip(h,p,e){const id=E.sel[0],M=E.M,it=g.it||(g.it=M.item(id));
  if(h.k==='end'){if(!g.w)g.w=M.wall(id);const o=h.e?g.w.a:g.w.b,l0=L0;const s=snap(p,o,{axis:1});g.L=s.L;liveSet(()=>M.moveEnd(id,h.e,s.p));return}
  if(h.k==='rot'){const c=g.c||(g.c=M.center(id));let a=Math.atan2(p[0]-c[0],-(p[1]-c[1]));if(!e.altKey){const st=PI/12,w=wallAt(c,2500);let b=R(a/st)*st;if(w){const u=Math.atan2(w.f.uz,w.f.ux);for(let i=0;i<4;i++){const x=u+i*PI/2,d=Math.atan2(Math.sin(a-x),Math.cos(a-x));if(Math.abs(d)<.09)b=x}}a=b}const a0=it.k==='pieza'?(it.m||[0,0,0])[2]||0:it.r||0;liveSet(()=>M.turn(id,a-a0));return}
  if(h.k==='vx'){E.jn=null;const q=it.p[h.i-1]||it.p[h.i+1];if(!L0)joints();const o=it.p[h.i],s=nsnap(p,q);if(H(s.p[0]-o[0],s.p[1]-o[1])<1){liveSet(()=>({}));return}liveSet(()=>M.moveJoint(id,h.i,s.p));return}
  const s=snap(p,h.k==='da'?it.b:it.a);liveSet(()=>({[id]:{...strip(it),[h.k==='da'?'a':'b']:s.p}}))}

/* ---------- Herramientas ---------- */
const put=(o,id)=>{id=id||uid();return edit({[id]:o})?id:null};
let mem2={e:120,h:2500,door:900,win:1500,lib:null,dia:{},alt:{},py:{}};
const ends=a=>a&&{A:a};
const TL={
  mover:{},
  muro:{A:null,B:null,first:null,
    hint(){return this.A?['Toca donde termina',mt(this.B?H(this.B.p[0]-this.A[0],this.B.p[1]-this.A[1]):0)]:['Toca donde empieza el muro']},
    hover(p){this.B=snap(p,this.A,{axis:1});over();tip()},down(p){this.held=!this.A;if(!this.A){this.A=snap(p,null,{axis:1}).p;this.first=this.first||this.A}this.B=snap(p,this.A,{axis:1});tip();over()},drag(p){this.B=snap(p,this.A,{axis:1});over();tip()},
    up(p,moved){if(this.held&&!moved){this.B=null;tip();over();return}this.B=snap(p,this.A,{axis:1});this.add(this.B.p)},
    add(b){const a=this.A;if(!a||H(a[0]-b[0],a[1]-b[1])<80)return;const n=E.M.rooms().length;put({k:'muro',a,b,e:mem2.e,h:mem2.h,y:0});E.dir=Math.atan2(b[1]-a[1],b[0]-a[0]);const cl=this.first&&H(b[0]-this.first[0],b[1]-this.first[1])<5;if(cl||wallEnd(b)){this.A=this.first=null;const r=E.M.rooms();if(r.length>n)toast('Cuarto cerrado: '+m2(Math.min(...r.map(x=>x.a).filter(x=>x>.6)))+'.')}else this.A=b;this.B=null;tip();over()},
    len(v){if(!this.A||!this.B)return;const b=this.B.p,l=H(b[0]-this.A[0],b[1]-this.A[1])||1;this.add([this.A[0]+(b[0]-this.A[0])/l*v,this.A[1]+(b[1]-this.A[1])/l*v].map(R))},
    abort(){if(this.held){this.A=null;if(this.first&&!E.undo.length)this.first=null}this.B=null},stop(){const a=!!this.A;this.A=this.B=this.first=null;return a},
    draw(c,mmx){if(this.B)guides(c,this.B.L);if(this.A&&this.B&&H(this.B.p[0]-this.A[0],this.B.p[1]-this.A[1])>40){const o={k:'muro',a:this.A,b:this.B.p,e:mem2.e,h:mem2.h,y:0};ghost(mmx,c,{__g:o});dim(c,o.a,o.b,mem2.e/2)}else if(this.A)mark(c,{p:this.A,dot:1});if(this.B)mark(c,this.B)}},
  cuarto:{A:null,B:null,
    hint(){if(!this.A)return['Toca una esquina y arrastra hasta la otra'];const d=this.dims();return['Medida por dentro',d?mt(d[0]):'0,00',d?mt(d[1]):'0,00']},
    dims(){if(!this.A||!this.B)return null;const u=this.u,x=this.B.p[0]-this.A[0],y=this.B.p[1]-this.A[1];return[Math.abs(x*u[0]+y*u[1])-mem2.e,Math.abs(-x*u[1]+y*u[0])-mem2.e]},
    hover(p){this.B=this.A?this.far(p):snap(p,null,{axis:1});over();tip()},
    far(p){const s=snap(p,null,{axis:1}),u=this.u,q=E.v.k>.25?10:50,x=s.p[0]-this.A[0],y=s.p[1]-this.A[1];let a=x*u[0]+y*u[1],b=-x*u[1]+y*u[0];if(!s.dot){const rn=v=>Math.sign(v||1)*Math.max(q,R((Math.abs(v)-mem2.e)/q)*q)+Math.sign(v||1)*mem2.e;a=rn(a);b=rn(b)}return{...s,p:[this.A[0]+a*u[0]-b*u[1],this.A[1]+a*u[1]+b*u[0]].map(R)}},
    down(p){this.held=!this.A;if(!this.A){const s=snap(p,null,{axis:1});this.A=s.p;const w=wallAt(s.p,30);this.u=w?[w.f.ux,w.f.uz]:[1,0]}this.B=this.far(p);tip();over()},drag(p){this.B=this.far(p);over();tip()},
    up(p,moved){if(this.held&&!moved){this.B=null;tip();over();return}this.B=this.far(p);this.make()},
    corners(){const u=this.u,A=this.A,x=this.B.p[0]-A[0],y=this.B.p[1]-A[1],a=x*u[0]+y*u[1],b=-x*u[1]+y*u[0],at=(s,t)=>[A[0]+s*u[0]-t*u[1],A[1]+s*u[1]+t*u[0]].map(R);return[A,at(a,0),this.B.p,at(0,b)]},
    walls(){const q=this.corners(),o=[];for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],w=E.M.walls().find(w=>{const f=fr(w),[s,c]=loc(w,f,a),[t,d]=loc(w,f,b);return Math.abs(c)<w.e/2+20&&Math.abs(d)<w.e/2+20&&Math.min(s,t)>-w.e&&Math.max(s,t)<f.l+w.e});if(!w)o.push({k:'muro',a,b,e:mem2.e,h:mem2.h,y:0})}return o},
    make(){const d=this.dims();if(!d||d[0]<300||d[1]<300){toast('El cuarto quedó muy pequeño. Arrastra un poco más.');this.A=this.B=null;tip();over();return}const p={};for(const w of this.walls())p[uid()]=w;edit(p);this.A=this.B=null;tool(T0);toast(`Cuarto de ${mt(d[0])} × ${mt(d[1])} m: ${m2(d[0]*d[1]/1e6)}.`)},
    len(a,b){if(!this.A)return;const u=this.u,x=this.B?this.B.p[0]-this.A[0]:1,y=this.B?this.B.p[1]-this.A[1]:1,s=(Math.sign(x*u[0]+y*u[1])||1)*(a+mem2.e),t=(Math.sign(-x*u[1]+y*u[0])||1)*(b+mem2.e);this.B={p:[this.A[0]+s*u[0]-t*u[1],this.A[1]+s*u[1]+t*u[0]].map(R),L:[]};this.make()},
    abort(){this.A=this.B=null},stop(){const a=!!this.A;this.A=this.B=null;return a},
    draw(c,mmx){if(this.B)guides(c,this.B.L);const d=this.dims();if(d&&d[0]>50&&d[1]>50){const o={};this.walls().forEach((w,i)=>o['__g'+i]=w);ghost(mmx,c,o);const q=this.corners(),mid=[(q[0][0]+q[2][0])/2,(q[0][1]+q[2][1])/2],m=(a,b,t)=>dim(c,a,b,mem2.e/2,t,mid);m(q[0],q[1],cm(d[0]));m(q[1],q[2],cm(d[1]));const[x,y]=S((q[0][0]+q[2][0])/2,(q[0][1]+q[2][1])/2);pill(c,x,y,m2(d[0]*d[1]/1e6))}else if(this.A)mark(c,{p:this.A,dot:1});if(this.B&&!this.A)mark(c,this.B)}},
  puerta:gapTool('puerta'),ventana:gapTool('ventana'),
  mueble:{hint(){return[mem2.lib?'Toca dónde va':'Elige un mueble de la lista']},at(p){const l=E.M.lib.by.get(mem2.lib);if(!l)return null;const s=stick(p,[l.d[0],l.d[2]],this.r||0);const o={k:'mueble',i:mem2.lib,p:s.p,r:s.r};if(l.o[1]>20)o.y=0;return o},
    hover(p){if(mem2.lib){this.o=this.at(p);over()}},down(p){this.hover(p)},drag(p){this.hover(p)},up(p){if(!mem2.lib){E.pane='mueble';panel();return}const o=this.at(p),id=put(o);this.o=null;tool(T0);select([id])},stop(){this.o=null;return false},abort(){this.o=null},draw(c,mmx){if(this.o)ghost(mmx,c,{__g:this.o})}},
  columna:{hint(){return['Toca dónde va la columna']},hover(p){this.s=snap(p,null,{axis:1});over()},down(p){this.hover(p)},drag(p){this.hover(p)},up(p){const id=put({k:'columna',p:snap(p,null,{axis:1}).p,d:[300,300],h:mem2.h});this.s=null;tool(T0);select([id])},stop(){this.s=null},abort(){this.s=null},draw(c,mmx){if(this.s){guides(c,this.s.L);ghost(mmx,c,{__g:{k:'columna',p:this.s.p,d:[300,300],h:mem2.h}})}}},
  medida:{A:null,B:null,hint(){return[this.A?'Toca el segundo punto':'Toca el primer punto a medir']},hover(p){this.B=snap(p,this.A);over()},down(p){this.held=!this.A;if(!this.A)this.A=snap(p).p;this.B=snap(p,this.A);over();tip()},drag(p){this.B=snap(p,this.A);over()},up(p,moved){if(this.held&&!moved){this.B=null;tip();return}const b=snap(p,this.A).p,a=this.A;this.A=this.B=null;if(H(a[0]-b[0],a[1]-b[1])<20){tip();return}const id=put({k:'medida',a,b,o:-400});tool(T0);select([id]);E.lay.medida=true},stop(){const a=!!this.A;this.A=this.B=null;return a},abort(){this.A=this.B=null},draw(c){if(this.B)guides(c,this.B.L);if(this.A&&this.B){const[x,y]=S(...this.A),[z,w]=S(...this.B.p);c.strokeStyle='#c9300a';c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(z,w);c.stroke();dim(c,this.A,this.B.p,0)}if(this.A)mark(c,{p:this.A,dot:1});if(this.B)mark(c,this.B)}},
  texto:{hint(){return['Toca dónde va el texto']},up(p){const id=put({k:'texto',p:p.map(R),t:'Texto',z:Math.max(120,R(16/E.v.k/10)*10)});tool(T0);select([id]);const i=$('pn').querySelector('input');if(i){i.focus();i.select()}}},
  escala:{A:null,B:null,hint(){return[this.A?'Ahora toca la otra punta':'Toca una punta de algo que sepas cuánto mide']},hover(p){this.B={p,L:[]};over()},down(p){this.held=!this.A;if(!this.A)this.A=p;this.B={p,L:[]};over();tip()},drag(p){this.B={p,L:[]};over()},up(p,moved){if(this.held&&!moved){this.B=null;tip();return}const a=this.A,l=H(a[0]-p[0],a[1]-p[1]);this.A=this.B=null;if(l<5)return;askScale(l,a)},stop(){const a=!!this.A;this.A=this.B=null;return a},abort(){this.A=this.B=null},draw(c){if(this.A&&this.B){const[x,y]=S(...this.A),[z,w]=S(...this.B.p);c.strokeStyle='#c9300a';c.lineWidth=2.5;c.beginPath();c.moveTo(x,y);c.lineTo(z,w);c.stroke()}if(this.A)mark(c,{p:this.A,dot:1});if(this.B)mark(c,this.B)}}
};
/* tubería: cada toque agrega un tramo; termina al llegar a un aparato o a otro tubo */
TL.tubo={A:null,B:null,id:null,y:null,
  hint(){const e=esp();return this.A?['Toca el siguiente punto',mt(this.B?H(this.B.p[0]-this.A[0],this.B.p[1]-this.A[1]):0)]:['Toca donde empieza']},
  dia(){return esp().tubo},setDia(i){const r=esp().tubo;mem2.dia[r]=Rd.DIA[r][i][1];if(this.id&&E.M.els[this.id])edit({[this.id]:{...E.M.els[this.id],d:mem2.dia[r]}})},
  begin(p,y,pt){this.A=p.slice();this.y=pt||y==null?null:y;this.B=null;this.id=null;tip();over()},
  hover(p){this.B=nsnap(p,this.A);over();tip()},
  down(p){this.held=!this.A;if(!this.A){const s=nsnap(p,null);this.A=s.p;this.y=s.on&&!s.pt?s.y:null;this.id=null}this.B=nsnap(p,this.A);tip();over()},
  drag(p){this.B=nsnap(p,this.A);over();tip()},
  up(p,moved){if(this.held&&!moved){this.B=null;tip();over();return}this.add(nsnap(p,this.A))},
  add(s){const a=this.A,b=s.p,e=esp(),r=e.tubo;if(!a||H(a[0]-b[0],a[1]-b[1])<30)return;const d=mem2.dia[r]||Rd.DEF[r],o=this.id&&E.M.els[this.id];let q;
    if(o)q={...o,p:[...o.p,b],...(Array.isArray(o.y)?{y:[...o.y,o.y[o.y.length-1]]}:{})};else{this.id=uid();q={k:'tubo',r,p:[a,b],d,y:this.y==null?mem2.alt[r]??e.y:this.y,...(e.s?{s:mem2.pend??e.s}:{})}}
    /* llega a un tubo que está a otra altura: baja o sube hasta él */
    if(s.on&&!s.pt&&s.y!=null&&!q.s){const Y=Rd.heights(q),h=Y[Y.length-1];if(Math.abs(h-s.y)>30)q={...q,p:[...q.p,b],y:[...Y,R(s.y)]}}
    edit({[this.id]:q});E.dir=Math.atan2(b[1]-a[1],b[0]-a[0]);if(s.on){const l=Rd.long(q);this.A=this.B=this.id=null;toast('Tubería conectada: '+cm(l)+'.')}else{this.A=b;this.B=null}tip();over()},
  len(v){if(!this.A||!this.B)return;const b=this.B.p,l=H(b[0]-this.A[0],b[1]-this.A[1])||1;this.add({p:[this.A[0]+(b[0]-this.A[0])/l*v,this.A[1]+(b[1]-this.A[1])/l*v].map(R)})},
  abort(){if(this.held&&!this.id)this.A=null;this.B=null},stop(){const a=!!this.A;this.A=this.B=this.id=null;return a},
  draw(c,mmx){const col=Rd.COL[esp().tubo];if(this.B)guides(c,this.B.L);if(this.A&&this.B&&H(this.B.p[0]-this.A[0],this.B.p[1]-this.A[1])>30){const[x,y]=S(...this.A),[z,w]=S(...this.B.p);c.strokeStyle=col;c.lineCap='round';c.lineWidth=Math.max(3,Rd.wd(mem2.dia[esp().tubo]||Rd.DEF[esp().tubo])*E.v.k);c.globalAlpha=.75;c.beginPath();c.moveTo(x,y);c.lineTo(z,w);c.stroke();c.globalAlpha=1;dim(c,this.A,this.B.p,0)}if(this.A)mark(c,{p:this.A,dot:1});if(this.B)mark(c,this.B)}};
/* aparatos: se quedan listos para poner varios seguidos */
for(const t in Rd.PT)TL['p:'+t]={o:null,
  hint(){const D=Rd.PT[t],n=D.n.toLowerCase();return[t==='llave'?'Toca el tubo donde va la llave':D.w?`Toca el muro donde va: ${n}`:`Toca dónde va: ${n}`]},
  at(p){const D=Rd.PT[t],s=spot(t,p),r=s.r&&onE(s.r)?s.r:D.r||esp().red[0];return{s,o:{k:'punto',r,t,p:s.p,...(s.g?{g:s.g}:{}),y:s.y??mem2.py[t]??D.y??mem2.alt[r]??esp().y??0}}},
  hover(p){this.o=this.at(p);over()},down(p){this.hover(p)},drag(p){this.hover(p)},
  up(p){const{o}=this.at(p);this.o=null;const j=joints().find(q=>q.pt&&H(q.p[0]-o.p[0],q.p[1]-o.p[1])<40);if(j){toast('Ahí ya hay uno.');over();return}put(o);over()},
  stop(){this.o=null;return false},abort(){this.o=null},
  draw(c,mmx){if(!this.o)return;const{s,o}=this.o;guides(c,s.L);if(s.w){const w=s.w,f=w.f;dim(c,at(w.w,f,0,0),at(w.w,f,s.s,0),w.w.e/2);dim(c,at(w.w,f,s.s,0),at(w.w,f,f.l,0),w.w.e/2)}const q=Rd.planPoint(o),k=big1(E.v.k,1),col=Rd.COL[o.r];mmx(()=>{c.translate(o.p[0],o.p[1]);c.scale(k,k);c.translate(-o.p[0],-o.p[1]);const go=(l,f)=>{for(const r of l||[]){c.beginPath();for(let i=0;i<r.length;i+=2)i?c.lineTo(r[i],r[i+1]):c.moveTo(r[0],r[1]);f()}};c.lineWidth=2/E.v.k/k;c.strokeStyle=c.fillStyle=col;c.globalAlpha=.85;go(q.ink,()=>c.fill());go(q.line,()=>c.stroke());c.globalAlpha=1})}};
const wallEnd=b=>E.M.walls().filter(w=>{const f=fr(w),[s,c]=loc(w,f,b);return Math.abs(c)<=w.e/2+6&&s>=-w.e/2&&s<=f.l+w.e/2}).length>1;
/* hacia dónde abre: al lado del cursor o, si está sobre el muro, al cuarto más pequeño */
function side(w,s){if(Math.abs(w.c)>w.w.e/2)return w.c;const rs=E.M.rooms(),q=[1,-1].map(d=>{const p=at(w.w,w.f,s,d*(w.w.e/2+250)),r=rs.find(r=>G.inside(p[0],p[1],r.f));return r?r.a:1e9});return q[0]<=q[1]&&q[0]<1e9?1:-1}
/* puerta o ventana: busca el muro, abre el hueco y se acomoda donde quepa */
function gapTool(k){return{o:null,hint(){return[this.o&&this.o.bad?'Ahí ya hay un hueco. Busca otro lugar':k==='puerta'?'Toca un muro para poner la puerta':'Toca un muro para poner la ventana']},
  at(p){const w=wallAt(p,Math.max(500,(E.touch?40:30)/E.v.k));if(!w)return null;const l=Math.min(k==='puerta'?mem2.door:mem2.win,w.f.l-40);if(l<350)return null;let s=Math.max(l/2+20,Math.min(w.f.l-l/2-20,w.s));const q=E.v.k>.12?10:50;s=R(s/q)*q;const mid=w.f.l/2;if(Math.abs(s-mid)<9/E.v.k)s=R(mid);const ops=E.M.opens(w.w),hit=s=>ops.some(o=>s+l/2>o[0]+5&&s-l/2<o[2]-5);let bad=false;if(hit(s)){bad=true;for(let d=50;d<900;d+=50)for(const t of[s-d,s+d])if(bad&&t-l/2>=10&&t+l/2<=w.f.l-10&&!hit(t)){s=t;bad=false}}
    return{w:w.w.id,s:R(s),l:R(l),bad,c:w.c,o:k==='puerta'?{k,w:w.w.id,s:R(s),l:R(l),h:2100,y:0,f:(side(w,s)>0?2:0)|(this.f||0)}:{k,w:w.w.id,s:R(s),l:R(l),h:1200,y:900}}},
  hover(p){const b=this.o&&this.o.bad;this.o=this.at(p);if((this.o&&this.o.bad)!==b)tip();over()},down(p){this.hover(p)},drag(p){this.hover(p)},
  up(p){const o=this.at(p);this.o=null;if(!o){toast(E.M.walls().length?'Acércate a un muro para ponerla.':'Primero dibuja un muro.');over();return}if(o.bad){toast('Ahí ya hay una puerta o ventana.');over();return}const id=uid(),q={[id]:o.o},w=E.M.wall(o.w);if(!w.own)q[o.w]=E.M.conv(o.w);edit(q);tool(T0);select([id])},
  stop(){this.o=null;return false},abort(){this.o=null},
  draw(c,mmx){if(!this.o)return;const w=E.M.wall(this.o.w),q={__g:this.o.o};if(!w.own)q[o2(this.o.w)]=undefined;if(this.o.bad){const f=fr(w);mmx(()=>{c.beginPath();ringPath(c,[at(w,f,this.o.s-this.o.l/2,-w.e/2),at(w,f,this.o.s+this.o.l/2,-w.e/2),at(w,f,this.o.s+this.o.l/2,w.e/2),at(w,f,this.o.s-this.o.l/2,w.e/2)].flat());c.fillStyle='#c9300a88';c.fill()});return}
    const f=fr(w);mmx(()=>{c.beginPath();ringPath(c,[at(w,f,this.o.s-this.o.l/2,-w.e/2-15),at(w,f,this.o.s+this.o.l/2,-w.e/2-15),at(w,f,this.o.s+this.o.l/2,w.e/2+15),at(w,f,this.o.s-this.o.l/2,w.e/2+15)].flat());c.fillStyle='#fff';c.fill()});ghost(mmx,c,{__g:this.o.o});dim(c,at(w,f,0,0),at(w,f,this.o.s-this.o.l/2,0),w.e/2);dim(c,at(w,f,this.o.s+this.o.l/2,0),at(w,f,f.l,0),w.e/2)}}}
const o2=x=>x,esc2=s=>esc(s);
function tip(){if(!E)return;const t=TL[E.tool],h=t.hint&&t.hint(),i=$('hiL'),j=$('hiW'),q=$('hiD');$('hi').hidden=!h;if(!h)return;const r=t.dia&&t.dia();q.hidden=!r;if(r&&document.activeElement!==q){const l=Rd.DIA[r],d=JSON.stringify(mem2.dia[r]||Rd.DEF[r]),x=l.map((q,i)=>`<option value="${i}" ${JSON.stringify(q[1])===d?'selected':''}>${esc2(q[0])}</option>`).join('');if(q.dataset.h!==x){q.dataset.h=x;q.innerHTML=x}}$('hiT').textContent=h[0];i.hidden=h[1]===undefined;j.hidden=$('hiX').hidden=h[2]===undefined;const wr=document.activeElement===i||document.activeElement===j;if(!wr){if(h[1]!==undefined)i.value=h[1];if(h[2]!==undefined)j.value=h[2]}$('hiB').textContent=h[1]!==undefined&&(document.activeElement===i||document.activeElement===j)?'Poner':t.A||E.tool.startsWith('p:')?'Terminar':'Cancelar'}
function tool(k){if(!E)return;const old=TL[E.tool];if(old&&old.stop)old.stop();if(k==='mas'||k==='capas'){E.tool=T0;E.sel=[];E.room=null;E.pane=k;if(V3&&V3.ok)V3.mark([])}else{E.tool=k;E.jn=null;if(k!==T0){E.sel=[];E.room=null;if(V3&&V3.ok)V3.mark([])}E.pane=k==='mueble'?'mueble':null;if(k==='mueble')mem2.lib=null}E.hov=null;
  document.querySelectorAll('.tools button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===(E.pane==='capas'?'capas':E.pane&&E.pane!=='mueble'?'mas':E.tool)));$('ov').style.cursor=k===T0?'grab':'crosshair';tip();over();panel()}
function cancel(){const t=TL[E.tool];if(t.stop&&t.stop()){tip();over();return true}if(E.tool!==T0){tool(T0);return true}if(E.sel.length||E.room||E.pane){select([]);return true}return false}

/* ---------- Panel ---------- */
const KN={muro:'Muro',puerta:'Puerta',ventana:'Ventana',mueble:'Mueble',bano:'Baño',columna:'Columna',texto:'Texto',medida:'Medida',piso:'Piso',losa:'Losa',baranda:'Baranda',escalera:'Escalera',elec:'Eléctrico',otro:'Otro',acabado:'Acabado',linea:'Línea',tubo:'Tubería',punto:'Aparato'};
const F=(id,l,v,x)=>`<label class="f">${l}<input id="${id}" value="${esc(v)}" inputmode="decimal" autocomplete="off" ${x||''}></label>`,B=(id,t,c)=>`<button id="${id}" class="${c||''}">${t}</button>`;
const DULL=/^(símbolo de importación|suelo|muro básico|mobiliario|modelos genéricos|aparatos sanitarios|luminarias|muebles de obra|armazón estructural|equipos eléctricos|default|predeterminado|basic wall|floor|furniture|generic models|muro cortina|curtain wall|panel de sistema|\d.*)$/i;
const tidy=s=>{let t=String(s||'').replace(/^HLF[-_ ]+/i,'').replace(/^(MOB|TEST|HALL|T)[-_ ]+/i,'').replace(/^SUITE\s+/i,'').replace(/^[A-Z]{1,4}-\d+\s+/,'').replace(/_/g,' ').replace(/\s+/g,' ').trim();if(t===t.toUpperCase()&&/[A-ZÑ]{3}/.test(t))t=t[0]+t.slice(1).toLowerCase();return t.length>38?t.slice(0,38).replace(/\s\S*$/,'')+'…':t};
const naming=b=>{for(const x of['muro','losa','piso','acabado','columna'].includes(b.c)?[b.n,b.f]:[b.f,b.n])if(x&&!DULL.test(x)&&x!==b.k)return tidy(x);return null};
function panel(){const p=$('pn');if(!E||!p||!E.M)return;const ph=phone();let h='',idle=false;const M=E.M;
  if(E.pane==='mueble')h=libPane();
  else if(E.pane==='capas')h=`<div><h2>Capas</h2><p class="sub">Elige qué se ve en el plano y en el 3D.</p></div>${layPane()}${ph?B('pX','Listo','go'):''}`;
  else if(E.pane==='mas')h=`<h2>Más herramientas</h2><div class="lib">${[...toolList().filter(t=>t[2]===1),...(E.esp==='arq'?[['areas','Áreas'],['imagen','Subir imagen o PDF']]:[['areas','Cantidades']])].map(([k,n])=>`<button data-m="${k}"><span class="ib">${tIcon(k)}</span>${n}</button>`).join('')}</div>${B('pX','Cerrar')}`;
  else if(E.room)h=roomPane();
  else if(E.sel.length>1)h=`<div><h2>${E.sel.length} piezas</h2><p class="sub">Arrástralas para moverlas juntas.</p></div><div class="acts">${B('pD','Borrar','no')}${B('pX','Soltar')}</div>`;
  else if(E.sel.length===1)h=onePane(E.sel[0]);
  else{idle=E.pane!=='areas';h=E.esp==='arq'?infoPane():espPane()}
  p.classList.toggle('idle',idle);p.innerHTML=h;bind(p);if(ph&&!idle&&E.sel.length+(E.room?1:0)===1)reveal(p);else if(ph&&idle&&E.v0){const[a,b]=E.v0;E.v0=null;if(Math.abs(E.v.x-b.x)<1&&Math.abs(E.v.y-b.y)<1&&E.v.k===b.k){E.v.x=a.x;E.v.y=a.y;redraw()}}}
function reveal(p){const v=E.v,s=E.sel.length&&E.M.shape(E.sel[0]),r=E.room;if(!s&&!r)return;let b=s?s.bb:null;if(r){b=[1/0,1/0,-1/0,-1/0];for(let i=0;i<r.f.length;i+=2){b[0]=Math.min(b[0],r.f[i]);b[1]=Math.min(b[1],r.f[i+1]);b[2]=Math.max(b[2],r.f[i]);b[3]=Math.max(b[3],r.f[i+1])}}const top=16,bot=v.h-p.offsetHeight-16,x=((b[0]+b[2])/2-v.x)*v.k,y=((b[1]+b[3])/2-v.y)*v.k,y1=(b[3]-v.y)*v.k,dx=x<30?x-v.w*.4:x>v.w-30?x-v.w*.6:0;if(y1>bot||y<top+20||dx){const h=(b[3]-b[1])*v.k,t=h<bot-top?Math.min(bot-h/2,Math.max(top+h/2,(top+bot)/2)):(top+bot)/2;const a={x:v.x,y:v.y};v.y+=(y-t)/v.k;v.x+=dx/v.k;E.v0=[E.v0&&Math.abs(E.v0[1].x-a.x)<1&&Math.abs(E.v0[1].y-a.y)<1?E.v0[0]:a,{x:v.x,y:v.y,k:v.k}];redraw()}}
function layPane(){const l=LAY.map(([k,n])=>`<label><input type="checkbox" data-l="${k}" ${(k==='cambios'?E.lay[k]:E.lay[k]!==false)?'checked':''}>${n}</label>`).join('');return`<div class="lay">${l}</div>${E.M.base&&E.M.base.nets||(E.by.tubo||E.by.punto)?`<h3>Redes de este piso</h3><div class="lay">${NET.map(([k,n,c])=>`<label><input type="checkbox" data-l="red:${k}" ${E.lay['red:'+k]?'checked':''}>${n}<i style="background:${c}"></i></label>`).join('')}</div>`:''}`}
function libPane(){const by={};for(const e of E.M.lib.els)(by[e.g]=by[e.g]||[]).push(e);return`<h2>Muebles</h2>${Object.entries(by).map(([g,l])=>`<h3>${esc(g)}</h3><div class="lib">${l.map(e=>`<button data-i="${e.i}" aria-pressed="${mem2.lib===e.i}"><img alt="" src="${icon(e)}">${esc(e.n)}</button>`).join('')}</div>`).join('')}${phone()?B('pX','Cerrar'):''}`}
const icons={};function icon(e){if(icons[e.i])return icons[e.i];const c=document.createElement('canvas');c.width=128;c.height=112;const x=c.getContext('2d'),r=E.M.lib.rings(e),k=Math.min(112/e.d[0],96/e.d[2],.09);x.translate(64-(e.o[0]+e.d[0]/2)*k,56-(e.o[2]+e.d[2]/2)*k);x.scale(k,k);x.lineWidth=1.5/k;x.strokeStyle='#30343d';x.lineJoin='round';for(const l of r.fill){x.beginPath();ringPath(x,l);x.fillStyle='#fff';x.fill();if(e.c==='columna'){x.fillStyle='#0c0e14';x.fill()}}for(const l of r.line){x.beginPath();for(let i=0;i<l.length;i+=2)i?x.lineTo(l[i],l[i+1]):x.moveTo(l[0],l[1]);x.stroke()}return icons[e.i]=c.toDataURL()}
function nCh(){let n=0;for(const i of Object.keys(E.M.els)){const o=E.M.els[i];if(o&&o.k!=='cuarto'&&o.k!=='fondo')n++}return n}
function infoPane(){const M=E.M,r=M.rooms().filter(r=>r.a>=1.6||r.n),named=r.filter(x=>x.num||x.n),l=M.base&&named.length?named:r,n=nCh(),bg=M.own().filter(i=>M.els[i].k==='fondo');
  return`<div><h2>${esc(E.name)}</h2><p class="sub">${l.length?`${l.length===1?'1 cuarto':l.length+' cuartos'}, ${m2(sum(l.map(shown)))} en total.`:M.base?'Toca cualquier pieza para ver sus datos o cambiarla.':'Dibuja un cuarto para empezar.'}</p></div>
  ${l.length?`<div class="rl">${l.map(x=>`<button data-r="${M.rooms().indexOf(x)}"><span>${esc(x.num||x.n||'Sin nombre')}</span><span>${m2(shown(x))}</span></button>`).join('')}</div>`:''}
  ${bg.length?`<h3>Imagen de base</h3><div class="acts">${B('bE','Ajustar escala')}${B('bQ',(M.els[bg[0]].q??.55)>.3?'Más tenue':'Más fuerte')}${B('bX','Quitar','no')}</div>`:''}
  ${n&&M.base?`<h3>Cambios</h3><p class="sub">Llevas ${n===1?'1 cambio':n+' cambios'} sobre el modelo original.</p><div class="acts">${B('cV',E.lay.cambios?'No resaltar':'Resaltar')}${B('cO','Volver al original','no')}</div>`:''}
  <div class="acts">${hot(E.id)?'':B('nR','Cambiar nombre')}${bg.length?'':B('bU','Subir imagen o PDF de base')}</div>${phone()?B('pX','Cerrar'):''}`}
/* resumen de la especialidad: metros por diámetro y aparatos */
const met=v=>v.toFixed(v<100?1:0).replace('.',',')+' m';
function espPane(){const e=esp(),Q=Rd.count(E.M),all=e.k==='todas',one=(k,h)=>{const q=Q[k];if(!q)return'';const m=Object.entries(q.m).sort((a,b)=>b[1]-a[1]),p=Object.entries(q.p).sort((a,b)=>b[1]-a[1]);if(!m.length&&!p.length)return'';return`${h?`<h3>${h}</h3>`:''}<div class="rl">${[...m.map(([n,v])=>[n,met(v)]),...p.map(([n,v])=>[tidy(n),v])].map(([a,b])=>`<div><span>${esc(a)}</span><span>${b}</span></div>`).join('')}</div>`},q=Q[e.k],l=all?Rd.ESP.map(x=>one(x.k,x.n)).join(''):one(e.k),tot=all?Object.values(Q).reduce((a,x)=>a+x.t,0):q?q.t:0,np=all?0:q?sum(Object.values(q.p)):0;
  return`<div><h2>${e.k==='todas'?'Todas las redes':e.n}</h2><p class="sub">${l?[tot?met(tot)+(e.k==='aire'?' de ductos':' de tubería'):'',np?np+(np===1?' aparato':' aparatos'):''].filter(Boolean).join(' y ')+' en este piso.':all?'Este piso todavía no tiene redes. Elige una especialidad y empieza a dibujar.':`Todavía no hay nada. Toca “${pipeName(e)}” o un aparato para empezar.`}</p></div>${l}${phone()?B('pX','Cerrar'):''}`}
function roomPane(){const r=E.room,per=sum(r.f.map((_,i)=>i%2?0:H(r.f[i]-r.f[(i+2)%r.f.length],r.f[i+1]-r.f[(i+3)%r.f.length])));return`<div><h2>${esc(r.num||r.n||'Cuarto')}</h2><p class="sub">${m2(shown(r))}. Contorno ${cm(per)}.${r.ref&&Math.abs(shown(r)-r.ref)>.05?` En el modelo tenía ${m2(r.ref)}.`:''}</p></div>${r.num?'':`<label class="f">Nombre<input id="rN" value="${esc(r.n||'')}" placeholder="Ejemplo: Sala" autocomplete="off"></label>`}${phone()?B('pX','Listo'):''}`}
const angle=a=>{let d=R(a*180/PI)%360;return d<0?d+360:d};
function onePane(id){const M=E.M,it=M.item(id),b=it.k==='medida'?null:it.b;let t=KN[it.c]||'Pieza',sub='',f='',a='';const del=B('pD','Borrar','no');
  if(b){const nm=naming(b);sub=[nm?t:'',b.k&&b.k!==nm&&b.k!==t&&b.k.toLowerCase()!==t.toLowerCase()+'s'?b.k:'',/^\d+$/.test(id)?'ID de Revit '+id:''].filter(Boolean).join('. ');t=nm||t}
  if(it.k==='mueble'){const l=M.lib.by.get(it.i);t=l?l.n:t;const d=it.d||[l.d[0],l.d[2]];f=`<div class="g3">${F('mA','Ancho (m)',mt(d[0]))}${F('mF','Fondo (m)',mt(d[1]))}${F('mR','Giro (°)',angle(it.r||0))}</div>`;a=B('pR','Girar 90°')+B('pC','Duplicar')}
  else if(it.c==='muro'){const w=M.wall(id);if(w){const L=fr(w).l;f=`<div class="g3">${F('wL','Largo (m)',mt(L))}${F('wE','Grueso (m)',mt(w.e))}${F('wH','Alto (m)',mt(w.h))}</div>`}else sub+='. Este muro tiene una forma especial: se puede mover o borrar.'}
  else if(it.k==='puerta'){f=`<div class="g2">${F('gL','Ancho (m)',mt(it.l))}${F('gH','Alto (m)',mt(it.h))}</div><label class="f">Tipo<select id="gV">${[['','Sencilla'],['doble','Doble'],['corrediza','Corrediza'],['garaje','De garaje'],['vano','Solo el vano']].map(([v,n])=>`<option value="${v}" ${(it.v||'')===v?'selected':''}>${n}</option>`).join('')}</select></label>`;if(it.v!=='vano')a=(it.v==='doble'||it.v==='garaje'?'':B('gA','Cambiar bisagra'))+B('gB',it.v==='corrediza'?'Pasar al otro lado':'Abrir al otro lado')}
  else if(it.k==='ventana'){f=`<div class="g3">${F('gL','Ancho (m)',mt(it.l))}${F('gH','Alto (m)',mt(it.h))}${F('gY','Desde el piso',mt(it.y||0))}</div><label class="f">Tipo<select id="gV">${[['','Corrediza'],['fija','Fija']].map(([v,n])=>`<option value="${v}" ${(it.v||'')===v?'selected':''}>${n}</option>`).join('')}</select></label>`}
  else if(it.k==='columna'){f=`<div class="g3">${F('cA','Ancho (m)',mt(it.d[0]))}${F('cF','Fondo (m)',mt(it.d[1]))}${F('cH','Alto (m)',mt(it.h))}</div>`;a=B('cR',it.v==='redonda'?'Hacerla cuadrada':'Hacerla redonda')+B('pR','Girar 45°')+B('pC','Duplicar')}
  else if(it.k==='texto'){f=`<label class="f">Texto<input id="tT" value="${esc(it.t)}" autocomplete="off"></label>`;a=B('tM','Más grande')+B('tN','Más pequeño')}
  else if(it.k==='medida'){sub=cm(fr(it).l)+'. Arrástrala para separarla del muro.'}
  else if(it.k==='pieza'){const s=M.slot(b);if((it.c==='puerta'||it.c==='ventana')&&s){const o=s.i>=0?s.w.o[s.i]:null,L=o?o[2]-o[0]:(b.sz||[900])[0];f=`<div class="g2">${F('zL','Ancho (m)',mt(L))}<span></span></div>`;if(it.c==='puerta')a=B('zA','Cambiar bisagra')+B('zB','Abrir al otro lado')}
      else if(!['linea','baranda','escalera','acabado'].includes(it.c)){f=`<p class="sub">${cm(b.d[0])} × ${cm(b.d[2])}</p>`;a=B('pR','Girar 90°')}}
  else if(it.c==='tubo'){const l=Rd.DIA[it.r]||[],d=JSON.stringify(it.d),own=l.some(q=>JSON.stringify(q[1])===d),Y=Rd.heights(it),lg=Rd.long(it)+sum(Rd.drops(it,M).map(([a,b])=>Math.abs(a[1]-b[1]))),up=H(it.p[0][0]-it.p[it.p.length-1][0],it.p[0][1]-it.p[it.p.length-1][1])<20&&it.p.length===2;t=Rd.NAME[it.r];sub=`${cm(lg)} de largo${up?', va vertical':''}.${/^~\d{4,}$/.test(id)?' ID de Revit '+id.slice(1)+'.':''}`;
    f=`<label class="f">Diámetro<select id="tD">${own?'':`<option value="-1" selected>${esc(Rd.nom(it.r,it.d))}</option>`}${l.map((q,i)=>`<option value="${i}" ${JSON.stringify(q[1])===d?'selected':''}>${esc(q[0])}</option>`).join('')}</select></label>${up?'':`<div class="g2">${F('tY','Altura (m)',mt(Y[0]))}${it.r==='san'?F('tS','Pendiente (%)',String(it.s||0).replace('.',',')):'<span></span>'}</div>`}`;a=B('tG','Seguir dibujando')}
  else if(it.k==='punto'){const e=Rd.EOF[it.r],l=e?e.tools.filter(x=>x!=='tubo'):[];t=Rd.PT[it.t].n;f=`${l.length>1?`<label class="f">Tipo<select id="qT">${l.map(x=>`<option value="${x}" ${x===it.t?'selected':''}>${Rd.PT[x].n}</option>`).join('')}</select></label>`:''}<div class="g2">${F('qY','Altura (m)',mt(it.y||0))}<span></span></div>`;a=B('qC','Conectar','go')+B('pR','Girar 90°')+B('pC','Duplicar')}
  const mv=(b||M.isNet(id)||M.given(id))&&M.mine(id)?B('pO','Dejar como estaba'):'';
  return`<div><h2>${esc(t)}</h2>${sub?`<p class="sub">${esc(sub)}</p>`:''}</div>${f}<div class="acts">${a}${mv}${del}${phone()?B('pX','Listo','go'):''}</div>`}
function on(id,f,ev){const e=$(id);if(e)e[ev||'onclick']=f}
function bind(p){const M=E.M,id=E.sel[0],o=id?M.els[id]:null,set=x=>edit({[id]:{...(o&&o.k?o:strip(M.item(id))),...x}}),val=(i,min,max,f)=>on(i,()=>{const v=mm($(i).value,i==='wL'?100:12);if(!isFinite(v)||v<min||v>max){toast(`Escribe una medida entre ${mt(min)} y ${mt(max)} m.`);panel();return}f(v)},'onchange');
  p.querySelectorAll('input').forEach(i=>i.onkeydown=e=>{if(e.key==='Enter')i.blur();e.stopPropagation()});
  on('pX',()=>{if(E.tool!==T0)tool(T0);else select([])});on('pD',()=>{const s=E.sel;select([]);edit(M.remove(s));toast(s.length>1?'Piezas borradas.':'Pieza borrada.',undo)});on('pO',()=>edit({[id]:undefined}));
  on('pR',()=>{const it=M.item(id);edit(M.turn(id,it.k==='columna'?PI/4:PI/2))});
  on('pC',()=>{const it=M.item(id),n=uid();if(it.k==='punto'){const a=it.g||0;edit({[n]:{...M.els[id],p:[R(it.p[0]+Math.cos(a)*600),R(it.p[1]+Math.sin(a)*600)]}});select([n]);return}const l=it.k==='mueble'?(it.d||[M.lib.by.get(it.i).d[0]])[0]:it.d[0],a=it.r||0;edit({[n]:{...strip(it),p:[R(it.p[0]+Math.cos(a)*(l+60)),R(it.p[1]+Math.sin(a)*(l+60))]}});select([n])});
  if(o&&o.k==='mueble'){const l=M.lib.by.get(o.i),d=o.d||[l.d[0],l.d[2]];val('mA',50,12000,v=>set({d:[v,d[1]]}));val('mF',50,12000,v=>set({d:[d[0],v]}));on('mR',()=>{const v=parseFloat($('mR').value.replace(',','.'));if(isFinite(v))set({r:+(v*PI/180).toFixed(5)})},'onchange')}
  if(id&&M.item(id).c==='muro'&&M.wall(id)){const w=M.wall(id),f=fr(w);val('wL',100,200000,v=>{const q=M.moveEnd(id,1,[w.a[0]+f.ux*v,w.a[1]+f.uz*v]);if(!edit(q))panel()});val('wE',30,1500,v=>{mem2.e=v;edit({[id]:{...M.conv(id),e:v}})});val('wH',200,30000,v=>{mem2.h=v;edit({[id]:{...M.conv(id),h:v}})})}
  if(o&&(o.k==='puerta'||o.k==='ventana')){const w=M.wall(o.w),L=fr(w).l;val('gL',300,L-20,v=>{if(o.k==='puerta')mem2.door=v;else mem2.win=v;set({l:v,s:R(Math.max(v/2,Math.min(L-v/2,o.s)))})});val('gH',200,Math.max(400,w.h-(o.y||0)),v=>set({h:v}));val('gY',0,w.h-200,v=>set({y:v}));on('gV',()=>set({v:$('gV').value||undefined}),'onchange');on('gA',()=>set({f:(o.f||0)^1}));on('gB',()=>set({f:(o.f||0)^2}))}
  /* redes */
  const T=id&&M.tube(id);if(T){const put1=x=>edit({[id]:{...M.tube(id),...x}});on('tD',()=>{const q=Rd.DIA[T.r][+$('tD').value];if(q){mem2.dia[T.r]=q[1];put1({d:q[1]})}},'onchange');on('tY',()=>{const v=num($('tY').value);if(!isFinite(v)||Math.abs(v)>30){toast('Escribe la altura en metros desde el piso. Bajo el piso va con menos: -0,20.');panel();return}const y=R(v*1000);if(!M.isNet(id))mem2.alt[T.r]=y;if(Array.isArray(T.y)){const y0=T.y[0];put1({y:T.y.map(h=>Math.abs(h-y0)<2?y:h)})}else put1({y})},'onchange');on('tS',()=>{const v=num($('tS').value);if(!isFinite(v)||v<0||v>100){toast('Escribe la pendiente en %. Ejemplo: 2');panel();return}mem2.pend=v;const Y=Rd.heights(T);put1({s:v||undefined,y:Y[0]})},'onchange');
    on('tG',()=>{const q=T.p[T.p.length-1],Y=Rd.heights(T);tool('tubo');TL.tubo.begin(q,Y[Y.length-1]);if(!M.isNet(id)&&T.r===esp().tubo)TL.tubo.id=id})}
  if(o&&o.k==='punto'){on('qY',()=>{const v=num($('qY').value);if(!isFinite(v)||Math.abs(v)>30){toast('Escribe la altura en metros desde el piso.');panel();return}mem2.py[o.t]=R(v*1000);set({y:R(v*1000)})},'onchange');on('qT',()=>{const t=$('qT').value;set({t,y:mem2.py[t]??Rd.PT[t].y??o.y})},'onchange');on('qC',()=>{const y=o.y,q=o.p;tool('tubo');TL.tubo.begin(q,y,1)})}
  /* puerta del modelo: se vuelve editable al cambiarla */
  const free=fn=>{const q=M.freeGap(id);if(!q)return;const n=uid();fn(q.d);const w=M.els[q.d.w]&&q.patch[q.d.w]||q.patch[q.d.w]||M.conv(q.d.w);edit({...q.patch,[q.d.w]:w,[n]:q.d});select([n])};val('zL',300,8000,v=>free(d=>{d.l=v}));on('zA',()=>free(d=>{d.f=(d.f||0)^1}));on('zB',()=>free(d=>{d.f=(d.f||0)^2}));
  if(o&&o.k==='columna'){val('cA',50,5000,v=>set({d:[v,o.d[1]]}));val('cF',50,5000,v=>set({d:[o.d[0],v]}));val('cH',200,30000,v=>set({h:v}));on('cR',()=>set({v:o.v==='redonda'?undefined:'redonda'}))}
  if(o&&o.k==='texto'){on('tT',()=>set({t:$('tT').value||' '}),'onchange');on('tM',()=>set({z:R(o.z*1.3)}));on('tN',()=>set({z:Math.max(60,R(o.z/1.3))}))}
  on('rN',()=>{const r=E.room,n=$('rN').value.trim(),k=r.id||uid();edit({[k]:n?{k:'cuarto',p:r.p,n}:undefined});select([],E.M.rooms().find(x=>G.inside(r.p[0],r.p[1],x.f)))},'onchange');
  p.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const r=M.rooms()[+b.dataset.r];if(!r)return;let q=[1/0,1/0,-1/0,-1/0];for(let i=0;i<r.f.length;i+=2){q[0]=Math.min(q[0],r.f[i]);q[1]=Math.min(q[1],r.f[i+1]);q[2]=Math.max(q[2],r.f[i]);q[3]=Math.max(q[3],r.f[i+1])}select([],r);fit(q,.72);if(V3&&V3.ok)V3.look((q[0]+q[2])/2,(q[1]+q[3])/2,Math.max(9000,H(q[2]-q[0],q[3]-q[1])*2.1))});
  p.querySelectorAll('[data-l]').forEach(b=>b.onchange=()=>setLayer(b.dataset.l,b.checked));
  p.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{mem2.lib=b.dataset.i;if(phone())E.pane=null;tip();if(phone()){$('pn').classList.add('idle')}else p.querySelectorAll('[data-i]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
  p.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{const k=b.dataset.m;if(k==='imagen'){select([]);Importar.background()}else if(k==='areas'){E.pane='areas';panel()}else tool(k)});
  const bg=M.own().filter(i=>M.els[i].k==='fondo')[0];on('bE',()=>{tool('escala')});on('bQ',()=>edit({[bg]:{...M.els[bg],q:(M.els[bg].q??.55)>.3?.25:.75}}));on('bX',()=>edit({[bg]:null}));on('bU',()=>Importar.background());
  on('cV',()=>{E.lay.cambios=!E.lay.cambios;over();panel()});on('cO',()=>{const b=$('cO');if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Toca otra vez para confirmar';return}const q={};for(const i of Object.keys(M.els))q[i]=M.base.by.has(i)||M.isNet(i)||M.given(i)?undefined:null;select([]);edit(q);toast('Quedó como en el modelo original.',undo)});
  on('nR',()=>rename(E.id))}
function setLayer(k,v){E.lay[k]=v;if(V3&&V3.ok)V3.show(E.lay);redraw()}
/* escala de una imagen de base */
function askScale(l,a){const d=$('dScale');$('scV').value='';d.showModal();$('fScale').onsubmit=e=>{e.preventDefault();const v=mm($('scV').value,300);if(!(v>0)){$('scE').textContent='Escribe la medida en metros. Ejemplo: 3,20';return}$('scE').textContent='';d.close();const i=E.M.own().find(i=>E.M.els[i].k==='fondo'),o=E.M.els[i],k=v/l;edit({[i]:{...o,w:R(o.w*k),h:R(o.h*k),p:[R(a[0]+(o.p[0]-a[0])*k),R(a[1]+(o.p[1]-a[1])*k)]}});tool(T0);fit();toast('Listo, la imagen quedó a escala. Ya puedes dibujar encima.')}}

/* ---------- Conexiones ---------- */
function wire(){const o=$('ov');o.addEventListener('pointerdown',down);o.addEventListener('pointermove',move);o.addEventListener('pointerup',up);o.addEventListener('pointercancel',up);o.addEventListener('contextmenu',e=>e.preventDefault());for(const q of[o,$('c3')])for(const t of['touchstart','touchend'])q.addEventListener(t,e=>{if(e.cancelable)e.preventDefault()},{passive:false});o.addEventListener('pointerleave',()=>{if(E&&E.hov){E.hov=null;over()}});
  o.addEventListener('wheel',e=>{e.preventDefault();if(!E||!E.M)return;const b=o.getBoundingClientRect(),d=e.deltaMode?e.deltaY*30:e.deltaY;zoom(Math.exp(-Math.max(-90,Math.min(90,d))*(e.ctrlKey?.009:.0028)),e.clientX-b.left,e.clientY-b.top)},{passive:false});
  o.addEventListener('dblclick',()=>{if(E&&(E.tool==='muro'||E.tool==='tubo'))cancel()});
  $('edB').onclick=()=>{location.hash='planos'};$('edF').onchange=e=>{location.hash='plano/'+encodeURIComponent(e.target.value)+(E&&E.esp!=='arq'?'/'+E.esp:'')};$('edU').onclick=()=>undo();$('edR').onclick=()=>redo();$('edDl').onclick=()=>Salida.ask(E);
  $('hiD').onchange=()=>{const t=TL[E.tool];if(t.setDia)t.setDia(+$('hiD').value);$('ov').focus({preventScroll:true})};
  $('hiB').onclick=()=>{if($('hiB').textContent==='Poner')len();else cancel()};const len=()=>{const t=TL[E.tool],a=mm($('hiL').value),b=mm($('hiW').value);if(!(a>50)){toast('Escribe la medida en metros.');return}$('hiL').blur();$('hiW').blur();t.len(a,b);$('ov').focus({preventScroll:true})};
  for(const i of['hiL','hiW']){$(i).onfocus=()=>{$(i).select();tip()};$(i).onblur=()=>setTimeout(tip,150);$(i).onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){if(i==='hiL'&&!$('hiW').hidden)$('hiW').focus();else len()}if(e.key==='Escape')$(i).blur()}}
  $('zI').onclick=()=>zoom(1.4,E.v.w/2,E.v.h/2);$('zO').onclick=()=>zoom(1/1.4,E.v.w/2,E.v.h/2);$('zF').onclick=()=>fit();
  $('ed3').onclick=()=>swap(true);$('edP2').onclick=$('v3p').onclick=()=>swap(false);
  $('v3f').onclick=()=>V3.fit();$('v3t').onclick=()=>{V3.O.b=.03;V3.O.a=0;V3.fit()};$('v3a').onclick=whole;
  new ResizeObserver(()=>{if(E&&E.M){const a=E.v,w=a.w,h=a.h,c=[a.x+w/a.k/2,a.y+h/a.k/2];sizes();a.x=c[0]-a.w/a.k/2;a.y=c[1]-a.h/a.k/2;redraw();if(V3&&V3.ok)V3.poke()}}).observe($('vp'));
  addEventListener('keydown',e=>{if(!E||!E.M||$('ed').hidden||document.querySelector('dialog[open]'))return;const n=e.target.tagName;if(n==='INPUT'||n==='SELECT'||n==='TEXTAREA')return;const c=e.ctrlKey||e.metaKey;
    if(c&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}else if(c&&e.key.toLowerCase()==='y'){e.preventDefault();redo()}else if(e.key==='Escape')cancel();else if((e.key==='Delete'||e.key==='Backspace')&&E.sel.length){e.preventDefault();$('pD')&&$('pD').click()}else if(e.key===' '){space=true;if(n!=='BUTTON')e.preventDefault()}
    else if(!c&&/^[\d.,]$/.test(e.key)&&!$('hiL').hidden){e.preventDefault();const i=$('hiL');i.focus();i.value=e.key}else if(!c&&e.key.toLowerCase()==='r'&&E.sel.length===1&&$('pR'))$('pR').click();else if(e.key==='Enter')cancel()});
  addEventListener('keyup',e=>{if(e.key===' ')space=false});addEventListener('pagehide',()=>flush(true))}
const swap=v=>{$('ed').classList.toggle('big',v);if(v&&E.tool!==T0)tool(T0);sizes();fit();if(V3&&V3.ok){V3.size();if(v)V3.fit();V3.poke()}};
/* edificio completo */
/* altura de un piso: la del modelo, o la que le toca por su número si viene de un dibujo */
const lift=(d,B)=>B&&d.lv===undefined?B.elev:d.y||0;
async function whole(){const b=$('v3a'),on=b.getAttribute('aria-pressed')!=='true',my=E;if(!on){b.setAttribute('aria-pressed','false');V3.rest([]);return}b.disabled=true;b.textContent='Cargando…';try{const ids=[...$('edF').options].map(o=>o.value).filter(i=>i!==my.id),l=[];for(const i of ids){const d=info(i);if(!d)continue;const B=await getAll(d);l.push({M:P.Modelo(B,parse(d.els),my.M.lib),y:lift(d,B)-lift(info(my.id),my.M.base)})}if(E!==my)return;V3.rest(l);b.setAttribute('aria-pressed','true')}catch(e){toast('No se pudo cargar el edificio completo.')}finally{b.disabled=false;b.textContent='Todo el edificio'}}

/* ---------- Lista ---------- */
/* un dibujo que se llama "Piso 2" pasa a ser el piso 2 del edificio y toma su altura */
function storey(d){if(d.fl&&d.lv===undefined)return d;const n=G.storey(d.name);if(n===null||n===d.lv&&d.fl)return d;if(!d.fl&&(d.pl!==1||floors().some(f=>f.lv===undefined&&f.base||f.lv===n)))return d;return{...d,lv:n,fl:1}}
async function heights(){const l=floors().filter(d=>d.lv!=null),a=G.alts(l.map(d=>d.lv),Object.fromEntries(l.map(d=>[d.lv,d.ne]))),w=G.tall(a);for(const d of l){const q=await rise(docs()[d.id],a[d.lv],w[d.lv]);if(q)await save(d.id,q)}}
/* altura del piso y alto de sus muros, también de los que la persona movió. Devuelve el plano cambiado, o null si ya estaba bien */
async function rise(d,y,wh){const B=d.base?await getAll({...d,wh:0}):null,w=B&&B.flat?P.common(B.own):0,o=d.wh||w;if(!w||o===wh)return d.y===y?null:{...d,y};const els={...d.els},q=parse(d.els);for(const i in q)if(q[i]&&(q[i].k==='muro'||q[i].k==='columna')&&(q[i].y||0)+q[i].h===o)els[i]=JSON.stringify({...q[i],h:wh-(q[i].y||0)});return{...d,y,wh,els}}
function rename(id){const d=info(id);$('dNP').dataset.id=id;$('npH').textContent='Cambiar nombre';$('npN').value=d.name;$('npB').textContent='Guardar';$('npD').hidden=false;$('npD').textContent=d.k==='lam'?'Borrar lámina':'Borrar plano';$('npD').dataset.ok='';$('dNP').showModal()}
const save=(id,d)=>window.put('planos',id,d);
/* la lista muestra cada piso en la especialidad elegida: así queda armado el juego de planos completo */
let LE='arq',LP=null,lz=0,OA=false;const TH=new Map();
function list(){if(!$('plM')||!PID)return;if(LP!==PID){LP=PID;LE='arq';OA=false}
  const F=floors(),O=others(),A=[...F,...O],rd=new Set(A.flatMap(d=>d.rd||[])),L=Rd.ESP.filter(e=>e.k==='arq'||rd.has(e.k)),nr=[...rd].filter(k=>k!=='otras').length;if(!L.some(e=>e.k===LE))LE='arq';
  const lam=window.Laminas?Laminas.count():0,none=!A.length&&!lam;$('plZ').hidden=!none||!ready;$('plS').textContent=!ready?'Cargando…':none?'Sube el modelo y la app arma los pisos, las redes y el 3D. O dibuja desde cero.':F.length?`${F.length===1?'1 piso':F.length+' pisos'}${nr?` y ${nr===1?'1 especialidad':nr+' especialidades'}`:''}. Toca uno para verlo, medirlo o cambiarlo.`:O.length?'Toca un plano para verlo, medirlo o cambiarlo.':'Sube el modelo para ver los pisos y el 3D. Tus láminas están abajo.';
  $('plE').hidden=L.length<2;fill('plE',L.map(e=>`<button data-le="${e.k}" aria-pressed="${LE===e.k}">${e.k==='arq'?'':`<i style="--c:${e.col}"></i>`}${e.n}</button>`).join(''));
  const vis=l=>LE==='arq'?l:l.filter(d=>(d.rd||[]).includes(LE)),when=d=>d.at?'Editado el '+nice(iso(d.at)):'',chg=d=>Object.values(d.els||{}).some(Boolean),
    card=(d,sub)=>{const k=d.id+'|'+LE+'|'+(d.at||0),u=LE==='arq'&&d.th||TH.get(k);return`<button class="card" data-p="${esc(d.id)}">${u?`<img src="${esc(u)}" alt="" loading="lazy">`:`<span class="no-img" data-th="${esc(k)}"></span>`}<span>${esc(d.name)}<small>${sub}</small></span></button>`};
  $('plM').hidden=!F.length;fill('plM',vis(F).map(d=>card(d,chg(d)?'Con tus cambios':d.q?`${d.q.n===1?'1 cuarto':d.q.n?d.q.n+' cuartos':'Sin cuartos'}${d.q.a?', '+m2(d.q.a):''}`:LE!=='arq'?Rd.EK[LE].n:'Muros, puertas y muebles')).join(''));
  const o=vis(O);$('plMineT').hidden=!o.length;$('plMineT').querySelector('h2').textContent=F.length?'Otros planos':'Tus planos';{const n=OA||o.length<=15?o.length:12;fill('plMine',o.slice(0,n).map(d=>card(d,when(d))).join(''));$('plMineA').hidden=n===o.length;$('plMineA').textContent=`Ver ${o.length-n} más`;$('plMineA').onclick=()=>{OA=true;list()}}
  $('plQ').hidden=!A.length||!ready;if(window.Laminas)Laminas.draw();if(window.Salida)Salida.sync();if(document.querySelector('#planos [data-th]')&&!$('planos').hidden)later()}
/* las miniaturas que faltan se dibujan de a una */
async function later(){if(lz)return;lz=1;const pid=PID;try{for(;;){const b=document.querySelector('#planos [data-th]:not([data-no])');if(!b||PID!==pid||$('planos').hidden||E)break;const k=b.dataset.th,[id,e]=k.split('|');b.dataset.no=1;const d=info(id);if(!d)continue;let u=null;try{const M=await modelOf(id);u=thumbOf(M,null,e)}catch(x){}if(u){TH.set(k,u);const n=document.querySelector(`#planos [data-th="${CSS.escape(k)}"]`);if(n){const i=new Image();i.alt='';i.src=u;n.replaceWith(i);for(const w of['plM','plMine'])delete $(w).dataset.h}}await new Promise(r=>setTimeout(r,20))}}finally{lz=0}}
/* el plano armado, con los cambios de la persona, sin abrir el editor */
async function modelOf(id){if(E&&E.id===id&&E.pid===PID&&E.M)return E.M;const d=info(id),[b,l]=await Promise.all([getAll(d),getLib()]);return P.Modelo(b,parse(d.els),l)}
/* resumen para el inicio del proyecto */
function brief(){const F=floors(),O=others(),A=[...F,...O],rd=new Set(A.flatMap(d=>d.rd||[]));rd.delete('otras');const lam=window.Laminas?Laminas.count():0,f=F.find(d=>(d.y||0)>=0)||F[0];
  return{n:A.length+lam,th:(f&&f.th)||(A[0]||{}).th||null,v3:f?'#plano/'+encodeURIComponent(f.id)+'/3d':null,t:[F.length?(F.length===1?'1 piso':F.length+' pisos'):O.length?(O.length===1?'1 plano':O.length+' planos'):lam+' láminas',rd.size?(rd.size===1?'1 especialidad':rd.size+' especialidades'):''].filter(Boolean).join(' y ')+'. Dibuja, cambia muros y redes, y míralo en 3D.'}}
function route(){const m=location.hash.match(/^#plano\/([^/]+)(?:\/(\w+))?$/);if(m){const id=decodeURIComponent(m[1]);if(!E||E.id!==id||E.pid!==PID){if(!ready){const t=setInterval(()=>{if(ready){clearInterval(t);if(location.hash===m[0])route()}},60);shell().hidden=false;wait('Abriendo…');return}open(id,m[2])}else if(m[2]&&m[2]!=='3d'&&E.M)setEsp(m[2])}else if($('ed')&&!$('ed').hidden)leave();else list()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-p]'),c=e.target.closest('[data-le]');if(b)location.hash='plano/'+encodeURIComponent(b.dataset.p)+(LE==='arq'?'':'/'+LE);if(c){LE=c.dataset.le;list()}});
$('plUp').onclick=()=>{if(can())$('plF').click()};$('plF').onchange=()=>{const f=[...$('plF').files];$('plF').value='';if(f.length)Importar.run(f)};
$('plNew').onclick=()=>{if(!can())return;$('dNP').dataset.id='';$('npH').textContent='Plano nuevo';$('npN').value='';$('npB').textContent='Empezar a dibujar';$('npD').hidden=true;$('dNP').showModal()};
$('fNP').onsubmit=async e=>{e.preventDefault();const name=$('npN').value.trim()||'Plano sin nombre',id=$('dNP').dataset.id;$('dNP').close();if(id){await save(id,storey({...docs()[id],name,at:Date.now()}));if(docs()[id].lv!==undefined)await heights();if(E&&E.id===id){E.name=name;head();panel()}}else{const n=uid();save(n,{name,base:null,els:{},at:Date.now()});location.hash='plano/'+n}};
$('npD').onclick=()=>{const b=$('npD');if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Toca otra vez para borrar';return}const id=$('dNP').dataset.id,d=docs()[id];$('dNP').close();location.hash='planos';if(E&&E.id===id)leave();save(id,{...d,deleted:true});toast(`Borraste ${d.name}.`,()=>save(id,{...d,deleted:false}))};
window.Planos={parse,rise,rename,after,list,sync(){list();sync()},open,save,getBase,bases,mem,floors,others,brief,modelOf,thumbOf,tiny,has,vector,naming,tidy,met,KN,img,docs,live,info,paint,shapes,bounds,ST,ORDER,layer,NET,clean,get E(){return E},get V3(){return V3},edit,select,tool,uid,m2,mt,cm,wait,shell,fit,route,setEsp,getAll,refs,netPaths,extent};
addEventListener('hashchange',route);route();
})();

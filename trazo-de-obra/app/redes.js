/* Especialidades: redes que se ven y también se dibujan. Lo comparten la planta, el 3D, las cantidades y las descargas.
   Medidas en mm. Planta = x,z. Altura = y desde el piso. */
(function(root){
'use strict';
const G=root.Geo,R=Math.round,H=Math.hypot,PI=Math.PI;

/* redes: clave, nombre, color */
const NET=[['conduit','Tubería eléctrica','#f08a00'],['aparatos','Tomas e interruptores','#8e44ec'],['luminarias','Luces','#d19a00'],['af','Agua fría','#1f6fff'],['acs','Agua caliente','#e5402a'],['san','Desagües','#8a5a2b'],['rci','Red contra incendio','#c3123c'],['ductos','Ductos de aire','#0d9aa5'],['otras','Otras redes','#6c7384']];
const COL=Object.fromEntries(NET.map(([k,,c])=>[k,c])),NAME=Object.fromEntries(NET.map(([k,n])=>[k,n]));
/* especialidades: qué redes junta cada una y con qué se dibuja */
const ESP=[
  {k:'arq',n:'Arquitectura',col:'#0c0e14',red:[],tools:[]},
  {k:'ele',n:'Eléctrica',col:'#f08a00',red:['conduit','aparatos','luminarias'],tubo:'conduit',y:2500,tools:['tubo','toma','interruptor','luz','tablero','aplique','dato']},
  {k:'af',n:'Agua fría',col:'#1f6fff',red:['af'],tubo:'af',y:2350,tools:['tubo','agua','llave']},
  {k:'ac',n:'Agua caliente',col:'#e5402a',red:['acs'],tubo:'acs',y:2420,tools:['tubo','agua','llave','calentador']},
  {k:'san',n:'Sanitaria',col:'#8a5a2b',red:['san'],tubo:'san',y:-150,s:2,tools:['tubo','desague','sifon','bajante','caja']},
  {k:'rci',n:'Incendio',col:'#c3123c',red:['rci'],tubo:'rci',y:2600,tools:['tubo','rociador','gabinete','llave']},
  {k:'aire',n:'Aire',col:'#0d9aa5',red:['ductos'],tubo:'ductos',y:2450,tools:['tubo','rejilla','equipo']},
  {k:'otras',n:'Otras redes',col:'#6c7384',red:['otras'],tubo:'otras',y:2400,tools:['tubo']},
  {k:'todas',n:'Todas',col:'#0c0e14',red:NET.map(n=>n[0]),tools:[]}];
const EK=Object.fromEntries(ESP.map(e=>[e.k,e])),EOF={};for(const e of ESP)if(e.k!=='todas')for(const r of e.red)EOF[r]=e;
/* diámetros comerciales (por fuera, en mm) */
const PVC=[['1/2"',21.3],['3/4"',26.7],['1"',33.4],['1 1/4"',42.2],['1 1/2"',48.3],['2"',60.3],['2 1/2"',73],['3"',88.9]];
const DIA={conduit:PVC.slice(0,6),af:PVC,otras:PVC,acs:[['1/2"',15.9],['3/4"',22.2],['1"',28.6],['1 1/4"',34.9],['1 1/2"',41.3],['2"',54]],san:[['1 1/2"',48.3],['2"',60.3],['3"',82.6],['4"',114.3],['6"',168.3]],rci:[['1"',33.4],['1 1/4"',42.2],['1 1/2"',48.3],['2"',60.3],['2 1/2"',73],['3"',88.9],['4"',114.3],['6"',168.3]],
  ductos:[['Redondo 100 mm',100],['Redondo 150 mm',150],['Redondo 200 mm',200],['Redondo 250 mm',250],['Redondo 300 mm',300],['300 × 200 mm',[300,200]],['400 × 250 mm',[400,250]],['600 × 300 mm',[600,300]]]};
const DEF={conduit:21.3,af:21.3,acs:15.9,san:82.6,rci:33.4,ductos:[300,200],otras:26.7};
const wd=d=>Array.isArray(d)?d[0]:d,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/* nombre comercial si la medida es exacta; si viene del modelo, los milímetros medidos */
const nom=(r,d)=>{if(!d)return'Sin diámetro';const q=(DIA[r]||PVC).find(x=>same(x[1],d));return q?q[0]:Array.isArray(d)?d[0]+' × '+d[1]+' mm':R(d)+' mm'};

/* ---------- Puntos ---------- w: va pegado al muro. y: altura. */
const PT={
  toma:{n:'Toma',r:'aparatos',y:300,w:1},interruptor:{n:'Interruptor',r:'aparatos',y:1100,w:1},luz:{n:'Luz',r:'luminarias',y:2400},aplique:{n:'Luz de pared',r:'luminarias',y:1800,w:1},tablero:{n:'Tablero',r:'aparatos',y:1400,w:1},dato:{n:'Datos',r:'aparatos',y:300,w:1},
  agua:{n:'Salida de agua',r:'',y:500,w:1},llave:{n:'Llave',r:'',y:null},calentador:{n:'Calentador',r:'acs',y:1400,w:1},
  desague:{n:'Desagüe',r:'san',y:0},sifon:{n:'Sifón de piso',r:'san',y:0},bajante:{n:'Bajante',r:'san',y:0},caja:{n:'Caja de inspección',r:'san',y:0},
  rociador:{n:'Rociador',r:'rci',y:2400},gabinete:{n:'Gabinete',r:'rci',y:1000,w:1},rejilla:{n:'Rejilla',r:'ductos',y:2400},equipo:{n:'Equipo de aire',r:'ductos',y:2200,w:1}};
const PLU={toma:'Tomas',interruptor:'Interruptores',luz:'Luces',aplique:'Luces de pared',tablero:'Tableros',dato:'Puntos de datos',agua:'Salidas de agua',llave:'Llaves',calentador:'Calentadores',desague:'Desagües',sifon:'Sifones de piso',bajante:'Bajantes',caja:'Cajas de inspección',rociador:'Rociadores',gabinete:'Gabinetes',rejilla:'Rejillas',equipo:'Equipos de aire'};
const circ=(r,x,y,a,b)=>{const o=[],n=20;a=a||0;b=b===undefined?2*PI:b;for(let i=0;i<=n;i++)o.push(x+r*Math.cos(a+(b-a)*i/n),y+r*Math.sin(a+(b-a)*i/n));return o},box=(x0,y0,x1,y1)=>[x0,y0,x1,y0,x1,y1,x0,y1],loop=r=>[...r,r[0],r[1]];
/* símbolo en planta: f = relleno blanco, k = relleno de color, l = líneas. u a lo largo del muro, v hacia el cuarto */
const SYM={
  toma:()=>({f:[circ(95,0,95)],l:[circ(95,0,95),[-38,30,-38,160],[38,30,38,160]]}),
  interruptor:()=>({k:[circ(42,0,60)],l:[[0,0,0,60],[0,60,120,210],[120,210,165,175]]}),
  luz:()=>({f:[circ(125,0,0)],l:[circ(125,0,0),[-88,-88,88,88],[-88,88,88,-88]]}),
  aplique:()=>({f:[circ(105,0,0,0,PI)],l:[loop(circ(105,0,0,0,PI)),[-60,0,42,96],[60,0,-42,96]]}),
  tablero:()=>({f:[box(-200,0,200,110)],k:[[-200,0,200,0,200,110]],l:[loop(box(-200,0,200,110))]}),
  dato:()=>({k:[[-90,0,90,0,0,150]],l:[[-90,0,90,0,0,150,-90,0]]}),
  agua:()=>({k:[circ(38,0,95)],l:[[0,0,0,95],circ(72,0,95)]}),
  llave:()=>({k:[[-105,-62,-105,62,0,0],[105,-62,105,62,0,0]],l:[[-105,-62,-105,62,105,-62,105,62,-105,-62]]}),
  calentador:()=>({f:[box(-210,0,210,260)],l:[loop(box(-210,0,210,260)),circ(75,0,130)],tag:'C'}),
  desague:()=>({f:[circ(62,0,0)],k:[circ(24,0,0)],l:[circ(62,0,0)]}),
  sifon:()=>({f:[box(-85,-85,85,85)],l:[loop(box(-85,-85,85,85)),circ(58,0,0),[-41,-41,41,41],[-41,41,41,-41]]}),
  bajante:()=>({f:[circ(80,0,0)],k:[circ(80,0,0,-PI/4,3*PI/4)],l:[circ(80,0,0)]}),
  caja:()=>({f:[box(-300,-300,300,300)],l:[loop(box(-300,-300,300,300)),[-300,-300,300,300],[-300,300,300,-300]]}),
  rociador:()=>({f:[circ(70,0,0)],k:[circ(26,0,0)],l:[circ(70,0,0),[-125,0,-70,0],[125,0,70,0],[0,-125,0,-70],[0,125,0,70]]}),
  gabinete:()=>({f:[box(-350,0,350,180)],k:[[-350,0,350,0,-350,180]],l:[loop(box(-350,0,350,180)),[-350,180,350,0]]}),
  rejilla:()=>({f:[box(-225,-225,225,225)],l:[loop(box(-225,-225,225,225)),loop(box(-140,-140,140,140)),[-225,-225,225,225],[-225,225,225,-225]]}),
  equipo:()=>({f:[box(-450,0,450,220)],l:[loop(box(-450,0,450,220)),[-450,150,450,150]],tag:'A/C'})};
const frame=o=>{const c=Math.cos(o.g||0),s=Math.sin(o.g||0);return(u,v)=>[o.p[0]+u*c-v*s,o.p[1]+u*s+v*c]};
const map=(r,f)=>{const o=new Array(r.length);for(let i=0;i<r.length;i+=2){const p=f(r[i],r[i+1]);o[i]=p[0];o[i+1]=p[1]}return o};
function planPoint(o){const q=(SYM[o.t]||SYM.desague)(),f=frame(o),k=l=>(l||[]).map(r=>map(r,f));return{fill:k(q.f),ink:k(q.k),line:k(q.l),tag:q.tag,sym:1,r:o.r,at:o.p}}

/* ---------- Volúmenes ---------- */
const mesh=()=>({v:[],t:[],e:[]});
/* tubo entre dos puntos del espacio [x,y,z] */
function pipe(m,a,b,d){let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];const l=H(dx,dy,dz);if(l<1)return m;dx/=l;dy/=l;dz/=l;const up=Math.abs(dy)>.95?[1,0,0]:[0,1,0];let ux=dy*up[2]-dz*up[1],uy=dz*up[0]-dx*up[2],uz=dx*up[1]-dy*up[0];const q=H(ux,uy,uz);ux/=q;uy/=q;uz/=q;const vx=dy*uz-dz*uy,vy=dz*ux-dx*uz,vz=dx*uy-dy*ux,o=m.v.length/3,n=Array.isArray(d)?4:10,ring=[];
  if(n===4){const w=d[0]/2,h=d[1]/2;ring.push([-w,-h],[w,-h],[w,h],[-w,h])}else for(let i=0;i<n;i++)ring.push([d/2*Math.cos(2*PI*i/n),d/2*Math.sin(2*PI*i/n)]);
  for(const p of[a,b])for(const[s,t]of ring)m.v.push(p[0]+ux*s+vx*t,p[1]+uy*s+vy*t,p[2]+uz*s+vz*t);
  for(let i=0;i<n;i++){const j=(i+1)%n;m.t.push(o+i,o+j,o+n+j,o+i,o+n+j,o+n+i);if(n===4)m.e.push(o+i,o+j,o+n+i,o+n+j,o+i,o+n+i)}for(let i=1;i<n-1;i++)m.t.push(o,o+i+1,o+i,o+n,o+n+i,o+n+i+1);return m}
function block(m,f,u0,u1,y0,y1,v0,v1){const o=m.v.length/3;for(const y of[y0,y1])for(const[u,v]of[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]){const p=f(u,v);m.v.push(p[0],y,p[1])}m.t.push(...[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7].map(i=>i+o));m.e.push(...[0,1,1,2,2,3,3,0,4,5,5,6,6,7,7,4,0,4,1,5,2,6,3,7].map(i=>i+o));return m}
/* altura de cada vértice: fija, por punta o con pendiente */
function heights(o){if(Array.isArray(o.y))return o.p.map((_,i)=>o.y[Math.min(i,o.y.length-1)]);let y=o.y||0;const r=[y];for(let i=1;i<o.p.length;i++){if(o.s)y-=H(o.p[i][0]-o.p[i-1][0],o.p[i][1]-o.p[i-1][1])*o.s/100;r.push(R(y))}return r}
/* bajadas y subidas hasta el punto que conecta */
function drops(o,M){const Y=heights(o),out=[],n=o.p.length-1,pts=M?M.points(o.r):[];for(const i of[0,n]){const q=pts.find(q=>H(q.p[0]-o.p[i][0],q.p[1]-o.p[i][1])<60);if(!q||q.t==='llave')continue;const y=q.t==='bajante'?Y[i]:q.y||0;if(Math.abs(y-Y[i])>30)out.push([[o.p[i][0],Y[i],o.p[i][1]],[o.p[i][0],y,o.p[i][1]]])}return out}
function meshTube(o,M){const m=mesh(),Y=heights(o),D=o.d||DEF[o.r];for(let i=1;i<o.p.length;i++)pipe(m,[o.p[i-1][0],Y[i-1],o.p[i-1][1]],[o.p[i][0],Y[i],o.p[i][1]],D);for(const[a,b]of drops(o,M))pipe(m,a,b,Array.isArray(D)?Math.min(...D):D);return m}
function meshPoint(o,h){const m=mesh(),f=frame(o),y=o.y||0,B=(...a)=>block(m,f,...a),C=(r,y0,y1)=>pipe(m,[o.p[0],y0,o.p[1]],[o.p[0],y1,o.p[1]],r*2);h=h||2500;
  ({toma:()=>B(-58,58,y-38,y+38,0,14),interruptor:()=>{B(-38,38,y-58,y+58,0,14);B(-12,12,y-22,y+22,14,24)},dato:()=>B(-38,38,y-58,y+58,0,14),luz:()=>C(95,y-35,y),aplique:()=>B(-60,60,y-110,y+110,0,90),tablero:()=>B(-190,190,y-280,y+280,0,95),
    agua:()=>{pipe(m,[...f(0,0).slice(0,1),y,f(0,0)[1]],[f(0,70)[0],y,f(0,70)[1]],24);B(-30,30,y-30,y+30,55,95)},llave:()=>{B(-55,55,y-32,y+32,-32,32);B(-60,60,y+32,y+44,-9,9)},calentador:()=>B(-180,180,y-320,y+320,0,230),
    desague:()=>C(30,y-150,y+60),sifon:()=>B(-75,75,y-6,y+8,-75,75),bajante:()=>C(55,-300,h),caja:()=>B(-300,300,-600,y+10,-300,300),rociador:()=>{C(12,y-20,y+120);C(24,y-30,y-18)},gabinete:()=>B(-350,350,y-400,y+400,0,190),rejilla:()=>B(-225,225,y-20,y+8,-225,225),equipo:()=>B(-440,440,y-140,y+140,0,205)}[o.t]||(()=>C(30,y-30,y+30)))();return m}

/* ---------- Redes que vienen del modelo ---------- cada tubo queda suelto, con su nombre (~ID de Revit, o ~red.número) */
function decode(cats){const N={cats:{},by:new Map()};for(const k in cats||{}){const c=cats[k];let S;if(c.S){S=new Int32Array(G.u16(c.S).buffer);/* los de un dibujo guardan el diámetro en décimas */if(c.x){S=Float64Array.from(S);for(let i=6;i<S.length;i+=7)S[i]/=10}}else{const L=G.u16(c.L||''),I=new Int16Array(L.buffer);S=new Int32Array(L.length);for(let i=0;i<L.length;i++)S[i]=i%7===6?L[i]:i%7%3===1?I[i]:I[i]*2}
    add(N,k,S,Array.from({length:S.length/7},(_,i)=>c.i&&c.i[i]?String(c.i[i]):k+'.'+i),c.n||0,c.m?[{o:c.m.o,q:c.m.q||1,p:G.u16(c.m.p),x:G.u16(c.m.x)}]:[]);if(c.x)N.cats[k].x=1}return Object.keys(N.cats).length?N:null}
function add(N,k,S,ids,n,ms){const c=N.cats[k]||(N.cats[k]={n:0,S:new Int32Array(0),id:[],ms:[]}),q=new(c.S.length&&c.S instanceof Float64Array||S instanceof Float64Array?Float64Array:Int32Array)(c.S.length+S.length);q.set(c.S);q.set(S,c.S.length);for(const x of ids){let i='~'+String(x).replace(/^~/,'');while(N.by.has(i))i+='_';N.by.set(i,[k,c.id.length]);c.id.push(i)}c.S=q;c.n+=n;c.ms.push(...ms)}
/* une las redes de varios archivos en un mismo piso */
function union(L){L=L.filter(Boolean);if(L.length<2)return L[0]||null;const N={cats:{},by:new Map()};for(const n of L)for(const k in n.cats){const c=n.cats[k];add(N,k,c.S,c.id,c.n,c.ms);if(c.x)N.cats[k].x=1}return N}
function tube(N,id){const q=N&&N.by.get(id);if(!q)return null;const S=N.cats[q[0]].S,i=q[1]*7;return{k:'tubo',r:q[0],p:[[S[i],S[i+2]],[S[i+3],S[i+5]]],y:[S[i+1],S[i+4]],d:S[i+6]}}
const long=o=>{const Y=heights(o);let l=0;for(let i=1;i<o.p.length;i++)l+=H(o.p[i][0]-o.p[i-1][0],Y[i]-Y[i-1],o.p[i][1]-o.p[i-1][1]);return l};

/* ---------- Cantidades ---------- por especialidad: metros por diámetro y número de aparatos */
const span=l=>{const s=l.slice().sort((a,b)=>a[0]-b[0]),o=[],no=s.filter(x=>!x[0]).reduce((a,x)=>a+x[1],0);for(const[d,m]of s){if(!d)continue;const q=o[o.length-1];if(q&&d-q[0]<=2.5){q[1]=d;q[2]+=m}else o.push([d,d,m])}
  /* restos muy cortos de piezas: van juntos */const t=o.reduce((a,x)=>a+x[2],0),big=o.filter(x=>o.length<5||x[2]>=t*.012),r=o.filter(x=>!big.includes(x)).reduce((a,x)=>a+x[2],0),q=big.map(([a,b,m])=>[R(a)===R(b)?R(a)+' mm':R(a)+' a '+R(b)+' mm',m]);if(r>.05)q.push(['Otros diámetros',r]);if(no)q.push(['Sin diámetro en el plano',no]);return q};
function count(M){const Q={},g=r=>{const e=EOF[r]||EK.otras;return Q[e.k]||(Q[e.k]={m:{},p:{},t:0})},N=M.base&&M.base.nets,pipeTo=(r,d,l)=>{const q=g(r),k=nom(r,d);q.m[k]=(q.m[k]||0)+l;q.t+=l};
  if(N)for(const k in N.cats){const c=N.cats[k],D={};for(let i=0;i<c.id.length;i++){if(c.id[i]in M.els)continue;const j=i*7,S=c.S;D[S[j+6]]=(D[S[j+6]]||0)+H(S[j+3]-S[j],S[j+4]-S[j+1],S[j+5]-S[j+2])/1000}if(c.id.length){const q=g(k);for(const[n,l]of c.x?Object.entries(D).map(([d,l])=>[+d?nom(k,+d):'Sin diámetro en el plano',l]):span(Object.entries(D).map(([d,l])=>[+d,l]))){q.m[n]=(q.m[n]||0)+l;q.t+=l}}
    if((k==='aparatos'||k==='luminarias')&&c.n)g(k).p[k==='aparatos'?'Tomas e interruptores del modelo':'Luces del modelo']=c.n}
  for(const id in M.els){const o=M.els[id];if(!o)continue;if(o.k==='tubo'){pipeTo(o.r,o.d,long(o)/1000);for(const[a,b]of drops(o,M))pipeTo(o.r,o.d,Math.abs(a[1]-b[1])/1000)}else if(o.k==='punto'){const q=g(o.r),n=PLU[o.t]||'Puntos';q.p[n]=(q.p[n]||0)+1}}
  if(M.base){let n={};for(const e of M.base.els)if(e.c==='elec'&&M.item(e.i)){const k=String(e.f||e.n||'Aparato');n[k]=(n[k]||0)+1}for(const k in n)g('aparatos').p[k]=(g('aparatos').p[k]||0)+n[k]}
  return Q}
/* ¿esta especialidad tiene algo en el piso? */
const has=(M,e)=>{const N=M.base&&M.base.nets;if(N&&e.red.some(r=>N.cats[r]&&(N.cats[r].id.length||N.cats[r].ms.length)))return true;for(const i in M.els){const o=M.els[i];if(o&&(o.k==='tubo'||o.k==='punto')&&e.red.includes(o.r))return true}return e.k==='ele'&&!!(M.base&&M.base.els.some(x=>x.c==='elec'))};
root.Redes={NET,COL,NAME,ESP,EK,EOF,DIA,DEF,PT,PLU,SYM,nom,wd,planPoint,meshTube,meshPoint,heights,drops,decode,union,tube,long,count,has,frame,map};if(typeof module!=='undefined')module.exports=root.Redes;
})(typeof self!=='undefined'?self:globalThis);

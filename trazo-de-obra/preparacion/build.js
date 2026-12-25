const fs=require('fs'),{G,ready,exact,slim}=require('./common.js'),door=require('./door.js'),earcut=require('../ifc/node_modules/earcut');
const CUT=1200,only=process.argv[2];fs.mkdirSync('data',{recursive:true});
const man=JSON.parse(fs.readFileSync('../repos/man.json')),al=JSON.parse(fs.readFileSync('../ifc/al.json')),mats=JSON.parse(fs.readFileSync('../ifc/p2raw.json','utf8').slice(0,40000).match(/^\{"mats":(\{.*?\}\}),"els"/s)?.[1]||'{}');
const R=al.R,T=al.T,ang=Math.atan2(R[1][0],R[0][0]);
const mm=a=>a.map(Math.round);
const hull=v=>{const b=G.box(v);return b};
/* recorta la malla entre dos alturas y tapa por arriba */
function clip(v,t,lo,hi){const o=[],push=(a,b,c)=>o.push(...a,...b,...c);
  const cut=(P,h,s)=>{const r=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],A=s*(a[1]-h)>=0,B=s*(b[1]-h)>=0;if(A)r.push(a);if(A!==B){const f=(h-a[1])/(b[1]-a[1]);r.push([a[0]+(b[0]-a[0])*f,h,a[2]+(b[2]-a[2])*f])}}return r};
  for(let i=0;i<t.length;i+=3){let P=[0,1,2].map(k=>v.slice(t[i+k]*3,t[i+k]*3+3));if(P.every(p=>p[1]<=lo)||P.every(p=>p[1]>=hi))continue;P=cut(P,lo,1);if(P.length>2)P=cut(P,hi,-1);for(let k=1;k<P.length-1;k++)push(P[0],P[k],P[k+1])}
  const b=G.box(v);if(b[1][1]>hi+5){const s=G.section(v,t,hi-3,true),g=group(s.loops);for(const q of g){const f=q.flat(),h=[];let n=q[0].length/2;for(let k=1;k<q.length;k++){h.push(n);n+=q[k].length/2}const e=earcut(f,h);for(let k=0;k<e.length;k+=3){const p=[e[k],e[k+1],e[k+2]].map(j=>[f[j*2],hi,f[j*2+1]]);const c=(p[1][0]-p[0][0])*(p[2][2]-p[0][2])-(p[1][2]-p[0][2])*(p[2][0]-p[0][0]);c>0?push(p[0],p[2],p[1]):push(p[0],p[1],p[2])}}}
  return G.weld(o,null,1)}
/* agrupa anillos: exterior + sus huecos */
function group(L){const A=L.map(l=>({l,a:Math.abs(G.area(l)),in:null})).sort((x,y)=>y.a-x.a),inside=(p,l)=>{let c=false;for(let i=0,n=l.length;i<n;i+=2){const j=(i+2)%n;if((l[i+1]>p[1])!==(l[j+1]>p[1])&&p[0]<(l[j]-l[i])*(p[1]-l[i+1])/(l[j+1]-l[i+1])+l[i])c=!c}return c};
  const out=[];for(let i=0;i<A.length;i++){let d=0,par=null;for(let j=0;j<i;j++)if(inside([A[i].l[0]+.3,A[i].l[1]+.3],A[j].l)){d++;par=A[j]}A[i].d=d;if(d%2===0){A[i].g=[A[i].l];out.push(A[i].g)}else if(par&&par.g)par.g.push(A[i].l)}return out}
exports.group=group;
function rot(v,dy){const o=new Array(v.length);for(let i=0;i<v.length;i+=3){const x=v[i],z=v[i+2];o[i]=(R[0][0]*x+R[0][1]*z+T[0])*1000;o[i+1]=(v[i+1]-dy)*1000;o[i+2]=(R[1][0]*x+R[1][1]*z+T[1])*1000}return o}
function comps(m){const n=m.v.length/3,p=new Int32Array(n).map((_,i)=>i),f=x=>{while(p[x]!==x){p[x]=p[p[x]];x=p[x]}return x};for(let i=0;i<m.t.length;i+=3){const a=f(m.t[i]);p[f(m.t[i+1])]=a;p[f(m.t[i+2])]=f(a)}const g=new Map();for(let i=0;i<m.t.length;i+=3){const r=f(m.t[i]);let l=g.get(r);if(!l)g.set(r,l=[]);l.push(m.t[i],m.t[i+1],m.t[i+2])}return[...g.values()].map(t=>G.compact(m.v,t))}
function near(list,d){const b=list.map(m=>G.box(m.v)),p=list.map((_,i)=>i),f=x=>{while(p[x]!==x){p[x]=p[p[x]];x=p[x]}return x};for(let i=0;i<list.length;i++)for(let j=0;j<i;j++)if([0,1,2].every(k=>b[i][0][k]<=b[j][1][k]+d&&b[j][0][k]<=b[i][1][k]+d))p[f(i)]=f(j);const g=new Map();list.forEach((m,i)=>{const r=f(i);let l=g.get(r);if(!l)g.set(r,l={v:[],t:[]});const n=l.v.length/3;for(const x of m.v)l.v.push(x);for(const x of m.t)l.t.push(x+n)});return[...g.values()]}
const bins=()=>{const o={};man.niveles.forEach((n,k)=>{const b=fs.readFileSync('../repos/'+n.archivo);for(const c of n.cats){const V=new Float32Array(b.buffer.slice(b.byteOffset+c.vOff,b.byteOffset+c.vOff+c.vLen*4)),I=c.tOff!==undefined?new Uint32Array(b.buffer.slice(b.byteOffset+c.tOff,b.byteOffset+c.tOff+c.tLen*4)):null;(o[c.nombre]=o[c.nombre]||[]).push({k,m:G.weld(rot(Array.from(V),0),I&&Array.from(I),1)})}});return o};
const M2H={};for(const k in mats){const c=mats[k].c.slice(0,3).map(x=>Math.round(255*Math.pow(Math.max(0,Math.min(1,x)),1/2.2)));M2H[k]='#'+c.map(x=>x.toString(16).padStart(2,'0')).join('')}

/* anfitrión de puertas, ventanas y acabados */
function hosts(L){const W=L.filter(e=>e.w);for(const e of L){if(!e.at)continue;const[x,z]=e.at;let b=null,bd=1e9;for(const w of W){const A=w.w.a,B=w.w.b,l=Math.hypot(B[0]-A[0],B[1]-A[1]),ux=(B[0]-A[0])/l,uz=(B[1]-A[1])/l,s=(x-A[0])*ux+(z-A[1])*uz,d=Math.abs((x-A[0])*-uz+(z-A[1])*ux);const par=Math.abs(ux*e.dir[0]+uz*e.dir[1]);if(par<.985||s<-60||s>l+60)continue;const lim=e.c==='acabado'||e.c==='zocalo'?w.w.e/2+130:w.w.e/2+160;if(d<lim&&d<bd){bd=d;b=[w,Math.round(s)]}}
    if(b){if(e.c==='acabado'||e.c==='zocalo')e.host=b[0].i;else{e.h=[b[0].i,b[1]]}}delete e.at;delete e.dir}}
const axis=v=>{/* eje largo en planta, con giros de 1° */let best=[1e18,0];for(let a=0;a<180;a+=1){const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);let p=1e9,q=-1e9;for(let i=0;i<v.length;i+=3){const n=-v[i]*s+v[i+2]*c;if(n<p)p=n;if(n>q)q=n}if(q-p<best[0])best=[q-p,a]}const a=best[1]*Math.PI/180;let p=1e9,q=-1e9,p2=1e9,q2=-1e9;for(let i=0;i<v.length;i+=3){const s=v[i]*Math.cos(a)+v[i+2]*Math.sin(a),n=-v[i]*Math.sin(a)+v[i+2]*Math.cos(a);p=Math.min(p,s);q=Math.max(q,s);p2=Math.min(p2,n);q2=Math.max(q2,n)}const s=(p+q)/2,n=(p2+q2)/2;return{dir:[Math.cos(a),Math.sin(a)],at:[s*Math.cos(a)-n*Math.sin(a),s*Math.sin(a)+n*Math.cos(a)],l:q-p,e:best[0]}};

function save(id,name,elev,h,list,extra){
  /* piezas repetidas: se guarda una y las demás se giran y mueven */
  const by={};let nref=0,sv=0;for(const e of list){if(!e.t||!e.t.length||e.c==='muro'||e.c==='piso'||!e.raw)continue;const k=e.c+'|'+e.n+'|'+(e.f||'');(by[k]=by[k]||[]).push(e)}
  for(const k in by){const L=by[k];if(L.length<2)continue;for(const e of L)e.pr=prep(e.raw);for(let i=1;i<L.length;i++){const e=L[i];for(let j=0;j<i;j++){const p=L[j];if(p.ref)continue;const f=fit(p.pr,e.pr);if(f){e.ref=[p.i,f.a,f.t[0],f.t[1],f.t[2]];sv+=e.t.length/3;e.v=null;e.t=[];nref++;
      /* mismo dibujo en planta */if(p.fill||p.line){const g=l=>l.map(r=>{const o=[];for(let q=0;q<r.length;q+=2){const c=Math.cos(f.a),s=Math.sin(f.a);o.push(Math.round(r[q]*c-r[q+1]*s+f.t[0]),Math.round(r[q]*s+r[q+1]*c+f.t[2]))}return o});e.fill=g(p.fill||[]);e.line=g(p.line||[])}break}}}}
  const pal=[],idx={};for(const e of list){delete e.raw;delete e.pr;const c=e.m||'';if(!(c in idx)){idx[c]=pal.length;pal.push([c,M2H[c]||null])}e.m=idx[c]}
  hosts(list);const pk=G.pack(list);const out={id,name,elev,h,mats:pal,...extra,...pk};const s=JSON.stringify(out);fs.writeFileSync('data/'+id+'.json',s);
  const c={};for(const e of list)c[e.c]=(c[e.c]||0)+1;let tr=0;for(const e of pk.els)tr+=(e.t?e.t[1]/3:0);console.log(id,name,'MB',(s.length/1e6).toFixed(2),'gz',(require('zlib').gzipSync(s).length/1e6).toFixed(2),'triángulos únicos',tr,'repetidas',nref,JSON.stringify(c),'muros editables',list.filter(e=>e.w).length,'con anfitrión',list.filter(e=>e.h).length,'/',list.filter(e=>e.host).length);return out}
/* giro+traslación que lleva una pieza a otra igual, aunque los triángulos vengan en otro orden */
function prep(raw){const m=G.weld(raw,null,1),v=m.v,t=m.t;let A=0,cx=0,cz=0,cy=0;for(let i=0;i<t.length;i+=3){const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3,ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],wx=v[c]-v[a],wy=v[c+1]-v[a+1],wz=v[c+2]-v[a+2],S=Math.hypot(uy*wz-uz*wy,uz*wx-ux*wz,ux*wy-uy*wx)/2;A+=S;cx+=S*(v[a]+v[b]+v[c])/3;cy+=S*(v[a+1]+v[b+1]+v[c+1])/3;cz+=S*(v[a+2]+v[b+2]+v[c+2])/3}
  cx/=A;cy/=A;cz/=A;const g=new Map(),C=9;let R=0,ri=0;for(let i=0;i<v.length;i+=3){const k=Math.floor((v[i]-cx)/C)+','+Math.floor((v[i+1]-cy)/C)+','+Math.floor((v[i+2]-cz)/C);let l=g.get(k);if(!l)g.set(k,l=[]);l.push(i);const r=Math.hypot(v[i]-cx,v[i+2]-cz);if(r>R){R=r;ri=i}}return{v,A,c:[cx,cy,cz],g,R,ri,C}}
function fit(P,Q){if(Math.abs(P.A/Q.A-1)>.012||Math.abs(P.R-Q.R)>7)return null;const v=P.v,w=Q.v,C=Q.C,y=v[P.ri+1]-P.c[1],a0=Math.atan2(v[P.ri+2]-P.c[2],v[P.ri]-P.c[0]),cand=[];
  for(let i=0;i<w.length;i+=3){if(Math.abs(w[i+1]-Q.c[1]-y)>6)continue;const r=Math.hypot(w[i]-Q.c[0],w[i+2]-Q.c[2]);if(Math.abs(r-P.R)>6)continue;const a=Math.atan2(w[i+2]-Q.c[2],w[i]-Q.c[0])-a0;if(!cand.some(x=>Math.abs(Math.atan2(Math.sin(x-a),Math.cos(x-a)))<.004))cand.push(a)}
  if(cand.length>90)cand.length=90;const n=v.length/3,st=Math.max(1,Math.floor(n/140));let best=null;
  const test=(a,s)=>{const c=Math.cos(a),q=Math.sin(a);let ok=0,N=0,sc=0,ss=0;const pr=[];for(let i=0;i<n;i+=s){const x=v[i*3]-P.c[0],yy=v[i*3+1]-P.c[1],z=v[i*3+2]-P.c[2],X=x*c-z*q,Z=x*q+z*c;N++;let bd=10,bj=-1;const kx=Math.floor(X/C),ky=Math.floor(yy/C),kz=Math.floor(Z/C);for(let u=-1;u<2;u++)for(let o=-1;o<2;o++)for(let e=-1;e<2;e++){const l=Q.g.get((kx+u)+','+(ky+o)+','+(kz+e));if(l)for(const j of l){const d=Math.hypot(w[j]-Q.c[0]-X,w[j+1]-Q.c[1]-yy,w[j+2]-Q.c[2]-Z);if(d<bd){bd=d;bj=j}}}if(bj>=0){ok++;const U=w[bj]-Q.c[0],V=w[bj+2]-Q.c[2];sc+=x*U+z*V;ss+=x*V-z*U}}return[ok/N,Math.atan2(ss,sc)]};
  for(const a of cand){const r=test(a,st);if(!best||r[0]>best[0])best=[r[0],r[1]];if(best[0]>.97)break}
  if(!best||best[0]<.8)return null;const r=test(best[1],Math.max(1,Math.floor(n/700)));if(r[0]<.9)return null;const A=r[1],c=Math.cos(A),q=Math.sin(A);
  return{a:+A.toFixed(5),t:[Q.c[0]-(P.c[0]*c-P.c[2]*q),Q.c[1]-P.c[1],Q.c[2]-(P.c[0]*q+P.c[2]*c)].map(x=>+x.toFixed(1))}}

(async()=>{await ready();const B=bins();
if(!only||only==='2'){
const {els}=JSON.parse(fs.readFileSync('../ifc/p2raw.json'));
function cls(e){const c=e.b.cat,t=e.b.type||'',y0=e.mn[1],y1=e.mx[1];
  if(e.mn[2]>13.2||e.mx[0]>30||/Shrub/.test(e.b.fam||''))return 0;
  if(/^Achsabstand|Media Cana|Cornisa Perimetral|^HLF-CORNISA/.test(t))return 0;
  if(y1<.004)return/LOSA/.test(t)&&c==='Suelos'?'losa':0;
  if(c==='Muros'){if(/^HLF-MU|MURO EXISTENTE|^HLF-DRYWALL/.test(t))return y0>1.9?0:'muro';if(/GUARDAESCOBAS|ZOCALO/.test(t))return'zocalo';return y0>2.05?0:'acabado'}
  if(c==='Techos'||c==='Cubiertas')return y0<1.8?'piso':0;
  if(c==='Barridos de muro')return 0;
  if(y0>1.9&&!/Ventana|cortina/i.test(c))return 0;
  if(c==='Puertas')return'puerta';if(c==='Ventanas')return'ventana';if(/muro cortina/.test(c))return'ventana';
  if(c==='Pilares estructurales')return y1<1.3?0:'columna';
  if(c==='Armazón estructural')return t&&/^\d+x\d+/.test(t)?0:'otro';
  if(c==='Suelos'){if(/LOSA/.test(t))return'losa';if(y1<=.11||/FACHADA/.test(t))return'piso';if(/BANCO/.test(t))return'mueble';return'acabado'}
  if(['Mobiliario','SILLA HAB PRINCIPAL','SOFFA ','Muebles de obra'].includes(c))return'mueble';
  if(c==='Aparatos sanitarios')return y1<.05?0:'bano';if(c==='papel'||c==='toallero')return'bano';
  if(c==='Luminarias'||c==='Aparatos eléctricos'||c==='Dispositivos de datos')return'elec';
  if(c==='Equipos eléctricos')return/TV/.test(t+e.b.fam)?'mueble':'elec';
  if(/Barand/.test(c))return'baranda';
  if(c==='Modelos genéricos'){if(/NICHO|TOALLERO|GANCHO|PORTARROLLOS|ESPEJO AUMENTO/.test(e.b.fam+t))return'bano';if(/REGISTRO/.test(t))return 0;if(!t)return'bano';return'acabado'}
  return 0}
const MAX={mueble:620,bano:420,puerta:420,ventana:420,acabado:60,elec:40,otro:300,baranda:500,zocalo:40};
const out=[],bad=[];
for(const e of els){const k=cls(e);if(!k)continue;const raw=e.p.map(x=>x*1000),m=G.weld(raw,null,1);if(!m.t.length)continue;
  const nm=(e.b.type&&!/^(Default|Estandar|Símbolo.*)$/.test(e.b.type)?e.b.type:e.b.fam)||e.b.cat,r={i:String(e.id),c:k,n:nm.trim(),k:e.b.cat.trim()};if(e.b.fam&&e.b.fam!==nm)r.f=e.b.fam;
  let mv=0;for(const q in e.mats)if(e.mats[q]>mv){mv=e.mats[q];r.m=q}const h=G.box(m.v);let z;
  if(k==='muro'){const s=G.section(m.v,m.t,CUT,true);if(s.loops.length)r.fill=s.loops;else if(h[1][1]<=CUT){r.line=G.top(m.v,m.t).lines;r.low=1}const w=G.wall(m.v,m.t,{cut:CUT,cells:14000});if(w)r.w=w;else bad.push([r.i,r.n,h.map(x=>x.map(y=>(y/1000).toFixed(2)).join(',')).join(' | '),m.t.length/3]);z=exact(m.v,m.t,2)}
  else if(k==='columna'){r.fill=G.section(m.v,m.t,CUT,true).loops;z=exact(m.v,m.t,2)}
  else if(k==='puerta'||k==='ventana'){const a=axis(m.v);r.at=a.at;r.dir=a.dir;r.sz=[Math.round(a.l),Math.round(h[0][1]),Math.round(h[1][1]-h[0][1]),Math.round(a.e)];
    const y=k==='puerta'?1500:(h[1][1]<1260?h[1][1]-60:Math.max(1200,h[0][1]+60));r.fill=G.section(m.v,m.t,y,true).loops;z=slim(m.v,m.t,MAX[k],3);
    if(k==='puerta'){const d=door(m);if(d){if(/EMERGENCIA/.test(r.n)){/* abre al lado contrario de la barra */}else{const l=d.leaf[0];if(l.hs&&l.sw){const H=l.hs>0?l.b:l.a,E=l.hs>0?l.a:l.b;r.sw=[H[0],H[1],E[0],E[1],+(l.n[0]*l.sw).toFixed(4),+(l.n[1]*l.sw).toFixed(4)]}}}}}
  else if(k==='piso'||k==='losa'){const g=slim(m.v,m.t,1500,2),T=G.top(g.v,g.t,{min:20000,tol:3});r.fill=T.fill;r.y=[Math.round(h[0][1]),Math.round(h[1][1])];z={v:null,t:[]}}
  else if(k==='acabado'||k==='zocalo'){const a=axis(m.v);r.at=a.at;r.dir=a.dir;const s=k==='acabado'?G.section(m.v,m.t,CUT,true):{loops:[]};if(s.loops.length)r.fill=s.loops;z=slim(m.v,m.t,MAX[k],2)}
  else{const f=slim(m.v,m.t,k==='mueble'?3500:2500,2),T2=G.top(f.v,f.t,{angle:42,tol:4});r.fill=T2.fill;r.line=T2.lines.filter(l=>{let s=0;for(let i=2;i<l.length;i+=2)s+=Math.hypot(l[i]-l[i-2],l[i+1]-l[i-1]);return s>45});z=slim(m.v,m.t,MAX[k]||300,4)}
  r.v=z.v;r.t=z.t;r.raw=raw;out.push(r)}
/* la escalera viene de la otra exportación */
for(const c of['escaleras'])for(const{k,m}of B[c]){for(const p of near(comps(m),20)){const b=G.box(p.v);const lo=b[0][1]-3000,hi=b[1][1]-3000;if(hi<200||lo>1200)continue;const v=p.v.map((x,i)=>i%3===1?x-3000:x),q=clip(v,p.t,-300,2740);if(!q.t.length)continue;const T3=G.top(clip(v,p.t,-300,1200).v,clip(v,p.t,-300,1200).t,{angle:30,tol:3});out.push({i:'esc'+out.length,c:'escalera',n:'Escalera',k:'Escaleras',m:'',fill:[],line:T3.lines,v:q.v,t:q.t})}}
console.log('muros sin convertir:\n'+bad.map(x=>x.join('  ')).join('\n'));
const rooms=JSON.parse(fs.readFileSync('../repos/rooms.json')).map(r=>[r.num,r.name,Math.round(r.p[0]*1000),Math.round(r.p[2]*1000),r.area]);
save('h2','Piso 2',3000,3000,out,{rooms});}
if(!only||only==='x'){
 const E=[0,3000,6000,9000,12000,15000,18000],N=['Piso 1','Piso 2','Piso 3','Piso 4','Piso 5','Piso 6','Cubierta'];
 const NAME={muros:['muro','Muro','Muros'],puertas:['puerta','Puerta','Puertas'],ventanas:['ventana','Ventana','Ventanas'],columnas:['columna','Columna','Pilares estructurales'],barandas:['baranda','Baranda','Barandillas'],paneles:['ventana','Panel de muro cortina','Paneles de muro cortina'],montantes:['ventana','Montante de muro cortina','Montantes de muro cortina'],escaleras:['escalera','Escalera','Escaleras'],losas:['losa','Losa','Suelos'],cubiertas:['losa','Cubierta','Cubiertas']};
 const all={};for(const c in B){if(!NAME[c])continue;all[c]=B[c].flatMap(({k,m})=>{let L=comps(m);if(['ventanas','barandas','escaleras','paneles','montantes'].includes(c))L=near(L,c==='barandas'?60:25);return L.map(m=>({k,m,b:G.box(m.v)}))});console.log(c,all[c].length)}
 for(const L of[0,2,3,4,5,6]){const e0=E[L],out=[];let n=0;
  for(const c in all)for(const{k,m,b}of all[c]){const[ct,nm,kc]=NAME[c],lo=b[0][1]-e0,hi=b[1][1]-e0;
    if(ct==='losa'){if(hi>400||hi<-400)continue}else{if(hi<350||lo>1300)continue;if(k!==L&&(ct==='muro'||ct==='baranda'||ct==='ventana')&&hi<1250)continue;if(ct!=='muro'&&ct!=='columna'&&ct!=='escalera'&&k!==L&&lo<-600)continue}
    let v=m.v.map((x,i)=>i%3===1?x-e0:x),q=ct==='losa'?{v,t:m.t}:clip(v,m.t,-60,2750);if(q.t.length<9)continue;const h=G.box(q.v),r={i:N[L][5]+c[0]+(n++),c:ct,n:nm,k:kc,m:''};let z=q;
    if(ct==='muro'){const s=G.section(q.v,q.t,CUT,true);if(s.loops.length)r.fill=s.loops;else if(h[1][1]<=CUT){r.line=G.top(q.v,q.t).lines;r.low=1}else continue;const w=G.wall(q.v,q.t,{cut:CUT,cells:14000});if(w)r.w=w;z=exact(q.v,q.t,2)}
    else if(ct==='columna'){r.fill=G.section(q.v,q.t,CUT,true).loops;if(!r.fill.length)continue}
    else if(ct==='puerta'||ct==='ventana'){const a=axis(q.v);r.at=a.at;r.dir=a.dir;r.sz=[Math.round(a.l),Math.round(h[0][1]),Math.round(h[1][1]-h[0][1]),Math.round(a.e)];r.fill=G.section(q.v,q.t,h[1][1]<1260?h[1][1]-60:Math.max(1200,h[0][1]+60),true).loops;z=slim(q.v,q.t,420,3)}
    else if(ct==='losa'){const T4=G.top(q.v,q.t,{min:20000,tol:3});r.fill=T4.fill;r.y=[Math.round(h[0][1]),Math.round(h[1][1])];z={v:null,t:[]}}
    else{const s=clip(v,m.t,-60,1200);if(!s.t.length)continue;const T5=G.top(s.v,s.t,{angle:35,tol:4});r.fill=[];r.line=T5.lines;z=slim(q.v,q.t,900,4)}
    r.v=z.v;r.t=z.t;out.push(r)}
  save('h'+(L+1),N[L],e0,3000,out,{})}}
})();

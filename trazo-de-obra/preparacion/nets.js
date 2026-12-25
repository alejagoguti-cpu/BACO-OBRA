/* Redes del piso 2: tubos como eje + diámetro; piezas como malla liviana */
const fs=require('fs'),{G,ready,slim}=require('./common.js');
const m=JSON.parse(fs.readFileSync('../repos/mep.json')),b=fs.readFileSync('../repos/mep.bin'),al=JSON.parse(fs.readFileSync('../ifc/al.json')),R=al.R,T=al.T;
(async()=>{await ready();const out={id:'r2',cats:{}};
for(const c of m.cats){const V=new Float32Array(b.buffer.slice(b.byteOffset+c.vOff,b.byteOffset+c.vOff+c.vLen*4)),I=new Uint32Array(b.buffer.slice(b.byteOffset+c.tOff,b.byteOffset+c.tOff+c.tLen*4));
 const v=new Array(V.length);for(let i=0;i<V.length;i+=3){const x=V[i],z=V[i+2];v[i]=(R[0][0]*x+R[0][1]*z+T[0])*1000;v[i+1]=(V[i+1]-3)*1000;v[i+2]=(R[1][0]*x+R[1][1]*z+T[1])*1000}
 const w=G.weld(v,Array.from(I),1),n=w.v.length/3,p=new Int32Array(n).map((_,i)=>i),f=x=>{while(p[x]!==x){p[x]=p[p[x]];x=p[x]}return x};for(let i=0;i<w.t.length;i+=3){const a=f(w.t[i]);p[f(w.t[i+1])]=a;p[f(w.t[i+2])]=f(a)}
 const g=new Map();for(let i=0;i<w.t.length;i+=3){const r=f(w.t[i]);let l=g.get(r);if(!l)g.set(r,l=[]);l.push(w.t[i],w.t[i+1],w.t[i+2])}
 const L=[],els=[];let tr=0;for(const t of g.values()){const q=G.compact(w.v,t),k=q.v.length/3;if(k<4)continue;const bx=G.box(q.v);if(bx[1][1]>2900||bx[0][1]<-1500)continue;
  let cx=0,cy=0,cz=0;for(let i=0;i<k;i++){cx+=q.v[i*3]/k;cy+=q.v[i*3+1]/k;cz+=q.v[i*3+2]/k}
  /* eje principal */let a=[1,1,1];const C=[0,0,0,0,0,0];for(let i=0;i<k;i++){const x=q.v[i*3]-cx,y=q.v[i*3+1]-cy,z=q.v[i*3+2]-cz;C[0]+=x*x;C[1]+=x*y;C[2]+=x*z;C[3]+=y*y;C[4]+=y*z;C[5]+=z*z}
  for(let i=0;i<60;i++){const x=C[0]*a[0]+C[1]*a[1]+C[2]*a[2],y=C[1]*a[0]+C[3]*a[1]+C[4]*a[2],z=C[2]*a[0]+C[4]*a[1]+C[5]*a[2],l=Math.hypot(x,y,z)||1;a=[x/l,y/l,z/l]}
  let s0=1e9,s1=-1e9,r=0;for(let i=0;i<k;i++){const x=q.v[i*3]-cx,y=q.v[i*3+1]-cy,z=q.v[i*3+2]-cz,s=x*a[0]+y*a[1]+z*a[2];s0=Math.min(s0,s);s1=Math.max(s1,s);r=Math.max(r,Math.hypot(x-s*a[0],y-s*a[1],z-s*a[2]))}
  const pipe=['af','acs','san','otras','rci','conduit','ductos'].includes(c.nombre);
  if(pipe&&s1-s0>r*2.4&&r<200)L.push(...[cx+a[0]*s0,cy+a[1]*s0,cz+a[2]*s0,cx+a[0]*s1,cy+a[1]*s1,cz+a[2]*s1,r*2].map(Math.round));
  else els.push(q)}
 /* piezas pequeñas: juntas por cercanía no hace falta; se guardan como una sola malla por red */
 const M={v:[],t:[]};for(const q of els){const s=slim(q.v,q.t,pipeMax(c.nombre),3),o=M.v.length/3;for(const x of s.v)M.v.push(Math.round(x));for(const x of s.t)M.t.push(x+o);tr+=s.t.length/3}
 const bb=M.v.length?G.box(M.v):[[0,0,0],[0,0,0]];const parts=[];/* trozos de menos de 65 mil vértices */
 if(M.t.length){const o=bb[0].map(Math.floor),P=Uint16Array.from(M.v,(x,i)=>x-o[i%3]),X=Uint16Array.from(M.t);if(M.v.length/3>65535)throw c.nombre;parts.push({o,p:G.b64(P),x:G.b64(X)})}
 out.cats[c.nombre]={n:c.elementos,L:G.b64(new Uint16Array(Int16Array.from(L.map((x,i)=>i%7===6?x:i%7%3===1?x:Math.round(x/2))).buffer)),k:L.length/7,m:parts[0]||null,fit:els.length};
 console.log(c.nombre,'tubos',L.length/7,'piezas',els.length,'tri',tr)}
function pipeMax(n){return n==='sanitarios'?160:n==='luminarias'||n==='aparatos'?24:20}
const s=JSON.stringify(out);fs.writeFileSync('data/r2.json',s);console.log('MB',(s.length/1e6).toFixed(2),'gz',(require('zlib').gzipSync(s).length/1e6).toFixed(2))})();

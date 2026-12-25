/* Modelo de un plano: piezas de base (Revit, IFC, DXF) más lo que se dibuja o se cambia encima.
   Medidas en mm. Planta = x,z. Altura = y hacia arriba. No usa la pantalla: lo comparten la planta, el 3D y las descargas. */
(function(root){
'use strict';
const G=root.Geo,Lib=root.Lib||{},CUT=1200,R=Math.round,H=Math.hypot,PI=Math.PI;

/* ---------- Piezas de base ---------- */
function Base(j){
  const P=G.u16(j.p||''),X=G.u16(j.x||''),D=G.u16(j.d||''),by=new Map();for(const e of j.els||[])by.set(e.i,e);
  const B={id:j.id,name:j.name,elev:j.elev||0,h:j.h||3000,mats:j.mats||[],rooms:(j.rooms||[]).filter(r=>j.id!=='h2'||/^\d+$/.test(r[0])),els:j.els||[],by,/* piezas con medidas (muros, puertas…) que trae un dibujo: se editan como las propias */own:j.own||null,flat:!!j.own};
  const lift=(m,r)=>{const[,a,tx,ty,tz]=r,c=Math.cos(a),s=Math.sin(a),v=new Array(m.v.length);for(let i=0;i<v.length;i+=3){const x=m.v[i],z=m.v[i+2];v[i]=x*c-z*s+tx;v[i+1]=m.v[i+1]+ty;v[i+2]=x*s+z*c+tz}return{v,t:m.t}};
  /* dibujo en planta */
  B.rings=e=>{if(e.s===undefined)return{fill:[],line:[]};let i=e.s;const q=e.q||1,x0=e.o[0],z0=e.o[2],rd=()=>{const n=D[i++],o=[];for(let k=0;k<n;k++){const m=D[i++],r=new Array(m*2);for(let g=0;g<m*2;g+=2){r[g]=x0+D[i++]*q;r[g+1]=z0+D[i++]*q}o.push(r)}return o};const fill=rd();return{fill,line:rd()}};
  /* volumen */
  B.mesh=e=>{if(e.y&&!e.v)return G.slab(B.rings(e).fill,e.y[0],e.y[1],Lib.earcut);if(e.ref)return lift(B.mesh(by.get(e.ref[0])),e.ref);if(!e.v)return{v:[],t:[]};
    const q=e.q||1,n=e.v[1]*3,p=e.v[0]*3,v=new Array(n);for(let k=0;k<n;k++)v[k]=P[p+k]*q+e.o[k%3];const t=new Array(e.t[1]);for(let k=0;k<t.length;k++)t[k]=X[e.t[0]+k];return{v,t}};
  B.color=e=>typeof e.m==='string'?e.m:(B.mats[e.m]||[])[1]||null;
  B.nets=root.Redes?root.Redes.decode(j.net?j.net.cats:j.cats):null;
  return B;
}
/* Un piso puede venir de varios archivos (arquitectura, eléctrica, hidrosanitaria): aquí quedan como uno solo */
function union(L){
  L=L.filter(Boolean);if(L.length<2)return L[0]||null;const by=new Map(),els=[],src=new Map(),m=L.find(b=>b.els.length||b.own)||L[0];let own=null;
  L.forEach((b,k)=>{const nm=new Map();for(const e of b.els)nm.set(e.i,by.has(e.i)||els.length&&nm.has(e.i)?'v'+k+':'+e.i:e.i);const id=i=>nm.get(i)||i;
    for(const e of b.els){const i=id(e.i),q=i===e.i&&(!e.h||id(e.h[0])===e.h[0])&&(!e.host||id(e.host)===e.host)&&(!e.ref||id(e.ref[0])===e.ref[0])?e:{...e,i,...(e.h?{h:[id(e.h[0]),e.h[1]]}:{}),...(e.host?{host:id(e.host)}:{}),...(e.ref?{ref:[id(e.ref[0]),...e.ref.slice(1)]}:{})};src.set(q,[b,e]);els.push(q);by.set(i,q)}
    if(b.own){own=own||{};const ren=new Map(),n1=i=>ren.get(i)||i;for(const i in b.own)if(i in own||by.has(i))ren.set(i,'v'+k+':'+i);for(const i in b.own)own[n1(i)]=b.own[i].w?{...b.own[i],w:n1(b.own[i].w)}:b.own[i]}});
  return{id:m.id,name:m.name,elev:m.elev,h:m.h,mats:[],rooms:(L.find(b=>b.rooms.length)||m).rooms,els,by,own,flat:!!m.flat,rings:e=>{const q=src.get(e);return q[0].rings(q[1])},mesh:e=>{const q=src.get(e);return q[0].mesh(q[1])},color:e=>{const q=src.get(e);return q[0].color(q[1])},nets:root.Redes?root.Redes.union(L.map(b=>b.nets)):null};
}

/* ---------- Muros ---------- */
const fr=w=>{const dx=w.b[0]-w.a[0],dz=w.b[1]-w.a[1],l=H(dx,dz)||1,ux=dx/l,uz=dz/l;return{l,ux,uz,nx:-uz,nz:ux}};
const at=(w,f,s,c)=>[w.a[0]+f.ux*s+f.nx*c,w.a[1]+f.uz*s+f.nz*c];
const loc=(w,f,p)=>{const x=p[0]-w.a[0],z=p[1]-w.a[1];return[x*f.ux+z*f.uz,x*f.nx+z*f.nz]};
/* cruce de dos rectas: p + u·t con q + v·s */
const meet=(p,u,q,v)=>{const d=u[0]*v[1]-u[1]*v[0];if(Math.abs(d)<.03)return null;const t=((q[0]-p[0])*v[1]-(q[1]-p[1])*v[0])/d;return[p[0]+u[0]*t,p[1]+u[1]*t]};
const key=p=>p[0]+','+p[1];

/* Puntas: dos o más muros que comparten punta se cortan en ángulo; el que llega a la mitad de otro se recorta en su cara */
function joins(W,all){
  const J=new Map(),N=new Map();
  for(const w of W){J.set(w.id,{f:fr(w),p:[],mid:[null,null],cap:[1,1],flat:[0,0]});for(const e of[0,1]){const P=e?w.b:w.a,k=key(P);let n=N.get(k);if(!n)N.set(k,n={p:P,l:[]});n.l.push([w,e])}}
  for(const n of N.values()){
    const P=n.p,k=n.l.length,A=n.l.map(([w,e])=>{const f=J.get(w.id).f,s=e?-1:1;return{w,e,h:w.e/2,d:[f.ux*s,f.uz*s],g:Math.atan2(f.uz*s,f.ux*s)}}).sort((a,b)=>a.g-b.g);
    A.forEach((a,i)=>{
      const j=J.get(a.w.id),off=(b,s)=>[P[0]-b.d[1]*b.h*s,P[1]+b.d[0]*b.h*s];let l=off(a,1),r=off(a,-1),cap=1,mid=null,flat=0;
      if(k>1){const nx=A[(i+1)%k],pv=A[(i+k-1)%k],lim=4.5*Math.max(a.h,nx.h,pv.h),q=meet(l,a.d,off(nx,-1),nx.d),t=meet(r,a.d,off(pv,1),pv.d);if(q&&H(q[0]-P[0],q[1]-P[1])<lim)l=q;if(t&&H(t[0]-P[0],t[1]-P[1])<lim)r=t;cap=0;mid=P;flat=k===2&&!q&&!t&&a.h===nx.h?1:0}
      else if(!a.w.base)for(const V of all){if(V.id===a.w.id)continue;const f=fr(V),[s,c]=loc(V,f,P),x=a.d[0]*f.nx+a.d[1]*f.nz;if(Math.abs(c)>V.e/2+6||s<-V.e/2-6||s>f.l+V.e/2+6||Math.abs(x)<.2)continue;
        const F=at(V,f,0,(x>0?1:-1)*V.e/2),u=[f.ux,f.uz];l=meet(l,a.d,F,u)||l;r=meet(r,a.d,F,u)||r;cap=0;break}
      /* izquierda y derecha según el sentido propio del muro */
      if(a.e){j.p[2]=r;j.p[3]=l}else{j.p[0]=l;j.p[1]=r}j.mid[a.e]=mid;j.cap[a.e]=cap;j.flat[a.e]=flat;
    });
  }
  return J;
}
const outline=j=>[j.p[0],j.p[2],j.mid[1],j.p[3],j.p[1],j.mid[0]].filter(Boolean);
/* Corte en planta de un muro con sus huecos */
function wallPlan(w,j,op){
  const h=w.e/2,f=j.f,y=w.y||0,low=y>CUT||y+w.h<=CUT;if(low)return{fill:[],line:[outline(j).concat([j.p[0]]).flat()],low:1};
  const g=op.filter(o=>o[1]+y<=CUT&&o[3]+y>CUT).map(o=>[Math.max(0,o[0]),Math.min(f.l,o[2])]).filter(o=>o[1]-o[0]>5).sort((a,b)=>a[0]-b[0]),fill=[];let s=0;
  const piece=(a,b)=>{if(b-a<2)return;const A=a<=0,B=b>=f.l;fill.push([A?j.p[0]:at(w,f,a,h),B?j.p[2]:at(w,f,b,h),B?j.mid[1]:null,B?j.p[3]:at(w,f,b,-h),A?j.p[1]:at(w,f,a,-h),A?j.mid[0]:null].filter(Boolean).flat())};
  for(const o of g){piece(s,o[0]);s=Math.max(s,o[1])}piece(s,f.l);return{fill,line:[]};
}
/* Volumen de un muro con huecos: caras, jambas y aristas */
function wallMesh(w,j,op){
  const f=j.f,h=w.e/2,y0=w.y||0,y1=y0+w.h,uq=(a,lo,hi)=>[...new Set([lo,...a.filter(x=>x>lo+1&&x<hi-1),hi].map(R))].sort((x,y)=>x-y);
  const S=uq(op.flatMap(o=>[o[0],o[2]]),0,f.l),Y=uq(op.flatMap(o=>[o[1]+y0,o[3]+y0]),y0,y1),n=S.length-1,m=Y.length-1,v=[],t=[],e=[],l=S[n];
  const IN=(i,k)=>{if(i<0||k<0||i>=n||k>=m)return false;const s=(S[i]+S[i+1])/2,y=(Y[k]+Y[k+1])/2-y0;return!op.some(o=>s>o[0]&&s<o[2]&&y>o[1]&&y<o[3])};
  const pt=(i,side)=>i===0?j.p[side>0?0:1]:i===n?j.p[side>0?2:3]:at(w,f,S[i],h*side),put=(p,y)=>{v.push(p[0],y,p[1]);return v.length/3-1};
  const L=S.map((_,i)=>Y.map(y=>[put(pt(i,1),y),put(pt(i,-1),y)])),quad=(a,b,c,d)=>t.push(a,b,c,a,c,d);
  for(let i=0;i<n;i++)for(let k=0;k<m;k++){if(!IN(i,k))continue;for(const s of[0,1])quad(L[i][k][s],L[i+1][k][s],L[i+1][k+1][s],L[i][k+1][s])}
  /* bordes horizontales */
  for(let i=0;i<n;i++)for(let k=0;k<=m;k++)if(IN(i,k)!==IN(i,k-1)){quad(L[i][k][0],L[i+1][k][0],L[i+1][k][1],L[i][k][1]);e.push(L[i][k][0],L[i+1][k][0],L[i][k][1],L[i+1][k][1]);
    if(k===m||k===0)for(const q of[0,1])if(j.mid[q]&&i===(q?n-1:0)){const c=put(j.mid[q],Y[k]);t.push(L[q?n:0][k][0],c,L[q?n:0][k][1])}}
  /* bordes verticales */
  for(let i=0;i<=n;i++)for(let k=0;k<m;k++)if(IN(i,k)!==IN(i-1,k)){const q=i===0?0:i===n?1:-1;if(q<0||j.cap[q])quad(L[i][k][0],L[i][k][1],L[i][k+1][1],L[i][k+1][0]);if(q<0||!j.flat[q])e.push(L[i][k][0],L[i][k+1][0],L[i][k][1],L[i][k+1][1])}
  /* esquinas: aristas a través del espesor */
  for(let i=0;i<=n;i++)for(let k=0;k<=m;k++){const c=IN(i,k)+IN(i-1,k)+IN(i,k-1)+IN(i-1,k-1);if((c===1||c===3)&&!(i===0&&!j.cap[0])&&!(i===n&&!j.cap[1]))e.push(L[i][k][0],L[i][k][1])}
  return{v,t,e};
}
/* Cajas en el sistema del muro (s a lo largo, c a lo ancho) */
function boxes(w,f,list){const v=[],t=[],e=[];for(const[s0,s1,y0,y1,c0,c1]of list){const o=v.length/3;for(const y of[y0,y1])for(const[s,c]of[[s0,c0],[s1,c0],[s1,c1],[s0,c1]]){const p=at(w,f,s,c);v.push(p[0],y,p[1])}
  t.push(...[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7].map(i=>i+o));e.push(...[0,1,1,2,2,3,3,0,4,5,5,6,6,7,7,4,0,4,1,5,2,6,3,7].map(i=>i+o))}return{v,t,e}}

/* ---------- Puertas y ventanas ---------- */
const arc=(c,p,a,n)=>{const r=[],x=p[0]-c[0],z=p[1]-c[1];n=n||14;for(let i=0;i<=n;i++){const g=a*i/n,k=Math.cos(g),s=Math.sin(g);r.push(c[0]+x*k-z*s,c[1]+x*s+z*k)}return r};
function gapPlan(w,f,d){
  const h=w.e/2,s0=d.s-d.l/2,s1=d.s+d.l/2,A=(s,c)=>at(w,f,s,c),box=(a,b,c0,c1)=>[A(a,c0),A(b,c0),A(b,c1),A(a,c1)].flat(),fill=[],line=[];
  if(d.k==='ventana'){fill.push(box(s0,s1,-h,h));line.push([...A(s0,-12),...A(s1,-12)],[...A(s0,12),...A(s1,12)]);if(d.v!=='fija')line.push([...A(d.s,-12),...A(d.s,12)]);return{fill,line}}
  const j=Math.min(40,d.l*.06),D=d.f&2?1:-1,c=D*h;
  if(d.v==='vano'){line.push([...A(s0,-h),...A(s1,-h)],[...A(s0,h),...A(s1,h)]);return{fill,line,dash:1}}
  if(d.v==='garaje'){/* hoja cerrada y, punteado, dónde queda al subir */fill.push(box(s0,s1,-22,22));const u=c+D*Math.min(d.h,2400);line.push([...A(s0,c),...A(s0,u),...A(s1,u),...A(s1,c)]);return{fill,line,dash:1}}
  if(d.v==='corrediza'){const q=d.f&1?-1:1,x=q>0?s0:s1,a=x+q*d.l*.45,b=a+q*d.l;fill.push(box(Math.min(a,b),Math.max(a,b),c+D*12,c+D*47));line.push([...A(s0,c),...A(s1,c)]);return{fill,line}}
  fill.push(box(s0,s0+j,-h,h),box(s1-j,s1,-h,h));
  const leaf=(hs,q,r)=>{/* q: hacia dónde se cierra */const C=A(hs,c),E=A(hs+q*r,c),T=A(hs,c+D*r),g=(E[0]-C[0])*(T[1]-C[1])-(E[1]-C[1])*(T[0]-C[0]);fill.push([C,T,A(hs+q*38,c+D*r),A(hs+q*38,c)].flat());line.push(arc(C,E,g>0?PI/2:-PI/2))};
  const r=d.l-2*j;if(d.v==='doble'){leaf(s0+j,1,r/2);leaf(s1-j,-1,r/2)}else if(d.f&1)leaf(s1-j,-1,r);else leaf(s0+j,1,r);
  return{fill,line};
}
function gapParts(w,f,d){
  const h=w.e/2,s0=d.s-d.l/2,s1=d.s+d.l/2,y0=d.y||0,y1=y0+d.h,o=[];
  if(d.k==='ventana'){const k=45,c=30,b=[[s0,s1,y0,y0+k,-c,c],[s0,s1,y1-k,y1,-c,c],[s0,s0+k,y0+k,y1-k,-c,c],[s1-k,s1,y0+k,y1-k,-c,c]];if(d.v!=='fija')b.push([d.s-20,d.s+20,y0+k,y1-k,-c,c]);o.push({...boxes(w,f,b),col:'#30343d',c:'ventana'},{...boxes(w,f,[[s0+k,s1-k,y0+k,y1-k,-5,5]]),e:[],col:'#a9c9ff',op:.38,c:'ventana'});return o}
  if(d.v==='vano')return o;const D=d.f&2?1:-1,k=40;
  o.push({...boxes(w,f,[[s0,s0+k,y0,y1,-h-8,h+8],[s1-k,s1,y0,y1,-h-8,h+8],[s0+k,s1-k,y1-k,y1,-h-8,h+8]]),col:'#8d6a4c',c:'puerta'});
  if(d.v==='garaje'){const n=Math.max(2,Math.round((d.h-k)/500)),a=(d.h-k)/n,g=[];for(let i=0;i<n;i++)g.push([s0+k,s1-k,y0+a*i+(i?9:0),y0+a*(i+1),-22,22]);o.push({...boxes(w,f,g),col:'#dfe2e8',c:'puerta'});return o}
  const c=D*(d.v==='corrediza'?h+30:h-26),q=d.f&1?-1:1;let L;if(d.v==='doble')L=[[s0+k,d.s-2,y0,y1-k,c-20,c+20],[d.s+2,s1-k,y0,y1-k,c-20,c+20]];else if(d.v==='corrediza'){const a=q>0?s0-20:s0-d.l*.1;L=[[a,a+d.l*1.05,y0+10,y1+20,c-18,c+18]]}else L=[[s0+k,s1-k,y0,y1-k,c-20,c+20]];
  o.push({...boxes(w,f,L),col:'#c39a70',c:'puerta'});
  const hx=d.v==='doble'?[d.s-70,d.s+40]:d.f&1?[s0+k+45]:[s1-k-75],hb=[];for(const x of hx)for(const g of[-1,1])hb.push([x,x+30,y0+960,y0+1100,c+g*20,c+g*62]);o.push({...boxes(w,f,hb),e:[],col:'#23262e',c:'puerta'});
  return o;
}

/* ---------- Modelo ---------- */
const CLASS={muro:'muro',puerta:'puerta',ventana:'ventana',mueble:'mueble',columna:'columna',texto:'texto',medida:'medida',fondo:'fondo',cuarto:'cuarto',tubo:'tubo',punto:'punto'};
function Modelo(base,els,lib){
  /* lo que trae el dibujo queda por debajo de los cambios: al quitar un cambio vuelve a verse lo original */
  const BO=base&&base.own||null,M={base,els:BO?Object.assign(Object.create(BO),els):els||{},lib};M.given=id=>!!BO&&id in BO;M.mine=id=>Object.prototype.hasOwnProperty.call(M.els,id)?M.els[id]:undefined;let J=new Map(),HO=new Map(),PW=[],ALL=null,shp=new Map(),rm=null;
  const raw=id=>M.els[id],bz=id=>base&&base.by.get(id);
  const Rd=root.Redes,nets=base&&base.nets,net=id=>!!(nets&&nets.by.has(id));M.isNet=net;
  M.item=id=>{const b=bz(id),o=raw(id);if(o===null||o&&o.x)return null;if(!o&&!b&&net(id)){const t=Rd.tube(nets,id);return{...t,id,k:'red',c:'tubo'}}if(!o)return b?{id,b,c:b.c,k:'pieza'}:null;/* puerta o ventana cuyo muro ya no existe */if((o.k==='puerta'||o.k==='ventana')&&o.w&&!M.wall(o.w))return null;if(o.k)return{...o,id,...(o.k==='medida'?{}:{b}),c:CLASS[o.k]||o.k,...(o.k==='mueble'&&lib&&lib.by.get(o.i)?{c:lib.by.get(o.i).c}:{})};return b?{id,b,c:b.c,k:'pieza',m:o.m}:null};
  M.ids=()=>{const o=[];if(base)for(const e of base.els)if(M.item(e.i))o.push(e.i);for(const id in M.els)if(!bz(id)&&M.item(id))o.push(id);return o};
  M.own=()=>{const o=[];for(const id in M.els)if(!bz(id)&&M.item(id))o.push(id);return o};
  /* muro con sus parámetros, venga de donde venga */
  M.wall=id=>{const o=raw(id),b=bz(id);if(o===null||o&&o.x)return null;if(o&&o.k==='muro')return{y:0,o:[],...o,id,base:!!b,own:1};if(b&&b.w&&!(o&&o.m))return{...b.w,id,base:true};return null};
  M.conv=id=>{const w=M.wall(id);if(!w)return null;const b=bz(id);return{k:'muro',a:w.a,b:w.b,e:w.e,h:w.h,y:w.y||0,o:w.o||[],...(w.m?{m:w.m}:b&&base.color(b)?{m:base.color(b)}:{}),...(w.n?{n:w.n}:{}),...(w.gl?{gl:1}:{})}};
  const refresh=()=>{ALL=[];PW=[];HO=new Map();
    if(base)for(const e of base.els)if(e.c==='muro'){const w=M.wall(e.i);if(w){ALL.push(w);if(w.own)PW.push(w)}}
    for(const id in M.els){const o=M.els[id];if(!o)continue;if(o.k==='muro'&&!bz(id)){const w=M.wall(id);ALL.push(w);PW.push(w)}else if((o.k==='puerta'||o.k==='ventana')&&o.w){let l=HO.get(o.w);if(!l)HO.set(o.w,l=[]);l.push(id)}}
    J=joins(PW,ALL)};
  /* tubo con sus datos, dibujado o del modelo */
  M.tube=id=>{const o=raw(id);if(o&&o.k==='tubo')return o;return!o&&o!==null&&net(id)?Rd.tube(nets,id):null};
  /* puntos que pueden conectar con una red */
  M.points=r=>{const e=Rd.EOF[r],o=[];for(const id in M.els){const q=M.els[id];if(q&&q.k==='punto'&&(q.r===r||e&&e.red.includes(q.r)))o.push(q)}return o};
  M.walls=()=>ALL;M.join=id=>J.get(id);
  /* huecos de un muro: los propios más los de sus puertas y ventanas */
  M.opens=w=>{const y=w.y||0,o=(w.o||[]).slice();for(const id of HO.get(w.id)||[]){const d=raw(id);o.push([d.s-d.l/2,(d.y||0)-y,d.s+d.l/2,(d.y||0)-y+d.h])}return o};
  M.hosted=id=>HO.get(id)||[];
  /* giro y traslado de una pieza de base alrededor de su centro */
  const mid=b=>[b.o[0]+b.d[0]/2,b.o[2]+b.d[2]/2],move=(b,m)=>{const[cx,cz]=mid(b),c=Math.cos(m[2]||0),s=Math.sin(m[2]||0);return(x,z)=>[cx+(x-cx)*c-(z-cz)*s+m[0],cz+(x-cx)*s+(z-cz)*c+m[1]]};
  const ring=(r,f)=>{const o=new Array(r.length);for(let i=0;i<r.length;i+=2){const p=f(r[i],r[i+1]);o[i]=p[0];o[i+1]=p[1]}return o};
  const place=it=>{const l=lib.by.get(it.i),k=it.d?[it.d[0]/l.d[0],it.d[1]/l.d[2]]:[1,1],c=Math.cos(it.r||0),s=Math.sin(it.r||0);return(x,z)=>{x*=k[0];z*=k[1];return[it.p[0]+x*c-z*s,it.p[1]+x*s+z*c]}};
  /* Dibujo en planta: anillos rellenos, líneas y caja */
  M.shape=id=>{let q=shp.get(id);if(q)return q;const it=M.item(id);if(!it)return null;q=draw(it);if(!q)return null;
    let a=[1/0,1/0,-1/0,-1/0];for(const l of[q.fill,q.line,q.ink||[]])for(const r of l)for(let i=0;i<r.length;i+=2){a[0]=Math.min(a[0],r[i]);a[1]=Math.min(a[1],r[i+1]);a[2]=Math.max(a[2],r[i]);a[3]=Math.max(a[3],r[i+1])}
    if(q.tube){const w=q.tube/2;a=[a[0]-w,a[1]-w,a[2]+w,a[3]+w]}q.bb=a;q.c=q.c||it.c;q.id=id;shp.set(id,q);return q};
  function draw(it){
    if(it.k==='pieza'){const b=it.b,r=base.rings(b),q={fill:r.fill,line:r.line,low:b.low,top:b.y?b.y[1]:b.ref?(z=>z?z.o[1]+z.d[1]+b.ref[3]:0)(base.by.get(b.ref[0])):b.o[1]+b.d[1]};
      if(b.sw){const[x,z,u,w,dx,dz]=b.sw,rr=H(u-x,w-z),g=(u-x)*dz-(w-z)*dx;q.line=q.line.concat([[x,z,x+dx*rr,z+dz*rr],arc([x,z],[u,w],g>0?PI/2:-PI/2)]);q.sw=1}
      if(it.m){const f=move(b,it.m);q.fill=q.fill.map(l=>ring(l,f));q.line=q.line.map(l=>ring(l,f))}return q}
    if(it.k==='muro'){const w=M.wall(it.id);return wallPlan(w,J.get(it.id),M.opens(w))}
    if(it.k==='puerta'||it.k==='ventana'){const w=M.wall(it.w);if(!w)return null;return gapPlan(w,fr(w),it)}
    if(it.k==='mueble'){const l=lib.by.get(it.i);if(!l)return null;const r=lib.rings(l),f=place(it);return{fill:r.fill.map(x=>ring(x,f)),line:r.line.map(x=>ring(x,f)),top:(it.y||0)+l.d[1]}}
    if(it.k==='columna'){const c=Math.cos(it.r||0),s=Math.sin(it.r||0),f=(x,z)=>[it.p[0]+x*c-z*s,it.p[1]+x*s+z*c],w=it.d[0]/2,d=it.d[1]/2;let r=[];if(it.v==='redonda')for(let i=0;i<32;i++)r.push(...f(w*Math.cos(i*PI/16),w*Math.sin(i*PI/16)));else r=[f(-w,-d),f(w,-d),f(w,d),f(-w,d)].flat();return{fill:[r],line:[]}}
    if(it.k==='medida'){const f=fr(it),o=it.o||0,A=at(it,f,0,o),B=at(it,f,f.l,o),k=o?Math.sign(o)*90:0,t=70,T=p=>[p[0]-(f.ux+f.nx)*t,p[1]-(f.uz+f.nz)*t,p[0]+(f.ux+f.nx)*t,p[1]+(f.uz+f.nz)*t],l=[[...A,...B],T(A),T(B)];if(o)l.push([...at(it,f,0,Math.sign(o)*60),...at(it,f,0,o+k)],[...at(it,f,f.l,Math.sign(o)*60),...at(it,f,f.l,o+k)]);return{fill:[],line:l,label:{t:(f.l/1000).toFixed(2).replace('.',','),p:at(it,f,f.l/2,o),g:Math.atan2(f.uz,f.ux),up:1,l:f.l}}}
    if(it.k==='texto'){const z=it.z||250,n=String(it.t||'').split('\n'),w=Math.max(...n.map(x=>x.length))*z*.56/2,h=n.length*z*.62;const g=it.g||0,c=Math.cos(g),s=Math.sin(g),q=(x,y)=>[it.p[0]+x*c-y*s,it.p[1]+x*s+y*c];return{fill:[],line:[g?[...q(-w,-h),...q(w,-h),...q(w,h),...q(-w,h)]:[it.p[0]-w,it.p[1]-h,it.p[0]+w,it.p[1]+h]],text:{t:n,p:it.p,z,g}}}
    if(it.k==='fondo'){const c=Math.cos(it.r||0),s=Math.sin(it.r||0),f=(x,z)=>[it.p[0]+x*c-z*s,it.p[1]+x*s+z*c];return{fill:[[f(0,0),f(it.w,0),f(it.w,it.h),f(0,it.h)].flat()],line:[],img:it}}
    if(it.k==='cuarto')return{fill:[],line:[],name:it};
    if(it.k==='tubo'||it.k==='red')return{fill:[],line:[it.p.flat()],tube:Rd.wd(it.d),r:it.r,tag:Rd.nom(it.r,it.d)};
    if(it.k==='punto')return Rd.planPoint(it);
    return null;
  }
  /* Volumen: lista de partes con color */
  M.parts=id=>{const it=M.item(id);if(!it)return[];
    if(it.k==='pieza'){const m=base.mesh(it.b);if(it.m){const f=move(it.b,it.m);for(let i=0;i<m.v.length;i+=3){const p=f(m.v[i],m.v[i+2]);m.v[i]=p[0];m.v[i+2]=p[1]}}return[{v:m.v,t:m.t,col:base.color(it.b),c:it.c}]}
    if(it.k==='muro'){const w=M.wall(id);return[{...wallMesh(w,J.get(id),M.opens(w)),col:it.m||'#f3f1eb',c:'muro'}]}
    if(it.k==='puerta'||it.k==='ventana'){const w=M.wall(it.w);return w?gapParts(w,fr(w),it):[]}
    if(it.k==='mueble'){const l=lib.by.get(it.i);if(!l)return[];const m=lib.mesh(l),f=place(it),ky=it.hh?it.hh/l.d[1]:1;for(let i=0;i<m.v.length;i+=3){const p=f(m.v[i],m.v[i+2]);m.v[i]=p[0];m.v[i+1]=m.v[i+1]*ky+(it.y||0);m.v[i+2]=p[1]}return[{v:m.v,t:m.t,col:it.m||l.m,c:it.c}]}
    if(it.k==='columna'){const s=M.shape(id),m=G.slab(s.fill,it.y||0,(it.y||0)+(it.h||2800),Lib.earcut);return[{v:m.v,t:m.t,col:it.m||'#c9cbd1',c:'columna'}]}
    if(it.k==='tubo'||it.k==='red')return[{...Rd.meshTube(it,M),col:Rd.COL[it.r],c:'tubo',r:it.r}];
    if(it.k==='punto')return[{...Rd.meshPoint(it,base?base.h-250:2500),col:it.t==='tablero'||it.t==='equipo'||it.t==='calentador'?'#f4f5f8':Rd.COL[it.r],c:'punto',r:it.r}];
    return[]};
  /* Aplica cambios {id: valor}. undefined = como venía; null = no está. Devuelve lo que hay que redibujar */
  M.apply=p=>{const ch=new Set(),old=PW.map(w=>w.id);for(const id in p){if(p[id]===undefined)delete M.els[id];else M.els[id]=p[id];ch.add(id)}
    const before=new Map(old.map(id=>[id,J.get(id)]));refresh();rm=null;
    for(const id of new Set([...old,...PW.map(w=>w.id)])){const a=before.get(id),b=J.get(id);if(!a||!b||JSON.stringify(a)!==JSON.stringify(b)){ch.add(id);for(const h of HO.get(id)||[])ch.add(h)}}
    for(const id of[...ch]){const o=raw(id);if(o&&o.w)ch.add(o.w);for(const h of HO.get(id)||[])ch.add(h)}
    /* si se movió un punto, sus tubos bajan o suben hasta él */if([...ch].some(id=>{const o=raw(id);return o===null||o&&o.k==='punto'}))for(const id in M.els)if(M.els[id]&&M.els[id].k==='tubo')ch.add(id);
    for(const id of ch)shp.delete(id);return ch};
  /* al quitar una puerta su muro también cambia */
  M.touch=ids=>{for(const id of ids)shp.delete(id)};

  /* ---------- Cuartos ---------- */
  M.rooms=()=>{if(rm)return rm;const C=Lib.Clip;if(!C)return rm=[];const g=base?45:14,P=[],add=r=>{const p=[];for(let i=0;i<r.length;i+=2)p.push({X:R(r[i]),Y:R(r[i+1])});if(p.length<3)return;if(!C.Clipper.Orientation(p))p.reverse();P.push(p)};
    const own=new Set(PW.map(w=>w.id));for(const w of ALL){if(own.has(w.id))add(outline(J.get(w.id)).flat());else{const f=fr(w),h=w.e/2;add([at(w,f,0,h),at(w,f,f.l,h),at(w,f,f.l,-h),at(w,f,0,-h)].flat())}}
    if(base)for(const e of base.els){if(!['columna','puerta','ventana','muro'].includes(e.c)||(e.c==='muro'&&e.w)||e.low||!M.item(e.i)||raw(e.i)&&raw(e.i).k)continue;const it=M.item(e.i);if(e.c==='puerta'&&e.sw&&!it.m){const[x,z,u,w]=e.sw,l=H(u-x,w-z)||1,nx=-(w-z)/l*45,nz=(u-x)/l*45;add([x+nx,z+nz,u+nx,w+nz,u-nx,w-nz,x-nx,z-nz])}for(const r of M.shape(e.i).fill)add(r)}
    for(const id of M.own()){const o=raw(id);if(o.k==='columna')for(const r of M.shape(id).fill)add(r)}
    if(!P.length)return rm=[];const grow=(ps,d)=>{const o=new C.ClipperOffset(3,2),s=new C.Paths();o.AddPaths(ps,C.JoinType.jtMiter,C.EndType.etClosedPolygon);o.Execute(s,d);return s};
    const U=grow(P,g),out=[];
    const names=[];for(const id in M.els){const o=M.els[id];if(o&&o.k==='cuarto')names.push([id,o])}
    for(const p of U){if(C.Clipper.Orientation(p))continue;const q=p.slice().reverse(),s=g?grow([q],g):[q];if(!s.length)continue;const f=s.sort((a,b)=>Math.abs(C.Clipper.Area(b))-Math.abs(C.Clipper.Area(a)))[0].flatMap(c=>[c.X,c.Y]),a=Math.abs(G.area(f))/1e6;if(a<.6)continue;
      const r={f,a,id:null,n:'',p:null},bs=base?base.rooms.filter(b=>G.inside(b[2],b[3],f)):[];/* varios espacios en un mismo lugar abierto: cada uno con su nombre y su área */if(bs.length>1){for(const b of bs)out.push({f,a:b[4]||a,id:null,num:b[0],n:b[1],p:[b[2],b[3]],ref:b[4],part:1,w:free(f,[b[2],b[3]])});continue}for(const b of bs){r.num=b[0];r.n=b[1];r.p=[b[2],b[3]];r.ref=b[4]}
      for(const[id,o]of names)if(G.inside(o.p[0],o.p[1],f)){r.id=id;r.n=o.n;r.p=r.p||o.p}
      if(!r.p)r.p=center(f);r.w=free(f,r.p);out.push(r)}
    M.outer=U.filter(p=>C.Clipper.Orientation(p));return rm=out.sort((a,b)=>String(a.num||'z').localeCompare(b.num||'z')||b.a-a.a)};
  /* contorno exterior de todo lo dibujado, para el piso del 3D */
  M.hull=()=>{M.rooms();const C=Lib.Clip;if(!C||!M.outer)return[];const o=new C.ClipperOffset(3,2),s=new C.Paths();o.AddPaths(M.outer,C.JoinType.jtMiter,C.EndType.etClosedPolygon);o.Execute(s,base?-45:-14);return s.map(p=>p.flatMap(c=>[c.X,c.Y]))};

  /* ---------- Cambios con sentido de obra ---------- */
  const near=(w,f,p,t)=>{const[s,c]=loc(w,f,p);return Math.abs(c)<=w.e/2+t&&s>=-w.e/2-t&&s<=f.l+w.e/2+t};
  /* Mover un muro de lado: los que llegan a él se estiran y lo que cuelga de él lo sigue */
  M.moveWall=(id,k)=>{
    const w=M.wall(id),f=fr(w),n=[f.nx,f.nz],u=[f.ux,f.uz],p={},T=45;if(!k)return p;
    const D=[n[0]*k,n[1]*k],O=[w.a[0]+D[0],w.a[1]+D[1]],e=[w.a,w.b].map(P=>{let q=[P[0]+D[0],P[1]+D[1]];for(const V of ALL){if(V.id===id)continue;const g=fr(V),v=[g.ux,g.uz];if(Math.abs(v[0]*u[1]-v[1]*u[0])<.25||!near(V,g,P,T))continue;const x=meet(O,u,P,v);if(x){q=x;break}}return q.map(R)});
    if(H(e[1][0]-e[0][0],e[1][1]-e[0][1])<60)return{};
    for(const V of ALL){if(V.id===id)continue;const g=fr(V),v=[g.ux,g.uz];if(Math.abs(v[0]*u[1]-v[1]*u[0])<.25)continue;let c=null;for(const q of[0,1]){const P=q?V.b:V.a;if(!near(w,f,P,T))continue;const same=key(P)===key(w.a)?e[0]:key(P)===key(w.b)?e[1]:null,x=same||meet([P[0]+D[0],P[1]+D[1]],u,P,v);if(!x)continue;c=c||M.conv(V.id);const old=c[q?'b':'a'];c={...c,[q?'b':'a']:x.map(R)};
        /* los huecos se miden desde la punta a */if(!q){const d=(old[0]-c.a[0])*g.ux+(old[1]-c.a[1])*g.uz;c.o=(c.o||[]).map(o=>[o[0]+d,o[1],o[2]+d,o[3]]);for(const h of HO.get(V.id)||[])p[h]={...raw(h),s:R(raw(h).s+d)}}}
      if(c){const L=H(c.b[0]-c.a[0],c.b[1]-c.a[1]),dot=(c.b[0]-c.a[0])*g.ux+(c.b[1]-c.a[1])*g.uz;if(L<60||dot<0)return{};p[V.id]=c}}
    const c=M.conv(id),d=(w.a[0]+D[0]-e[0][0])*u[0]+(w.a[1]+D[1]-e[0][1])*u[1];c.a=e[0];c.b=e[1];if(Math.abs(d)>.5){c.o=c.o.map(o=>[o[0]+d,o[1],o[2]+d,o[3]]);for(const h of HO.get(id)||[])p[h]={...raw(h),s:R(raw(h).s+d)}}p[id]=c;
    if(base)for(const b of base.els)if((b.h&&b.h[0]===id||b.host===id)&&M.item(b.i)&&!(raw(b.i)&&raw(b.i).k)){const m=(raw(b.i)||{}).m||[0,0,0];p[b.i]={m:[R(m[0]+D[0]),R(m[1]+D[1]),m[2]||0]}}
    return p};
  /* Mover una punta; las puntas que coinciden se van con ella */
  M.moveEnd=(id,q,P)=>{const w=M.wall(id),o=q?w.b:w.a,p={},k=key(o),set=(i,e)=>{const c=p[i]||M.conv(i),f=fr(c),n={...c,[e?'b':'a']:P.map(R)};if(!e){const d=(o[0]-P[0])*f.ux+(o[1]-P[1])*f.uz;n.o=(c.o||[]).map(g=>[g[0]+d,g[1],g[2]+d,g[3]]);for(const h of HO.get(i)||[])p[h]={...raw(h),s:R(raw(h).s+d)}}p[i]=n};
    set(id,q);if(w.own)for(const V of PW)if(V.id!==id){if(key(V.a)===k)set(V.id,0);if(key(V.b)===k)set(V.id,1)}
    for(const i in p)if(p[i].k==='muro'&&H(p[i].a[0]-p[i].b[0],p[i].a[1]-p[i].b[1])<60)return{};return p};
  /* Hueco del muro que corresponde a una puerta o ventana del modelo */
  const slot=b=>{if(!b.h)return null;const w=M.wall(b.h[0]);if(!w)return null;const f=fr(w),m=(raw(b.i)||{}).m||[0,0,0],c=mid(b),s=loc(w,f,[c[0]+m[0],c[1]+m[1]])[0];let i=-1,bd=700;(w.o||[]).forEach((o,k)=>{const d=Math.abs((o[0]+o[2])/2-s);if(d<bd&&s>o[0]-250&&s<o[2]+250){bd=d;i=k}});return{w,f,s,i}};
  M.slot=slot;
  M.moveGap=(id,ds)=>{const it=M.item(id);if(it.k==='pieza'){const q=slot(it.b),m=it.m||[0,0,0];if(!q)return{};const p={[id]:{m:[R(m[0]+q.f.ux*ds),R(m[1]+q.f.uz*ds),0]}};if(q.i>=0){const c=M.conv(q.w.id),o=c.o[q.i];ds=Math.max(-o[0],Math.min(q.f.l-o[2],ds));p[id]={m:[R(m[0]+q.f.ux*ds),R(m[1]+q.f.uz*ds),0]};c.o=c.o.map((x,i)=>i===q.i?[x[0]+ds,x[1],x[2]+ds,x[3]]:x);p[q.w.id]=c}return p}
    const w=M.wall(it.w),l=fr(w).l;return{[id]:{...raw(id),s:R(Math.max(it.l/2,Math.min(l-it.l/2,it.s+ds)))}}};
  /* Quitar: el muro se lleva lo suyo; al quitar una puerta el muro se cierra */
  M.remove=ids=>{const p={},del=id=>{if(id in p&&(p[id]===null||p[id]&&p[id].x))return;const b=bz(id);p[id]=b||net(id)||M.given(id)?{x:1}:null;const it=M.item(id);if(!it)return;
      if(it.c==='muro'){for(const h of HO.get(id)||[])del(h);if(base)for(const e of base.els)if((e.h&&e.h[0]===id||e.host===id)&&M.item(e.i))del(e.i)}
      if(b&&b.h&&it.k==='pieza'){const q=slot(b);if(q&&q.i>=0&&!(p[q.w.id]&&(p[q.w.id].x))){const c=p[q.w.id]||M.conv(q.w.id);const o=M.wall(q.w.id).o[q.i];c.o=c.o.filter(x=>x[0]!==o[0]||x[1]!==o[1]);p[q.w.id]=c}}};
    ids.forEach(del);return p};
  M.moveBy=(ids,dx,dz)=>{const p={};for(const id of ids){const it=M.item(id);if(!it)continue;if(it.k==='pieza'){const m=it.m||[0,0,0];p[id]={m:[R(m[0]+dx),R(m[1]+dz),m[2]||0]}}else if(it.k==='muro'){const c=M.conv(id);p[id]={...c,a:[R(c.a[0]+dx),R(c.a[1]+dz)],b:[R(c.b[0]+dx),R(c.b[1]+dz)]}}else if(it.c==='tubo')p[id]={...M.tube(id),p:it.p.map(q=>[R(q[0]+dx),R(q[1]+dz)])};else if(it.p)p[id]={...raw(id),p:[R(it.p[0]+dx),R(it.p[1]+dz)]};else if(it.k==='medida')p[id]={...raw(id),a:[R(it.a[0]+dx),R(it.a[1]+dz)],b:[R(it.b[0]+dx),R(it.b[1]+dz)]}}return p};
  /* mover un punto o un vértice de tubo: lo que estaba conectado se va con él */
  M.moveJoint=(id,i,P)=>{const it=M.item(id),o=it.k==='punto'?it.p:it.p[i],p={},q=P.map(R),e=Rd.EOF[it.r],mine=r=>r===it.r||e&&e.red.includes(r),hit=x=>H(x[0]-o[0],x[1]-o[1])<6;
    for(const k in M.els){const t=M.els[k];if(!t||t.k!=='tubo'||!mine(t.r)||!t.p.some(hit))continue;p[k]={...t,p:slide(t.p,hit,q)}}
    if(it.k==='punto')p[id]={...raw(id),p:q};else p[id]={...M.tube(id),p:(p[id]||it).p.map((x,j)=>j===i?q:x)};return p};
  /* al mover una punta, el codo se corre para que los tramos sigan rectos */
  const slide=(l,hit,q)=>{const n=l.length,r=l.map(x=>hit(x)?q:x);if(n>2)for(const[i,j,k]of[[0,1,2],[n-1,n-2,n-3]]){if(!hit(l[i])||hit(l[j]))continue;const a=l[i],b=l[j],c=l[k],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]],m=H(...u),o=H(...v);if(m<20||o<20||Math.abs(u[0]*v[1]-u[1]*v[0])<m*o*.2)continue;const x=meet(q,[u[0]/m,u[1]/m],c,[v[0]/o,v[1]/o]);if(x)r[j]=x.map(R)}return r};
  M.turn=(id,a)=>{const it=M.item(id);if(it.k==='punto')return{[id]:{...raw(id),g:+((it.g||0)+a).toFixed(5)}};if(it.k==='pieza'){const m=it.m||[0,0,0];return{[id]:{m:[m[0],m[1],+((m[2]||0)+a).toFixed(5)]}}}return{[id]:{...raw(id),r:+((it.r||0)+a).toFixed(5)}}};
  M.center=id=>{const it=M.item(id);if(it.k==='pieza'){const c=mid(it.b),m=it.m||[0,0,0];return[c[0]+m[0],c[1]+m[1]]}if(it.c==='tubo'){const n=it.p.length>>1,a=it.p[n-1],b=it.p[n];return[(a[0]+b[0])/2,(a[1]+b[1])/2]}if(it.p)return it.p;const s=M.shape(id);return s?[(s.bb[0]+s.bb[2])/2,(s.bb[1]+s.bb[3])/2]:[0,0]};
  /* Puerta del modelo → puerta editable (ancho, sentido) */
  M.freeGap=id=>{const it=M.item(id),q=slot(it.b);if(!q)return null;const b=it.b,[l,y,h]=b.sz||[900,0,2100],o=q.i>=0?q.w.o[q.i]:null,s=o?(o[0]+o[2])/2:q.s,d={k:b.c==='puerta'?'puerta':'ventana',w:q.w.id,s:R(s),l:R(o?o[2]-o[0]:l),y:R(o&&b.c!=='puerta'?o[1]+(q.w.y||0):b.c==='puerta'?0:y),h:R(o?o[3]-(b.c==='puerta'?-(q.w.y||0):o[1]):h)};if(b.sw){const a=loc(q.w,q.f,[b.sw[0],b.sw[1]]);d.f=(a[0]>q.s?1:0)|(b.sw[4]*q.f.nx+b.sw[5]*q.f.nz>0?2:0)}
    if(b.c==='puerta'&&/DOBLE/i.test(b.n))d.v='doble';return{patch:M.remove([id]),d}};
  refresh();return M;
}
/* distancia de un punto al borde */
function free(f,p){let d=1e18;for(let k=0,n=f.length;k<n;k+=2){const q=(k+2)%n,ex=f[q]-f[k],ez=f[q+1]-f[k+1],l=ex*ex+ez*ez,t=l?Math.max(0,Math.min(1,((p[0]-f[k])*ex+(p[1]-f[k+1])*ez)/l)):0;d=Math.min(d,H(p[0]-f[k]-t*ex,p[1]-f[k+1]-t*ez))}return d}
/* Punto cómodo para el letrero: el más lejos de los bordes */
function center(f){let a=[1/0,1/0,-1/0,-1/0];for(let i=0;i<f.length;i+=2){a[0]=Math.min(a[0],f[i]);a[1]=Math.min(a[1],f[i+1]);a[2]=Math.max(a[2],f[i]);a[3]=Math.max(a[3],f[i+1])}let best=[-1,[(a[0]+a[2])/2,(a[1]+a[3])/2]];const N=11;
  for(let i=1;i<N;i++)for(let j=1;j<N;j++){const x=a[0]+(a[2]-a[0])*i/N,z=a[1]+(a[3]-a[1])*j/N;if(!G.inside(x,z,f))continue;const d=free(f,[x,z]);if(d>best[0])best=[d,[x,z]]}
  /* si el centro de verdad es casi igual de cómodo, va ahí */let A=0,x=0,z=0;for(let i=0,n=f.length;i<n;i+=2){const j=(i+2)%n,c=f[i]*f[j+1]-f[j]*f[i+1];A+=c;x+=(f[i]+f[j])*c;z+=(f[i+1]+f[j+1])*c}if(A){const q=[x/A/3,z/A/3];if(G.inside(q[0],q[1],f)&&free(f,q)>=best[0]*.72)return q.map(R)}
  return best[1].map(R)}
/* un piso que viene de un dibujo se estira para que sus muros lleguen hasta el piso de arriba */
function common(l){const c={};let w=0,n=0;for(const i in l||{}){const o=l[i];if(!o||o.k!=='muro'||o.h<2000)continue;const q=c[o.h]=(c[o.h]||0)+1;if(q>n){n=q;w=o.h}}return w}
const HS=new WeakMap;
function tall(B,h){if(!B||!B.flat||!h)return B;let m=HS.get(B);if(!m)HS.set(B,m={w:common(B.own)});if(!m.w||m.w===h)return B;if(!m[h]){const own={};for(const i in B.own){const o=B.own[i];/* lo que llegaba al techo sigue llegando */own[i]=(o.y||0)+o.h===m.w?{...o,h:h-(o.y||0)}:o}m[h]=Object.assign(Object.create(B),{own,h:Math.max(h,B.h)})}return m[h]}
root.Plano={Base,union,common,tall,Modelo,fr,at,loc,meet,center,CUT};if(typeof module!=='undefined')module.exports=root.Plano;
})(typeof self!=='undefined'?self:globalThis);

/* Geometría compartida: la usan el lector de IFC (en el navegador) y la preparación del hotel (fuera de línea).
   Unidades: mm enteros. Planta = x,z. Altura = y hacia arriba. */
(function(root){
'use strict';
const G={};

/* Une vértices repetidos y quita triángulos degenerados. p: Float64/Array xyz en mm; t: índices */
G.weld=function(p,t,q){
  q=q||1;const map=new Map(),v=[],ix=new Int32Array(p.length/3);
  for(let i=0,n=p.length/3;i<n;i++){const x=Math.round(p[i*3]/q)*q,y=Math.round(p[i*3+1]/q)*q,z=Math.round(p[i*3+2]/q)*q,k=x+','+y+','+z;let j=map.get(k);if(j===undefined){j=v.length/3;map.set(k,j);v.push(x,y,z)}ix[i]=j}
  const o=[],n=t?t.length:p.length/3;
  for(let i=0;i<n;i+=3){const a=ix[t?t[i]:i],b=ix[t?t[i+1]:i+1],c=ix[t?t[i+2]:i+2];if(a!==b&&b!==c&&a!==c)o.push(a,b,c)}
  return{v,t:o};
};
G.box=function(v){let a=[1/0,1/0,1/0],b=[-1/0,-1/0,-1/0];for(let i=0;i<v.length;i++){const k=i%3;if(v[i]<a[k])a[k]=v[i];if(v[i]>b[k])b[k]=v[i]}return[a,b]};
G.volume=function(v,t){let s=0;for(let i=0;i<t.length;i+=3){const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;s+=v[a]*(v[b+1]*v[c+2]-v[b+2]*v[c+1])+v[a+1]*(v[b+2]*v[c]-v[b]*v[c+2])+v[a+2]*(v[b]*v[c+1]-v[b+1]*v[c])}return s/6};

/* Corta la malla con el plano y=h. Devuelve anillos cerrados [x,z,...] orientados según la malla, y tramos sueltos */
G.section=function(v,t,h,force){
  h=Math.round(h)+.37;const next=new Map(),key=(a,b)=>a<b?a*4194304+b:b*4194304+a,pt=new Map(),segs=[];
  const at=(a,b)=>{const k=key(a,b);if(!pt.has(k)){const y0=v[a*3+1],y1=v[b*3+1],f=(h-y0)/(y1-y0);pt.set(k,[v[a*3]+(v[b*3]-v[a*3])*f,v[a*3+2]+(v[b*3+2]-v[a*3+2])*f])}return k};
  for(let i=0;i<t.length;i+=3){
    const a=t[i],b=t[i+1],c=t[i+2],A=v[a*3+1]>h,B=v[b*3+1]>h,C=v[c*3+1]>h;if(A===B&&B===C)continue;
    /* vértice solo */let o,p,q;if(B===C){o=a;p=b;q=c}else if(A===C){o=b;p=c;q=a}else{o=c;p=a;q=b}
    const k1=at(o,p),k2=at(o,q),up=v[o*3+1]>h;segs.push(up?[k1,k2]:[k2,k1]);
  }
  for(const s of segs){let l=next.get(s[0]);if(!l)next.set(s[0],l=[]);l.push(s[1])}
  const loops=[],open=[];
  for(const s of segs){
    let l=next.get(s[0]);if(!l||!l.length)continue;
    const st=s[0];let k=st,r=[],g=0;
    while(g++<200000){l=next.get(k);if(!l||!l.length)break;const n=l.pop();r.push(pt.get(k));k=n;if(k===st)break}
    if(k===st&&r.length>2)loops.push(r);else{r.push(pt.get(k));open.push(r)}
  }
  /* une tramos cuyas puntas casi se tocan (modelos con caras exportadas por material) */
  const cl=[],P=open.map(r=>r.slice());let go=true;
  for(const lim of force?[3,9,25,90,300,1200,3500]:[3,9,25]){go=true;while(go){go=false;
    for(let i=0;i<P.length;i++){const A=P[i],e=A[A.length-1];let bj=-1,bd=lim,rev=false;
      for(let j=0;j<P.length;j++){const B=P[j];let d=Math.hypot(B[0][0]-e[0],B[0][1]-e[1]);if(d<bd&&(j!==i||A.length>2)){bd=d;bj=j;rev=false}if(j!==i){d=Math.hypot(B[B.length-1][0]-e[0],B[B.length-1][1]-e[1])+.5;if(d<bd){bd=d;bj=j;rev=true}}}
      if(bj<0)continue;if(bj===i){cl.push(A);P.splice(i,1)}else{const B=P[bj];if(rev)B.reverse();A.push(...B);P.splice(bj,1)}go=true;break}}}
  const op=force?[]:P;if(force)for(const r of P)if(r.length>2)cl.push(r);
  return{loops:loops.concat(cl).map(r=>G.thin(r,true)).filter(r=>r.length>5&&Math.abs(G.area(r))>40),open:op.map(r=>G.thin(r,false))};
};
/* Quita puntos alineados (Douglas-Peucker). Entra lista de [x,z]; sale plana */
G.thin=function(r,closed,tol){
  tol=tol||1.6;let p=r.filter((q,i,a)=>!i||Math.abs(q[0]-a[i-1][0])>.4||Math.abs(q[1]-a[i-1][1])>.4);const n0=p.length;
  if(closed&&n0>1&&Math.hypot(p[0][0]-p[n0-1][0],p[0][1]-p[n0-1][1])<1.5)p=p.slice(0,-1);
  const n=p.length,keep=new Uint8Array(n+1),dp=(i,j)=>{const st=[[i,j]];while(st.length){const[a,b]=st.pop();if(b-a<2)continue;const A=p[a%n],B=p[b%n],dx=B[0]-A[0],dz=B[1]-A[1],L=dx*dx+dz*dz;let m=tol,k=-1;for(let q=a+1;q<b;q++){const Q=p[q%n],t=L?Math.max(0,Math.min(1,((Q[0]-A[0])*dx+(Q[1]-A[1])*dz)/L)):0,d=Math.hypot(Q[0]-A[0]-t*dx,Q[1]-A[1]-t*dz);if(d>m){m=d;k=q}}if(k>=0){keep[k%n]=1;st.push([a,k],[k,b])}}};
  if(closed&&n>3){let x=0,z=0;for(const q of p){x+=q[0]/n;z+=q[1]/n}let i0=0,i1=0,m=-1;p.forEach((q,i)=>{const d=Math.hypot(q[0]-x,q[1]-z);if(d>m){m=d;i0=i}});m=-1;p.forEach((q,i)=>{const d=Math.hypot(q[0]-p[i0][0],q[1]-p[i0][1]);if(d>m){m=d;i1=i}});keep[i0]=keep[i1]=1;dp(Math.min(i0,i1),Math.max(i0,i1));dp(Math.max(i0,i1),Math.min(i0,i1)+n)}
  else if(!closed&&n>1){keep[0]=keep[n-1]=1;dp(0,n-1)}else keep.fill(1);
  const f=[];for(let i=0;i<n;i++)if(keep[i])f.push(Math.round(p[i][0]),Math.round(p[i][1]));return f;
};
/* Un polígono regular es un círculo mal dibujado: se suaviza */
G.circle=function(f){const n=f.length/2;if(n<6||n>28)return f;let x=0,z=0;for(let i=0;i<f.length;i+=2){x+=f[i]/n;z+=f[i+1]/n}let a=1/0,b=0,s0=1/0,s1=0;for(let i=0;i<f.length;i+=2){const r=Math.hypot(f[i]-x,f[i+1]-z),j=(i+2)%f.length,s=Math.hypot(f[i]-f[j],f[i+1]-f[j+1]);a=Math.min(a,r);b=Math.max(b,r);s0=Math.min(s0,s);s1=Math.max(s1,s)}
  if(a/b<.955||s0/s1<.55)return f;const o=[];for(let i=0;i<32;i++)o.push(Math.round(x+b*Math.cos(i*Math.PI/16)),Math.round(z+b*Math.sin(i*Math.PI/16)));return o};
G.area=function(f){let s=0;for(let i=0,n=f.length;i<n;i+=2){const j=(i+2)%n;s+=f[i]*f[j+1]-f[j]*f[i+1]}return s/2};

/* Vista desde arriba: contorno (relleno) y líneas visibles */
G.top=function(v,t,opt){
  opt=opt||{};const crease=Math.cos((opt.angle||38)*Math.PI/180),nt=t.length/3,N=new Float64Array(nt*3),up=new Uint8Array(nt);
  for(let i=0;i<nt;i++){const a=t[i*3]*3,b=t[i*3+1]*3,c=t[i*3+2]*3,ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],wx=v[c]-v[a],wy=v[c+1]-v[a+1],wz=v[c+2]-v[a+2];let x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx;const L=Math.hypot(x,y,z)||1;N[i*3]=x/L;N[i*3+1]=y/L;N[i*3+2]=z/L;up[i]=y/L>.08?1:0}
  const E=new Map();
  for(let i=0;i<nt;i++)for(let k=0;k<3;k++){const a=t[i*3+k],b=t[i*3+(k+1)%3],K=a<b?a*4194304+b:b*4194304+a;let e=E.get(K);if(!e)E.set(K,e={a,b,f:[]});e.f.push(i)}
  /* rejilla para saber qué queda tapado */
  const bb=G.box(v),W=bb[1][0]-bb[0][0]||1,H=bb[1][2]-bb[0][2]||1,n=Math.max(1,Math.min(40,Math.round(Math.sqrt(nt/3)))),cell=Math.max(W,H)/n+1e-6,nx=Math.floor(W/cell)+1,nz=Math.floor(H/cell)+1,grid=new Array(nx*nz);
  for(let i=0;i<nt;i++){if(!up[i])continue;const a=t[i*3]*3,b=t[i*3+1]*3,c=t[i*3+2]*3,x0=Math.floor((Math.min(v[a],v[b],v[c])-bb[0][0])/cell),x1=Math.floor((Math.max(v[a],v[b],v[c])-bb[0][0])/cell),z0=Math.floor((Math.min(v[a+2],v[b+2],v[c+2])-bb[0][2])/cell),z1=Math.floor((Math.max(v[a+2],v[b+2],v[c+2])-bb[0][2])/cell);for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)(grid[z*nx+x]||(grid[z*nx+x]=[])).push(i)}
  const covered=(x,y,z,lift)=>{const g=grid[Math.floor((z-bb[0][2])/cell)*nx+Math.floor((x-bb[0][0])/cell)];if(!g)return false;for(const i of g){const a=t[i*3]*3,b=t[i*3+1]*3,c=t[i*3+2]*3,d=(v[b+2]-v[c+2])*(v[a]-v[c])+(v[c]-v[b])*(v[a+2]-v[c+2]);if(Math.abs(d)<1e-6)continue;const l=((v[b+2]-v[c+2])*(x-v[c])+(v[c]-v[b])*(z-v[c+2]))/d,m=((v[c+2]-v[a+2])*(x-v[c])+(v[a]-v[c])*(z-v[c+2]))/d,o=1-l-m;if(l<-1e-4||m<-1e-4||o<-1e-4)continue;if(l*v[a+1]+m*v[b+1]+o*v[c+1]>y+lift)return true}return false};
  const lines=[],sil=new Map();
  for(const e of E.values()){
    const a=e.a*3,b=e.b*3,L=Math.hypot(v[a]-v[b],v[a+2]-v[b+2]);if(L<4)continue;
    let u=0,d=0,cr=false;for(const f of e.f)up[f]?u++:d++;
    if(!u)continue;
    if(u&&u!==2){/* borde de una zona que mira hacia arriba */for(const f of e.f)if(up[f]){const i=f*3,k=t[i]===e.a&&t[i+1]===e.b||t[i+1]===e.a&&t[i+2]===e.b||t[i+2]===e.a&&t[i]===e.b;const s=k?[e.a,e.b]:[e.b,e.a];let l=sil.get(s[0]);if(!l)sil.set(s[0],l=[]);l.push(s[1])}}
    if(u===2&&!d){const p=e.f[0]*3,q=e.f[1]*3;cr=N[p]*N[q]+N[p+1]*N[q+1]+N[p+2]*N[q+2]<crease;if(!cr)continue}
    /* visibilidad por tramos */
    const S=Math.max(1,Math.min(12,Math.round(L/60)));let run=null;
    for(let s=0;s<S;s++){const f=(s+.5)/S,x=v[a]+(v[b]-v[a])*f,y=v[a+1]+(v[b+1]-v[a+1])*f,z=v[a+2]+(v[b+2]-v[a+2])*f,vis=!covered(x,y,z,6);if(vis){if(run===null)run=s}else if(run!==null){lines.push([v[a]+(v[b]-v[a])*run/S,v[a+2]+(v[b+2]-v[a+2])*run/S,v[a]+(v[b]-v[a])*s/S,v[a+2]+(v[b+2]-v[a+2])*s/S]);run=null}}
    if(run!==null)lines.push([v[a]+(v[b]-v[a])*run/S,v[a+2]+(v[b+2]-v[a+2])*run/S,v[b],v[b+2]]);
  }
  const loops=[];
  for(const st of sil.keys()){let l;while((l=sil.get(st))&&l.length){let k=st,r=[],g=0;while(g++<1e5){l=sil.get(k);if(!l||!l.length)break;r.push([v[k*3],v[k*3+2]]);k=l.pop();if(k===st)break}if(r.length>2)loops.push(r)}}
  const fill=loops.map(r=>G.circle(G.thin(r,true,opt.tol||2))).filter(r=>r.length>5&&Math.abs(G.area(r))>(opt.min||400)),disc=fill.filter(r=>r.length===64).map(r=>{let x=0,z=0;for(let i=0;i<64;i+=2){x+=r[i]/32;z+=r[i+1]/32}return[x,z,Math.hypot(r[0]-x,r[1]-z)]}).filter(d=>d[2]>40);
  const face=(x,z)=>disc.some(d=>Math.abs(Math.hypot(x-d[0],z-d[1])-d[2])<d[2]*.035+3);
  return{fill,lines:G.join(disc.length?lines.filter(l=>!(face(l[0],l[1])&&face(l[2],l[3]))):lines,opt.tol||2).map(r=>{const n=r.length;if(r[0]!==r[n-2]||r[1]!==r[n-1])return r;const c=G.circle(r.slice(0,n-2));return c.length===n-2?r:[...c,c[0],c[1]]})};
};
/* Encadena tramos sueltos en líneas más largas y quita repetidos */
G.join=function(S,tol){
  const id=(x,z)=>Math.round(x/2)+','+Math.round(z/2),seen=new Set(),A=new Map(),E=[];
  for(const s of S){const a=id(s[0],s[1]),b=id(s[2],s[3]);if(a===b)continue;const k=a<b?a+'|'+b:b+'|'+a;if(seen.has(k))continue;seen.add(k);const e={a,b,p:[s[0],s[1]],q:[s[2],s[3]],u:0};E.push(e);for(const n of[a,b]){let l=A.get(n);if(!l)A.set(n,l=[]);l.push(e)}}
  const out=[],walk=(e,from)=>{const r=[];let n=from;for(;;){e.u=1;const f=e.a===n;r.push(f?e.q:e.p);n=f?e.b:e.a;const l=A.get(n);if(l.length!==2)break;const x=l[0]===e?l[1]:l[0];if(x.u)break;e=x}return r};
  for(const e of E){if(e.u)continue;const f=walk(e,e.a),b=[];const l=A.get(e.a);if(l.length===2){const x=l[0]===e?l[1]:l[0];if(!x.u)b.push(...walk(x,e.a))}out.push([...b.reverse(),e.p,...f])}
  return out.map(r=>G.thin(r,false,tol)).filter(r=>r.length>3);
};

/* ¿La pieza es un muro recto con huecos rectangulares? Devuelve eje, espesor, alto y huecos (mm) */
G.wall=function(v,t,opt){
  opt=opt||{};const h={};let best=0,ang=0;
  for(let i=0;i<t.length;i+=3){const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3,ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],wx=v[c]-v[a],wy=v[c+1]-v[a+1],wz=v[c+2]-v[a+2],x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx,L=Math.hypot(x,y,z);if(L<1||Math.abs(y/L)>.05)continue;let g=Math.atan2(z,x)*180/Math.PI;g=((g%180)+180)%180;const k=Math.round(g*4)%720;(h[k]=h[k]||[0,0]);h[k][0]+=L;h[k][1]+=L*(g>179.9?g-180:g)}
  for(const k in h)if(h[k][0]>best){best=h[k][0];ang=h[k][1]/h[k][0]}
  if(!best)return null;
  let n=ang*Math.PI/180;const near=Math.round(ang/45)*45;if(Math.abs(near-ang)<.12)n=near*Math.PI/180;
  /* normal del paño más grande = grosor; el eje va perpendicular */
  const nx=Math.cos(n),nz=Math.sin(n),dx=-nz,dz=nx,m=v.length/3,s=new Float64Array(m),c=new Float64Array(m);let s0=1/0,s1=-1/0,c0=1/0,c1=-1/0,y0=1/0,y1=-1/0;
  for(let i=0;i<m;i++){s[i]=v[i*3]*dx+v[i*3+2]*dz;c[i]=v[i*3]*nx+v[i*3+2]*nz;s0=Math.min(s0,s[i]);s1=Math.max(s1,s[i]);c0=Math.min(c0,c[i]);c1=Math.max(c1,c[i]);y0=Math.min(y0,v[i*3+1]);y1=Math.max(y1,v[i*3+1])}
  const e=c1-c0,L=s1-s0,H=y1-y0;if(e>(opt.max||620)||e<(opt.min||40)||H<400||L<60)return null;
  const uniq=(a,b0,b1,g)=>{const r=[...a].sort((x,y)=>x-y),o=[b0];for(const x of r)if(x-o[o.length-1]>g&&b1-x>g)o.push(x);o.push(b1);return o};
  let S,Y;for(const g of[6,12,20,32,45]){S=uniq(s,s0,s1,g);Y=uniq(Array.from({length:m},(_,i)=>v[i*3+1]),y0,y1,g);if(S.length*Y.length<=(opt.cells||6000))break}
  if(S.length*Y.length>(opt.cells||6000)*3){if(opt.why)opt.why('celdas '+S.length+'x'+Y.length);return null}
  const tri=[];for(let i=0;i<t.length;i+=3){const a=t[i],b=t[i+1],d=t[i+2],k=(s[b]-s[a])*(v[d*3+1]-v[a*3+1])-(s[d]-s[a])*(v[b*3+1]-v[a*3+1]);if(Math.abs(k)>1)tri.push([a,b,d,k,Math.min(s[a],s[b],s[d]),Math.max(s[a],s[b],s[d])])}
  const mid=(c0+c1)/2,sol=[],bin=S.slice(1).map(()=>[]);
  for(const q of tri)for(let i=0;i<bin.length;i++){const x=(S[i]+S[i+1])/2+.13;if(q[4]<=x&&q[5]>=x)bin[i].push(q)}
  for(let j=0;j<Y.length-1;j++){sol.push([]);for(let i=0;i<S.length-1;i++){const x=(S[i]+S[i+1])/2+.13,y=(Y[j]+Y[j+1])/2+.17;let w=0,u=0;
    for(const[a,b,d,k]of bin[i]){const l=((s[b]-x)*(v[d*3+1]-y)-(s[d]-x)*(v[b*3+1]-y))/k,q=((s[d]-x)*(v[a*3+1]-y)-(s[a]-x)*(v[d*3+1]-y))/k,r=1-l-q;if(l<0||q<0||r<0)continue;if(l*c[a]+q*c[b]+r*c[d]>mid)w=1;else u=1}
    sol[j].push(!!(w&&u))}}
  /* comprobación: el corte real contra el muro ideal, a media altura */
  const hc=opt.cut&&y0<opt.cut-50&&y1>opt.cut+50?opt.cut:(y0+y1)/2;let jc=0;while(jc<Y.length-2&&Y[jc+1]<hc)jc++;
  let ideal=0;for(let i=0;i<S.length-1;i++)if(sol[jc][i])ideal+=(S[i+1]-S[i])*e;
  const sec=G.section(v,t,hc,true).loops.reduce((a,l)=>a+Math.abs(G.area(l)),0),r=ideal?sec/ideal:0;
  if(opt.why)opt.why('S'+S.length+' Y'+Y.length+' corte '+(sec/1e6).toFixed(3)+' ideal '+(ideal/1e6).toFixed(3));
  if(!(r>.78&&r<1.22))return null;
  const seen=sol.map(a=>a.map(()=>false)),holes=[];let t0=s0,t1=s1;
  for(let j=0;j<sol.length;j++)for(let i=0;i<sol[j].length;i++){if(sol[j][i]||seen[j][i])continue;let q=[[j,i]],a=[1e9,1e9,-1,-1],ar=0;seen[j][i]=true;while(q.length){const[y,x]=q.pop();a=[Math.min(a[0],x),Math.min(a[1],y),Math.max(a[2],x),Math.max(a[3],y)];ar+=(S[x+1]-S[x])*(Y[y+1]-Y[y]);for(const[u,w]of[[1,0],[-1,0],[0,1],[0,-1]]){const yy=y+u,xx=x+w;if(sol[yy]&&sol[yy][xx]===false&&!seen[yy][xx]){seen[yy][xx]=true;q.push([yy,xx])}}}
    const R=[S[a[0]],Y[a[1]],S[a[2]+1],Y[a[3]+1]],A=(R[2]-R[0])*(R[3]-R[1]);if(A<4000)continue;
    /* punta cortada en ángulo: se recorta el eje */
    if(R[3]-R[1]>H*.85&&R[2]-R[0]<Math.max(e*1.7,220)&&(R[0]===s0||R[2]===s1)){if(R[0]===s0)t0=R[2];else t1=R[0];continue}
    if(ar/A<.6){if(opt.why)opt.why('hueco raro '+R.map(Math.round)+' lleno '+(ar/A).toFixed(2));return null}
    if(R[2]-R[0]<70||R[3]-R[1]<70)continue;holes.push(R)}
  if(t1-t0<50)return null;
  const P=q=>[Math.round(q*dx+mid*nx),Math.round(q*dz+mid*nz)];
  return{a:P(t0),b:P(t1),e:Math.round(e),y:Math.round(y0),h:Math.round(H),o:holes.map(q=>[Math.round(Math.max(q[0],t0)-t0),Math.round(q[1]-y0),Math.round(Math.min(q[2],t1)-t0),Math.round(q[3]-y0)]).filter(q=>q[2]-q[0]>60),fit:+r.toFixed(3)};
};

/* Aristas para dibujar en 3D */
G.edges=function(v,t,angle){
  const cs=Math.cos((angle||32)*Math.PI/180),nt=t.length/3,N=new Float64Array(nt*3);
  for(let i=0;i<nt;i++){const a=t[i*3]*3,b=t[i*3+1]*3,c=t[i*3+2]*3,ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],wx=v[c]-v[a],wy=v[c+1]-v[a+1],wz=v[c+2]-v[a+2],x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx,L=Math.hypot(x,y,z)||1;N[i*3]=x/L;N[i*3+1]=y/L;N[i*3+2]=z/L}
  const E=new Map(),o=[];for(let i=0;i<nt;i++)for(let k=0;k<3;k++){const a=t[i*3+k],b=t[i*3+(k+1)%3],K=a<b?a*4194304+b:b*4194304+a,e=E.get(K);if(e===undefined)E.set(K,i);else if(e>=0){const d=N[e*3]*N[i*3]+N[e*3+1]*N[i*3+1]+N[e*3+2]*N[i*3+2];if(d<cs)o.push(a,b);E.set(K,-1)}}
  for(const[K,e]of E)if(e>=0)o.push(Math.floor(K/4194304),K%4194304);return o;
};

/* Menos triángulos. S = MeshoptSimplifier si está cargado; si no, agrupa vértices */
G.simplify=function(v,t,max,S,err){
  if(t.length/3<=max)return{v,t};
  if(S)return G.slim(v,t,max,err||4,S);
  let q=8,w={v,t};while(w.t.length/3>max&&q<200){w=G.weld(v,t,q);q*=1.5}return w;
};
G.compact=function(v,t){const m=new Map(),o=[],n=[];for(const i of t){let j=m.get(i);if(j===undefined){j=o.length/3;m.set(i,j);o.push(v[i*3],v[i*3+1],v[i*3+2])}n.push(j)}return{v:o,t:n}};


/* Reduce triángulos sin mover más de unos mm (S = MeshoptSimplifier) */
G.exact=function(v,t,mm,S){if(!S||t.length<36)return{v,t};const f=new Float32Array(v),r=S.simplify(new Uint32Array(t),f,3,0,mm,['ErrorAbsolute']),k=Array.from(r[0]);return k.length>=9?G.compact(v,k):{v,t}};
G.slim=function(v,t,max,mm,S){if(!S||t.length/3<=max)return{v,t};const f=new Float32Array(v),bb=G.box(v),R=Math.max(bb[1][0]-bb[0][0],bb[1][1]-bb[0][1],bb[1][2]-bb[0][2]);let k=null;
  for(const e of[mm||4,8,14,22]){k=Array.from(S.simplify(new Uint32Array(t),f,3,max*3,e,['ErrorAbsolute','Prune'])[0]);if(k.length/3<=max*1.15)break}
  if(k.length/3>max*1.5)for(const e of[12,20,30,45,70]){const z=Array.from(S.simplifySloppy(new Uint32Array(t),f,3,null,max*3,e/R)[0]);if(z.length>=36&&z.length<k.length)k=z;if(k.length/3<=max*1.5)break}
  return G.compact(v,k)};
/* ¿Punto dentro del anillo? */
G.inside=function(x,z,l){let c=false;for(let i=0,n=l.length,j=n-2;i<n;j=i,i+=2)if((l[i+1]>z)!==(l[j+1]>z)&&x<(l[j]-l[i])*(z-l[i+1])/(l[j+1]-l[i+1])+l[i])c=!c;return c};
/* Agrupa anillos: exterior + sus huecos */
G.group=function(L){const A=L.map(l=>({l,a:Math.abs(G.area(l))})).sort((x,y)=>y.a-x.a),out=[];for(let i=0;i<A.length;i++){let d=0,par=null;for(let j=0;j<i;j++)if(G.inside(A[i].l[0]+.3,A[i].l[1]+.3,A[j].l)){d++;par=A[j]}if(d%2===0){A[i].g=[A[i].l];out.push(A[i].g)}else if(par&&par.g)par.g.push(A[i].l)}return out};
/* Placa: anillos entre dos alturas → malla */
G.slab=function(rings,y0,y1,earcut){const v=[],t=[];for(const g of G.group(rings)){const f=[],h=[];g.forEach((r,i)=>{if(i)h.push(f.length/2);for(const x of r)f.push(x)});const n=f.length/2,o=v.length/3,e=earcut(f,h);for(let i=0;i<n;i++)v.push(f[i*2],y1,f[i*2+1]);for(let i=0;i<n;i++)v.push(f[i*2],y0,f[i*2+1]);for(const i of e)t.push(o+i);for(let i=0;i<e.length;i+=3)t.push(o+n+e[i],o+n+e[i+2],o+n+e[i+1]);let s=0;for(const r of g){const m=r.length/2;for(let i=0;i<m;i++){const a=o+s+i,b=o+s+(i+1)%m;t.push(a,b,b+n,a,b+n,a+n)}s+=m}}return{v,t}};
/* Recorta la malla entre dos alturas y tapa por arriba */
G.clip=function(v,t,lo,hi,earcut){const o=[],push=(a,b,c)=>o.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);
  const cut=(P,h,s)=>{const r=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],A=s*(a[1]-h)>=0,B=s*(b[1]-h)>=0;if(A)r.push(a);if(A!==B){const f=(h-a[1])/(b[1]-a[1]);r.push([a[0]+(b[0]-a[0])*f,h,a[2]+(b[2]-a[2])*f])}}return r};
  for(let i=0;i<t.length;i+=3){let P=[0,1,2].map(k=>[v[t[i+k]*3],v[t[i+k]*3+1],v[t[i+k]*3+2]]);if(P.every(p=>p[1]<=lo)||P.every(p=>p[1]>=hi))continue;P=cut(P,lo,1);if(P.length>2)P=cut(P,hi,-1);for(let k=1;k<P.length-1;k++)push(P[0],P[k],P[k+1])}
  if(earcut&&G.box(v)[1][1]>hi+5)for(const g of G.group(G.section(v,t,hi-3,true).loops)){const f=[],h=[];g.forEach((r,i)=>{if(i)h.push(f.length/2);for(const x of r)f.push(x)});const e=earcut(f,h);for(let k=0;k<e.length;k+=3){const p=[e[k],e[k+1],e[k+2]].map(j=>[f[j*2],hi,f[j*2+1]]);push(p[0],p[1],p[2])}}
  return G.weld(o,null,1)};
/* Eje largo de una pieza en planta */
G.axis=function(v){let best=[1e18,0];for(let a=0;a<180;a+=1){const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);let p=1e9,q=-1e9;for(let i=0;i<v.length;i+=3){const n=-v[i]*s+v[i+2]*c;if(n<p)p=n;if(n>q)q=n}if(q-p<best[0])best=[q-p,a]}const a=best[1]*Math.PI/180;let p=1e9,q=-1e9,p2=1e9,q2=-1e9;for(let i=0;i<v.length;i+=3){const s=v[i]*Math.cos(a)+v[i+2]*Math.sin(a),n=-v[i]*Math.sin(a)+v[i+2]*Math.cos(a);p=Math.min(p,s);q=Math.max(q,s);p2=Math.min(p2,n);q2=Math.max(q2,n)}const s=(p+q)/2,n=(p2+q2)/2;return{dir:[Math.cos(a),Math.sin(a)],at:[s*Math.cos(a)-n*Math.sin(a),s*Math.sin(a)+n*Math.cos(a)],l:q-p,e:best[0]}};
/* Lee de la geometría cerrada de una puerta: ancho, lado de bisagra (contrario a la manija) y hacia dónde abre */
G.door=function(m){
  const N={};let best=0,ang=0;for(let i=0;i<m.t.length;i+=3){const a=m.t[i]*3,b=m.t[i+1]*3,c=m.t[i+2]*3,v=m.v,ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],wx=v[c]-v[a],wy=v[c+1]-v[a+1],wz=v[c+2]-v[a+2],x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx,L=Math.hypot(x,y,z);if(L<1||Math.abs(y/L)>.05)continue;let g=((Math.atan2(z,x)*180/Math.PI)%180+180)%180;const k=Math.round(g)%180;N[k]=(N[k]||0)+L}
  for(const k in N)if(N[k]>best){best=N[k];ang=+k}
  const n=ang*Math.PI/180,nx=Math.cos(n),nz=Math.sin(n),dx=-nz,dz=nx,S=(x,z)=>x*dx+z*dz,C=(x,z)=>x*nx+z*nz;
  const ext=l=>{let a=[1e9,1e9,-1e9,-1e9];for(let i=0;i<l.length;i+=2){const s=S(l[i],l[i+1]),c=C(l[i],l[i+1]);a=[Math.min(a[0],s),Math.min(a[1],c),Math.max(a[2],s),Math.max(a[3],c)]}return a};
  const bb=G.box(m.v),H=bb[1][1]-bb[0][1],y0=bb[0][1];
  let all=[1e9,1e9,-1e9,-1e9];for(let i=0;i<m.v.length;i+=3){const s=S(m.v[i],m.v[i+2]),c=C(m.v[i],m.v[i+2]);all=[Math.min(all[0],s),Math.min(all[1],c),Math.max(all[2],s),Math.max(all[3],c)]}
  const sec=G.section(m.v,m.t,y0+Math.min(1500,H*.72)),R=sec.loops.map(ext),frame=[Math.min(...R.map(r=>r[0])),Math.min(...R.map(r=>r[1])),Math.max(...R.map(r=>r[2])),Math.max(...R.map(r=>r[3]))];
  const leaf=R.filter(r=>r[2]-r[0]>300&&r[3]-r[1]<90).sort((a,b)=>a[0]-b[0]);if(!leaf.length)return null;
  /* manija: lo que sobresale de la hoja entre 0.9 y 1.1 m */
  const hs=[];for(const h of[960,1000,1020,1040,1060,1080]){for(const l of[...G.section(m.v,m.t,y0+h).loops,...G.section(m.v,m.t,y0+h).open]){const r=ext(l);if(r[2]-r[0]<700&&(r[1]<leaf[0][1]-18||r[3]>leaf[0][3]+18)&&r[0]>frame[0]+20&&r[2]<frame[2]-20&&!R.some(q=>Math.abs(q[0]-r[0])<4&&Math.abs(q[2]-r[2])<4))hs.push((r[0]+r[2])/2)}}
  const P=(s,c)=>[Math.round(s*dx+c*nx),Math.round(s*dz+c*nz)],out=[];
  for(const L of leaf){const near=hs.filter(h=>h>L[0]-60&&h<L[2]+60);const hm=near.length?near.reduce((a,b)=>a+b,0)/near.length:null,mid=(L[0]+L[2])/2;
    const side=((L[1]+L[3])/2)-(frame[1]+frame[3])/2;/* >0: hoja hacia +normal */
    out.push({w:Math.round(L[2]-L[0]),hs:hm===null?0:hm<mid?1:-1,sw:Math.abs(side)<8?0:side>0?1:-1,off:Math.round(side),a:P(L[0],(L[1]+L[3])/2),b:P(L[2],(L[1]+L[3])/2),g:Math.round(L[3]-L[1]),n:[+nx.toFixed(4),+nz.toFixed(4)]})}
  return{leaf:out,frame:[P(frame[0],(frame[1]+frame[3])/2),P(frame[2],(frame[1]+frame[3])/2)],e:Math.round(frame[3]-frame[1]),hs:hs.length}};

/* Empaque: texto base64 de enteros de 16 bits */
G.b64=function(u16){const b=new Uint8Array(u16.buffer,u16.byteOffset,u16.byteLength);if(typeof Buffer!=='undefined')return Buffer.from(b).toString('base64');let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode.apply(null,b.subarray(i,i+32768));return btoa(s)};
G.u16=function(s){if(typeof Buffer!=='undefined'){const b=Buffer.from(s,'base64');return new Uint16Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))}const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new Uint16Array(a.buffer)};
/* piezas: [{i,c,n,m,v,t,fill,line,w,...}] → {els,p,x,d}. Cada pieza guarda su esquina (o) y su paso (q) */
G.pack=function(list){
  let np=0,nx=0,nd=0;const P=[],X=[],Q=[],els=[];
  for(const e of list){
    const all=[];let a=[1/0,1/0,1/0],b=[-1/0,-1/0,-1/0];if(e.v&&e.v.length)[a,b]=G.box(e.v);
    for(const r of[...(e.fill||[]),...(e.line||[])])for(let i=0;i<r.length;i+=2){a[0]=Math.min(a[0],r[i]);b[0]=Math.max(b[0],r[i]);a[2]=Math.min(a[2],r[i+1]);b[2]=Math.max(b[2],r[i+1])}
    if(!isFinite(a[0]))continue;if(!isFinite(a[1])){a[1]=0;b[1]=0}
    const q=Math.max(1,Math.ceil(Math.max(b[0]-a[0],b[1]-a[1],b[2]-a[2])/65000)),o=a.map(Math.floor),r={...e,o,d:[Math.ceil(b[0]-o[0]),Math.ceil(b[1]-o[1]),Math.ceil(b[2]-o[2])]};if(q>1)r.q=q;delete r.v;delete r.t;delete r.fill;delete r.line;
    if(e.v&&e.t.length){const nv=e.v.length/3;if(nv>65535){/* demasiado grande para 16 bits */const w=G.simplify(e.v,e.t,20000);e.v=w.v;e.t=w.t}r.v=[np/3,e.v.length/3];for(let i=0;i<e.v.length;i++)P.push(Math.round((e.v[i]-o[i%3])/q));np+=e.v.length;r.t=[nx,e.t.length];for(const i of e.t)X.push(i);nx+=e.t.length}
    const d0=nd,put=l=>{Q.push(l.length);nd++;for(const g of l){Q.push(g.length/2);nd++;for(let i=0;i<g.length;i+=2){Q.push(Math.round((g[i]-o[0])/q),Math.round((g[i+1]-o[2])/q));nd+=2}}};
    if((e.fill&&e.fill.length)||(e.line&&e.line.length)){put(e.fill||[]);put(e.line||[]);r.s=d0}
    els.push(r);
  }
  return{els,p:G.b64(Uint16Array.from(P)),x:G.b64(Uint16Array.from(X)),d:G.b64(Uint16Array.from(Q))};
};
/* Una versión nueva sobre la anterior: filas [x,z,y de la vieja, x,z,y de la nueva] de las mismas piezas → cuánto girar y correr la nueva.
   Manda la mayoría, así que lo que de verdad cambió de sitio no estorba. null = no se parecen */
G.align=function(P){const n=P.length;if(n<4)return null;const H=Math.hypot,med=l=>l.sort((a,b)=>a-b)[l.length>>1],up=I=>med(I.map(p=>p[2]-p[5])),zero=P.filter(p=>H(p[0]-p[3],p[1]-p[4])<=3);
  if(zero.length>=Math.max(4,n*.3))return{a:0,c:[0,0],t:[0,0],dy:up(zero),k:zero.length,n};
  const st=Math.max(1,n/90),S=[];for(let i=0;i<n;i+=st)S.push(P[Math.floor(i)]);
  /* giro: el que más parejas de piezas repiten */
  const A=[];for(let i=0;i<S.length;i++)for(let j=i+1;j<S.length;j++){const p=S[i],q=S[j],u=[q[0]-p[0],q[1]-p[1]],v=[q[3]-p[3],q[4]-p[4]],l=H(...u);if(l<2000||Math.abs(l-H(...v))>25)continue;let a=Math.atan2(u[1],u[0])-Math.atan2(v[1],v[0]);a=Math.atan2(Math.sin(a),Math.cos(a));A.push([a,l])}
  if(A.length<3)return null;A.sort((a,b)=>a[0]-b[0]);const Q=[...A,...A.map(([a,l])=>[a+2*Math.PI,l])],W=.002;let j=0,w=0,bw=0,a0=0,s=0;for(let i=0;i<Q.length;i++){w+=Q[i][1];s+=Q[i][0]*Q[i][1];while(Q[i][0]-Q[j][0]>W){w-=Q[j][1];s-=Q[j][0]*Q[j][1];j++}if(w>bw){bw=w;a0=s/w}}
  /* traslado: lo mismo, alrededor del centro */
  let c=[0,0],t=[0,0],a=a0;for(const p of P){c[0]+=p[3]/n;c[1]+=p[4]/n}const go=(p,a,c,t)=>{const x=p[3]-c[0],z=p[4]-c[1],k=Math.cos(a),q=Math.sin(a);return[x*k-z*q+t[0],x*q+z*k+t[1]]};
  let best=0;for(const p of S){const g=go(p,a,c,[0,0]),u=[p[0]-g[0],p[1]-g[1]];let k=0;for(const q of S){const h=go(q,a,c,u);if(H(h[0]-q[0],h[1]-q[1])<90)k++}if(k>best){best=k;t=u}}
  let I=[];for(const tol of[90,40,20]){I=P.filter(p=>{const g=go(p,a,c,t);return H(g[0]-p[0],g[1]-p[1])<tol});if(I.length<4)return null;const m=[0,0,0,0];for(const p of I)[0,1,3,4].forEach((k,i)=>m[i]+=p[k]/I.length);let sx=0,sy=0;for(const p of I){const x=p[3]-m[2],z=p[4]-m[3],X=p[0]-m[0],Z=p[1]-m[1];sx+=x*X+z*Z;sy+=x*Z-z*X}a=Math.atan2(sy,sx);c=[m[2],m[3]];t=[m[0],m[1]]}
  return I.length>=Math.max(4,n*.3)?{a,c,t,dy:up(I),k:I.length,n}:null};
/* ese movimiento, pasado al origen del archivo (metros, x = este, y = norte) */
G.reorg=function(o,m){const a=(o.a||0)+m.a,k=Math.cos(m.a),q=Math.sin(m.a),dx=(m.c[0]*k-m.c[1]*q-m.t[0])/1000,dn=-(m.c[0]*q+m.c[1]*k-m.t[1])/1000,c=Math.cos(a),s=Math.sin(a);return{x:o.x+dx*c-dn*s,y:o.y+dx*s+dn*c,a,z0:o.z0-m.dy/1000}};
/* piso que dice un título: "Planta segundo piso" = 2. 0,9 = planta baja; 98 terraza; 99 cubierta; negativo = sótano */
const ORD=['primer|1er|1ro|first','segund|2do|2da|second','tercer|3er|3ro|third','cuart|4to|fourth','quint|5to','sext|6to','septim|7mo','octav|8vo','noven|9no','decim|10mo'].map(x=>RegExp('\\b('+x+')'));
G.flat=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
G.storey=t=>{t=G.flat(t);let m;if(/semi ?sotano/.test(t))return-.5;if(/sotano|basement/.test(t)){m=t.match(/(?:sotano|basement) ?(\d)/);return-(m?+m[1]:1)}if(/mez+anin|altillo|entrepiso/.test(t)&&!/segund|\b2\b/.test(t))return 1.5;if(/planta baja|ground|\bpb\b/.test(t))return.9;if(/planta alta|upper floor/.test(t))return 2;
  if(m=t.match(/\b(?:piso|nivel|planta|floor|level|pl|p|n) ?(?:no |n |tipo )?0?(\d{1,2})(?!\d)/))return+m[1]||.9;if(m=t.match(/\b(\d{1,2}) ?(?:er|do|da|ro|ra|to|ta|mo|vo|no|st|nd|rd|th|o|a)? ?(?:piso|planta|nivel|floor|level)/))return+m[1];for(let i=0;i<ORD.length;i++)if(ORD[i].test(t)&&/piso|planta|nivel|floor|level/.test(t))return i+1;if(/cubierta|azotea|\btechos?\b|\broof\b/.test(t))return 99;if(/terraza/.test(t))return 98;return null};
/* altura de cada piso cuando el dibujo no la dice */
G.STOREY=2720;G.alts=(l,know)=>{const o={},k=know||{},L=[...new Set(l)].sort((a,b)=>a-b),S=G.STOREY,i0=Math.max(0,L.findIndex(n=>n>0)),d=(a,b,t)=>{const v=k[a]==null||k[b]==null?NaN:k[a]-k[b];return v>=1200&&v<=9000*Math.max(1,t)?v:t*S};if(!L.length)return o;
  o[L[i0]]=L[i0]>=90||L[i0]<2?L[i0]<0?L[i0]*S:0:(L[i0]-1)*S;for(let i=i0+1;i<L.length;i++){const n=L[i],p=L[i-1];o[n]=o[p]+d(n,p,n>=90?1:n-(p<1?n===1?0:1:p))}for(let i=i0-1;i>=0;i--){const n=L[i],p=L[i+1];o[n]=o[p]-d(p,n,(p>0?0:p)-n)}for(const n in o)o[n]=Math.round(o[n]);return o};
/* alto de los muros de cada piso dibujado: llegan hasta el piso de arriba, si es el que sigue */
G.WALL=2600;G.tall=alt=>{const L=Object.keys(alt).map(Number).sort((a,b)=>a-b),o={};L.forEach((n,i)=>{const u=L.slice(i+1).find(m=>m!==1.5),t=u===undefined||n>=98?9:u>=98?1:u>0&&n<0?-n:u-(n<1&&n>0?u===1?0:1:n);o[n]=t<=1.1?Math.max(2200,Math.min(6000,Math.round(alt[u]-alt[n]-120))):G.WALL});return o};
/* un nombre sin su marca de versión: HLF_v3, HLF rev B, HLF (2), HLF 2026-12-20 son el mismo HLF */
G.ver=s=>{const z=String(s||'').trim().toLowerCase();let k=z,o;do{o=k;k=k.replace(/[\s._-]*(\(\d+\)|v(er(si[oó]n)?)?[\s._-]*\d+|rev[\s._-]*[a-z0-9]{0,2}|\d{4}[-_.]?\d{2}[-_.]?\d{2}|final|nuev[oa]|copia|actualizad[oa])$/,'')}while(k!==o&&k);return k||z};
root.Geo=G;if(typeof module!=='undefined')module.exports=G;
})(typeof self!=='undefined'?self:globalThis);

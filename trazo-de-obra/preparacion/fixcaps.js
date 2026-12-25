/* quita tapas de muro que cruzan por fuera del edificio (vienen así en la exportación de los pisos 3 y 4) */
const fs=require('fs'),G=require('../app/geo.js').Geo||global.Geo||self.Geo;
for(const f of['h1','h2','h3','h4','h5','h6']){const p=__dirname+'/../app/data/'+f+'.json',j=JSON.parse(fs.readFileSync(p)),P=G.u16(j.p),X=G.u16(j.x);let cut=0,seen=0;
 for(const e of j.els){if(e.c!=='muro'||!e.v||!e.t)continue;const q=e.q||1,V=k=>[0,1,2].map(a=>P[(e.v[0]+k)*3+a]*q+e.o[a]),S=[],H=[];
  for(let i=0;i<e.t[1];i+=3){const a=V(X[e.t[0]+i]),b=V(X[e.t[0]+i+1]),c=V(X[e.t[0]+i+2]),u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n)||1;
   if(Math.abs(n[1])/l>.9)H.push([i,a,b,c]);else if(Math.abs(n[1])/l<.1)for(const[r,s]of[[a,b],[b,c],[c,a]])S.push([r[0],r[2],s[0],s[2]])}
  const near=(x,z)=>{let d=1e9;for(const[x0,z0,x1,z1]of S){const dx=x1-x0,dz=z1-z0,L=dx*dx+dz*dz,t=L?Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/L)):0;d=Math.min(d,Math.hypot(x-x0-t*dx,z-z0-t*dz))}return d};
  for(const[i,a,b,c]of H){const L=Math.max(Math.hypot(a[0]-b[0],a[2]-b[2]),Math.hypot(b[0]-c[0],b[2]-c[2]),Math.hypot(a[0]-c[0],a[2]-c[2]));if(L<3000)continue;seen++;const pts=[[.34,.33],[.6,.2],[.2,.6],[.2,.2]].map(([u,v])=>[a[0]+(b[0]-a[0])*u+(c[0]-a[0])*v,a[2]+(b[2]-a[2])*u+(c[2]-a[2])*v]);if(Math.max(...pts.map(p=>near(...p)))>700){cut++;X[e.t[0]+i+1]=X[e.t[0]+i+2]=X[e.t[0]+i];console.log(f,e.i,Math.round(L))}}}
 console.log(f,'tapas largas',seen,'quitadas',cut);if(cut){j.x=G.b64(X);fs.writeFileSync(p,JSON.stringify(j))}}

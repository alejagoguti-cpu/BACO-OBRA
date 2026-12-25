/* Biblioteca de muebles sacada de las familias del hotel: una pieza de cada una, centrada y derecha */
const fs=require('fs'),{G,ready,slim}=require('./common.js');
const PICK=JSON.parse(fs.readFileSync('lib.pick.json'));
const mats=JSON.parse(fs.readFileSync('../ifc/p2raw.json','utf8').slice(0,40000).match(/^\{"mats":(\{.*?\}\}),"els"/s)[1]);
const hex=k=>mats[k]?'#'+mats[k].c.slice(0,3).map(x=>Math.round(255*Math.pow(Math.max(0,Math.min(1,x)),1/2.2)).toString(16).padStart(2,'0')).join(''):null;
const axis=v=>{let best=[1e18,0];for(let a=0;a<90;a+=.5){const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);let p=1e9,q=-1e9,p2=1e9,q2=-1e9;for(let i=0;i<v.length;i+=3){const n=-v[i]*s+v[i+2]*c,m=v[i]*c+v[i+2]*s;p=Math.min(p,n);q=Math.max(q,n);p2=Math.min(p2,m);q2=Math.max(q2,m)}const A=(q-p)*(q2-p2);if(A<best[0]*.9995)best=[A,a]}return best[1]*Math.PI/180};
(async()=>{await ready();const {els}=JSON.parse(fs.readFileSync('../ifc/p2raw.json'));const out=[];
for(const P of PICK){if(P.b){const v=[],t=[];for(const[x,y,z,w,h,d]of P.b){const o=v.length/3;for(const[a,b,c]of[[0,0,0],[1,0,0],[1,0,1],[0,0,1],[0,1,0],[1,1,0],[1,1,1],[0,1,1]])v.push(Math.round(x+(a-.5)*w),Math.round(y+b*h),Math.round(z+(c-.5)*d));for(const f of[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])t.push(o+f[0],o+f[1],o+f[2],o+f[0],o+f[2],o+f[3])}
 const T=P.c==='columna'?{fill:G.section(v,t,1200,true).loops,lines:[]}:G.top(v,t,{angle:42,tol:3});out.push({i:P.i,c:P.c||'mueble',n:P.n,g:P.g,m:P.m,fill:T.fill,line:T.lines,v,t});continue}
 const L=els.filter(e=>(e.b.fam||'')+'|'+(e.b.type||'')+'|'+e.b.cat===P.k||P.id&&e.id==P.id);if(!L.length){console.log('no está',P.k||P.id);continue}
 /* la pieza menos girada */let b=null,ba=9;for(const e of L.slice(0,40)){const v=e.p.map(x=>x*1000),a=axis(v),d=Math.min(a,Math.PI/2-a);if(d<ba-.01){ba=d;b=[e,v,a]}}
 const[e,v,a]=b,t=-(P.free?0:a)+(P.r||0)*Math.PI/2,c=Math.cos(t),s=Math.sin(t);for(let i=0;i<v.length;i+=3){const x=v[i],z=v[i+2];v[i]=x*c-z*s;v[i+2]=x*s+z*c}
 const bx=G.box(v),cx=(bx[0][0]+bx[1][0])/2,cz=(bx[0][2]+bx[1][2])/2,y0=P.y===undefined?bx[0][1]:bx[0][1]-P.y;for(let i=0;i<v.length;i+=3){v[i]-=cx;v[i+1]-=y0;v[i+2]-=cz}
 const m=G.weld(v,null,1),f=slim(m.v,m.t,5000,2),T=G.top(f.v,f.t,{angle:42,tol:3}),z=slim(m.v,m.t,P.max||700,3);let mv=0,mk='';for(const q in e.mats)if(e.mats[q]>mv){mv=e.mats[q];mk=q}
 out.push({i:P.i,c:P.c||'mueble',n:P.n,g:P.g,rf:e.b.fam&&!/importaci/.test(e.b.fam)?e.b.fam:undefined,m:P.m||hex(mk)||'#d9d4c9',fill:T.fill,line:T.lines.filter(l=>{let s=0;for(let i=2;i<l.length;i+=2)s+=Math.hypot(l[i]-l[i-2],l[i+1]-l[i-1]);return s>40}),v:z.v,t:z.t})}
 const pk=G.pack(out);fs.writeFileSync('data/lib.json',JSON.stringify(pk));console.log(out.map(o=>o.i+' '+o.t.length/3+' '+o.m).join('\n'));console.log('MB',(JSON.stringify(pk).length/1e6).toFixed(2))})();

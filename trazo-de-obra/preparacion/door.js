/* Lee de la geometría cerrada de una puerta: ancho, lado de bisagra (contrario a la manija) y hacia dónde abre (cara a ras de la hoja) */
const {G}=require('./common.js');
module.exports=function(m,name){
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
if(require.main===module){const fs=require('fs');const {els}=JSON.parse(fs.readFileSync('../ifc/p2raw.json'));
for(const e of els.filter(e=>e.b.cat==='Puertas')){const m=G.weld(e.p.map(x=>x*1000),null,1),d=module.exports(m);if(!d){console.log(e.id,e.b.type,'sin hoja');continue}
 console.log(e.id,e.b.type.slice(0,30),'e',d.e,'m',d.hs,d.leaf.map(l=>`hoja ${l.w} bisagra ${l.hs>0?'en b '+l.b:l.hs<0?'en a '+l.a:'?'} abre ${l.sw?[(l.n[0]*l.sw).toFixed(2),(l.n[1]*l.sw).toFixed(2)]:'?'} (${l.off})`).join(' / '))}}

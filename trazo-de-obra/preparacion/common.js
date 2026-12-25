/* Piezas comunes para preparar los datos del hotel (fuera de línea) */
const G=require('./geo.js');
let S=null;exports.ready=async()=>{const m=await import('../ifc/node_modules/meshoptimizer/meshopt_simplifier.js');S=m.MeshoptSimplifier;await S.ready;S.useExperimentalFeatures=true;return S};
exports.G=G;
/* reduce sin mover nada más de `mm` */
exports.exact=(v,t,mm)=>{if(t.length<36)return{v,t};const f=new Float32Array(v),r=S.simplify(new Uint32Array(t),f,3,0,mm,['ErrorAbsolute']);const k=Array.from(r[0]);return k.length>=9?G.compact(v,k):{v,t}};
exports.slim=(v,t,max,mm)=>{if(t.length/3<=max)return{v,t};const f=new Float32Array(v),bb=G.box(v),R=Math.max(bb[1][0]-bb[0][0],bb[1][1]-bb[0][1],bb[1][2]-bb[0][2]);let k=null;
  for(const e of[mm||4,8,14,22]){k=Array.from(S.simplify(new Uint32Array(t),f,3,max*3,e,['ErrorAbsolute','Prune'])[0]);if(k.length/3<=max*1.15)break}
  if(k.length/3>max*1.5)for(const e of[12,20,30,45,70]){const z=Array.from(S.simplifySloppy(new Uint32Array(t),f,3,null,max*3,e/R)[0]);if(z.length>=36&&z.length<k.length)k=z;if(k.length/3<=max*1.5)break}
  return G.compact(v,k)};
exports.round=(v)=>v.map(Math.round);

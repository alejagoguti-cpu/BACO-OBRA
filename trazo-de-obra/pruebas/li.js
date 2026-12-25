/* prueba del lector en Node: node li.js archivo.ifc carpeta */
const fs=require('fs'),path=require('path');globalThis.self=globalThis;
require('../app/lib/geom.js');require('../app/geo.js');globalThis.Geo=globalThis.Geo||require('../app/geo.js');require('../app/modelo.js');require('../app/lector.js');
const W=require('../ifc/node_modules/web-ifc/web-ifc-api-node.js');
(async()=>{const f=process.argv[2],out=process.argv[3];await Lib.S.ready;Lib.S.useExperimentalFeatures=true;const api=new W.IfcAPI();await api.Init();const b=new Blob([fs.readFileSync(f)]);b.name=path.basename(f);let pm='';self.onavance=(p,m)=>{pm=m};const t=Date.now();
const r=await Lector.leer(b,W,api);console.log(path.basename(f),'título:',r.title,'| piezas',r.n,'| fallas',r.skipped,'|',Date.now()-t,'ms | memoria',(process.memoryUsage().rss/1e6|0)+' MB');fs.mkdirSync(out,{recursive:true});
for(const[i,l]of r.levels.entries()){console.log(' ',l.name,'elev',l.elev,'h',l.h,'n',l.n,JSON.stringify(l.cnt),'editables',l.walls,'cuartos',l.rooms,'redes',l.nets,(l.json.length/1e6).toFixed(2)+' MB');fs.writeFileSync(out+'/'+i+'.json',l.json);
 const B=Plano.Base(JSON.parse(l.json)),M=Plano.Modelo(B,{},null);const rm=M.rooms();console.log('     cuartos cerrados',rm.length,rm.slice(0,12).map(x=>(x.num||'')+' '+x.a.toFixed(1)+(x.ref?'('+x.ref+')':'')).join(', '));let tr=0,rf=0;for(const e of B.els){tr+=e.t?e.t[1]/3:0;if(e.ref)rf++}console.log('     triángulos',tr,'repetidas',rf,'puertas con giro',B.els.filter(e=>e.sw).length,'/',B.els.filter(e=>e.c==='puerta').length,'con muro',B.els.filter(e=>e.c==='puerta'&&e.h).length)}
process.exit(0)})().catch(e=>{console.log('FALLO',e);process.exit(1)});

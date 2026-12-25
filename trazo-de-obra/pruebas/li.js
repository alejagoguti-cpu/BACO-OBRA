/* prueba del lector en Node: node li.js carpeta archivo.ifc [archivo2.ifc …]. El segundo archivo se acomoda sobre los pisos del primero */
const fs=require('fs'),path=require('path');globalThis.self=globalThis;
require('../app/lib/geom.js');globalThis.Geo=globalThis.Geo||require('../app/geo.js');require('../app/redes.js');require('../app/modelo.js');require('../app/lector.js');
const W=require('../ifc/node_modules/web-ifc/web-ifc-api-node.js');
(async()=>{const[out,...files]=process.argv.slice(2);await Lib.S.ready;Lib.S.useExperimentalFeatures=true;const api=new W.IfcAPI();await api.Init();api.SetLogLevel(6);fs.mkdirSync(out,{recursive:true});let org=null,floors=[],box=null;
for(const[k,f]of files.entries()){const b=new Blob([fs.readFileSync(f)]);b.name=path.basename(f);self.onavance=()=>{};const t=Date.now(),r=await Lector.leer(b,W,api,{org,floors,box});
console.log(path.basename(f),'| título:',r.title,'| muros',r.walls,'| piezas',r.n,'| fallas',r.skipped,'|',Date.now()-t,'ms |',(process.memoryUsage().rss/1e6|0)+' MB | origen',JSON.stringify(r.org),'movido',r.moved);org=org||r.org;
for(const[i,l]of r.levels.entries()){if(!l.key){l.key='p'+k+'_'+i;floors.push({id:l.key,name:l.name,elev:l.elev})}if(l.box)box=box?[Math.min(box[0],l.box[0]),Math.min(box[1],l.box[1]),Math.max(box[2],l.box[2]),Math.max(box[3],l.box[3])]:l.box;
 const B=Plano.Base(JSON.parse(l.json)),M=Plano.Modelo(B,{},null),rm=M.rooms();fs.writeFileSync(out+'/'+l.key+(k?'.r'+k:'')+'.json',l.json);
 console.log('  ',l.key,l.name,'elev',l.elev,'h',l.h,'n',l.n,JSON.stringify(l.cnt),'editables',l.walls,'espacios',l.rooms,'cerrados',rm.length,'| redes',JSON.stringify(l.nets),l.len.toFixed(0)+' m |',(l.json.length/1e6).toFixed(2)+' MB | puertas con muro',B.els.filter(e=>e.c==='puerta'&&e.h).length+'/'+B.els.filter(e=>e.c==='puerta').length)}}
process.exit(0)})().catch(e=>{console.log('FALLO',e);process.exit(1)});

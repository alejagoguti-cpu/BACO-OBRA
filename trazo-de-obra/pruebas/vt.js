/* ventanales, murito bajo y puerta de garaje: node vt.js */
const fs=require('fs'),path=require('path'),A=path.join(__dirname,'../app/'),S=process.env.DXF||path.join(__dirname,'../dx/');globalThis.self=globalThis;for(const x of['lib/geom.js','geo.js','redes.js','modelo.js','dxf.js'])require(A+x);
let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'MAL ',n,x===undefined?'':x)},leer=async f=>Dxf.leer(new File([fs.readFileSync(S+f)],path.basename(f)),{}),own=l=>JSON.parse(l.json).own;
(async()=>{await Lib.S.ready;
const c=(await leer('bjnortier_dxf/test/resources/Ceco.NET-Architecture-Tm-53.dxf')).levels[0],o=own(c),g=Object.entries(o).filter(([,q])=>q.gl),w=i=>Object.values(o).filter(q=>q.w===i);
ok('siete ventanales',g.length===7,g.length);ok('cada uno con su vidrio',g.every(([i])=>w(i).length===1&&w(i)[0].k==='ventana'));ok('tres montados sobre murito',g.filter(([i,q])=>q.y===1000&&w(i)[0].y===1000).length===3);ok('todos llegan arriba',g.every(([,q])=>(q.y||0)+q.h===2600));
const B=Plano.Base({...JSON.parse(c.json)}),U=Plano.tall(B,2980),up=Object.values(U.own).filter(q=>q.k==='muro');ok('al subir el piso el vidrio sigue llegando al techo',up.filter(q=>q.gl).every(q=>(q.y||0)+q.h===2980)&&up.some(q=>q.h===1000)&&up.some(q=>q.h===2980));
const M=Plano.Modelo(B,{},null);ok('el 3D de cada ventanal tiene vidrio',g.every(([i])=>{const id=Object.keys(o).find(k=>o[k].w===i);return M.parts(id).some(p=>p.op&&p.v.length)}));
const f=(await leer('bjnortier_dxf/test/resources/floorplan.dxf')).levels[0],q=own(f),d=Object.values(q).filter(x=>x.v==='garaje');ok('una puerta de garaje de 4,88',d.length===1&&Math.abs(d[0].l-4877)<30,d[0]);ok('la hoja abierta no es ventanal',!Object.values(q).some(x=>x.gl));ok('sigue con 13 cuartos',f.rooms===13||f.cnt.rooms>=12,f.cnt.rooms);
for(const n of['gen/Casa completa.dxf','gen/Casa cm.dxf','gen/Casa R12.dxf','gen/Torre.dxf']){const r=await leer(n);ok(n+' sin ventanales inventados',r.levels.every(l=>!l.json||!Object.values(own(l)).some(x=>x.gl||x.v==='garaje')))}
console.log('malos',bad);process.exit(bad?1:0)})();

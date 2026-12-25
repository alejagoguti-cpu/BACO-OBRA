/* prueba de redes en Node */
global.self=global;const fs=require('fs');global.Geo=require('../app/geo.js');global.Redes=require('../app/redes.js');require('../app/lib/geom.js');const P=require('../app/modelo.js');
const J=f=>P.Base(JSON.parse(fs.readFileSync('data/'+f+'.json')));let bad=0;const ok=(c,m)=>{console.log((c?'bien ':'MAL  ')+m);if(!c)bad++};
const lib=J('lib'),h2=J('h2'),r2=J('r2'),U=P.union([h2,r2]);ok(U.els.length===h2.els.length&&U.nets&&U.nets.by.size>1500,'unión: '+U.els.length+' piezas y '+U.nets.by.size+' tubos');
const M=P.Modelo(U,{},lib);let c=Redes.count(M);console.log(JSON.stringify(Object.fromEntries(Object.entries(c).map(([k,v])=>[k,{m:+v.t.toFixed(1),p:v.p}]))).slice(0,900));
ok(M.item('~af.3').c==='tubo','tubo del modelo se puede elegir');const L0=Redes.long(M.tube('~af.3'));
M.apply(M.remove(['~af.3']));ok(M.item('~af.3')===null&&Math.abs(Redes.count(M).af.t-(c.af.t-L0/1000))<1e-6,'borrar un tubo del modelo');M.apply({'~af.3':undefined});ok(Math.abs(Redes.count(M).af.t-c.af.t)<1e-9,'volver a dejarlo');
const mv=M.moveBy(['~af.3'],100,-50),t0=M.tube('~af.3');M.apply(mv);const t1=M.tube('~af.3');ok(t1.p[0][0]===t0.p[0][0]+100&&t1.p[0][1]===t0.p[0][1]-50&&t1.y[0]===t0.y[0],'moverlo conserva altura y diámetro');M.apply({'~af.3':undefined});
/* dibujo propio: tubo por el techo hasta una toma */
const N=P.Modelo(null,{},lib);N.apply({a:{k:'punto',r:'aparatos',t:'toma',p:[0,0],g:0,y:300},t:{k:'tubo',r:'conduit',p:[[3000,2000],[0,2000],[0,0]],d:21.3,y:2500}});c=Redes.count(N);ok(Math.abs(c.ele.t-(3+2+2.2))<.001,'tubo + bajada hasta la toma: '+c.ele.t.toFixed(2)+' m (esperado 7,20)');ok(c.ele.m['1/2"']>7&&c.ele.p.Tomas===1,'diámetro comercial y conteo');
let m=N.parts('t')[0];const y=m.v.filter((_,i)=>i%3===1);ok(Math.min(...y)<320&&Math.max(...y)>2480,'el 3D baja hasta la toma');N.apply(N.moveJoint('a',0,[500,0]));ok(N.els.t.p[2][0]===500,'al mover la toma, el tubo la sigue');ok(N.shape('a').line.length&&N.shape('a').bb[2]>500,'símbolo en planta');
N.apply({s:{k:'tubo',r:'san',p:[[0,0],[5000,0]],d:82.6,y:-150,s:2}});ok(Redes.heights(N.els.s)[1]===-250,'pendiente del 2%');for(const t in Redes.PT){const o={k:'punto',r:Redes.PT[t].r||'af',t,p:[0,0],g:.5,y:Redes.PT[t].y||0};const g=Redes.meshPoint(o,2500),s=Redes.planPoint(o);if(!g.t.length||g.v.some(x=>!isFinite(x))||!s.line.length)ok(false,'punto '+t)}
/* dos archivos con los mismos ID */const D=P.union([h2,h2]);ok(D.by.size===h2.els.length*2,'ID repetidos entre archivos no se pisan');const e=D.els.find(e=>e.i.startsWith('v1:')&&e.ref);ok(!e||D.by.has(e.ref[0])&&D.mesh(e).t.length>0,'referencias del segundo archivo');
console.log(bad?bad+' fallas':'todo bien');

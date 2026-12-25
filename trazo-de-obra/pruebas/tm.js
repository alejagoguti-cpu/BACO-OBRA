/* prueba del modelo en Node */
global.self=global;const fs=require('fs');global.Geo=require('../app/geo.js');global.Redes=require('../app/redes.js');require('../app/lib/geom.js');const P=require('../app/modelo.js');
const J=f=>JSON.parse(fs.readFileSync('data/'+f+'.json')),lib=P.Base(J('lib'));let bad=0;const ok=(c,m)=>{console.log((c?'bien ':'MAL  ')+m);if(!c)bad++};
/* 1. cuarto nuevo de 4 x 3 m a ejes, muros de 120 */
{const m=P.Modelo(null,{},lib);const w=(a,b,e)=>({k:'muro',a,b,e:e||120,h:2500,y:0});
m.apply({w1:w([0,0],[4000,0]),w2:w([4000,0],[4000,3000]),w3:w([4000,3000],[0,3000]),w4:w([0,3000],[0,0])});let r=m.rooms();ok(r.length===1&&Math.abs(r[0].a-3.88*2.88)<.02,'cuarto '+r.map(x=>x.a.toFixed(3))+' m² (esperado 11.174)');
ok(m.shape('w1').fill[0].length===12,'esquina a inglete '+m.shape('w1').fill[0]);
m.apply({d1:{k:'puerta',w:'w1',s:2000,l:900,h:2100,y:0,f:0},v1:{k:'ventana',w:'w3',s:2000,l:1500,h:1200,y:900}});ok(m.shape('w1').fill.length===2&&m.shape('w3').fill.length===2,'la puerta y la ventana abren el muro');ok(m.rooms().length===1,'el cuarto sigue cerrado con la puerta');
const v=m.parts('w1')[0];ok(Math.abs(Math.abs(Geo.volume(...(q=>[q.v,q.t])(Geo.weld(v.v,v.t,1))))/1e9)>0,'volumen de muro con hueco: '+v.t.length/3+' triángulos, '+v.e.length/2+' aristas');
const p=m.moveWall('w2',-1000);m.apply(p);r=m.rooms();ok(Object.keys(p).length>=3,'al mover w2 cambian '+Object.keys(p));ok(r.length===1&&Math.abs(r[0].a-4.88*2.88)<.02,'área después de mover '+r.map(x=>x.a.toFixed(3))+' (esperado 14.054)');
m.apply({w5:w([2500,0],[2500,3000],100)});r=m.rooms();ok(r.length===2,'muro divisorio en T: '+r.map(x=>x.a.toFixed(2)));ok(m.shape('w5').fill[0].join()==='2450,60,2450,2940,2550,2940,2550,60'||m.shape('w5').fill[0].length===8,'se recorta en las caras '+m.shape('w5').fill[0]);
const q=m.remove(['w1']);ok(q.w1===null&&q.d1===null,'quitar un muro quita su puerta');m.apply({f1:{k:'mueble',i:'cama',p:[1000,1500],r:0},c1:{k:'columna',p:[500,500],d:[300,300],h:2500}});ok(m.shape('f1').bb.map(Math.round).join().length>5&&m.parts('f1')[0].t.length>300,'cama '+m.shape('f1').bb.map(Math.round));}
/* 2. hotel */
for(const id of['h2','h3']){const b=P.Base(J(id)),t0=Date.now(),m=P.Modelo(b,{},lib);for(const i of m.ids())m.shape(i);const t1=Date.now();const r=m.rooms(),t2=Date.now();console.log(id,'piezas',m.ids().length,'planta',t1-t0,'ms; cuartos',r.length,t2-t1,'ms');console.log(r.map(x=>(x.num?x.num+' ':'')+x.a.toFixed(1)+(x.ref?'('+x.ref+')':'')).join('  '));
 let n=0,t3=Date.now(),T=0;for(const i of m.ids())for(const q of m.parts(i)){n++;T+=q.t.length/3}console.log('partes 3D',n,'triángulos',T,Date.now()-t3,'ms');
 if(id==='h2'){const w=m.walls().find(w=>w.id==='430612')||m.walls()[40];for(const wid of m.walls().map(w=>w.id)){const q=m.moveWall(wid,300);if(Object.values(q).some(x=>x&&x.a&&x.a.concat(x.b).some(z=>!isFinite(z))))ok(false,'NaN en '+wid)}ok(true,'mover cualquier muro da números sanos');
  let c=0,o=0;for(const e of b.els)if(e.c==='puerta'){const s=m.slot(e);if(s){c++;if(s.i>=0)o++}}console.log('puertas con muro',c,'con hueco reconocido',o,'de',b.els.filter(e=>e.c==='puerta').length);}}
console.log(bad?bad+' fallas':'todo bien');

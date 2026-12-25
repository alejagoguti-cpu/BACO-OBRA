/* recorrido completo en computador, midiendo resultados */
const {chromium}=require('playwright'),serve=require('./serve.js');
(async()=>{const s=await serve(),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:1440,height:900}});p.setDefaultTimeout(6000);const err=[];let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'MAL ',n,x===undefined?'':x)};
p.on('pageerror',e=>err.push(e.message+' '+(e.stack||'').split('\n').slice(1,3).join('|')));p.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))err.push(m.text().slice(0,300))});
await p.addInitScript(()=>{try{localStorage.setItem('proyecto','hotel')}catch(e){}});await p.goto(`http://127.0.0.1:${s.port}/#planos`);await p.waitForFunction(()=>window.Planos);await p.click('#plNew');await p.fill('#npN','Prueba');await p.click('#npB');await p.waitForFunction(()=>Planos.E&&Planos.E.by&&Planos.V3&&Planos.V3.ok);await p.waitForTimeout(200);
const st=()=>p.evaluate(()=>({els:JSON.parse(JSON.stringify(Planos.E.M.els)),rooms:Planos.E.M.rooms().map(r=>+r.a.toFixed(3)),tool:Planos.E.tool,sel:Planos.E.sel.slice(),undo:Planos.E.undo.length}));
const S=(x,y)=>p.evaluate(([x,y])=>{const v=Planos.E.v,b=document.getElementById('ov').getBoundingClientRect();return[(x-v.x)*v.k+b.left,(y-v.y)*v.k+b.top]},[x,y]);
const click=async(x,y)=>{const q=await S(x,y);await p.mouse.move(q[0]-3,q[1]-2);await p.mouse.move(q[0],q[1]);await p.mouse.click(q[0],q[1])};
/* cuarto con medidas escritas: 4,00 x 3,00 por dentro */
await click(0,0);let q=await S(1500,1200);await p.mouse.move(q[0],q[1],{steps:3});await p.keyboard.type('4');await p.keyboard.press('Enter');await p.keyboard.press('Control+a');await p.keyboard.type('3,00');await p.keyboard.press('Enter');await p.waitForTimeout(200);
let r=await st();ok('cuarto escrito 4 x 3 = 12 m2',r.rooms.length===1&&Math.abs(r.rooms[0]-12)<.02,r.rooms);ok('vuelve a Mover',r.tool==='mover');
const c=Object.values(r.els)[0].a,W=4120,Hh=3120;console.log('origen',c);
await p.click('#zF');await p.waitForTimeout(100);
/* puerta en el muro de abajo */
await p.click('[data-t=puerta]');await click(c[0]+1200,c[1]+Hh);await p.waitForTimeout(150);r=await st();const d=Object.values(r.els).find(e=>e.k==='puerta');ok('puerta puesta en un muro',!!d,JSON.stringify(d));ok('el cuarto sigue cerrado',r.rooms.length===1,r.rooms);ok('queda elegida',r.sel.length===1);
await p.screenshot({path:'e3a.png'});
/* ancho de la puerta */
await p.fill('#gL','0,80');await p.press('#gL','Enter');await p.waitForTimeout(100);r=await st();ok('ancho 0,80',Object.values(r.els).find(e=>e.k==='puerta').l===800);
await p.click('#gB');r=await st();const f1=Object.values(r.els).find(e=>e.k==='puerta').f;ok('cambia de lado',f1!==d.f,f1);
/* ventana arriba */
await p.click('[data-t=ventana]');await click(c[0]+2060,c[1]);r=await st();const v=Object.values(r.els).find(e=>e.k==='ventana');ok('ventana centrada en el muro',v&&v.s===2060,JSON.stringify(v));
/* no deja poner otra encima */
await p.click('[data-t=ventana]');await click(c[0]+2060,c[1]);r=await st();const nv=Object.values(r.els).filter(e=>e.k==='ventana');ok('segunda ventana no queda encima',nv.length===1||Math.abs(nv[0].s-nv[1].s)>=(nv[0].l+nv[1].l)/2-5,nv.length);await p.keyboard.press('Escape');
/* muro que divide */
await p.click('[data-t=muro]');await click(c[0]+2600,c[1]);q=await S(c[0]+2600,c[1]+Hh);await p.mouse.move(q[0],q[1]-60,{steps:4});await p.mouse.move(q[0]+2,q[1]);await p.mouse.click(q[0]+2,q[1]);await p.waitForTimeout(150);r=await st();ok('el muro divide en dos cuartos',r.rooms.length===2,r.rooms);ok('suma de áreas',Math.abs(r.rooms.reduce((a,b)=>a+b,0)-(12-.12*3))<.05,r.rooms.reduce((a,b)=>a+b,0));await p.keyboard.press('Escape');await p.keyboard.press('Escape');
/* mover ese muro 40 cm */
await click(c[0]+2600,c[1]+1900);r=await st();ok('elige el muro',r.sel.length===1&&r.els[r.sel[0]].k==='muro',r.sel);const w0=r.els[r.sel[0]];q=await S(c[0]+2600,c[1]+1900);let q2=await S(c[0]+3000,c[1]+1900);await p.mouse.move(q[0],q[1]);await p.mouse.down();await p.mouse.move((q[0]+q2[0])/2,q[1],{steps:4});await p.screenshot({path:'e3b.png'});await p.mouse.move(q2[0],q2[1],{steps:4});await p.mouse.up();await p.waitForTimeout(150);r=await st();const w1=r.els[r.sel[0]];ok('muro movido 40 cm',Math.abs(w1.a[0]-w0.a[0]-400)<=20&&w1.a[1]===w0.a[1],[w0.a,w1.a]);ok('siguen dos cuartos',r.rooms.length===2,r.rooms);
/* deshacer y rehacer */
await p.keyboard.press('Control+z');r=await st();ok('deshacer',Object.values(r.els).some(e=>e&&e.k==='muro'&&e.a[0]===w0.a[0]&&e.b[0]===w0.b[0]));await p.keyboard.press('Control+Shift+z');r=await st();ok('rehacer',Object.values(r.els).some(e=>e&&e.k==='muro'&&e.a[0]===w1.a[0]&&e.b[0]===w1.b[0]));
/* cama contra el muro izquierdo */
await p.click('[data-t=mueble]');await p.waitForTimeout(150);await p.screenshot({path:'e3c.png'});await p.click('[data-i=cama]');await click(c[0]+1150,c[1]+1500);await p.waitForTimeout(200);r=await st();const m=Object.values(r.els).find(e=>e.k==='mueble');ok('cama puesta',!!m,JSON.stringify(m));
await p.screenshot({path:'e3d.png'});
/* girar, duplicar, borrar */
await p.click('#pR');r=await st();ok('gira 90',Math.abs(Math.abs(Object.values(r.els).find(e=>e.k==='mueble').r-m.r)-Math.PI/2)<.01);await p.keyboard.press('Control+z');
await p.click('[data-t=medida]');await click(c[0]+60,c[1]+60);await click(c[0]+60,c[1]+Hh-60);r=await st();const md=Object.values(r.els).find(e=>e.k==='medida');ok('medida interior 3,00',md&&Math.abs(Math.hypot(md.a[0]-md.b[0],md.a[1]-md.b[1])-3000)<=10,md&&Math.hypot(md.a[0]-md.b[0],md.a[1]-md.b[1]));
await p.click('[data-t=texto]');await click(c[0]+3500,c[1]+2500);await p.waitForTimeout(100);await p.keyboard.type('Baño');await p.keyboard.press('Enter');r=await st();ok('texto',Object.values(r.els).some(e=>e.k==='texto'&&e.t==='Baño'));
await p.keyboard.press('Escape');await click(c[0]+3700,c[1]+800);await p.waitForTimeout(80);if(await p.$('#rN')){await p.fill('#rN','Cocina');await p.press('#rN','Enter')}r=await st();ok('nombre de cuarto',Object.values(r.els).some(e=>e&&e.k==='cuarto'&&e.n==='Cocina'));
await p.keyboard.press('Escape');await p.click('[data-t=capas]');await p.waitForTimeout(100);await p.screenshot({path:'e3e.png'});await p.keyboard.press('Escape');await p.click('#ed3');await p.waitForTimeout(500);await p.screenshot({path:'e3f.png'});await p.click('#edP2');
console.log('errores',err.slice(0,8),'malos',bad);await b.close();s.close()})().catch(e=>{console.log('FALLO',e.message);process.exit(1)});

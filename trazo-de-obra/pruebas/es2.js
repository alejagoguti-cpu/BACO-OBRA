/* dibujar redes en un cuarto nuevo, en computador */
const {chromium}=require('playwright'),serve=require('./serve.js');
(async()=>{const s=await serve(),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:1440,height:900}});p.setDefaultTimeout(6000);const err=[];let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'MAL ',n,x===undefined?'':JSON.stringify(x).slice(0,300))};
p.on('pageerror',e=>err.push(e.message+' '+(e.stack||'').split('\n').slice(1,3).join('|')));p.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))err.push(m.text().slice(0,300))});
await p.addInitScript(()=>{try{localStorage.setItem('proyecto','hotel')}catch(e){}});await p.goto(`http://127.0.0.1:${s.port}/#planos`);await p.waitForFunction(()=>window.Planos);await p.click('#plNew');await p.fill('#npN','Prueba redes');await p.click('#npB');await p.waitForFunction(()=>Planos.E&&Planos.E.by&&Planos.V3&&Planos.V3.ok);await p.waitForTimeout(200);
/* dos cuartos con puerta, directo al modelo */
await p.evaluate(()=>{Planos.tool('mover');const w=(a,b)=>({k:'muro',a,b,e:120,h:2500,y:0});Planos.edit({w1:w([0,0],[6000,0]),w2:w([6000,0],[6000,4000]),w3:w([6000,4000],[0,4000]),w4:w([0,4000],[0,0]),w5:w([3600,0],[3600,4000]),d1:{k:'puerta',w:'w5',s:3200,l:800,h:2100,y:0,f:0}});Planos.fit()});await p.waitForTimeout(150);
const st=()=>p.evaluate(()=>({els:JSON.parse(JSON.stringify(Planos.E.M.els)),tool:Planos.E.tool,sel:Planos.E.sel.slice(),undo:Planos.E.undo.length}));
const S=(x,y)=>p.evaluate(([x,y])=>{const v=Planos.E.v,b=document.getElementById('ov').getBoundingClientRect();return[(x-v.x)*v.k+b.left,(y-v.y)*v.k+b.top]},[x,y]);
const mv=async(x,y)=>{const q=await S(x,y);await p.mouse.move(q[0]-3,q[1]-2);await p.mouse.move(q[0],q[1]);return q},click=async(x,y)=>{const q=await mv(x,y);await p.mouse.click(q[0],q[1])};
const pts=r=>Object.entries(r.els).filter(([,e])=>e&&e.k==='punto').map(([i,e])=>({i,...e})),tb=r=>Object.entries(r.els).filter(([,e])=>e&&e.k==='tubo').map(([i,e])=>({i,...e}));
await p.click('[data-e=ele]');await p.waitForTimeout(150);let r;
/* tres tomas seguidas sin volver a tocar el botón */
await p.click('[data-t="p:toma"]');await mv(1000,3850);await p.waitForTimeout(80);await p.screenshot({path:'s2a.png'});await click(1000,3850);await click(2600,3850);await click(150,2000);r=await st();let t=pts(r);ok('tres tomas seguidas',t.length===3&&r.tool==='p:toma',t.map(x=>x.p));ok('pegadas a la cara del muro',t[0].p[1]===3940&&t[2].p[0]===60,t.map(x=>[x.p,x.g]));ok('altura de toma 30 cm',t.every(x=>x.y===300));
await p.click('[data-t="p:luz"]');await click(1820,2040);r=await st();const luz=pts(r).find(x=>x.t==='luz');ok('la luz se centra en el cuarto',luz&&luz.p[0]===1800&&luz.p[1]===2000,luz&&luz.p);await click(4830,1980);r=await st();
await p.click('[data-t="p:interruptor"]');await click(3500,2500);r=await st();const sw=pts(r).find(x=>x.t==='interruptor');ok('interruptor en el muro',sw&&sw.p[0]===3540,sw&&[sw.p,sw.y]);
/* tubo de la luz a la toma con una esquina */
await p.click('[data-t=tubo]');await click(1800,2000);await click(1000,2000);await mv(1000,3000);await p.waitForTimeout(80);await p.screenshot({path:'s2b.png'});await click(1000,3930);await p.waitForTimeout(120);r=await st();let T=tb(r)[0];ok('tubo con tres puntos, conectado',T&&T.p.length===3&&T.p[2][0]===1000&&T.p[2][1]===3940,T&&T.p);ok('sigue listo para otro tubo',r.tool==='tubo');
/* medida escrita */
await click(1800,2000);await mv(3000,2000);await p.keyboard.type('1,5');await p.keyboard.press('Enter');await p.waitForTimeout(100);r=await st();T=tb(r)[1];ok('largo escrito 1,50 m',T&&Math.hypot(T.p[1][0]-T.p[0][0],T.p[1][1]-T.p[0][1])===1500,T&&T.p);await p.keyboard.press('Escape');
/* diámetro desde la barra */
await p.selectOption('#hiD',{index:1});await click(4800,2000);await click(4800,1000);await click(3600+1200,1000);await p.keyboard.press('Escape');await p.keyboard.press('Escape');r=await st();T=tb(r)[2];ok('diámetro 3/4"',T&&T.d===26.7,T&&[T.p,T.d]);
/* mover una toma: el tubo la sigue */
await p.waitForTimeout(100);await click(1000,3850);r=await st();ok('elige la toma',r.sel.length===1&&r.els[r.sel[0]].t==='toma',r.sel);await p.screenshot({path:'s2c.png'});let a=await S(1000,3850),z=await S(1500,3850);await p.mouse.move(a[0],a[1]);await p.mouse.down();await p.mouse.move((a[0]+z[0])/2,a[1],{steps:4});await p.mouse.move(z[0],z[1],{steps:4});await p.mouse.up();await p.waitForTimeout(150);r=await st();const m=r.els[r.sel[0]],T0=tb(r)[0];ok('la toma se movió y el tubo la siguió',m.p[0]===1500&&T0.p[2][0]===1500,[m.p,T0.p]);
/* conectar desde el panel */
await p.click('#qC');await p.waitForTimeout(80);r=await st();ok('conectar arranca el tubo en el aparato',r.tool==='tubo');await click(2600,3930);r=await st();ok('conecta con la otra toma',tb(r).length===4&&tb(r)[3].p[1][0]===2600,tb(r)[3]&&tb(r)[3].p);await p.keyboard.press('Escape');await p.keyboard.press('Escape');await p.waitForTimeout(100);await p.screenshot({path:'s2d.png'});
const q=await p.evaluate(()=>Redes.count(Planos.E.M).ele);ok('cantidades',q.p.Tomas===3&&q.p.Luces===2&&q.t>10,q);
await p.click('#ed3');await p.waitForTimeout(700);await p.screenshot({path:'s2e.png'});await p.click('#edP2');
/* sanitaria con pendiente */
await p.click('[data-e=san]');await p.click('[data-t="p:sifon"]');await click(5200,3000);await p.click('[data-t="p:bajante"]');await click(5800,300);await p.click('[data-t=tubo]');await click(5200,3000);await click(5200,300);await click(5800,300);await p.waitForTimeout(120);r=await st();T=tb(r).find(t=>t.r==='san');ok('desagüe con pendiente del 2%',T&&T.s===2&&T.p.length===3,T);await p.keyboard.press('Escape');await p.keyboard.press('Escape');await click(5200,1600);await p.waitForTimeout(80);await p.screenshot({path:'s2f.png'});
/* arquitectura: las redes no estorban */
await p.click('[data-e=arq]');await p.waitForTimeout(150);await click(1000,3000);r=await st();ok('en arquitectura no se elige un tubo',!r.sel.some(i=>r.els[i].k==='tubo'),r.sel);await p.screenshot({path:'s2g.png'});
await p.keyboard.press('Control+z');await p.keyboard.press('Control+z');console.log('errores',err.slice(0,8),'malos',bad);await b.close();s.close()})().catch(e=>{console.log('FALLO',e.message);process.exit(1)});

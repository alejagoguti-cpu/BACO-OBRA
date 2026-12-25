/* proyecto nuevo completo: node pr.js [cel] archivo1.ifc archivo2.ifc … */
const {chromium,devices}=require('playwright'),serve=require('./serve.js'),path=require('path');
const cel=process.argv[2]==='cel',files=process.argv.slice(cel?3:2).map(f=>path.resolve(f)),T=cel?'pc':'pr';
(async()=>{const s=await serve(),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),c=await b.newContext(cel?devices['iPhone 13']:{viewport:{width:1360,height:860}}),p=await c.newPage();p.setDefaultTimeout(8000);const err=[];p.on('pageerror',e=>err.push(e.message+' '+(e.stack||'').split('\n').slice(1,3).join('|')));p.on('console',m=>{if(m.type()==='error')err.push('consola: '+m.text().slice(0,300))});
let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'MAL ',n,x===undefined?'':x)};const shot=n=>p.screenshot({path:T+n+'.png'}),txt=q=>p.locator(q).innerText();
await p.goto(`http://127.0.0.1:${s.port}/`);await p.waitForFunction(()=>window.Planos&&window.Importar);await p.waitForTimeout(500);await shot('1');
ok('lista con el hotel y el ejemplo',(await p.locator('#prL .card').count())===2,(await txt('#prL')).replace(/\s+/g,' '));ok('sin menú en la lista',await p.locator('#nav').isHidden());
await p.click('#prN');await p.waitForTimeout(250);await p.setInputFiles('#nwF',files);await p.waitForTimeout(150);await shot('2');console.log('nombre propuesto:',await p.inputValue('#nwN'));await p.fill('#nwN','Casa Duplex');
const t0=Date.now();await p.click('#nwB');await p.waitForTimeout(700);await shot('3');
await p.waitForFunction(()=>document.querySelector('#imV,#dImp .err')||!document.querySelector('#dImp').open,null,{timeout:110000,polling:200});console.log('segundos',((Date.now()-t0)/1e3).toFixed(1));await p.waitForTimeout(300);await shot('4');console.log((await txt('#dImp')).replace(/\n+/g,' | '));
if(await p.locator('#imV').count()){await p.click('#imV');await p.waitForTimeout(500);await shot('5');console.log((await txt('#planos')).replace(/\n+/g,' | ').slice(0,700));
 const chips=await p.locator('#plE button').count();for(let i=1;i<chips;i++){await p.locator('#plE button').nth(i).click();await p.waitForTimeout(900);await shot('6-'+i)}
 if(chips)await p.locator('#plE button').first().click();await p.waitForTimeout(200);
 await p.evaluate(()=>{location.hash='resumen'});await p.waitForTimeout(900);await shot('7');ok('portada',await p.locator('#cov').isVisible());
 await p.click('#cov');await p.waitForFunction(()=>Planos.V3&&Planos.V3.ok&&Planos.V3.B&&document.querySelector('#ed.big'),null,{timeout:20000});await p.waitForTimeout(1500);await shot('8');
 await p.evaluate(()=>{location.hash='planos'});await p.waitForTimeout(300);await p.locator('#plM .card').nth(cel?1:1).click();await p.waitForFunction(()=>Planos.E&&Planos.E.by&&Planos.V3&&Planos.V3.B,null,{timeout:20000});await p.waitForTimeout(1000);await shot('9');
 await p.evaluate(()=>{location.hash='proyectos'});await p.waitForTimeout(500);await shot('A');ok('lista con el proyecto nuevo primero',/^Casa Duplex/.test(await txt('#prL')),(await txt('#prL')).replace(/\s+/g,' '))}
const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);ok('sin desborde lateral',o<=0,o);
console.log('errores',err.slice(0,8),'malos',bad);await b.close();s.close()})().catch(e=>{console.log('FALLO',e.message);process.exit(1)});

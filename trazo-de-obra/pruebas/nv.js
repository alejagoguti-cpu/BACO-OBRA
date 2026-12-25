/* versión nueva del mismo archivo sobre un piso ya editado: node nv.js [cel] */
const {chromium,devices}=require('playwright'),serve=require('./serve.js'),mock=require('./mock.js');const cel=process.argv[2]==='cel',D='/tmp/claude-0/s/563281953466/scratchpad/',V1=D+'dx/gen/Planta 1.dxf',V2=D+'plan/nvd/out/Planta 1 v2.dxf';
(async()=>{const s=await serve(),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),c=await b.newContext(cel?devices['iPhone 13']:{viewport:{width:1360,height:860}}),{DB,log}=await mock(c),p=await c.newPage();p.setDefaultTimeout(9000);const err=[];p.on('pageerror',e=>err.push(e.message+' '+(e.stack||'').split('\n').slice(1,3).join('|')));p.on('console',m=>{if(m.type()==='error')err.push('consola: '+m.text().slice(0,300))});
let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'MAL ',n,x===undefined?'':JSON.stringify(x))},docs=()=>[...DB].filter(([q,d])=>/\/planos\//.test(q)&&!d.deleted).map(([q,d])=>({id:q.split('/').pop(),q,...d})),fin=()=>p.waitForSelector('#imV,#dImp .err,#dImp [data-u]',{timeout:60000}),ed=()=>p.waitForFunction(()=>Planos.E&&Planos.E.by&&Planos.E.M,null,{timeout:20000});
await p.goto(`http://127.0.0.1:${s.port}/`);await p.waitForFunction(()=>window.Planos&&window.Importar&&known);
await p.evaluate(()=>askNew());await p.setInputFiles('#nwF',V1);await p.fill('#nwN','Casa');await p.click('#nwB');await fin();await p.click('#imV');let d=docs();ok('un piso',d.length===1,d.map(x=>x.name));
const id=d[0].id;await p.evaluate(id=>{location.hash='plano/'+id},id);await ed().catch(()=>0);
const pre=await p.evaluate(async id=>{const M=await Planos.modelOf(id),W=M.walls().map(w=>w.id),host=i=>M.hosted(i).slice();return{W,h:Object.fromEntries(W.map(w=>[w,host(w)])),n:M.ids().length}},id);console.log(JSON.stringify(pre));
/* cambios de la persona: mueve un muro que va a desaparecer, le cuelga una puerta a otro que también, borra una ventana, pone una toma y su propio muro */
const els=await p.evaluate(async id=>{const M=await Planos.modelOf(id),d={...box(PID).planos[id]},e={...(d.els||{})},w=M.wall('m9F.2')||M.wall('m9F'),q=M.wall('m9F.3');
 const mv=M.conv('m9F');e['m9F']=JSON.stringify({...mv,a:[mv.a[0]+300,mv.a[1]],b:[mv.b[0]+300,mv.b[1]]});
 e['zp1']=JSON.stringify({k:'puerta',w:'m9F.2',s:2000,l:800,h:2100,y:0});e['zv1']=JSON.stringify({k:'ventana',w:'m9F.3',s:900,l:700,h:900,y:1100});
 const dr=M.hosted('m9F.3')[0];if(dr)e[dr]=JSON.stringify({...M.els[dr],l:900});
 const wi=M.hosted('mA1')[0];if(wi)e[wi]=JSON.stringify({x:1});
 e['zt1']=JSON.stringify({k:'punto',r:'aparatos',t:'toma',p:[1500,-3000],y:300,g:0});e['zm1']=JSON.stringify({k:'muro',a:[-3000,-1000],b:[-3000,1000],e:100,h:2600,y:0});
 await put('planos',id,{...d,els:e});return{dr,wi,keys:Object.keys(e)}},id);console.log(JSON.stringify(els));await p.waitForTimeout(400);
const vis=()=>p.evaluate(async id=>{const M=await Planos.modelOf(id),o={};for(const k of Object.keys(M.els))o[k]=!!M.item(k)&&(!M.shape||!!M.shape(k));return{o,n:M.ids().length,rooms:M.rooms().filter(r=>r.a>1.5).length,walls:M.walls().length}},id);
const a=await vis();console.log('antes  ',JSON.stringify(a));
await p.evaluate(()=>{location.hash='planos'});await p.waitForTimeout(500);await p.setInputFiles('#plF',V2);await fin();const t=(await p.locator('#dImp').innerText()).replace(/\n+/g,' | ');console.log(t);await p.screenshot({path:'nv1'+(cel?'c':'')+'.png'});await p.click('#imV');d=docs();
ok('sigue siendo un solo piso',d.length===1&&d[0].id===id,d.map(x=>[x.name,x.id===id]));ok('conserva los cambios',els.keys.every(k=>d[0].els[k]),Object.keys(d[0].els));
const z=await vis();console.log('después',JSON.stringify(z));
await p.evaluate(id=>{location.hash='plano/'+id},id);await p.waitForTimeout(300);await ed().catch(e=>console.log('editor',e.message.slice(0,200)));await p.waitForTimeout(1500);await p.screenshot({path:'nv2'+(cel?'c':'')+'.png'});
const E=await p.evaluate(()=>({n:Planos.E.M.ids().length,v:Planos.V3&&Planos.V3.ok}));console.log(JSON.stringify(E));
await p.evaluate(()=>{location.hash='planos'});await p.waitForTimeout(500);const q=await p.$('#qzG');if(q){await q.click();await p.waitForSelector('#qzX');console.log('cantidades',(await p.locator('#qz').innerText()).replace(/\n+/g,' | ').slice(0,700))}
ok('reglas de la base',!log.bad.length,log.bad.slice(0,4));console.log('errores',err.slice(0,8),'malos',bad);await b.close();s.close();process.exit(bad||err.length?1:0)})().catch(e=>{console.log('FALLO',e.message.slice(0,900));process.exit(1)});

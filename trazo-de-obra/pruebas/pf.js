/* fluidez en el Piso 2: mover un muro y mover la vista */
const {chromium}=require('playwright'),serve=require('./serve.js');
(async()=>{const s=await serve(),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:1440,height:900}});p.setDefaultTimeout(6000);const err=[];p.on('pageerror',e=>err.push(e.message));
await p.addInitScript(()=>{try{localStorage.setItem('proyecto','hotel')}catch(e){}});await p.goto(`http://127.0.0.1:${s.port}/#plano/h2`);await p.waitForFunction(()=>window.Planos&&Planos.E&&Planos.E.by&&Planos.V3&&Planos.V3.ok&&Planos.V3.B,null,{timeout:40000});await p.waitForTimeout(500);
const r=await p.evaluate(()=>{const E=Planos.E,M=E.M,o={},T=(n,f,k=5)=>{let t=performance.now();for(let i=0;i<k;i++)f(i);o[n]=+((performance.now()-t)/k).toFixed(1)};const w=M.walls().filter(w=>M.shape(w.id)&&!M.shape(w.id).low).sort((a,b)=>Math.hypot(b.a[0]-b.b[0],b.a[1]-b.b[1])-Math.hypot(a.a[0]-a.b[0],a.a[1]-a.b[1]))[12];o.muro=w.id;
 T('calcular mover muro',i=>M.moveWall(w.id,50*(i+1)));let ch;T('aplicar',i=>{ch=M.apply(M.moveWall(w.id,50*(i%2?1:-1)))});o.cambian=ch.size;T('3D de lo que cambia',()=>Planos.V3.update(ch,true));T('formas',()=>Planos.shapes(M));T('cuartos',()=>{M.apply({});M.rooms()});
 const c=document.getElementById('cv').getContext('2d');T('pintar todo',()=>{Planos.paint(c,E.v,{M,by:E.by,rooms:M.rooms(),lay:{}});c.getImageData(0,0,1,1)});T('3D un cuadro',()=>{Planos.V3.poke();Planos.V3.draw()},2);return o});
console.log(r,err);await b.close();s.close()})();

const {chromium}=require('playwright'),serve=require('./serve.js');
(async()=>{const s=await serve(),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:1440,height:900}});p.setDefaultTimeout(6000);const err=[];p.on('pageerror',e=>err.push(e.message+' '+(e.stack||'').split('\n')[1]));p.on('console',m=>{if(m.type()==='error')err.push(m.text().slice(0,300))});
await p.addInitScript(()=>{try{localStorage.setItem('proyecto','hotel')}catch(e){}});await p.goto(`http://127.0.0.1:${s.port}/#planos`);await p.waitForTimeout(700);await p.screenshot({path:'e1a.png'});
const t=Date.now();await p.evaluate(()=>{location.hash='plano/h2'});await p.waitForFunction(()=>window.Planos&&Planos.E&&Planos.E.by&&Planos.V3&&Planos.V3.ok,null,{timeout:40000});await p.waitForTimeout(2500);console.log('abrir',Date.now()-t);await p.screenshot({path:'e1b.png'});
console.log(err.slice(0,8));await b.close();s.close()})();

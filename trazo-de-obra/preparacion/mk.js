/* miniaturas de los pisos y portada del hotel, hechas con la misma app */
const {chromium}=require('playwright'),serve=require('./serve.js'),fs=require('fs');
(async()=>{const s=await serve(),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:1300,height:800}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://127.0.0.1:${s.port}/#proyectos`);await p.waitForFunction(()=>window.Planos&&window.Importar);await p.evaluate(()=>enter('hotel'));
const r=await p.evaluate(async()=>{const o={},F=Planos.floors();for(const d of F){const M=await Planos.modelOf(d.id);o[d.id]=Planos.tiny(M,Planos.shapes(M),'arq',630,420).toDataURL('image/webp',.82)}const b=await Importar.cover(F,null);o.hotel=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});return o});
for(const k in r){const u=Buffer.from(r[k].split(',')[1],'base64');fs.writeFileSync(__dirname+'/../app/data/'+k+'.webp',u);console.log(k,u.length)}await b.close();s.close()})().catch(e=>{console.log('FALLO',e.message);process.exit(1)});

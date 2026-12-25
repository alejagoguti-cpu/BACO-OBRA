/* especialidades en computador: ver y dibujar */
const {chromium}=require('playwright'),serve=require('./serve.js');
(async()=>{const s=await serve(),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:1440,height:900}});p.setDefaultTimeout(9000);const err=[];let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'MAL ',n,x===undefined?'':JSON.stringify(x).slice(0,300))};
p.on('pageerror',e=>err.push(e.message+' '+(e.stack||'').split('\n').slice(1,3).join('|')));p.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))err.push(m.text().slice(0,300))});
await p.addInitScript(()=>{try{localStorage.setItem('proyecto','hotel')}catch(e){}});await p.goto(`http://127.0.0.1:${s.port}/#plano/h2`);await p.waitForFunction(()=>window.Planos&&Planos.E&&Planos.E.by&&Planos.V3&&Planos.V3.ok,null,{timeout:25000});await p.waitForTimeout(500);await p.screenshot({path:'s1a.png'});
await p.click('[data-e=ele]');await p.waitForTimeout(500);await p.screenshot({path:'s1b.png'});ok('la dirección guarda la especialidad',/h2\/ele$/.test(p.url()),p.url());
await p.click('[data-e=san]');await p.waitForTimeout(400);await p.screenshot({path:'s1c.png'});
await p.click('[data-e=todas]');await p.waitForTimeout(400);await p.screenshot({path:'s1d.png'});
await p.click('#ed3');await p.waitForTimeout(900);await p.screenshot({path:'s1e.png'});await p.click('#edP2');
/* elegir un tubo de agua fría del modelo */
await p.click('[data-e=af]');await p.waitForTimeout(200);const T=await p.evaluate(()=>{const N=Planos.E.M.base.nets.cats.af,S=N.S;let b=0,bi=0;for(let i=0;i<N.id.length;i++){const l=Math.hypot(S[i*7]-S[i*7+3],S[i*7+2]-S[i*7+5]);if(l>b){b=l;bi=i}}return{id:N.id[bi],x:(S[bi*7]+S[bi*7+3])/2,y:(S[bi*7+2]+S[bi*7+5])/2,l:b,n:N.id.length}});console.log(T);
const Sc=(x,y)=>p.evaluate(([x,y])=>{const v=Planos.E.v,b=document.getElementById('ov').getBoundingClientRect();return[(x-v.x)*v.k+b.left,(y-v.y)*v.k+b.top]},[x,y]);
await p.evaluate(([x,y])=>{const v=Planos.E.v;v.k=.09;v.x=x-v.w/2/v.k;v.y=y-v.h/2/v.k;Planos.E.jn=null},[T.x,T.y]);await p.click('#zI');await p.waitForTimeout(250);let q=await Sc(T.x,T.y);await p.mouse.click(q[0],q[1]);await p.waitForTimeout(200);let sel=await p.evaluate(()=>Planos.E.sel);ok('elige un tubo del modelo',sel.length===1&&sel[0][0]==='~',sel);await p.screenshot({path:'s1f.png'});
await p.selectOption('#tD',{index:2});await p.waitForTimeout(150);ok('cambia el diámetro',await p.evaluate(i=>Planos.E.M.els[i]&&Planos.E.M.els[i].d,sel[0]));await p.click('#pO');await p.waitForTimeout(100);ok('dejar como estaba',await p.evaluate(i=>!(i in Planos.E.M.els),sel[0]));
console.log('errores',err.slice(0,8),'malos',bad);await b.close();s.close()})().catch(e=>{console.log('FALLO',e.message);process.exit(1)});

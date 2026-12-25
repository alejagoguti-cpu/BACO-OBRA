/* imita la base de datos y los archivos de la app (mismas reglas: tamaños, rutas, update solo si existe, mezcla de objetos) */
module.exports=async(ctx,o={})=>{const DB=new Map(),AS=new Map(),pages=new Set(),log={w:0,del:0,up:0,bad:[]};let k=0;
 const merge=(a,b)=>{const r={...a};for(const i in b)r[i]=b[i]&&typeof b[i]==='object'&&!Array.isArray(b[i])&&r[i]&&typeof r[i]==='object'&&!Array.isArray(r[i])?merge(r[i],b[i]):b[i];return r};
 const col=p=>{const n=p.split('/').length+1,o=[];for(const[q,v]of DB)if(q.startsWith(p+'/')&&q.split('/').length===n)o.push([q.split('/').pop(),v]);return o};
 const tell=async p=>{const c=p.split('/').slice(0,-1).join('/'),d=JSON.stringify(col(c));for(const g of pages)try{await g.evaluate(([c,d])=>window.__snap&&window.__snap(c,d),[c,d])}catch(e){}};
 await ctx.exposeBinding('__db',async({page},op,p,d)=>{pages.add(page);const n=p.split('/').length;if(o.slow)await new Promise(r=>setTimeout(r,o.slow));
  if(op==='get'){if(n%2===0)log.bad.push('ruta de colección '+p);return JSON.stringify(col(p))}if(n%2)log.bad.push('ruta de documento '+p);
  if(op==='set'||op==='update'){const x=JSON.parse(d);if(op==='update'&&!DB.has(p)){log.bad.push('update sin doc '+p);return'!not_found'}const v=op==='set'?x:merge(DB.get(p),x),s=JSON.stringify(v).length;if(s>262144){log.bad.push('doc grande '+p+' '+s);return'!invalid_argument'}DB.set(p,v);log.w++}
  if(op==='delete'){DB.delete(p);log.del++}tell(p);return''});
 await ctx.exposeBinding('__as',async(_,op,a,t)=>{if(op==='up'){const b=Buffer.from(a,'base64');if(b.length>33554432)return'!too_large';if(!/^(image\/|application\/(json|pdf)|text\/)/.test(t))return'!unsupported_type';const id='as'+(++k)+'x';AS.set(id,{b,t});log.up++;return JSON.stringify({id,url:'/_blob/'+id,sizeBytes:b.length,contentType:t})}if(op==='del'){if(!AS.has(a))log.bad.push('borra archivo que no existe '+a);AS.delete(a);return''}});
 await ctx.route('**/_blob/*',r=>{const id=decodeURIComponent(r.request().url().split('/_blob/')[1]),a=AS.get(id);if(!a){log.bad.push('pide archivo que no existe '+id);return r.fulfill({status:404,body:''})}r.fulfill({status:200,contentType:a.t,body:a.b})});
 await ctx.addInitScript(({ro})=>{const subs=[],mk=l=>{const docs=JSON.parse(l).map(([id,v])=>({id,data:()=>v,exists:true}));return{docs,size:docs.length,empty:!docs.length}},E=s=>{if(s&&s[0]==='!'){const e=Error('mock '+s);e.code=s.slice(1);throw e}return s};
  window.__snap=(c,d)=>subs.forEach(s=>s.c===c&&s.f(mk(d)));
  const db={doc:p=>({set:async d=>void E(await __db('set',p,JSON.stringify(d))),update:async d=>void E(await __db('update',p,JSON.stringify(d))),delete:async()=>void E(await __db('delete',p))}),collection:c=>({get:async()=>mk(await __db('get',c)),onSnapshot(f){const s={c,f};subs.push(s);__db('get',c).then(d=>{if(subs.includes(s))f(mk(d))});return()=>{const i=subs.indexOf(s);if(i>=0)subs.splice(i,1)}}})};
  window.__subs=subs;const b64=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(b)});
  const as={upload:async(b,o)=>JSON.parse(E(await __as('up',await b64(b),o&&o.type||b.type))),delete:async i=>void E(await __as('del',i)),list:async()=>[]};
  const sv=window.__saved=[];window.claude={use:async n=>n==='db'?db:n==='assets'?(ro?null:as):n==='downloads'?{save:async q=>{sv.push({name:q.filename,size:q.data.size||q.data.length,type:q.data.type});window.__last=q.data;return{status:'saved'}}}:null}},{ro:!!o.ro});
 return{DB,AS,log}};

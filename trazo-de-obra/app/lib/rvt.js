/* Puente con rvt-rs, lector libre de archivos de Revit (Apache-2.0, github.com/DrunkOnJava/rvt-rs, ver rvt-LICENSE.txt y rvt-NOTICE.txt).
   Es el pegamento de wasm-bindgen reescrito para un worker clásico; el archivo entra por trozos, sin copia entera en JavaScript. */
(function(self){
'use strict';
let W=null,m8=null,dv=null,LEN=0;
const heap=Array(1024).fill(undefined);heap.push(undefined,null,true,false);let next=heap.length;
const add=o=>{if(next===heap.length)heap.push(heap.length+1);const i=next;next=heap[i];heap[i]=o;return i},get=i=>heap[i],drop=i=>{if(i<1028)return;heap[i]=next;next=i},take=i=>{const o=get(i);drop(i);return o};
const u8=()=>{if(!m8||m8.byteLength===0||m8.buffer!==W.memory.buffer)m8=new Uint8Array(W.memory.buffer);return m8},view=()=>{if(!dv||dv.buffer!==W.memory.buffer)dv=new DataView(W.memory.buffer);return dv};
const dec=new TextDecoder('utf-8',{ignoreBOM:true}),enc=new TextEncoder(),nil=x=>x===undefined||x===null;
const str=(p,n)=>dec.decode(u8().subarray(p>>>0,(p>>>0)+n));
const put=s=>{const b=enc.encode(s),p=W.__wbindgen_export(b.length,1)>>>0;u8().set(b,p);LEN=b.length;return p};
const guard=f=>function(){try{return f.apply(this,arguments)}catch(e){W.__wbindgen_export3(add(e))}};
const show=v=>{try{return typeof v==='object'?JSON.stringify(v):String(v)}catch(e){return'Object'}};
let panic='';
const I={
  Error:(p,n)=>add(Error(str(p,n))),Number:i=>Number(get(i)),String:(r,i)=>{const p=put(String(get(i))),n=LEN;view().setInt32(r+4,n,true);view().setInt32(r,p,true)},
  __wbindgen_bigint_get_as_i64:(r,i)=>{const v=get(i),b=typeof v==='bigint'?v:undefined;view().setBigInt64(r+8,b===undefined?BigInt(0):b,true);view().setInt32(r,b===undefined?0:1,true)},
  __wbindgen_boolean_get:i=>{const v=get(i);return typeof v==='boolean'?(v?1:0):0xffffff},
  __wbindgen_debug_string:(r,i)=>{const p=put(show(get(i))),n=LEN;view().setInt32(r+4,n,true);view().setInt32(r,p,true)},
  __wbindgen_in:(a,b)=>get(a)in get(b),__wbindgen_is_bigint:i=>typeof get(i)==='bigint',__wbindgen_is_function:i=>typeof get(i)==='function',__wbindgen_is_null:i=>get(i)===null,
  __wbindgen_is_object:i=>{const v=get(i);return typeof v==='object'&&v!==null},__wbindgen_is_string:i=>typeof get(i)==='string',__wbindgen_is_undefined:i=>get(i)===undefined,
  __wbindgen_jsval_eq:(a,b)=>get(a)===get(b),__wbindgen_jsval_loose_eq:(a,b)=>get(a)==get(b),
  __wbindgen_number_get:(r,i)=>{const v=get(i),n=typeof v==='number'?v:undefined;view().setFloat64(r+8,n===undefined?0:n,true);view().setInt32(r,n===undefined?0:1,true)},
  __wbindgen_string_get:(r,i)=>{const v=get(i),s=typeof v==='string'?v:undefined,p=s===undefined?0:put(s),n=s===undefined?0:LEN;view().setInt32(r+4,n,true);view().setInt32(r,p,true)},
  __wbindgen_throw:(p,n)=>{throw Error(str(p,n))},
  call:guard(function(f,t){const a=[];for(let i=2;i<arguments.length;i++)a.push(get(arguments[i]));return add(get(f).call(get(t),...a))}),
  done:i=>get(i).done,entries:i=>add(Object.entries(get(i))),error:(p,n)=>{const s=str(p,n);if(/rvt-rs wasm panic/.test(s))panic=s},
  get:guard((a,b)=>add(Reflect.get(get(a),get(b)))),get_ix:(a,i)=>add(get(a)[i>>>0]),get_unchecked:(a,i)=>add(get(a)[i>>>0]),get_with_ref_key:(a,b)=>add(get(a)[get(b)]),
  instanceof_ArrayBuffer:i=>get(i)instanceof ArrayBuffer,instanceof_Map:i=>get(i)instanceof Map,instanceof_Uint8Array:i=>get(i)instanceof Uint8Array,isArray:i=>Array.isArray(get(i)),isSafeInteger:i=>Number.isSafeInteger(get(i)),
  iterator:()=>add(Symbol.iterator),length:i=>get(i).length,next_call:guard(i=>add(get(i).next())),next:i=>add(get(i).next),now:()=>Date.now(),
  prototypesetcall:(p,n,i)=>{u8().subarray(p>>>0,(p>>>0)+n).set(get(i))},set_ix:(a,i,v)=>{get(a)[i>>>0]=take(v)},set_key:(a,k,v)=>{get(a)[take(k)]=take(v)},set_map:(a,k,v)=>add(get(a).set(get(k),get(v))),value:i=>add(get(i).value),
  __wbindgen_object_clone_ref:i=>add(get(i)),__wbindgen_object_drop_ref:i=>{drop(i)}
};
/* los nombres llevan una huella fija de esta compilación */
const EXACT={__wbg_get_1affdbdd5573b16a:I.get,__wbg_get_8360291721e2339f:I.get_ix,__wbg_new_0c7403db6e782f19:i=>add(new Uint8Array(get(i))),__wbg_new_34d45cc8e36aaead:()=>add(new Map),__wbg_new_682678e2f47e32bc:()=>add([]),__wbg_new_aa8d0fa9762c29bd:()=>add({}),
  __wbg_next_0340c4ae324393c3:I.next_call,__wbg_next_7646edaa39458ef7:I.next,__wbg_set_3bf1de9fab0cd644:I.set_ix,__wbg_set_6be42768c690e380:I.set_key,__wbg_set_fde2cec06c23692b:I.set_map,
  __wbindgen_cast_0000000000000001:n=>add(n),__wbindgen_cast_0000000000000002:n=>add(n),__wbindgen_cast_0000000000000003:(p,n)=>add(str(p,n)),__wbindgen_cast_0000000000000004:n=>add(BigInt.asUintN(64,n))};
async function init(bytes){
  const mod=await WebAssembly.compile(bytes),im={};
  for(const{module,name}of WebAssembly.Module.imports(mod)){const base=name.replace(/^__wbg_/,'').replace(/_[0-9a-f]{16}$/,''),f=EXACT[name]||I[base]||I[name];if(!f)throw Error('Falta '+name);(im[module]=im[module]||{})[name]=f}
  W=(await WebAssembly.instantiate(mod,im)).exports;return W;
}
const ret=(f,n)=>{const r=W.__wbindgen_add_to_stack_pointer(-16);try{f(r);const v=view(),a=v.getInt32(r,true),b=v.getInt32(r+4,true),c=v.getInt32(r+8,true),d=n>3?v.getInt32(r+12,true):0;return[a,b,c,d]}finally{W.__wbindgen_add_to_stack_pointer(16)}};
/* copia el archivo a la memoria del lector, por trozos */
function load(file){const n=file.size,p=W.__wbindgen_export(n,1)>>>0;if(!p)throw Error('memoria');const step=33554432,rd=self.FileReaderSync?new FileReaderSync:null;for(let o=0;o<n;o+=step){const b=new Uint8Array(rd?rd.readAsArrayBuffer(file.slice(o,Math.min(n,o+step))):file.bytes.subarray(o,Math.min(n,o+step)));u8().set(b,p+o)}return[p,n]}
function open(file,opt,progress){panic='';const[p,n]=load(file),m=put('geometry'),k=LEN;const r=ret(x=>W.openRvtBytesWithDiagnosticsModeAndOpenLimits(x,p,n,m,k,add(opt||{largeModel:true}),progress?add(progress):0));if(r[2])throw take(r[1]);return take(r[0])}
function ifc(model){const r=ret(x=>W.modelToIfcStep(x,add(model)),4);if(r[3])throw take(r[2]);const s=u8().slice(r[0]>>>0,(r[0]>>>0)+r[1]);W.__wbindgen_export4(r[0],r[1],1);return s}
self.RVT={init,open,ifc,memory:()=>W?W.memory.buffer.byteLength:0,panic:()=>panic};
})(typeof self!=='undefined'?self:globalThis);

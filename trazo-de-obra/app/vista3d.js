/* Vista 3D: la base va unida por color para que sea liviana; lo dibujado o cambiado va aparte y se actualiza al instante */
(function(root){
'use strict';
const G=root.Geo;
const LINE={muro:.85,columna:.85,puerta:.7,ventana:.7,escalera:.6,baranda:.5,losa:.45,piso:.18,mueble:.32,bano:.32,otro:.5,punto:.6};
/* Colores de maqueta: claros, con el material real apenas insinuado */
const TONE={muro:['#f6f3ec',.94],columna:['#a9adb8',.9],losa:['#d9d5cc',.9],piso:['#e9dfcd',.8],zocalo:['#cfc4b2',.7],acabado:['#e6e0d5',.55],puerta:['#c39a70',.6],ventana:['#8fb4ff',1],escalera:['#dcd8cf',.9],baranda:['#5b6070',.9],mueble:['#ffffff',.22],bano:['#ffffff',.45],elec:['#e0b85a',.5],otro:['#c9ccd4',.8],tubo:['#ffffff',0],punto:['#ffffff',0]};
/* al ver una especialidad, la arquitectura queda como vidrio */
const GH={piso:.5,losa:.3,muro:.1,columna:.16,escalera:.14,bano:.3,elec:.95};const FADE={piso:.3,losa:.2,muro:.17,columna:.17,bano:.55,elec:1};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
function tone(c,hex){const t=TONE[c]||TONE.otro,a=rgb(t[0]),b=hex?rgb(hex):a;return a.map((x,i)=>x*t[1]+b[i]*(1-t[1]))}

function Vista(cv,opt){
  const T=root.THREE;if(!T)return null;let Rn;try{Rn=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,preserveDrawingBuffer:true})}catch(e){return null}
  const small=matchMedia('(max-width:900px)').matches;
  Rn.setPixelRatio(Math.min(small?1.75:2,devicePixelRatio||1));Rn.outputEncoding=T.sRGBEncoding;Rn.shadowMap.enabled=true;Rn.shadowMap.type=T.PCFSoftShadowMap;Rn.shadowMap.autoUpdate=false;
  const S=new T.Scene(),C=new T.PerspectiveCamera(32,1,.1,600),W=new T.Group(),NEW=new T.Group(),FL=new T.Group(),REST=new T.Group(),NET=new T.Group();S.add(W,NEW,FL,REST,NET);
  S.add(new T.HemisphereLight(0xffffff,0xb9b2a6,.74));const sun=new T.DirectionalLight(0xfff3df,.62);sun.castShadow=true;sun.shadow.mapSize.set(small?2048:4096,small?2048:4096);sun.shadow.bias=-.0007;sun.shadow.radius=3;S.add(sun,sun.target);
  const lin=c=>new T.Color(c[0],c[1],c[2]).convertSRGBToLinear(),mats=new Map();
  const mat=(c,col,op)=>{const k=c+'|'+(col||'')+'|'+(op||1);let m=mats.get(k);if(!m){m=new T.MeshPhongMaterial({color:lin(op?rgb(col):tone(c,col)),flatShading:true,shininess:0,specular:0,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});if(op){m.transparent=true;m.opacity=op;m.depthWrite=false}if(c==='ventana'&&!op){m.transparent=true;m.opacity=.62}m.userData={c,o:m.opacity,t:m.transparent,d:m.depthWrite};glass(m);mats.set(k,m)}return m};
  let gh=false;const NETC=c=>c==='tubo'||c==='punto',glass=m=>{const u=m.userData;if(!u.c||NETC(u.c))return;if(gh){m.transparent=true;m.opacity=Math.min(u.o,GH[u.c]||.12);m.depthWrite=false}else{m.transparent=u.t;m.opacity=u.o;m.depthWrite=u.d}m.needsUpdate=true};
  const caster=c=>!gh&&c!=='piso'&&c!=='ventana'&&c!=='losa';
  const lm={};const lineMat=c=>lm[c]||(lm[c]=new T.LineBasicMaterial({color:0x14161d,transparent:true,opacity:(LINE[c]||.4)*(gh&&!NETC(c)?FADE[c]||.12:1)}));
  let M=null,groups=[],where=new Map(),fresh=new Map(),hid=new Set(),dirty=true,box=null,bigOn=false;
  const O={x:0,y:1,z:0,r:40,a:.38,b:.82};

  /* une piezas del mismo color en una sola malla */
  function merge(list,parent){
    const by=new Map(),out=[];for(const p of list){if(!p.t.length)continue;const k=p.c+'|'+(p.col||'');let g=by.get(k);if(!g)by.set(k,g={c:p.c,col:p.col,l:[],nv:0,nt:0,ne:0});p.e=p.e||(LINE[p.c]&&p.t.length<9000?G.edges(p.v,p.t,p.c==='mueble'||p.c==='bano'?48:30):[]);g.l.push(p);g.nv+=p.v.length;g.nt+=p.t.length;g.ne+=p.e.length}
    for(const g of by.values()){const P=new Float32Array(g.nv),X=new Uint32Array(g.nt),E=new Uint32Array(g.ne);let a=0,b=0,c=0;g.at=[];
      for(const p of g.l){const o=a/3;g.at.push([p.id,b,p.t.length,c,p.e.length]);for(let i=0;i<p.v.length;i++)P[a+i]=p.v[i]/1000;a+=p.v.length;for(const i of p.t)X[b++]=i+o;for(const i of p.e)E[c++]=i+o}
      const at=new T.BufferAttribute(P,3),geo=new T.BufferGeometry();geo.setAttribute('position',at);geo.setIndex(new T.BufferAttribute(X,1));const me=new T.Mesh(geo,mat(g.c,g.col));me.castShadow=caster(g.c);me.receiveShadow=true;me.userData={c:g.c,g};parent.add(me);
      let ln=null;if(g.ne){const lg=new T.BufferGeometry();lg.setAttribute('position',at);lg.setIndex(new T.BufferAttribute(E,1));ln=new T.LineSegments(lg,lineMat(g.c));ln.userData={c:g.c};parent.add(ln)}
      out.push({...g,l:null,me,ln,X:X.slice(),E:E.slice()})}
    return out}
  const clear=g=>{while(g.children.length){const c=g.children.pop();c.geometry&&c.geometry.dispose();c.children&&c.children.length&&clear(c)}};

  const V={ok:true,O,canvas:cv};
  V.load=(model,layers)=>{M=model;[W,NEW,FL,REST,NET].forEach(clear);groups=[];where.clear();fresh.clear();hid.clear();box=null;V.layers=layers||{};
    if(M.base){const l=[];for(const e of M.base.els)for(const p of[{...M.base.mesh(e),col:M.base.color(e),c:e.c,id:e.i}])l.push(p);groups=merge(l,W);groups.forEach((g,i)=>g.at.forEach(q=>where.set(q[0],[i,...q.slice(1)])))}
    nw=new Map();if(M.base&&M.base.nets)nets(M.base.nets,NET,nw);
    const l=[];if(M.base)for(const i in M.els)l.push(i);V.update(M.base?l:M.ids(),true);V.fit()};
  /* esconde o muestra una pieza dentro de la malla unida */
  function hide(id,on){const q=where.get(id);if(!q||hid.has(id)===on)return;const g=groups[q[0]],ix=g.me.geometry.index,[,a,n,b,m]=q;if(on)ix.array.fill(0,a,a+n);else ix.array.set(g.X.subarray(a,a+n),a);ix.needsUpdate=true;if(g.ln&&m){const e=g.ln.geometry.index;if(on)e.array.fill(0,b,b+m);else e.array.set(g.E.subarray(b,b+m),b);e.needsUpdate=true}on?hid.add(id):hid.delete(id)}
  V.has=m=>M===m;
  V.update=(ids,quiet)=>{if(!M)return;for(const id of ids){const n=M.isNet(id),b=M.base&&M.base.by.get(id)||n,ch=id in M.els;if(n)tuck(id,ch);else if(b)hide(id,ch);const old=fresh.get(id);if(old){NEW.remove(old);clear(old);fresh.delete(id)}
      if(b&&!ch)continue;const it0=M.item(id),rn=it0&&it0.c==='tubo'&&runs(id);if(rn){const g=new T.Group(),im=rods(rn,tubeOwn(it0.r));im.userData={id,c:'tubo'};g.add(im);g.userData={id,c:'tubo',r:it0.r};g.visible=seen(g.userData);fresh.set(id,g);NEW.add(g);continue}
      const ps=M.parts(id);if(!ps.length)continue;const g=new T.Group();
      for(const p of ps){if(!p.t.length)continue;const P=new Float32Array(p.v.length);for(let i=0;i<P.length;i++)P[i]=p.v[i]/1000;const at=new T.BufferAttribute(P,3),geo=new T.BufferGeometry();geo.setAttribute('position',at);geo.setIndex(new T.BufferAttribute(new Uint32Array(p.t),1));const me=new T.Mesh(geo,mat(p.c,p.col,p.op));me.castShadow=!p.op&&!gh;me.receiveShadow=!p.op;me.userData={id,c:p.c};g.add(me);
        const e=p.e||G.edges(p.v,p.t,p.c==='mueble'||p.c==='bano'?48:30);if(e.length){const lg=new T.BufferGeometry();lg.setAttribute('position',at);lg.setIndex(new T.BufferAttribute(new Uint32Array(e),1));g.add(new T.LineSegments(lg,lineMat(p.c)))}}
      const it=M.item(id);g.userData={id,c:it?it.c:'',r:it&&NETC(it.c)?it.r:null};g.visible=seen(g.userData);fresh.set(id,g);NEW.add(g)}
    if(!M.base||M.base.flat){clear(FL);slab(M,FL);if(!quiet&&V.B){const b=V.box(),q=(a,c)=>Math.abs(a-c)>.25;if(q(b.min.x,V.B.min.x)||q(b.min.z,V.B.min.z)||q(b.max.x,V.B.max.x)||q(b.max.z,V.B.max.z)||q(b.max.y,V.B.max.y)){light(b);V.B=b;V.fit()}}}Rn.shadowMap.needsUpdate=true;if(!quiet)V.mark();dirty=true};
  /* piso automático para planos dibujados desde cero */
  function slab(M,to){let r=[];try{r=M.hull()}catch(e){}if(!r.length)return;const m=G.slab(r,-120,0,root.Lib.earcut),P=new Float32Array(m.v.map(x=>x/1000)),geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(P,3));geo.setIndex(m.t);const me=new T.Mesh(geo,mat('piso',null));me.receiveShadow=true;to.add(me)}
  const on=c=>V.layers[c==='bano'||c==='elec'||c==='otro'||c==='mueble'?'mueble':c==='zocalo'||c==='acabado'?'acabado':c==='puerta'||c==='ventana'?'puerta':'muro']!==false;
  const seen=u=>u.r?!!V.layers['red:'+u.r]:on(u.c),netVis=()=>{for(const g of[...NET.children,...REST.children.flatMap(g=>g.children.filter(q=>q.userData.n))])g.visible=!!V.layers['red:'+g.userData.n]};
  V.show=l=>{V.layers=l;for(const g of groups){const v=on(g.c);g.me.visible=v;if(g.ln)g.ln.visible=v}for(const g of NEW.children)g.visible=seen(g.userData);netVis();Rn.shadowMap.needsUpdate=true;dirty=true};
  V.ghost=v=>{if(v===gh)return;gh=v;for(const m of mats.values())glass(m);for(const c in lm)lm[c].opacity=(LINE[c]||.4)*(gh&&!NETC(c)?FADE[c]||.12:1);for(const g of[W,NEW,REST])g.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh)o.castShadow=!gh&&caster(o.userData.c||'')});Rn.shadowMap.needsUpdate=true;dirty=true};
  /* tubos: siempre con un grosor mínimo en pantalla, para que la red se lea de lejos */
  const PX={value:.002};
  const tubeMat=(col,min,o)=>{const m=new T.MeshPhongMaterial({color:lin(rgb(col)),emissive:lin(rgb(col)),emissiveIntensity:.28,shininess:18,specular:0x222222,...o});m.onBeforeCompile=sh=>{sh.uniforms.uPx=PX;sh.vertexShader='uniform float uPx;\n'+sh.vertexShader.replace('#include <begin_vertex>','vec3 transformed=vec3(position);\n#ifdef USE_INSTANCING\n{vec4 q=modelViewMatrix*instanceMatrix*vec4(0.,position.y,0.,1.);float r=length(instanceMatrix[0].xyz)*.5;transformed.xz*=max(1.,-q.z*uPx*'+min.toFixed(2)+'/max(r,.0001));}\n#endif')};m.customProgramCacheKey=()=>'tubo'+min;return m};
  /* selección */
  const hiM=new T.MeshBasicMaterial({color:0x1d4dff,transparent:true,opacity:.42,side:T.DoubleSide,depthTest:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),hiT=tubeMat('#1d4dff',3.6,{transparent:true,opacity:.55,depthTest:false}),hiG=new T.Group();S.add(hiG);let sel=[];
  V.mark=ids=>{if(ids)sel=ids;clear(hiG);for(const id of sel){const it=M.item(id),rn=it&&it.c==='tubo'&&runs(id);if(rn)hiG.add(rods(rn,hiT))}for(const id of sel)for(const p of M.item(id)&&M.item(id).c==='tubo'&&!Array.isArray(M.item(id).d)?[]:M.parts(id)){if(!p.t.length)continue;const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(new Float32Array(p.v.map(x=>x/1000)),3));geo.setIndex(p.t);hiG.add(new T.Mesh(geo,hiM))}dirty=true};
  /* redes del modelo: cada tubo es una copia del mismo cilindro, y se puede esconder por separado */
  /* varios tramos rectos como copias de un cilindro */
  function rods(l,mt){const im=new T.InstancedMesh(CY,mt,Math.max(1,l.length)),q=new T.Quaternion,x=new T.Matrix4;im.count=l.length;l.forEach(([a,b,D],i)=>{const A=new T.Vector3(a[0],a[1],a[2]).multiplyScalar(.001),d=new T.Vector3(b[0],b[1],b[2]).multiplyScalar(.001).sub(A),n=d.length()||.001;q.setFromUnitVectors(UP,d.clone().normalize());x.compose(A.addScaledVector(d,.5),q,new T.Vector3(D/1000,n,D/1000));im.setMatrixAt(i,x)});im.frustumCulled=false;return im}
  /* tramos de un tubo dibujado; un ducto rectangular va como volumen */
  const runs=id=>{const o=M.tube(id);if(!o||Array.isArray(o.d))return null;const Rd=root.Redes,Y=Rd.heights(o),l=[];for(let i=1;i<o.p.length;i++)l.push([[o.p[i-1][0],Y[i-1],o.p[i-1][1]],[o.p[i][0],Y[i],o.p[i][1]],o.d]);for(const[a,b]of Rd.drops(o,M))l.push([a,b,o.d]);return l};
  const tm={};const tubeOwn=r=>tm[r]||(tm[r]=tubeMat(root.Redes.COL[r]||'#6c7384',1.7));
  let nw=new Map();const CY=new T.CylinderGeometry(.5,.5,1,9,1,true),ZERO=new T.Matrix4().makeScale(0,0,0),UP=new T.Vector3(0,1,0);
  function nets(N,parent,map){const col=root.Redes.COL;for(const k in N.cats){const c=N.cats[k],g=new T.Group(),n=c.id.length;g.userData={n:k};const m=tubeMat(col[k]||'#6c7384',1.35),m2=new T.MeshPhongMaterial({color:lin(rgb(col[k]||'#6c7384')),shininess:0,flatShading:true,side:T.DoubleSide});
      if(n){const im=new T.InstancedMesh(CY,m,n),q=new T.Quaternion,x=new T.Matrix4,S=c.S,mx=[];for(let i=0;i<n;i++){const o=i*7,a=new T.Vector3(S[o],S[o+1],S[o+2]).multiplyScalar(.001),d=new T.Vector3(S[o+3],S[o+4],S[o+5]).multiplyScalar(.001).sub(a),l=d.length()||.001,D=Math.max(.01,(S[o+6]||root.Redes.wd(root.Redes.DEF[k])||25)/1000);q.setFromUnitVectors(UP,d.clone().normalize());x.compose(a.addScaledVector(d,.5),q,new T.Vector3(D,l,D));im.setMatrixAt(i,x);if(map){mx.push(x.clone());map.set(c.id[i],[im,i,mx])}}im.frustumCulled=false;im.userData={ids:c.id};g.add(im)}
      for(const p of c.ms){const P=new Float32Array(p.p.length);for(let i=0;i<P.length;i++)P[i]=(p.p[i]*(p.q||1)+p.o[i%3])/1000;const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(P,3));geo.setIndex(new T.BufferAttribute(p.x,1));g.add(new T.Mesh(geo,m2))}
      g.visible=!!V.layers['red:'+k];parent.add(g)}}
  const tuck=(id,on)=>{const q=nw.get(id);if(!q)return;q[0].setMatrixAt(q[1],on?ZERO:q[2][q[1]]);q[0].instanceMatrix.needsUpdate=true};
  /* caja de las redes, para planos que solo traen redes */
  const netBox=()=>{const N=M&&M.base&&M.base.nets,b=new T.Box3();if(N)for(const k in N.cats){const S=N.cats[k].S;for(let i=0;i<S.length;i+=7)for(const o of[0,3])b.expandByPoint(new T.Vector3(S[i+o]/1000,S[i+o+1]/1000,S[i+o+2]/1000))}return b};
  /* los demás pisos, para ver el edificio completo */
  V.rest=l=>{clear(REST);for(const{M,y}of l){const g=new T.Group(),l=[],by={};g.position.y=y/1000;for(const id of M.ids())for(const p of M.parts(id))(p.r?by[p.r]=by[p.r]||[]:l).push({...p,id});merge(l,g);for(const r in by){const s=new T.Group();s.userData={n:r};s.visible=!!V.layers['red:'+r];merge(by[r],s);g.add(s)}if(!M.base||M.base.flat)slab(M,g);if(M.base&&M.base.nets)nets(M.base.nets,g,null);REST.add(g)}REST.visible=!!l.length;Rn.shadowMap.needsUpdate=true;V.fit(true)};

  /* cámara */
  V.box=()=>{const b=new T.Box3();for(const g of[W,NEW,FL])b.union(new T.Box3().setFromObject(g));for(const g of REST.children)for(const o of g.children)if(!o.userData.n)b.union(new T.Box3().setFromObject(o));if(!W.children.length)b.union(netBox());return b.isEmpty()?new T.Box3(new T.Vector3(-3,0,-3),new T.Vector3(3,2.5,3)):b};
  V.fit=()=>{const b=V.box(),c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3());O.x=c.x;O.y=Math.max(0,b.min.y+s.y*.4);O.z=c.z;V.R=s.length()/2;V.B=b;light(b);frame();dirty=true};
  /* contorno del modelo: los puntos más salidos en 42 direcciones. Así el encuadre se ajusta al edificio y no a su caja */
  const DIR=[];for(let i=0;i<42;i++){const y=1-(i+.5)/21,r=Math.sqrt(1-y*y),a=i*2.39996;DIR.push(r*Math.cos(a),y,r*Math.sin(a))}
  const rim=()=>{const best=new Float64Array(42).fill(-1e9),P=new Float32Array(126),v=new T.Vector3();let n=0;const L=[];for(const g of[W,NEW,FL,REST])g.updateMatrixWorld(true),g.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&o.geometry.attributes.position){L.push(o);n+=o.geometry.attributes.position.count}});const st=Math.max(1,Math.ceil(n/250000));
    for(const o of L){const a=o.geometry.attributes.position.array,m=o.matrixWorld,t=m.elements,flat=t[0]===1&&t[5]===1&&t[10]===1;for(let i=0;i<a.length;i+=3*st){let x=a[i],y=a[i+1],z=a[i+2];if(flat){x+=t[12];y+=t[13];z+=t[14]}else{v.set(x,y,z).applyMatrix4(m);x=v.x;y=v.y;z=v.z}for(let k=0,d=0;k<42;k++,d+=3){const q=x*DIR[d]+y*DIR[d+1]+z*DIR[d+2];if(q>best[k]){best[k]=q;P[d]=x;P[d+1]=y;P[d+2]=z}}}}
    if(best[0]<-1e8){const b=V.B,q=[];for(const x of[b.min.x,b.max.x])for(const y of[b.min.y,Math.min(b.max.y,b.min.y+60)])for(const z of[b.min.z,b.max.z])q.push(new T.Vector3(x,y,z));return q}return Array.from({length:42},(_,k)=>new T.Vector3(P[k*3],P[k*3+1],P[k*3+2]))};
  /* acerca la cámara hasta que el modelo llene la vista y quede centrado */
  const frame=()=>{if(!V.B)return;const q=rim(),v=new T.Vector3();for(let g=0;g<3;g++){let lo=1,hi=900;for(let i=0;i<24;i++){O.r=(lo+hi)/2;pos();C.updateMatrixWorld();let m=0;for(const p of q){v.copy(p).project(C);m=Math.max(m,Math.abs(v.x),Math.abs(v.y),v.z>1||v.z<-1?9:0)}m>.92?lo=O.r:hi=O.r}O.r=Math.max(3,hi);
    let x0=9,x1=-9,y0=9,y1=-9;pos();C.updateMatrixWorld();for(const p of q){v.copy(p).project(C);x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y)}const k=O.r*Math.tan(C.fov*Math.PI/360),dx=(x0+x1)/2*k*C.aspect,dy=(y0+y1)/2*k;v.set(1,0,0).applyQuaternion(C.quaternion).multiplyScalar(dx);O.x+=v.x;O.z+=v.z;v.set(0,1,0).applyQuaternion(C.quaternion).multiplyScalar(dy);O.x+=v.x;O.y+=v.y;O.z+=v.z;if(Math.abs(x0+x1)+Math.abs(y0+y1)<.01)break}};
  function light(b){const c=b.getCenter(new T.Vector3()),r=b.getSize(new T.Vector3()).length()/2+1;sun.position.set(c.x+r*.62,c.y+r*1.25,c.z+r*.5);sun.target.position.copy(c);sun.target.updateMatrixWorld();Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:.1,far:r*3.2});sun.shadow.camera.updateProjectionMatrix();Rn.shadowMap.needsUpdate=true}
  V.look=(x,z,r)=>{O.x=x/1000;O.z=z/1000;O.y=1;if(r)O.r=r/1000;dirty=true};
  const pos=()=>{const s=Math.sin(O.b);C.position.set(O.x+O.r*s*Math.sin(O.a),O.y+O.r*Math.cos(O.b),O.z+O.r*s*Math.cos(O.a));C.near=Math.max(.05,O.r/200);C.far=O.r*4+200;C.lookAt(O.x,O.y,O.z);C.updateProjectionMatrix()};
  const P=new Map();let moved=0,pin=0,cx=0,cy=0;
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY,e.button]);if(P.size===1)moved=0;pin=0});
  cv.addEventListener('pointermove',e=>{const p=P.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];if(P.size===1){moved+=Math.abs(dx)+Math.abs(dy);if(moved>4){if(p[2]===2||p[2]===1||e.shiftKey)pan(dx,dy);else{O.a-=dx*.0065;O.b=Math.max(.03,Math.min(1.52,O.b-dy*.0055))}dirty=true}}p[0]=e.clientX;p[1]=e.clientY;
    if(P.size===2){const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;if(pin){O.r=Math.max(1.2,Math.min(400,O.r*pin/d));pan(mx-cx,my-cy)}pin=d;cx=mx;cy=my;moved=99;dirty=true}});
  const up=e=>{const p=P.get(e.pointerId);P.delete(e.pointerId);pin=0;if(p&&moved<5&&e.type==='pointerup'&&opt.pick)opt.pick(V.hit(e.clientX,e.clientY))};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('contextmenu',e=>e.preventDefault());
  cv.addEventListener('wheel',e=>{e.preventDefault();O.r=Math.max(1.2,Math.min(400,O.r*Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.0022)));dirty=true},{passive:false});
  function pan(dx,dy){const k=O.r*2*Math.tan(C.fov*Math.PI/360)/cv.clientHeight,s=Math.sin(O.a),c=Math.cos(O.a),f=1/Math.max(.35,Math.cos(O.b));O.x-=(dx*c+dy*f*s)*k;O.z-=(-dx*s+dy*f*c)*k}
  const ray=new T.Raycaster();
  V.hit=(x,y)=>{const r=cv.getBoundingClientRect();pos();ray.setFromCamera(new T.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2),C);const l=ray.intersectObjects([...W.children.filter(m=>m.isMesh&&m.visible&&m.userData.c!=='piso'&&m.userData.c!=='losa'),...NEW.children.filter(g=>g.visible).flatMap(g=>g.children.filter(m=>m.isMesh)),...NET.children.filter(g=>g.visible).flatMap(g=>g.children.filter(m=>m.isInstancedMesh))],false).find(l=>!gh||l.object.isInstancedMesh||NETC(l.object.userData.c));if(!l)return null;const u=l.object.userData;if(u.ids)return u.ids[l.instanceId];if(u.id)return u.id;const i=l.faceIndex*3,q=u.g.at.find(q=>i>=q[1]&&i<q[1]+q[2]);return q?q[0]:null};
  let w=0,h=0;
  V.size=()=>{const a=cv.clientWidth,b=cv.clientHeight;if(!a||!b||a===w&&b===h)return;const big=Math.abs(a*b-w*h)>w*h*.4;w=a;h=b;Rn.setSize(a,b,false);C.aspect=a/b;C.updateProjectionMatrix();if(big&&V.R)frame();dirty=true};
  V.draw=()=>{V.size();if(!w)return;PX.value=2*Math.tan(C.fov*Math.PI/360)/h;pos();Rn.render(S,C);dirty=false};
  V.tick=()=>{if(dirty)V.draw()};V.poke=()=>{dirty=true};
  V.shot=(a,b)=>{const r=Rn.getPixelRatio();Rn.setPixelRatio(1);Rn.setSize(a,b,false);C.aspect=a/b;C.updateProjectionMatrix();PX.value=2*Math.tan(C.fov*Math.PI/360)/b*1.4;pos();const cc=new T.Color();Rn.getClearColor(cc);Rn.setClearColor(0xffffff,1);Rn.shadowMap.needsUpdate=true;Rn.render(S,C);const o=document.createElement('canvas');o.width=a;o.height=b;o.getContext('2d').drawImage(cv,0,0);Rn.setClearColor(0,0);Rn.setPixelRatio(r);Rn.setSize(w,h,false);C.aspect=w/h;C.updateProjectionMatrix();dirty=true;return o};
  V.kill=()=>{[W,NEW,FL,REST,NET].forEach(clear);Rn.dispose();if(Rn.forceContextLoss)Rn.forceContextLoss()};
  return V;
}
root.Vista3D=Vista;
})(self);

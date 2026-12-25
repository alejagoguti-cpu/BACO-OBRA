/* Lector de IFC: corre aparte de la pantalla. Entra un archivo y salen planos por piso, con muros editables.
   Necesita web-ifc (lib/), geo.js y lib/geom.js. Medidas en mm; planta = x,z; altura = y. */
(function(self){
'use strict';
const G=self.Geo,Lib=self.Lib,S=Lib.S,R=Math.round,H=Math.hypot,PI=Math.PI,CUT=1200;
const say=(p,m)=>self.onavance&&self.onavance(p,m);

/* .ifczip: saca el IFC de adentro */
async function unzip(blob){
  const rd=async(a,b)=>new DataView(await blob.slice(a,b).arrayBuffer()),n=blob.size,t0=Math.max(0,n-66000),t=await rd(t0,n);let e=-1;for(let i=t.byteLength-22;i>=0;i--)if(t.getUint32(i,true)===0x06054b50){e=i;break}
  if(e<0)throw Error('El archivo comprimido está dañado.');const cnt=t.getUint16(e+10,true),size=t.getUint32(e+12,true),off=t.getUint32(e+16,true),d=await rd(off,off+size);let p=0;
  for(let i=0;i<cnt;i++){const m=d.getUint16(p+10,true),cs=d.getUint32(p+20,true),nl=d.getUint16(p+28,true),xl=d.getUint16(p+30,true),cl=d.getUint16(p+32,true),lo=d.getUint32(p+42,true);let name='';for(let k=0;k<nl;k++)name+=String.fromCharCode(d.getUint8(p+46+k));p+=46+nl+xl+cl;
    if(!/\.ifc$/i.test(name)||/^__MACOSX/.test(name))continue;const h=await rd(lo,lo+30),st=lo+30+h.getUint16(26,true)+h.getUint16(28,true),q=blob.slice(st,st+cs);return m===0?q:await new Response(q.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob()}
  throw Error('Ese archivo comprimido no trae un IFC adentro.');
}

/* ---------- Clases ---------- */
const TYPE={IFCWALL:'muro',IFCWALLSTANDARDCASE:'muro',IFCWALLELEMENTEDCASE:'muro',IFCCURTAINWALL:'ventana',IFCPLATE:'ventana',IFCMEMBER:'viga',IFCDOOR:'puerta',IFCDOORSTANDARDCASE:'puerta',IFCWINDOW:'ventana',IFCWINDOWSTANDARDCASE:'ventana',IFCCOLUMN:'columna',IFCCOLUMNSTANDARDCASE:'columna',IFCPILE:'viga',IFCFOOTING:'viga',IFCBEAM:'viga',IFCBEAMSTANDARDCASE:'viga',IFCSLAB:'losa',IFCSLABSTANDARDCASE:'losa',IFCSLABELEMENTEDCASE:'losa',IFCROOF:'losa',IFCCOVERING:'acabado',IFCSTAIR:'escalera',IFCSTAIRFLIGHT:'escalera',IFCRAMP:'escalera',IFCRAMPFLIGHT:'escalera',IFCRAILING:'baranda',
  IFCFURNISHINGELEMENT:'mueble',IFCFURNITURE:'mueble',IFCSYSTEMFURNITUREELEMENT:'mueble',IFCELECTRICAPPLIANCE:'mueble',IFCSANITARYTERMINAL:'bano',IFCWASTETERMINAL:'bano',IFCSTACKTERMINAL:'bano',IFCBUILDINGELEMENTPROXY:'otro',IFCTRANSPORTELEMENT:'otro',IFCSHADINGDEVICE:'otro',IFCMEDICALDEVICE:'mueble',
  IFCLIGHTFIXTURE:'elec',IFCLAMP:'elec',IFCOUTLET:'elec',IFCSWITCHINGDEVICE:'elec',IFCJUNCTIONBOX:'elec',IFCELECTRICDISTRIBUTIONBOARD:'elec',IFCCOMMUNICATIONSAPPLIANCE:'elec',IFCAUDIOVISUALAPPLIANCE:'elec',IFCALARM:'elec',IFCSENSOR:'elec',IFCPROTECTIVEDEVICE:'elec',IFCCONTROLLER:'elec',IFCACTUATOR:'elec',IFCDISTRIBUTIONCONTROLELEMENT:'elec',
  IFCFLOWTERMINAL:'aparato',IFCDISTRIBUTIONELEMENT:'aparato',IFCDISTRIBUTIONFLOWELEMENT:'aparato',IFCENERGYCONVERSIONDEVICE:'aparato',IFCFLOWMOVINGDEVICE:'aparato',IFCFLOWSTORAGEDEVICE:'aparato',IFCFLOWTREATMENTDEVICE:'aparato',IFCPUMP:'aparato',IFCTANK:'aparato',IFCUNITARYEQUIPMENT:'aparato',IFCSPACEHEATER:'aparato',IFCBOILER:'aparato',IFCCHILLER:'aparato',IFCFAN:'aparato',IFCFIRESUPPRESSIONTERMINAL:'red',IFCAIRTERMINAL:'red',
  IFCPIPESEGMENT:'red',IFCPIPEFITTING:'red',IFCDUCTSEGMENT:'red',IFCDUCTFITTING:'red',IFCCABLECARRIERSEGMENT:'red',IFCCABLECARRIERFITTING:'red',IFCCABLESEGMENT:'red',IFCCABLEFITTING:'red',IFCFLOWSEGMENT:'red',IFCFLOWFITTING:'red',IFCFLOWCONTROLLER:'red',IFCVALVE:'red',IFCDAMPER:'red',IFCFLOWMETER:'red',IFCAIRTERMINALBOX:'red',IFCDUCTSILENCER:'red'};
const KIND={muro:'Muro',puerta:'Puerta',ventana:'Ventana',columna:'Columna',viga:'Viga',losa:'Losa',piso:'Piso',acabado:'Acabado',zocalo:'Zócalo',escalera:'Escalera',baranda:'Baranda',mueble:'Mueble',bano:'Aparato sanitario',elec:'Aparato eléctrico',otro:'Pieza'};
const MAX={mueble:620,bano:420,puerta:420,ventana:420,acabado:60,elec:60,otro:400,baranda:500,zocalo:40,escalera:900,viga:120};
/* red según su sistema o su nombre: nombres de Revit en español y en inglés */
const netOf=(ty,s)=>{const t=r=>r.test(s);
  if(t(/incendio|\brci\b|\bpci\b|fire|sprinkler|rociador|gabinete contra/i))return'rci';
  if(/DUCT|AIR|DAMPER/.test(ty)||!/PIPE|CABLE/.test(ty)&&t(/\bduct|conducto|rejilla|difusor|diffuser|grille|\baire\b|\bair\b|extracci|impulsi|retorno|exhaust|\bvac\b|hvac/i))return'ductos';
  if(/CABLE/.test(ty)||t(/conduit|tubo (con|sin) |tubo el|coraza|el[eé]ctric|cable|bandeja|\btray\b|\bemt\b|\bdatos\b|\bdata\b|\bvoz\b|power|iluminaci/i))return'conduit';
  if(t(/hydronic|hidr[oó]nic|chilled|helada|refriger|\bgas\b/i))return'otras';if(t(/caliente|\bacs\b|\bhot\b|recircul/i))return'acs';if(t(/fr[ií]a|\baf\b|cold|potable/i))return'af';
  if(t(/sanitar|saneam|desag|drain|waste|sewer|negra|residual|servida|\bgris|soil|\bsan\b|pluvial|lluvia|storm|sif[oó]n|ventilaci|\bvent\b|novafort/i))return'san';
  if(t(/domestic|suministro|supply|water|agua|hidr/i))return'af';return/FIRE/.test(ty)?'rci':'otras'};
const flat=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

/* ---------- Matrices ---------- */
const mul=(a,b)=>{const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
/* inversa de giro + escala + traslado */
function inv(m){const a=m[0],b=m[4],c=m[8],d=m[1],e=m[5],f=m[9],g=m[2],h=m[6],i=m[10],D=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);if(Math.abs(D)<1e-12)return null;const q=[(e*i-f*h)/D,(f*g-d*i)/D,(d*h-e*g)/D,0,(c*h-b*i)/D,(a*i-c*g)/D,(b*g-a*h)/D,0,(b*f-c*e)/D,(c*d-a*f)/D,(a*e-b*d)/D,0,0,0,0,1];q[12]=-(q[0]*m[12]+q[4]*m[13]+q[8]*m[14]);q[13]=-(q[1]*m[12]+q[5]*m[13]+q[9]*m[14]);q[14]=-(q[2]*m[12]+q[6]*m[13]+q[10]*m[14]);return q}

/* ---------- Tubos ---------- */
function tube(q){const k=q.v.length/3;if(k<6)return null;let cx=0,cy=0,cz=0;for(let i=0;i<k;i++){cx+=q.v[i*3]/k;cy+=q.v[i*3+1]/k;cz+=q.v[i*3+2]/k}
  const C=[0,0,0,0,0,0];for(let i=0;i<k;i++){const x=q.v[i*3]-cx,y=q.v[i*3+1]-cy,z=q.v[i*3+2]-cz;C[0]+=x*x;C[1]+=x*y;C[2]+=x*z;C[3]+=y*y;C[4]+=y*z;C[5]+=z*z}
  let a=[1,.9,1.1];for(let i=0;i<50;i++){const x=C[0]*a[0]+C[1]*a[1]+C[2]*a[2],y=C[1]*a[0]+C[3]*a[1]+C[4]*a[2],z=C[2]*a[0]+C[4]*a[1]+C[5]*a[2],l=H(x,y,z)||1;a=[x/l,y/l,z/l]}
  let s0=1e9,s1=-1e9,r=0;for(let i=0;i<k;i++){const x=q.v[i*3]-cx,y=q.v[i*3+1]-cy,z=q.v[i*3+2]-cz,s=x*a[0]+y*a[1]+z*a[2];s0=Math.min(s0,s);s1=Math.max(s1,s);r=Math.max(r,H(x-s*a[0],y-s*a[1],z-s*a[2]))}
  return s1-s0>r*2.4&&r<700?[cx+a[0]*s0,cy+a[1]*s0,cz+a[2]*s0,cx+a[0]*s1,cy+a[1]*s1,cz+a[2]*s1,r*2].map(R):null}

/* ---------- Lectura ---------- */
/* opt.org: origen del proyecto, para que arquitectura y redes queden en su sitio. opt.own: medir desde el origen interno del propio archivo
   (un .rvt siempre queda así; un IFC dice en su sitio dónde queda ese punto). opt.fix: opt.org ya es exacto, no se busca más.
   opt.floors: pisos que ya existen {id,name,elev}. opt.box: lo que ya ocupa el edificio en planta. opt.solo: si trae muros, no se acomoda a lo que había.
   opt.wait: si el archivo no trae muros, avisa sin leerlo */
async function leer(file,W,api,opt){opt=opt||{};
  say(1,'Abriendo el archivo');if(/zip$/i.test(file.name||''))file=await unzip(file);
  const head=await file.slice(0,2000).text();if(!/ISO-10303-21/.test(head))throw Error('Este archivo no es un IFC válido. Vuelve a exportarlo desde Revit.');
  /* entra por trozos: así cabe un archivo grande */
  const rd=self.FileReaderSync?new FileReaderSync:null;let w0=-1,win=null;const STEP=1<<25;
  const cb=(o,n)=>{if(o>=file.size)return new Uint8Array(0);n=Math.min(n,file.size-o);if(!win||o<w0||o+n>w0+win.length){w0=o;win=new Uint8Array(rd.readAsArrayBuffer(file.slice(o,Math.min(file.size,o+Math.max(n,STEP)))))}return win.subarray(o-w0,o-w0+n)};
  const cfg={COORDINATE_TO_ORIGIN:false,CIRCLE_SEGMENTS:14},m=rd?api.OpenModelFromCallback(cb,cfg):api.OpenModel(new Uint8Array(await file.arrayBuffer()),cfg);if(m<0)throw Error('No se pudo leer este IFC. Prueba a exportarlo como IFC2x3 o IFC4.');
  const line=id=>{try{return api.GetLine(m,id)}catch(e){return null}},val=x=>x&&typeof x==='object'&&'value'in x?x.value:x,txt=x=>{const s=val(x);return s==null?'':String(s)},ids=(...t)=>{const o=[];for(const k of t){if(!W[k])continue;const v=api.GetLineIDsWithType(m,W[k]);for(let i=0;i<v.size();i++)o.push(v.get(i))}return o};
  const walls=ids(...Object.keys(TYPE).filter(k=>TYPE[k]==='muro')).length;if(!walls&&opt.wait){try{api.CloseModel(m)}catch(e){}return{wait:1}}
  const TN={};for(const k in W)if(/^IFC[A-Z0-9]+$/.test(k)&&typeof W[k]==='number')TN[W[k]]=k;
  say(4,'Buscando los pisos');
  /* metros por unidad del archivo */
  let U=1;for(const id of ids('IFCUNITASSIGNMENT')){const u=line(id);for(const r of(u&&u.Units)||[]){const x=line(val(r));if(!x||!/LENGTH/.test(txt(x.UnitType)))continue;if(x.ConversionFactor){const c=line(val(x.ConversionFactor)),b=c&&line(val(c.UnitComponent));U=(+val(c&&c.ValueComponent)||1)*(b&&/MILLI/.test(txt(b.Prefix))?.001:1)}else U=/MILLI/.test(txt(x.Prefix))?.001:/CENTI/.test(txt(x.Prefix))?.01:/DECI/.test(txt(x.Prefix))?.1:1}}
  /* posición de un nivel: suma de sus ubicaciones; el giro lleva el modelo a sus propios ejes */
  const place=id=>{let a=0,x=0,y=0,z=0;const L=[];for(let k=0;id&&k<20;k++){const p=line(id);if(!p)break;const r=line(val(p.RelativePlacement));if(r){const c=line(val(r.Location)),q=c?(c.Coordinates||[]).map(val):[0,0,0],d=r.RefDirection&&line(val(r.RefDirection)),v=d?(d.DirectionRatios||[]).map(val):[1,0,0];L.push([q[0]||0,q[1]||0,q[2]||0,Math.atan2(v[1]||0,v[0]||0)])}id=val(p.PlacementRelTo)}for(const[qx,qy,qz,g]of L.reverse()){const c=Math.cos(a),s=Math.sin(a);x+=qx*c-qy*s;y+=qx*s+qy*c;z+=qz;a+=g}return{x:x*U,y:y*U,z:z*U,a}};
  const NIV=[];for(const id of ids('IFCBUILDINGSTOREY')){const s=line(id);if(!s)continue;const p=place(val(s.ObjectPlacement));NIV.push({id,name:txt(s.LongName)||txt(s.Name)||'Piso',alt:txt(s.Name),z:p.z,elev:(+val(s.Elevation)||0)*U,p})}
  if(NIV.length>1&&NIV.every(n=>Math.abs(n.z-NIV[0].z)<.01)&&NIV.some(n=>Math.abs(n.elev-NIV[0].elev)>.5))for(const n of NIV)n.z+=n.elev;
  if(!NIV.length)NIV.push({id:0,name:'Piso 1',z:null,elev:0,p:{x:0,y:0,z:0,a:0}});NIV.sort((a,b)=>a.z-b.z);
  const O0=NIV[0].p,own0=!opt.fix&&(!opt.org||!!opt.own),O={},box=opt.solo&&walls?null:opt.box;let cO=1,sO=0,dz0=0;const from=F=>{O.x=F.x;O.y=F.y;O.a=F.a||0;cO=Math.cos(O.a);sO=Math.sin(O.a)};from(own0?O0:opt.org);
  let title='';for(const id of ids('IFCPROJECT')){const p=line(id);title=txt(p&&p.LongName)||txt(p&&p.Name)}
  /* a qué piso, muro y conjunto pertenece cada pieza */
  const home=new Map(),par=new Map(),host=new Map(),sys=new Map(),NI=new Map(NIV.map((n,i)=>[n.id,i]));
  for(const id of ids('IFCRELAGGREGATES','IFCRELNESTS')){const r=line(id);if(r)for(const o of r.RelatedObjects||[])par.set(val(o),val(r.RelatingObject))}
  for(const id of ids('IFCRELCONTAINEDINSPATIALSTRUCTURE')){const r=line(id);if(r)for(const o of r.RelatedElements||[])home.set(val(o),val(r.RelatingStructure))}
  const hole=new Map();for(const id of ids('IFCRELVOIDSELEMENT')){const r=line(id);if(r)hole.set(val(r.RelatedOpeningElement),val(r.RelatingBuildingElement))}for(const id of ids('IFCRELFILLSELEMENT')){const r=line(id);if(r)host.set(val(r.RelatedBuildingElement),hole.get(val(r.RelatingOpeningElement)))}
  for(const id of ids('IFCRELASSIGNSTOGROUP')){const r=line(id),t=r&&TN[api.GetLineType(m,val(r.RelatingGroup))];if(!t||!/SYSTEM|CIRCUIT/.test(t))continue;const g=line(val(r.RelatingGroup)),n=[txt(g.Name),txt(g.ObjectType),txt(g.LongName),txt(g.PredefinedType)].join(' ');for(const o of r.RelatedObjects||[])sys.set(val(o),(sys.get(val(o))||'')+' '+n)}
  const level=id=>{for(let k=0;id&&k<12;k++){if(NI.has(id))return NI.get(id);id=home.get(id)||par.get(id)}return-1};
  /* tipos: familia y nombre */
  const tyName=new Map();for(const id of ids('IFCRELDEFINESBYTYPE')){const r=line(id);if(!r)continue;const t=line(val(r.RelatingType)),n=t?txt(t.Name):'';if(n)for(const o of r.RelatedObjects||[])tyName.set(val(o),n)}
  const total=api.GetAllLines(m).size();

  /* ---------- Geometría ---------- */
  const cache=new Map(),geo=(p)=>{let g=cache.get(p.geometryExpressID);if(!g){const e=api.GetGeometry(m,p.geometryExpressID),V=api.GetVertexArray(e.GetVertexData(),e.GetVertexDataSize()),X=api.GetIndexArray(e.GetIndexData(),e.GetIndexDataSize()),v=new Float32Array(V.length/2);for(let i=0,j=0;i<V.length;i+=6){v[j++]=V[i];v[j++]=V[i+1];v[j++]=V[i+2]}g={v,t:X.slice()};e.delete&&e.delete();if(v.length<9e5&&cache.size<4000)cache.set(p.geometryExpressID,g)}return g};
  /* de metros del archivo a mm del proyecto: web-ifc ya entrega y hacia arriba y z = -norte */
  const pt=(x,y,z,o)=>{const a=x-O.x,b=-z-O.y;o.push((a*cO+b*sO)*1000,y*1000,-(-a*sO+b*cO)*1000)};
  const hex=c=>'#'+[c.x,c.y,c.z].map(x=>Math.max(0,Math.min(255,R(x*255))).toString(16).padStart(2,'0')).join('');
  let n=0,skipped=0,got=0,BUF=[];const need=ids(...Object.keys(TYPE)).length||1;let last=0;
  const one=fm=>{const id=fm.expressID,ty=TN[api.GetLineType(m,id)]||'';n++;if(performance.now()-last>120){last=performance.now();say(8+88*Math.min(1,n/need),'Leyendo piezas: '+n.toLocaleString('es-CO')+' de '+need.toLocaleString('es-CO'))}
    let c=TYPE[ty];if(!c)return;const gs=fm.geometries,k=gs.size();if(!k)return;const e=line(id),nm=txt(e&&e.Name),ot=txt(e&&e.ObjectType),tn=tyName.get(id)||'';
    /* Revit escribe Familia:Tipo:ID */
    const q=nm.split(':'),rev=q.length>=3&&/^\d+$/.test(q[q.length-1]),fam=rev?q[0]:(tn||ot).split(':').length>1?(tn||ot).split(':')[0]:'',typ=rev?q.slice(1,-1).join(':'):(tn||ot).split(':').pop()||nm,tag=txt(e&&e.Tag)||(rev?q[q.length-1]:''),all=nm+' '+ot+' '+tn;
    const P=par.get(id),PT=P&&TN[api.GetLineType(m,P)]||'';
    if(c==='viga'&&ty==='IFCMEMBER'&&PT==='IFCCURTAINWALL')c='ventana';if(ty==='IFCPLATE'&&PT!=='IFCCURTAINWALL')c='otro';if(c==='losa'&&PT==='IFCSTAIR')c='escalera';if(c==='losa'&&/LANDING/.test(txt(e&&e.PredefinedType)))c='escalera';
    if(ty==='IFCCOVERING'){const p=txt(e&&e.PredefinedType);if(/CEILING/.test(p)||/techo|cielo ?ras|ceiling/i.test(all))return;c=/FLOORING/.test(p)?'losa':/SKIRTING/.test(p)?'zocalo':'acabado'}
    if(c==='aparato'){c=/lavamanos|lavabo|lavaplatos|lavadero|sanitari|inodoro|orinal|ducha|regader|\btina\b|bañera|toilet|sink|shower|bath|urinal|basin|lavator|\bwc\b|grifer|faucet/i.test(all)?'bano':/luminari|l[aá]mpara|light|lamp|aplique|spot|\bled\b|toma|enchufe|outlet|interrup|switch|receptacle|tablero|panel ?board|el[eé]ctric|datos|data|c[aá]mara|parlante|speaker|detector|sensor|estrobo/i.test(all)?'elec':/rociador|sprinkler|rejilla|difusor|diffuser|grille|air terminal/i.test(all)?'red':'otro'}
    if(c==='mueble'&&/luminari|l[aá]mpara de techo|ceiling light/i.test(all))c='elec';
    const lv=level(id),mats={};let col='',best=0;
    /* pieza repetida: misma forma en otro sitio */
    let key='',M0=null;const parts=[];for(let i=0;i<k;i++){const p=gs.get(i),T=Array.from(p.flatTransformation);if(p.color.w<.02)continue;parts.push([p,T]);if(!M0)M0=T}
    if(!parts.length)return;let I=null;if(['mueble','bano','elec','otro','puerta','ventana'].includes(c)){I=inv(M0);if(I)key=c+'|'+parts.map(([p,T])=>p.geometryExpressID+':'+mul(I,T).map(x=>R(x*1e3)).join()).join('|')}
    const v=[],t=[];let nv=0;for(const[p,T]of parts){const g=geo(p),o=v.length/3,flip=T[0]*(T[5]*T[10]-T[9]*T[6])-T[4]*(T[1]*T[10]-T[9]*T[2])+T[8]*(T[1]*T[6]-T[5]*T[2])<0;for(let i=0;i<g.v.length;i+=3){const x=g.v[i],y=g.v[i+1],z=g.v[i+2];pt(T[0]*x+T[4]*y+T[8]*z+T[12],T[1]*x+T[5]*y+T[9]*z+T[13],T[2]*x+T[6]*y+T[10]*z+T[14],v)}for(let i=0;i<g.t.length;i+=3)flip?t.push(g.t[i]+o,g.t[i+2]+o,g.t[i+1]+o):t.push(g.t[i]+o,g.t[i+1]+o,g.t[i+2]+o);nv+=g.t.length;if(p.color.w>.35||!col){const h=hex(p.color);mats[h]=(mats[h]||0)+g.t.length;if(mats[h]>best){best=mats[h];col=h}}}
    if(!t.length)return;for(let i=0;i<9;i++)if(!isFinite(v[i]))return;
    const e1=c==='red'?{id,c,k:netOf(ty,(sys.get(id)||'')+' '+all),lv,v,t,tag}:{id,c,ty,fam:fam.trim(),typ:typ.trim(),nm,tag,lv,col,v,t,key,M:key?M0:null,host:host.get(id)||0,cw:PT==='IFCCURTAINWALL'?P:ty==='IFCCURTAINWALL'?id:0,p:P};got++;
    if(BUF){BUF.push(e1);if(BUF.length>=400&&NIV[0].z!==null)start()}else place1(e1)};
  /* ---------- Pisos ---------- */
  let L=[],LV=[];const done=new Map(),Z0=()=>dz0+(own0?NIV.reduce((a,b)=>Math.abs(b.elev)<Math.abs(a.elev)-.01?b:a).z:opt.org.z0);
  function start(){const Q=BUF;BUF=null;
    if(NIV[0].z===null){let y=1/0;for(const e of Q)for(let i=1;i<e.v.length;i+=3)y=Math.min(y,e.v[i]);NIV[0].z=isFinite(y)?y/1000:0}
    /* centro de lo leído: si el modelo está lejos del origen, se acerca; si no cae sobre el edificio que ya existe, se alinea */
    const mid1=()=>{const X=[],Y=[];for(const e of Q){const b=G.box(e.v);X.push((b[0][0]+b[1][0])/2);Y.push((b[0][2]+b[1][2])/2)}const h=l=>l.sort((a,b)=>a-b)[l.length>>1]||0;return[h(X),h(Y)]},move=(dx,dz)=>{O.x+=(dx*cO+dz*sO)/1000;O.y+=(dx*sO-dz*cO)/1000;for(const e of Q)for(let i=0;i<e.v.length;i+=3){e.v[i]-=dx;e.v[i+2]-=dz}},
      /* lo ya leído, visto desde otro origen */to=F=>{const c=Math.cos(F.a||0),s=Math.sin(F.a||0);for(const e of Q)for(let i=0;i<e.v.length;i+=3){const x=e.v[i],z=e.v[i+2],a=(x*cO+z*sO)/1000+O.x-F.x,b=(x*sO-z*cO)/1000+O.y-F.y;e.v[i]=(a*c+b*s)*1000;e.v[i+2]=-(-a*s+b*c)*1000}from(F)};
    let c=mid1();if(opt.fix);else if(!box){if(own0&&H(c[0],c[1])>150000)move(c[0],c[1])}
    else{const b=box,w=Math.max(4000,(b[2]-b[0])*.12),d=Math.max(4000,(b[3]-b[1])*.12),inn=p=>p[0]>b[0]-w&&p[0]<b[2]+w&&p[1]>b[1]-d&&p[1]<b[3]+d;if(!inn(c)){const F=own0?opt.org:O0;if(F){to(F);c=mid1();moved=1}if(!inn(c)){move(c[0]-(b[0]+b[2])/2,c[1]-(b[1]+b[3])/2);moved=2}}}
    levels();for(const e of Q)place1(e)}
  let moved=0;
  /* los pisos salen de los niveles del archivo. Niveles casi a la misma altura son uno solo; los que ya existen en el proyecto se respetan */
  function levels(){let z0=Z0();
    /* mismos nombres, otra altura de referencia (por ejemplo, metros sobre el mar): se bajan todos juntos */
    if(!opt.fix&&(opt.floors||[]).length){const D=[];for(const l of NIV){const f=opt.floors.find(f=>flat(f.name)===flat(l.name));if(f)D.push(f.elev-(l.z-z0)*1000)}D.sort((a,b)=>a-b);const m=D[D.length>>1];if(D.length&&Math.abs(m)>(own0?20:1600)&&D.filter(d=>Math.abs(d-m)<20).length>=Math.max(own0?1:2,D.length*.6)){dz0=-m/1000;z0=Z0()}}
    const cn=new Array(NIV.length).fill(0);for(const[id]of home){const i=level(id);if(i>=0)cn[i]++}
    const F=(opt.floors||[]).map(f=>({key:f.id,name:f.name,e:f.elev})),own=NIV.map((l,i)=>({name:l.name,e:R((l.z-z0)*1000),n:cn[i],i}));LV=new Array(NIV.length).fill(null);
    if(F.length){const lo=Math.min(...F.map(f=>f.e)),hi=Math.max(...F.map(f=>f.e));for(const l of own){let q=F.find(f=>!f.nw&&flat(f.name)===flat(l.name)&&Math.abs(f.e-l.e)<1600);if(!q){let d=500;for(const f of F)if(Math.abs(f.e-l.e)<d){d=Math.abs(f.e-l.e);q=f}}if(!q&&(walls||l.e<lo-1200||l.e>hi+3600)&&l.n){q={key:null,name:l.name,e:l.e,nw:1};F.push(q)}LV[l.i]=q||null}}
    else{const k=own.filter(l=>l.n).length?own.filter(l=>l.n):own.slice(0,1);let q=null;for(const l of k){if(q&&l.e-q.e<750){if(l.n>q.n){q.name=l.name;q.e=l.e;q.n=l.n}LV[l.i]=q}else{q={key:null,name:l.name,e:l.e,n:l.n};F.push(q);LV[l.i]=q}}}
    F.sort((a,b)=>a.e-b.e);const abs=R(z0*1000);L=F.map((f,i)=>{let next=1/0;for(const q of F){const d=q.e-f.e;if(d>2050&&d<next)next=d}return Object.assign(f,{id:i,e0:f.e+abs,h:isFinite(next)&&next<9000?R(next):3000,out:[],net:{},rooms:[]})});LV=LV.map(f=>f?f.id:-1)}
  /* sin nivel: el piso más alto que quede por debajo de la pieza */
  const under=y=>{let k=0;L.forEach((l,i)=>{if(y>=l.e0)k=i});return k};
  function place1(e){const b=e.b=G.box(e.v);e.lv=e.lv>=0&&LV[e.lv]>=0?LV[e.lv]:under(e.c==='red'?(b[0][1]+b[1][1])/2+100:b[0][1]+300);if(e.c==='red')return net1(e);
    const y0=e.b[0][1],y1=e.b[1][1];for(let i=0;i<L.length;i++){const l=L[i],lo=y0-l.e0,hi=y1-l.e0,own=i===e.lv;if(!own){if(!(['muro','columna','escalera'].includes(e.c)||e.c==='ventana'&&e.cw))continue;if(lo>CUT-50||hi<CUT+50)continue;if(e.c==='columna'&&hi<CUT+600)continue}
      try{const r=piece(e,l,own,lo,hi);if(r)l.out.push(r)}catch(x){skipped++}}}
  function net1(p){const l=L[p.lv],q=l.net[p.k]=l.net[p.k]||{n:0,S:[],i:[],v:[],t:[]};q.n++;for(let i=1;i<p.v.length;i+=3)p.v[i]-=l.e0;const w=G.weld(p.v,p.t,1),t=tube(w);if(t){q.S.push(...t);q.i.push(p.tag||'')}else{const s=G.slim(w.v,w.t,40,3,S),o=q.v.length/3;if(o+s.v.length/3<64000){for(const x of s.v)q.v.push(R(x));for(const x of s.t)q.t.push(x+o)}}}
  api.StreamAllMeshes(m,one);if(BUF)start();
  /* espacios: dan nombre y número a los cuartos */
  const SP=[];if(W.IFCSPACE)try{api.StreamAllMeshesWithTypes(m,[W.IFCSPACE],fm=>{const e=line(fm.expressID),v=[],t=[];for(let i=0;i<fm.geometries.size();i++){const p=fm.geometries.get(i),T=p.flatTransformation,g=geo(p),o=v.length/3;for(let j=0;j<g.v.length;j+=3){const x=g.v[j],y=g.v[j+1],z=g.v[j+2];pt(T[0]*x+T[4]*y+T[8]*z+T[12],T[1]*x+T[5]*y+T[9]*z+T[13],T[2]*x+T[6]*y+T[10]*z+T[14],v)}for(const q of g.t)t.push(q+o)}const q=level(fm.expressID);if(t.length)SP.push({num:txt(e.Name),name:txt(e.LongName),lv:q>=0?LV[q]:-1,v,t})})}catch(e){}
  cache.clear();try{api.CloseModel(m)}catch(e){}
  if(!got)throw Error('El archivo abrió, pero no trae piezas en 3D. Al exportar desde Revit, elige una vista 3D o exporta todo el proyecto.');
  for(const s of SP){if(s.lv<0||s.lv>=L.length)continue;const w=G.weld(s.v,s.t,1),b=G.box(w.v),r=G.section(w.v,w.t,b[0][1]+Math.min(1000,(b[1][1]-b[0][1])/2),true).loops.sort((a,b)=>Math.abs(G.area(b))-Math.abs(G.area(a)))[0];if(!r)continue;const c=mid(r);L[s.lv].rooms.push([s.num,s.name&&s.name!==s.num?s.name:'',R(c[0]),R(c[1]),+(Math.abs(G.area(r))/1e6).toFixed(2)])}
  say(98,'Terminando');const res=[];for(const l of L){const nets=Object.keys(l.net);if(!l.out.length&&!nets.length&&!l.rooms.length)continue;hosts(l.out);
    const pal=[],ix={};for(const e of l.out){const c=e.m||'';if(!(c in ix)){ix[c]=pal.length;pal.push([c,c||null])}e.m=ix[c];delete e.q0}
    const pk=G.pack(l.out),j={id:'ifc',name:l.name,elev:l.e,h:l.h,mats:pal,rooms:l.rooms,...pk};let mts=0;const kinds={};if(nets.length){j.net={cats:{}};for(const k of nets){const q=l.net[k],o=q.v.length?G.box(q.v)[0].map(Math.floor):null;let mx=0;if(o)for(let i=0;i<q.v.length;i++)mx=Math.max(mx,q.v[i]-o[i%3]);const st=Math.max(1,Math.ceil(mx/65000));let ml=0;for(let i=0;i<q.S.length;i+=7)ml+=H(q.S[i+3]-q.S[i],q.S[i+4]-q.S[i+1],q.S[i+5]-q.S[i+2])/1000;mts+=ml;kinds[k]=+ml.toFixed(1);
      j.net.cats[k]={n:q.n,S:G.b64(new Uint16Array(Int32Array.from(q.S).buffer)),i:q.i,m:o?{o,q:st,p:G.b64(Uint16Array.from(q.v,(x,i)=>R((x-o[i%3])/st))),x:G.b64(Uint16Array.from(q.t))}:null}}}
    const cnt={};for(const e of l.out)cnt[e.c]=(cnt[e.c]||0)+1;let bx=null;for(const e of pk.els)if(e.c==='muro'){const x=[e.o[0],e.o[2],e.o[0]+e.d[0],e.o[2]+e.d[2]];bx=bx?[Math.min(bx[0],x[0]),Math.min(bx[1],x[1]),Math.max(bx[2],x[2]),Math.max(bx[3],x[3])]:x}
    res.push({key:l.key,name:l.name,elev:j.elev,h:l.h,n:l.out.length,cnt,walls:l.out.filter(e=>e.w).length,rooms:l.rooms.length,nets:kinds,len:mts,box:bx,json:JSON.stringify(j)})}
  say(100,'Listo');return{title,walls,org:{x:O.x,y:O.y,a:O.a,z0:Z0()},moved,levels:res,n,skipped,lines:total};

  /* convierte una pieza en dibujo y volumen para un piso */
  function piece(e,l,own,lo,hi){
    let c=e.c,v=new Array(e.v.length);for(let i=0;i<v.length;i++)v[i]=i%3===1?e.v[i]-l.e0:e.v[i];let q=G.weld(v,e.t,1);if(!q.t.length)return null;
    if(own&&c==='losa'){const top=hi;c=top>=-120&&top<=190&&hi-lo<900?'piso':'losa'}
    if(own&&(c==='muro'||c==='puerta'||c==='mueble'||c==='bano'||c==='elec'||c==='otro'||c==='acabado'||c==='zocalo')&&lo>1950)return null;if(own&&c==='viga'&&lo>l.h+400)return null;if(own&&hi<-400&&c!=='losa'&&c!=='viga')return null;
    const tall=['muro','columna','ventana'].includes(c)&&(hi>l.h+300||!own&&lo<-60)||c==='escalera'&&(!own||hi>l.h+300);if(tall){q=G.clip(q.v,q.t,own?-1e6:-60,l.h,Lib.earcut);if(!q.t.length)return null}
    const id=e.tag||String(e.id),r={i:used(l,id),c,n:e.typ||e.fam||e.nm||KIND[c],k:KIND[c]||'Pieza',m:e.col};if(e.fam&&e.fam!==r.n)r.f=e.fam;r.q0=e.id;if(e.host)r.hq=e.host;
    const b=G.box(q.v),big=q.t.length/3;let z=null;
    if(c==='muro'){const s=G.section(q.v,q.t,CUT,true),w=G.wall(q.v,q.t,{cut:CUT,cells:9000});const th=G.axis(q.v);if(!w&&th.e<40){r.c=b[1][1]-b[0][1]<260?'zocalo':'acabado';r.k=KIND[r.c]}if(s.loops.length)r.fill=s.loops;else if(b[1][1]<=CUT){r.line=G.top(q.v,q.t).lines;r.low=1}else if(b[0][1]>=CUT)return null;if(w&&r.c==='muro')r.w=w;z=G.exact(q.v,q.t,2,S)}
    else if(c==='columna'){r.fill=G.section(q.v,q.t,Math.min(CUT,(b[0][1]+b[1][1])/2),true).loops;z=G.slim(q.v,q.t,500,3,S)}
    else if(c==='puerta'||c==='ventana'){const a=G.axis(q.v);r.at=a.at;r.dir=a.dir;r.sz=[R(a.l),R(b[0][1]),R(b[1][1]-b[0][1]),R(a.e)];if(q.v.length===24&&q.t.length===36)r.bx=1;if(c==='ventana'&&b[0][1]>CUT+700&&!e.cw)r.hi=1;
      const y=c==='puerta'?b[0][1]+Math.min(1500,(b[1][1]-b[0][1])*.7):b[1][1]<1260?b[1][1]-60:Math.max(CUT,b[0][1]+60);if(c==='ventana'||big<4e4)r.fill=G.section(q.v,q.t,y,true).loops;if(r.fill&&r.fill.length>40)r.fill=r.fill.sort((a,b)=>Math.abs(G.area(b))-Math.abs(G.area(a))).slice(0,40);
      if(c==='puerta'){const d=G.door(big>6e3?G.slim(q.v,q.t,6e3,1.5,S):q);if(d)for(const f of d.leaf.slice(0,1)){const hs=f.hs||1,sw=f.sw||1,A=hs>0?f.b:f.a,B=hs>0?f.a:f.b;r.sw=[A[0],A[1],B[0],B[1],+(f.n[0]*sw).toFixed(4),+(f.n[1]*sw).toFixed(4)]}}
      z=G.slim(q.v,q.t,MAX[c],3,S)}
    else if(c==='piso'||c==='losa'){const g=G.slim(q.v,q.t,1500,2,S),t=G.top(g.v,g.t,{min:20000,tol:3});r.fill=t.fill;const flat=b[1][1]-b[0][1]<700&&t.fill.length;if(flat){r.y=[R(b[0][1]),R(b[1][1])];z={v:null,t:[]}}else{r.line=t.lines;z=G.slim(q.v,q.t,900,4,S)}}
    else if(c==='acabado'||c==='zocalo'){const a=G.axis(q.v);r.at=a.at;r.dir=a.dir;const s=c==='acabado'?G.section(q.v,q.t,CUT,true):{loops:[]};if(s.loops.length)r.fill=s.loops;z=G.slim(q.v,q.t,MAX[c],2,S)}
    else{let o=q;if(c==='escalera'||c==='baranda'){o=G.clip(q.v,q.t,-1e6,c==='escalera'?CUT:1400);if(!o.t.length)o=q}
      const D=e.key&&!tall&&done.get(l.id+'|'+e.key);
      if(D){/* misma pieza en otro lugar: solo giro y traslado */const f=same(D.M,e.M);if(f){r.ref=[D.i,f.a,...f.t(D.e0,l.e0)];const cs=Math.cos(f.a),sn=Math.sin(f.a),mv=g=>g.map(p=>{const u=[];for(let i=0;i<p.length;i+=2)u.push(R(p[i]*cs-p[i+1]*sn+r.ref[2]),R(p[i]*sn+p[i+1]*cs+r.ref[4]));return u});r.fill=mv(D.fill);r.line=mv(D.line);r.v=null;r.t=[];return r}}
      const g=G.slim(o.v,o.t,c==='mueble'?3200:c==='escalera'||c==='baranda'?6000:2200,2,S),t=G.top(g.v,g.t,{angle:c==='escalera'?30:42,tol:4});r.fill=c==='escalera'||c==='baranda'||c==='viga'?[]:t.fill;r.line=t.lines.filter(p=>{let s=0;for(let i=2;i<p.length;i+=2)s+=H(p[i]-p[i-2],p[i+1]-p[i-1]);return s>45});if(r.line.length>420)r.line=r.line.sort((a,b)=>b.length-a.length).slice(0,420);z=G.slim(q.v,q.t,MAX[c]||300,4,S);
      if(e.key&&!tall)done.set(l.id+'|'+e.key,{i:r.i,M:e.M,e0:l.e0,fill:r.fill,line:r.line})}
    r.v=z.v;r.t=z.t;return r}
  function used(l,id){l.ids=l.ids||new Set();let k=id,n=2;while(l.ids.has(k))k=id+'.'+n++;l.ids.add(k);return k}
  /* transformación entre dos copias, en mm del proyecto. Solo sirve si es giro en planta */
  function same(A,B){const I=inv(A);if(!I)return null;const T=mul(B,I);if(Math.abs(T[5]-1)>1e-3||Math.abs(T[1])+Math.abs(T[9])+Math.abs(T[4])+Math.abs(T[6])>2e-3)return null;if(T[0]*T[10]-T[8]*T[2]<.9)return null;
    /* mundo (x,z) → planta: giro del proyecto; el ángulo no cambia, el traslado sí */
    const a=Math.atan2(T[2],T[0]),W2=(x,z)=>{const p=x-O.x,q=-z-O.y;return[(p*cO+q*sO)*1000,-(-p*sO+q*cO)*1000]},w=(x,z)=>W2(T[0]*x+T[8]*z+T[12],T[2]*x+T[10]*z+T[14]),x0=O.x+1,z0=-O.y,p=W2(x0,z0),q=w(x0,z0),c=Math.cos(a),s=Math.sin(a);
    return{a:+a.toFixed(5),t:(ea,eb)=>[+(q[0]-(p[0]*c-p[1]*s)).toFixed(1),+(T[13]*1000+ea-eb).toFixed(1),+(q[1]-(p[0]*s+p[1]*c)).toFixed(1)]}}
}
/* punto del letrero: centro del contorno o, si cae afuera, el más lejos de los bordes */
function mid(f){const c=self.Plano?self.Plano.center(f):null;if(c)return c;let x=0,z=0;for(let i=0;i<f.length;i+=2){x+=f[i]*2/f.length;z+=f[i+1]*2/f.length}return[x,z]}
/* puerta o ventana que llegó como una simple caja, con lo que barre al abrir: si su muro tiene el vano, se acomoda ahí */
function snug(e,Ws){const[x,z]=e.at,[l,y,h,g]=e.sz;let b=null,bd=1e9;
  for(const w of Ws){const W=w.w,A=W.a,B=W.b,n=H(B[0]-A[0],B[1]-A[1]),ux=(B[0]-A[0])/n,uz=(B[1]-A[1])/n,k=Math.abs(ux*e.dir[0]+uz*e.dir[1]),side=k>.985?l:k<.17?g:0,deep=side===l?g:l;if(!side||deep<W.e+60)continue;
    for(const o of W.o){const m=o[2]-o[0],s=(o[0]+o[2])/2,p=x-A[0]-ux*s,q=z-A[1]-uz*s,u=Math.abs(p*ux+q*uz),v=Math.abs(q*ux-p*uz);if(u>120||v>(deep+W.e)/2||Math.abs(m-side)>Math.max(80,side*.15)||Math.abs(W.y+o[1]-y)>250||Math.abs(W.y+o[3]-y-h)>250)continue;if(u+v<bd){bd=u+v;b=[w,o,A[0]+ux*s,A[1]+uz*s,ux,uz,m]}}}
  if(!b)return;const[w,o,cx,cz,ux,uz,m]=b,t=Math.min(w.w.e,120),y0=w.w.y+o[1],y1=w.w.y+o[3],C=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[cx+(ux*i*m-uz*j*t)/2,cz+(uz*i*m+ux*j*t)/2]);
  e.v=[];for(const Y of[y0,y1])for(const p of C)e.v.push(p[0],Y,p[1]);e.t=[0,1,2,0,2,3,4,6,5,4,7,6];for(let i=0;i<4;i++){const j=(i+1)%4;e.t.push(i,i+4,j+4,i,j+4,j)}
  e.fill=G.section(e.v,e.t,(y0+y1)/2,true).loops;e.at=[cx,cz];e.dir=[ux,uz];e.sz=[R(m),R(y0),R(y1-y0),R(t)];e.hq=w.q0}
/* muro que aloja cada puerta, ventana y acabado */
function hosts(L){const Ws=L.filter(e=>e.w),by=new Map();for(const w of Ws)by.set(w.q0,w);
  for(const e of L){if(e.bx)snug(e,by.has(e.hq)?[by.get(e.hq)]:Ws);delete e.bx;const at=e.at,dir=e.dir,hq=e.hq;delete e.at;delete e.dir;delete e.hq;if(!at)continue;const[x,z]=at;let b=null,bd=1e9;for(const w of hq&&by.has(hq)?[by.get(hq)]:Ws){const A=w.w.a,B=w.w.b,l=H(B[0]-A[0],B[1]-A[1]),ux=(B[0]-A[0])/l,uz=(B[1]-A[1])/l,s=(x-A[0])*ux+(z-A[1])*uz,d=Math.abs((x-A[0])*-uz+(z-A[1])*ux);if(Math.abs(ux*dir[0]+uz*dir[1])<.985||s<-60||s>l+60)continue;const lim=e.c==='acabado'||e.c==='zocalo'?w.w.e/2+130:w.w.e/2+160;if(d<lim&&d<bd){bd=d;b=[w,R(s)]}}if(b){if(e.c==='acabado'||e.c==='zocalo')e.host=b[0].i;else e.h=[b[0].i,b[1]]}}}
self.Lector={leer,tube};if(typeof module!=='undefined')module.exports=self.Lector;
})(typeof self!=='undefined'?self:globalThis);

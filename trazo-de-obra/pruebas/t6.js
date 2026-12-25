const fs=require('fs'),{G}=require('./common.js');const {els}=JSON.parse(fs.readFileSync('../ifc/p2raw.json'));
const by={};for(const e of els){if(!['Mobiliario','SILLA HAB PRINCIPAL','SOFFA ','Aparatos sanitarios','Puertas','Luminarias'].includes(e.b.cat))continue;const k=e.b.cat+'|'+e.b.fam+'|'+e.b.type;(by[k]=by[k]||[]).push(e)}
for(const k in by){const L=by[k];if(L.length<3)continue;console.log(k.slice(0,90),L.length,'tri',[...new Set(L.map(e=>e.p.length/9))].slice(0,10).join(','))}

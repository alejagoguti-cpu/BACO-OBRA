const fs=require('fs'),{G}=require('./common.js');const {els}=JSON.parse(fs.readFileSync('../ifc/p2raw.json'));
const T=G.thin;let last;G.thin=(r,c,t)=>{last=r;const o=T(r,c,t);console.log('crudo',JSON.stringify(r.map(q=>q.map(Math.round))),'->',JSON.stringify(o));return o};
for(const id of ['430689','622389']){const e=els.find(e=>e.id==id),m=G.weld(e.p.map(x=>x*1000),null,1);G.section(m.v,m.t,1200,true)}

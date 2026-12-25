#!/bin/bash
# corre todas las pruebas, tres a la vez, y resume: todo.sh [filtro]
cd "$(dirname "$0")"; mkdir -p todo; S=..
one(){ n=$(echo "$*" | sed 's#[^ ]*/##g' | tr ' /' '__' | cut -c1-60); t=$(date +%s); timeout 170 node $* > "todo/$n.txt" 2>&1; c=$?; echo "$c $(( $(date +%s)-t ))s $* | $(grep -h 'malos' "todo/$n.txt" | tail -1 | cut -c1-160)$(grep -h '^MAL\|FALLO' "todo/$n.txt" | head -3 | cut -c1-200)" | sed "s#$PWD/##g"; }
export -f one
cat <<L | grep -E "${1:-.}" | xargs -P 3 -I{} bash -c 'one {}'
al.js
vt.js
nv3.js
nv3.js cel
rr.js $S/rvt/aa_r.ifc Casa 2026 $S/rvt/samples/aa2026.ifc
rr.js cel $S/rvt/aa_r.ifc Casa 2026
rr.js cel $S/rvt/core.ifc Oficinas 2024
rr.js $S/rvt/core.ifc Oficinas 2024
co.js A
co.js B
co.js C
co.js D
co.js E
co.js F
co.js cel A
rv.js
rv.js cel
pr.js $S/ifc/samples/rac2.ifc $S/ifc/mep/Ifc2x3_Duplex_MEP.ifc
pr.js cel $S/ifc/samples/rac2.ifc $S/ifc/mep/Ifc2x3_Duplex_MEP.ifc
nv.js
nv.js cel
nv2.js
nv2.js cel
dx.js
dx.js cel
mx.js
mx.js cel
mx2.js torre
mx2.js torre cel
mx2.js ceco
mx2.js ceco cel
mx2.js mep
mx2.js pdf
gu.js
sa.js
sa.js cel
im.js
im.js cel
ms.js
ms.js h
pf.js
tm.js
tr.js
m1.js
m2.js
es1.js
es2.js
e1.js
e3.js
L

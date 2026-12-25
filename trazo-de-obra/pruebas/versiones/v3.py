import ezdxf,sys
src,dst=sys.argv[1:3]
d=ezdxf.readfile(src);m=d.modelspace()
# mismo proyecto corregido: todo el dibujo corrido 5 m, otro título en el primer piso y sin segundo piso
txt=[(e,(e.dxf.text if e.dxftype()=='TEXT' else e.text)) for e in m if e.dxftype() in('TEXT','MTEXT')]
for e,t in txt:print(e.dxftype(),t,[round(v) for v in e.dxf.insert][:2])
sec=[e for e,t in txt if 'segundo' in t.lower()]
p=sec[0].dxf.insert if sec else None
from ezdxf import bbox
kill=[]
if p is not None:
    for e in m:
        try:b=bbox.extents([e],fast=True)
        except Exception:continue
        if not b.has_data:continue
        c=b.center
        if abs(c.x-p.x)<6 and -1.5<c.y-p.y<17:kill.append(e)
print('quito',len(kill),'de',len(m))
for e in kill:m.delete_entity(e)
for e,t in txt:
    if e.is_alive and 'primer piso' in t.lower() and 'el' not in t.lower().split()[1][:2] and 'hidro' not in t.lower():
        if e.dxftype()=='TEXT':e.dxf.text='PRIMER PISO MODIFICADO'
        else:e.text='PRIMER PISO MODIFICADO'
for e in list(m):
    try:e.translate(5,3,0)
    except Exception as x:print('no se mueve',e.dxftype(),x)
d.saveas(dst)

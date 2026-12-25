import json,math,ezdxf,random
from ezdxf.enums import TextEntityAlignment as TA
C=json.load(open('casa.json'))
LAYERS=dict(MUROS=7,PUERTAS=3,VENTANAS=4,COLUMNAS=1,MOBILIARIO=8,TEXTOS=2,COTAS=6,EJES=9,FACHADA=7,MARCO=7)
NETS={'ELEC-TUBERIA':1,'ELEC-SIMBOLOS':1,'AGUA FRIA':5,'AGUA CALIENTE':1,'DESAGUES':34}
def new(ver='R2010',units=4,net=True,lay=True):
    d=ezdxf.new(ver,setup=True);d.header['$INSUNITS']=units
    for n,c in {**(LAYERS if lay else {}),**(NETS if net else {})}.items(): d.layers.add(n,color=c)
    return d
def LP(B,P):
    (B.add_polyline2d if B.doc.dxfversion<='AC1009' else B.add_lwpolyline)(P,close=True)
class S:
    """dibuja con escala k (mm a unidades) y corrimiento en mm"""
    def __init__(s,d,k,o=(0,0),lay=True): s.d=d;s.m=d.modelspace();s.k=k;s.o=o;s.lay=lay
    def p(s,q): return ((q[0]+s.o[0])*s.k,(q[1]+s.o[1])*s.k)
    def L(s,l): return {'layer':l if s.lay else '0'}
    def line(s,a,b,l): s.m.add_line(s.p(a),s.p(b),dxfattribs=s.L(l))
    def poly(s,P,l,cl=True): 
        if s.d.dxfversion<='AC1009': s.m.add_polyline2d([s.p(q) for q in P],close=cl,dxfattribs=s.L(l))
        else: s.m.add_lwpolyline([s.p(q) for q in P],close=cl,dxfattribs=s.L(l))
    def text(s,t,q,h,l='TEXTOS',al=TA.MIDDLE_CENTER,r=0): s.m.add_text(t,height=h*s.k,rotation=r,dxfattribs=s.L(l)).set_placement(s.p(q),align=al)
    def arc(s,c,r,a0,a1,l): s.m.add_arc(s.p(c),r*s.k,a0,a1,dxfattribs=s.L(l))
def walls(s,f,layer='MUROS',lines=False):
    for w in f['walls']:
        if lines:
            for i in range(len(w)): s.line(w[i],w[(i+1)%len(w)],layer)
        else: s.poly(w,layer)
def door(s,d,blocks=True):
    h,q,o,l=d['h'],d['q'],d['o'],d['l'];a=math.degrees(math.atan2(q[1]-h[1],q[0]-h[0]))%360;b=math.degrees(math.atan2(o[1]-h[1],o[0]-h[0]))%360;ccw=(b-a)%360<180
    if blocks:
        n='PUERTA_%d'%l
        if n not in s.d.blocks:
            B=s.d.blocks.new(n);k=s.k;B.add_line((0,0),(0,l*k));LP(B,[(0,0),(40*k,0),(40*k,l*k),(0,l*k)]);B.add_arc((0,0),l*k,0,90)
        s.m.add_blockref(n,s.p(h),dxfattribs={**s.L('PUERTAS'),'rotation':a,'yscale':1 if ccw else -1})
    else:
        s.line(h,o,'PUERTAS');s.arc(h,l,a if ccw else b,b if ccw else a,'PUERTAS')
def win(s,w):
    q=w['q'];s.line(q[0],q[1],'VENTANAS');s.line(q[3],q[2],'VENTANAS');s.line(w['a'],w['b'],'VENTANAS')
def bed(s,c,r=0):
    if 'CAMA DOBLE' not in s.d.blocks:
        B=s.d.blocks.new('CAMA DOBLE');k=s.k;LP(B,[(-700*k,-950*k),(700*k,-950*k),(700*k,950*k),(-700*k,950*k)]);LP(B,[(-600*k,500*k),(-50*k,500*k),(-50*k,850*k),(-600*k,850*k)]);LP(B,[(50*k,500*k),(600*k,500*k),(600*k,850*k),(50*k,850*k)])
    s.m.add_blockref('CAMA DOBLE',s.p(c),dxfattribs={**s.L('MOBILIARIO'),'rotation':r})
def wc(s,c,r=0):
    if 'SANITARIO' not in s.d.blocks:
        B=s.d.blocks.new('SANITARIO');k=s.k;LP(B,[(-250*k,150*k),(250*k,150*k),(250*k,350*k),(-250*k,350*k)]);B.add_circle((0,-60*k),200*k)
    s.m.add_blockref('SANITARIO',s.p(c),dxfattribs={**s.L('MOBILIARIO'),'rotation':r})
def arch(s,f,blocks=True,lines=False,names=True,dims=True,title=True,furn=True):
    walls(s,f,lines=lines)
    for d in f['doors']: door(s,d,blocks)
    for w in f['wins']: win(s,w)
    if furn:
        beds=[(1400,9800),(6900,9600)] if 'PRIMER' in f['t'] else [(1700,1400),(5900,1300),(2300,10900)]
        for b in beds: bed(s,b)
        wc(s,(3500,11400) if 'PRIMER' in f['t'] else (7300,11400))
    for x,y in ((0,0),(8000,0),(8000,12000),(0,12000)):
        a=150;P=[(x-a,y-a),(x+a,y-a),(x+a,y+a),(x-a,y+a)];s.poly(P,'COLUMNAS');h=s.m.add_hatch(color=1,dxfattribs=s.L('COLUMNAS')) if s.d.dxfversion>'AC1009' else None
        if h: h.paths.add_polyline_path([s.p(q) for q in P],is_closed=True)
    if names:
        for n,x,y in f['rooms']: s.text(n,(x,y),180);s.text('N +0.00' if 'PRIMER' in f['t'] else 'N +3.10',(x,y-350),110)
    if dims and s.d.dxfversion>'AC1009':
        for a,b,y in ((0,8000,-1200),):
            m=s.m.add_linear_dim(base=s.p((0,y)),p1=s.p((a,0)),p2=s.p((b,0)),override={'dimtxt':180*s.k,'dimasz':100*s.k,'dimexe':50*s.k,'dimexo':50*s.k,'dimgap':40*s.k,'dimdec':2},dxfattribs=s.L('COTAS'));m.render()
        m=s.m.add_linear_dim(base=s.p((-1200,0)),p1=s.p((0,0)),p2=s.p((0,12000)),angle=90,override={'dimtxt':180*s.k,'dimasz':100*s.k,'dimexe':50*s.k,'dimexo':50*s.k,'dimgap':40*s.k},dxfattribs=s.L('COTAS'));m.render()
    if title: s.text(f['t'],(4000,-2300),350);s.text('ESC 1:50',(4000,-2800),180)
def sym(s,n,q,r=0,l='ELEC-SIMBOLOS'):
    if n not in s.d.blocks:
        B=s.d.blocks.new(n);k=s.k
        if n.startswith('TOMA'): B.add_circle((0,90*k),90*k);B.add_line((0,0),(0,180*k))
        elif n.startswith('LAMP'): B.add_circle((0,0),150*k);B.add_line((-150*k,0),(150*k,0));B.add_line((0,-150*k),(0,150*k))
        elif n.startswith('INTERR'): B.add_circle((0,80*k),50*k);B.add_line((0,130*k),(120*k,260*k))
        else: LP(B,[(-200*k,0),(200*k,0),(200*k,120*k),(-200*k,120*k)])
    s.m.add_blockref(n,s.p(q),dxfattribs={**s.L(l),'rotation':r})
def elec(s,walls_=True,f=None,title='PLANTA ELÉCTRICA PRIMER PISO'):
    if walls_:
        walls(s,f)
        for d in f['doors']: door(s,d)
        for w in f['wins']: win(s,w)
    for x,y in ((5600,2200),(1700,2200),(2200,6000),(6300,6000),(1500,9900),(4200,9800),(6700,9900)): sym(s,'LAMPARA TECHO',(x,y))
    for x,y,r in ((3200,75,0),(7925,2600,90),(75,6500,270),(7925,6500,90),(75,9000,270),(7925,9000,90)): sym(s,'TOMACORRIENTE DOBLE',(x,y),r)
    sym(s,'INTERRUPTOR SENCILLO',(2700,4060));sym(s,'TABLERO ELECTRICO',(5000,4060))
    for P in ([(5000,4060),(5600,2200),(1700,2200)],[(5000,4060),(6300,6000),(6700,9900),(4200,9800),(1500,9900)],[(1700,2200),(2200,6000)],[(5600,2200),(3200,75)]): s.poly(P,'ELEC-TUBERIA',False)
    if title: s.text(title,(4000,-2300),350)
def hidro(s,walls_=True,f=None,title='PLANTA HIDROSANITARIA PRIMER PISO'):
    if walls_: walls(s,f)
    s.poly([(300,4300),(300,7700),(3300,7700),(3300,11400)],'AGUA FRIA',False);s.poly([(500,4300),(500,7500),(3500,7500),(3500,11000),(5200,11000)],'AGUA CALIENTE',False)
    s.poly([(3500,11400),(4300,9000),(4300,300)],'DESAGUES',False);s.line((1000,5000),(4300,5300),'DESAGUES')
    s.text('PVC 1/2"',(320,6000),100,l='AGUA FRIA',r=90);s.text('%%c 4"',(4450,3000),120,l='DESAGUES',r=90)
    if title: s.text(title,(4000,-2300),350)
def facade(s):
    s.poly([(0,0),(8000,0),(8000,5400),(0,5400)],'FACHADA');s.poly([(-300,5400),(8300,5400),(4000,7200)],'FACHADA')
    for x in (800,3300,5800):
        for y in (900,3600): s.poly([(x,y),(x+1500,y),(x+1500,y+1300),(x,y+1300)],'FACHADA');s.line((x+750,y),(x+750,y+1300),'FACHADA')
    s.poly([(3400,0),(4400,0),(4400,2100),(3400,2100)],'FACHADA')
    for i in range(12): s.line((0,200+i*400),(8000,200+i*400),'FACHADA')
    s.text('FACHADA PRINCIPAL',(4000,-1000),350)
def section(s):
    for y in (0,2720,5440): s.poly([(0,y-120),(8000,y-120),(8000,y),(0,y)],'MUROS')
    for x in (0,4000,7850): 
        for y in (0,2720): s.poly([(x,y),(x+150,y),(x+150,y+2600),(x,y+2600)],'MUROS')
    s.text('CORTE A-A',(4000,-1000),350);s.text('N +2.72',(9000,2720),150)
# A: todo en una hoja, metros, el archivo dice milimetros
d=new(units=4);k=.001
arch(S(d,k,(0,0)),C['1']);arch(S(d,k,(14000,0)),C['2']);elec(S(d,k,(28000,0)),f=C['1']);hidro(S(d,k,(42000,0)),f=C['1']);facade(S(d,k,(0,-16000)));section(S(d,k,(14000,-16000)))
F=S(d,k);F.poly([(-4000,-20000),(56000,-20000),(56000,16000),(-4000,16000)],'MARCO');F.poly([(44000,-20000),(56000,-20000),(56000,-15000),(44000,-15000)],'MARCO');F.text('CASA CAMPESTRE EL ROBLE',(50000,-17000),500);F.text('CONTIENE: PLANTAS, FACHADA Y CORTE',(50000,-18000),250)
d.saveas('Casa completa.dxf')
# B: centimetros, capa 0, sin titulo, lineas sueltas y arcos
d=new(units=0,net=False,lay=False);arch(S(d,.1,(0,0),lay=False),C['1'],blocks=False,lines=True,title=False);d.saveas('Casa cm.dxf')
# C: un archivo por piso, mismas coordenadas (mm)
o=(103000,58000)
d=new();arch(S(d,1,o),C['1'],title=False);d.saveas('Planta 1.dxf');d=new();arch(S(d,1,o),C['2'],title=False);d.saveas('Planta 2.dxf')
d=new();s=S(d,1,o);elec(s,False,title=None);hidro(s,False,title=None);d.saveas('Redes planta 1.dxf')
d=new();s=S(d,1,(0,0));elec(s,True,C['1'],title=None);d.saveas('Electrico piso 1 otras coordenadas.dxf')
# D: version vieja R12
d=new('R12',units=0,net=False);arch(S(d,.001,(0,0)),C['1'],blocks=True);d.saveas('Casa R12.dxf')
# E: grande: 40 plantas de una torre para medir tiempo
d=new();
for i in range(40):
    s=S(d,1,((i%8)*14000,-(i//8)*22000));f=dict(C['2']);f['t']='PLANTA PISO %d'%(i+1);arch(s,f)
    for j in range(700): s.line((random.uniform(200,7800),random.uniform(200,11800)),(random.uniform(200,7800),random.uniform(200,11800)),'EJES')
d.saveas('Torre.dxf')
print('ok')

import ezdxf,sys
src,dst=sys.argv[1:3]
d=ezdxf.readfile(src);m=d.modelspace()
for e in list(m):
    if e.dxf.handle=='9F':m.delete_entity(e)
d.saveas(dst)

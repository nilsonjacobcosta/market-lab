import sys,os,datetime as dt,tempfile,shutil
R="/home/claude/wt-e1/setups/price-action-coletor"
sys.path[:0]=[R+"/tests",R+"/python"]
import ajuda, test_lote as T
import lote as L, classes as K, fontes as F, calendario as C
out=sys.argv[1]
class X(T.Forex): pass
# forex
def rod(cls_t,cls_nome):
    t=cls_t(); t.setUp(); return t
f=T.Forex(); f.setUp(); f.pasta=out+"/fx"; os.makedirs(f.pasta,exist_ok=True); f.rodar()
b=T.Besst(); b.setUp(); b.pasta=out+"/besst"; os.makedirs(b.pasta,exist_ok=True); b.rodar({"CASN3.SA":{"n":200}})
l=T.Lisboa(); l.setUp(); l.pasta=out+"/pt"; os.makedirs(l.pasta,exist_ok=True); l.rodar()
print("ok")

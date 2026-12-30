import json,re,urllib.request,urllib.parse,io,zipfile,os
def g(u):
    try: return urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"market-lab/1.0 (+https://github.com/nilsonjacobcosta/market-lab)"}),timeout=60).read()
    except Exception as e: return repr(e).encode()
out={}
L="https://s3-ap-northeast-1.amazonaws.com/data.binance.vision?"
def ls(p,m=""):
    t=g(L+urllib.parse.urlencode({"delimiter":"/","prefix":p,**({"marker":m} if m else {})})).decode()
    return re.findall(r"<Prefix>([^<]+)</Prefix>",t)[1:],re.findall(r"<Key>([^<]+)</Key>",t),t[:200]
for p in ("data/option/","data/option/daily/","data/option/daily/BVOLIndex/","data/option/daily/EOHSummary/"): out[p]=ls(p)
for k in ("BVOLIndex/BTCBVOLUSDT","EOHSummary/BTCUSDT"):
    p=f"data/option/daily/{k}/"; m="";ks=[]
    for _ in range(12):
        a=ls(p,m)[1]
        if not a: break
        ks+=a; m=a[-1]
    z=[x for x in ks if x.endswith(".zip")]; out[p]=[len(z),z[:1],z[-2:]]
    if z:
        b=g("https://data.binance.vision/"+z[-1]); x=zipfile.ZipFile(io.BytesIO(b)); l=x.read(x.namelist()[0]).decode().splitlines(); out[p]+=[len(l),l[:3],l[-2:]]
for n in ("yw9f-hn96","gpe5-46if"):
    b=g(f"https://publicreporting.cftc.gov/resource/{n}.json?"+urllib.parse.urlencode({"$where":"cftc_contract_market_code in ('133741','133742')","$order":"report_date_as_yyyy_mm_dd","$limit":5000}))
    try: r=json.loads(b); out[n]=[len(r),r[0]["report_date_as_yyyy_mm_dd"],[(x["report_date_as_yyyy_mm_dd"][:10],x["cftc_contract_market_code"],x["open_interest_all"],x.get("futonly_or_combined")) for x in r if x["report_date_as_yyyy_mm_dd"]>"2026-11"]]
    except Exception as e: out[n]=[repr(e),b[:300].decode()]
os.makedirs("_prova",exist_ok=True); json.dump(out,open("_prova/sonda.json","w"),indent=1)

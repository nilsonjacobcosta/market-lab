import json,urllib.request,datetime as dt
UA="market-lab/1.0 (+https://github.com/nilsonjacobcosta/market-lab)"
def g(u):
    try:
        with urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":UA}),timeout=40) as r: return r.status,r.read(),dict(r.headers)
    except Exception as e: return repr(e),b"",{}
print("AGORA",dt.datetime.now(dt.timezone.utc))
for u in("https://coinbucha.com/robots.txt","https://coinbucha.com/etf-history.json","https://coinbucha.com/treasury.json","https://coinbucha.com/datapackage.json"):
    s,b,h=g(u); print("==",u,s,len(b),h.get("Last-Modified"))
    if u.endswith("robots.txt"): print(b[:500].decode(errors="replace"))
    try: j=json.loads(b)
    except Exception: continue
    print({k:(v if isinstance(v,(str,int,float)) else type(v).__name__) for k,v in j.items()} if isinstance(j,dict) else len(j))
    if "etf-history" in u: print({k:[len(v if isinstance(v,list) else v.get("history",v)),(v if isinstance(v,list) else list(v.values())[-1])[-1:] if not isinstance(v,dict) else str(v)[-300:]] for k,v in j["funds"].items()}); print([ (x["date"],x["btc_held"]) for x in (j["funds"]["IBIT"] if isinstance(j["funds"]["IBIT"],list) else [])][-20:])
    if "treasury" in u:
        def acha(o,p=""):
            if isinstance(o,dict):
                if "MSTR" in str(o.get("ticker","")).upper()or str(o.get("name","")).startswith("Strategy"): print(p,json.dumps(o)[:1500])
                for k,v in o.items(): acha(v,p+"/"+str(k))
            elif isinstance(o,list):
                for i,v in enumerate(o[:300]): acha(v,p+f"[{i}]")
        acha(j)
    if "datapackage" in u: print(json.dumps(j.get("licenses"))[:600]); [print(r.get("name"),r.get("path"),json.dumps(r.get("licenses") or r.get("license"))[:250]) for r in j.get("resources",[]) if any(q in str(r.get("name")).lower() for q in("etf","treas"))]

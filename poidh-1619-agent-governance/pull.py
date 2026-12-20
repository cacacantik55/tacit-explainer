import json,urllib.request,time
def get(path):
    out=[];off=0
    while True:
        u=f"https://indexer.poidh.xyz/api/v1/{path}?limit=100&offset={off}"
        d=json.loads(__import__("subprocess").check_output(["curl","-s","--retry","3",u]))
        if not d: break
        out+=d;off+=len(d)
        if len(d)<100: break
    return out
for name in ["bounties","claims","transactions","participations","votes"]:
    d=get(name);json.dump(d,open(f"{name}.json","w"));print(name,len(d))

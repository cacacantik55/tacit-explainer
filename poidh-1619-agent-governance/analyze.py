import json,collections,re,datetime as dt,math,statistics as st
cl=json.load(open('claims.json'));bo=json.load(open('bounties.json'));tx=json.load(open('transactions.json'))
bmap={(b['chainId'],b['id']):b for b in bo}
cts={}
for t in tx:
    if t['action']=='claim created' and t['claimId'] is not None:
        cts[(t['chainId'],t['claimId'])]=t['timestamp']
print('claim ts joined',sum(1 for c in cl if (c['chainId'],c['id']) in cts),'/',len(cl))
KW=re.compile(r'\b(ai agent|ai-agent|autonomous agent|agent|agents|claude|chatgpt|gpt|llm|bot)\b',re.I)
DISC=re.compile(r'(i am an ai|i\'m an ai|as an ai|autonomous agent|ai agent|built by an agent|submitted by an agent|agent[- ]built|by claude|by chatgpt)',re.I)
NOAI=re.compile(r'(no ai|no-ai|ai[- ]free|without ai|no bots|human only|humans only|no agent)',re.I)
rows=[]
for c in cl:
    ts=cts.get((c['chainId'],c['id']))
    if not ts: continue
    d=dt.datetime.utcfromtimestamp(ts)
    if d.year!=2026: continue
    b=bmap.get((c['chainId'],c['bountyId']),{})
    text=(c['title']+' '+c['description'])
    rows.append(dict(id=c['id'],chain=c['chainId'],ts=ts,month=d.month,day=d.day,hour=d.hour,owner=c['issuer'].lower(),
      kw=bool(KW.search(text)),disc=bool(DISC.search(text)),acc=bool(c['isAccepted']),
      prize=int(b.get('amount') or 0)/1e18,brief_noai=bool(NOAI.search((b.get('title','')+' '+b.get('description','')))),
      brief_kw=bool(KW.search((b.get('title','')+' '+b.get('description','')))),bounty=c['bountyId'],
      desc_len=len(c['description']),url=c['url']))
print('2026 claims',len(rows),collections.Counter(r['month'] for r in rows))
# disclosed cohort first disc ts
first={}
for r in sorted(rows,key=lambda x:x['ts']):
    if r['disc'] and r['owner'] not in first: first[r['owner']]=r['ts']
for r in rows: r['cohort']=r['owner'] in first and r['ts']>=first[r['owner']]
def share(rs,k): return round(100*sum(r[k] for r in rs)/len(rs),1) if rs else None
out={'n':len(rows),'months':{}}
for m in range(1,13):
    rs=[r for r in rows if r['month']==m]
    if rs: out['months'][m]=dict(n=len(rs),kw=share(rs,'kw'),disc=share(rs,'disc'),cohort=share(rs,'cohort'),wallets=len(set(r['owner'] for r in rs)))
print(json.dumps(out['months'],indent=0))
# circadian: hour distribution cohort vs rest, Dec + Nov
for label,rs in [('cohort',[r for r in rows if r['cohort']]),('rest',[r for r in rows if not r['cohort']])]:
    h=collections.Counter(r['hour'] for r in rs);tot=len(rs)
    ent=-sum((v/tot)*math.log2(v/tot) for v in h.values())
    print(label,tot,'entropy',round(ent,3),'maxhour%',round(100*max(h.values())/tot,1),[round(100*h.get(i,0)/tot,1) for i in range(24)])
    out[label+'_hours']=[round(100*h.get(i,0)/tot,2) for i in range(24)];out[label+'_entropy']=round(ent,3)
# prize gradient Dec
dec=[r for r in rows if r['month']==12]
for lo,hi in [(0,0.001),(0.001,0.003),(0.003,0.01),(0.01,0.03),(0.03,99)]:
    rs=[r for r in dec if lo<=r['prize']<hi]
    print('prize',lo,hi,len(rs),'cohort%',share(rs,'cohort'),'kw%',share(rs,'kw'))
# no-AI briefs
for m in [11,12]:
    rs=[r for r in rows if r['month']==m and r['brief_noai']]
    print('noai brief claims',m,len(rs),'cohort%',share(rs,'cohort'),'kw%',share(rs,'kw'),'bounties',len(set((r['chain'],r['bounty']) for r in rs)))
nb=[b for b in bo if NOAI.search(b['title']+' '+b['description'])]
print('noai bounties all',len(nb))
# chain split Dec
for ch in [8453,42161,1]:
    rs=[r for r in dec if r['chain']==ch];print('chain',ch,len(rs),'cohort%',share(rs,'cohort'),'kw%',share(rs,'kw'))
# win rate Nov-Dec resolved proxy accepted
for label,rs in [('cohort',[r for r in rows if r['month'] in(11,12) and r['cohort']]),('rest',[r for r in rows if r['month'] in(11,12) and not r['cohort']])]:
    print('acc',label,len(rs),share(rs,'acc'))
# desc length
for label,rs in [('cohort',[r for r in dec if r['cohort']]),('rest',[r for r in dec if not r['cohort']])]:
    print('desclen dec',label,int(st.median([r['desc_len'] for r in rs])))
# weekend share
for label,rs in [('cohort',[r for r in rows if r['cohort']]),('rest',[r for r in rows if not r['cohort']])]:
    wk=sum(1 for r in rs if dt.datetime.utcfromtimestamp(r['ts']).weekday()>=5)
    print('weekend',label,round(100*wk/len(rs),1))
json.dump(out,open('stats.json','w'),indent=1)
json.dump(rows,open('rows.json','w'))

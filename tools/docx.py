# At most 95 anonymous downloads (the service allows 100 a day), spread over languages.
import json,urllib.request,os,sys,time,concurrent.futures as cf
out=sys.argv[1];os.makedirs(out,exist_ok=True);H={'User-Agent':'generic-client'}
def j(u):return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=40))
seen={};rows=[]
for off in range(1000,730000,48600):
    for r in j(f'https://datasets-server.huggingface.co/rows?dataset=superdoc-dev/docx-corpus&config=default&split=train&offset={off}&length=100')['rows']:rows.append(r['row'])
pick=[]
for cap in (2,4,8,40):
    for r in rows:
        if len(pick)<95 and r not in pick and seen.get(r['language'],0)<cap and r['word_count']>50:pick.append(r);seen[r['language']]=seen.get(r['language'],0)+1
def g(r):
    try:
        d=urllib.request.urlopen(urllib.request.Request(r['url'],headers=H),timeout=60).read();open(f"{out}/{r['language']}-{r['id'][:12]}.docx",'wb').write(d);return d[:2]==b'PK'
    except Exception as e:return str(e)[:60]
with cf.ThreadPoolExecutor(4) as ex:res=list(ex.map(g,pick))
print('docx',sum(r is True for r in res),'of',len(pick),[r for r in res if r is not True][:4],seen)
json.dump(pick,open(out+'/index.json','w'))

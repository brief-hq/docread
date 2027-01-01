# olmOCR-bench (ODC-BY 1.0): single pages with human-checked text and order tests.
import json,urllib.request,os,sys,urllib.parse,concurrent.futures as cf
out=sys.argv[1];H={'User-Agent':'generic-client'};B='https://huggingface.co/datasets/allenai/olmOCR-bench/resolve/main/bench_data/'
def raw(u):return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=60).read()
need=set();os.makedirs(out,exist_ok=True)
for f in ('multi_column','headers_footers','long_tiny_text','table_tests'):
    d=raw(B+f+'.jsonl');open(f'{out}/{f}.jsonl','wb').write(d)
    for l in d.splitlines():
        if l.strip():need.add(json.loads(l)['pdf'])
def g(p):
    f=f'{out}/pdfs/{p}';os.makedirs(os.path.dirname(f),exist_ok=True)
    try:open(f,'wb').write(raw(B+'pdfs/'+urllib.parse.quote(p)));return 1
    except Exception as e:return 0
with cf.ThreadPoolExecutor(10) as ex:print('olm',sum(ex.map(g,sorted(need))),'of',len(need))

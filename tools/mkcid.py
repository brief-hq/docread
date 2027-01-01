# mkcid.py DIR OUT: turns Adobe's CID-to-Unicode maps into Blood string tables, one character per CID, space for none.
import re,sys,zlib
d,out=sys.argv[1:];body=[]
for o in ['Japan1','GB1','CNS1','Korea1']:
    t=open(f'{d}/Adobe-{o}-UCS2').read();m={}
    def u(h):
        try:s=bytes.fromhex(h).decode('utf-16-be')
        except Exception:return ''
        s=re.sub('[\ufe00-\ufe0f\U000e0100-\U000e01ef]','',s)
        return s if len(s)==1 and ord(s)>32 and not 0xe000<=ord(s)<0xf900 and s!='\ufffd' else ''
    for b in re.findall(r'beginbfchar(.*?)endbfchar',t,re.S):
        for a,h in re.findall(r'<(\w+)>\s*<(\w+)>',b):m[int(a,16)]=u(h)
    for b in re.findall(r'beginbfrange(.*?)endbfrange',t,re.S):
        for a,z,h in re.findall(r'<(\w+)>\s*<(\w+)>\s*<(\w+)>',b):
            for i in range(int(a,16),int(z,16)+1):m[i]=u(h[:-4]+'%04x'%(int(h[-4:],16)+i-int(a,16)))
        for a,z,l in re.findall(r'<(\w+)>\s*<(\w+)>\s*\[(.*?)\]',b,re.S):
            for i,h in enumerate(re.findall(r'<(\w+)>',l)):m[int(a,16)+i]=u(h)
    s=''.join(m.get(i) or ' ' for i in range(max(m)+1)).rstrip()
    print(o,len(s),'known',sum(c!=' ' for c in s),'utf8',len(s.encode()),'deflate',len(zlib.compress(s.encode(),9)))
    body.append('pub const %s: str = "%s"\n'%(o.upper(),s.replace('\\','\\\\').replace('"','\\"')))
open(out,'w').write(''.join(body))

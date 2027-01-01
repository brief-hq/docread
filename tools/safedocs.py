# Takes a spread of PDFs out of a remote SafeDocs zip with HTTP range requests.
import io,sys,zipfile,urllib.request,os,concurrent.futures as cf
url,out,step,want=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
def get(a,b):
    r=urllib.request.Request(url,headers={'Range':f'bytes={a}-{b}','User-Agent':'generic-client'})
    return urllib.request.urlopen(r,timeout=60).read()
size=int(urllib.request.urlopen(urllib.request.Request(url,method='HEAD',headers={'User-Agent':'generic-client'}),timeout=30).headers['Content-Length'])
class R(io.RawIOBase):
    p=0;buf=b'';at=-1
    def seekable(s):return True
    def readable(s):return True
    def tell(s):return s.p
    def seek(s,o,w=0):
        s.p=o if w==0 else s.p+o if w==1 else size+o;return s.p
    def read(s,n=-1):
        if n<0:n=size-s.p
        n=min(n,size-s.p)
        if n<=0:return b''
        if not(s.at>=0 and s.at<=s.p and s.p+n<=s.at+len(s.buf)):
            s.at=s.p;s.buf=get(s.p,min(size,s.p+max(n,1<<18))-1)
        d=s.buf[s.p-s.at:s.p-s.at+n];s.p+=n;return d
    def readinto(s,b):
        d=s.read(len(b));b[:len(d)]=d;return len(d)
os.makedirs(out,exist_ok=True)
names=[i for i in zipfile.ZipFile(R()).infolist() if i.filename.endswith('.pdf') and i.file_size<4_000_000][::step][:want]
def one(part):
    z=zipfile.ZipFile(R());k=0
    for i in part:
        d=z.read(i);open(os.path.join(out,os.path.basename(i.filename)),'wb').write(d);k+=1
    return k
with cf.ThreadPoolExecutor(8) as ex:print(url[-8:],sum(ex.map(one,[names[j::8] for j in range(8)])),'of',len(names))

import numpy as np, os,functools,collections,sys,json
path='data/ldraw/'
creds={}
@functools.lru_cache(None)
def load(f):
 f=f.lower().replace('\\','/')
 for pref in ['parts/','p/','']:
  if os.path.exists(path+pref+f):break
 lines=open(path+pref+f,encoding='utf8',errors='replace').read().splitlines()
 creds[pref+f]=next((l[10:].strip() for l in lines if l.startswith('0 Author:')),'')
 tri=[];col=[];ed=[]
 rev=False; inv=False
 for l in lines:
  a=l.split()
  if not a:continue
  if a[0]=='0':
   if 'BFC CERTIFY CW' in l or 'BFC CLIP CW' in l:rev=True
   if 'BFC CERTIFY CCW' in l or 'BFC CLIP CCW' in l:rev=False
   if 'BFC INVERTNEXT' in l: inv=True
   continue
  if a[0]=='5':continue
  c=int(a[1],0)
  if a[0]=='1':
   T=np.array(a[2:5],float);R=np.array(a[5:14],float).reshape((3,3))
   t,cc,e=load(a[14].lower().replace('\\','/'))
   if len(t):
    if inv^(np.linalg.det(R)<0):t=t[:,::-1]
    tri.append(t@R.T+T);col.append(np.where(cc==16,c,cc))
   if len(e):ed.append(e@R.T+T)
   inv=False
  elif a[0]=='2':ed.append(np.array(a[2:8],float).reshape(1,2,3))
  elif a[0] in ['3','4']:
   v=np.array(a[2:2+3*int(a[0])],float).reshape(-1,3)
   if rev:v=v[::-1]
   tri.append(v[[[0,1,2],[2,3,0]] if len(v)==4 else [[0,1,2]]]);col.append([c]*len(tri[-1]))
 return (np.concatenate(tri) if tri else np.empty((0,3,3)), np.concatenate(col).astype(int) if col else np.empty((0,),int), np.concatenate(ed) if ed else np.empty((0,2,3)))
def mesh(p):return load(str(p)+'.dat')
if __name__=='__main__':
 for f in sys.argv[1:]:
  t,c,e=mesh(f);pts=t.reshape(-1,3);print(f,len(t),np.round(pts.min(axis=0),2),np.round(pts.max(axis=0),2),np.unique(c))

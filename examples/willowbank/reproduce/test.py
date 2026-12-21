from house import *
from catalog import *
occ={};stud={};edges=[];loose=[]
for a in parts:
 p,c,x,y,z,w,d,h,q,i,k=[a[key] for key in 'p c x y z w d h q id kind'.split()]
 if k!='normal':edges.append((i,a['on']));continue
 support=set()
 for xx in range(x,x+w):
  for yy in range(y,y+d):
   for zz in range(z,z+h):
    if (xx,yy,zz) in occ:print('Overlap',i,p,xx,yy,zz,'by',occ[xx,yy,zz])
    occ[xx,yy,zz]=i
   if (xx,yy,z) in stud:
    v=stud[xx,yy,z];support.add(v);edges.append((i,v))
    if a['mov']!=parts[v]['mov']:print('CROSS!',a)
   top=True
   if db[p][3].startswith(('Tile','Round tile')):top=False
   if p in ('3039','3040b'):top=[yy!=y,xx==x,yy==y,xx!=x][q]
   if p=='33303':top=False
   if top:stud[xx,yy,z+h]=i
 if not support and i>0:loose.append((i,p,x,y,z,a['s']))
 if p=='3831':edges.append((i,i-1))
def verify():
 print('Count',len(parts),'steps',len(steps),'lots',len(set((a['p'],a['c']) for a in parts)))
 print('no under stud',loose)
 for p,c in sorted(set((a['p'],a['c']) for a in parts)):
  b=db[p][4]
  if not inv[b,c] or not ids(b,c):print('Missing',p,b,c,inv[b,c],ids(b,c))
  if inv[b,c]<5:print('scarce',p,c,inv[b,c])
 comp=list(range(len(parts)))
 def get(i):
  while comp[i]!=i:i=comp[i]
  return i
 for i,j in edges:comp[get(i)]=get(j)
 print('groups',Counter(get(i) for i in range(len(parts))).most_common(20))
 print('oversized',[(s['id'],s['title'],len(p),len(set((a['p'],a['c']) for a in p))) for s in steps if (p:=[a for a in parts if a['s']==s['id']]) and (len(p)>18 or len(set((a['p'],a['c']) for a in p))>8)])
if __name__=='__main__':verify()

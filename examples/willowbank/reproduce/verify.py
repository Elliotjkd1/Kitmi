from test import *
import math
assert len(occ)==sum(a['w']*a['d']*a['h'] for a in parts if a['kind']=='normal')
assert len(loose)==3 and all(parts[i]['mov'] for i,*_ in loose)
for i,j in edges:
 a,b=parts[i],parts[j];assert i>j
 assert a['mov']==b['mov'] or (a['p'],b['p'])==('3831','3830')
class Union:
 def __init__(self):self.leader=list(range(len(parts)))
 def get(self,i):
  if self.leader[i]!=i:self.leader[i]=self.get(self.leader[i])
  return self.leader[i]
 def connect(self,i,j):self.leader[self.get(i)]=self.get(j)
g=Union()
for i,j in edges:
 if parts[i]['mov']==parts[j]['mov']:g.connect(i,j)
print('Separate fixed, moving groups',Counter(g.get(i) for i in range(len(parts))))
assert len({g.get(i) for i in range(len(parts))})==2
for i,j in edges:g.connect(i,j)
assert all(g.get(i)==g.get(0) for i in range(len(parts)))
omap={}
for a in parts:
 assert np.isclose(np.linalg.det(a['m']),1.)
 if a['kind']!='normal':continue
 for x in range(a['x'],a['x']+a['w']):
  for y in range(a['y'],a['y']+a['d']):
   assert omap.get((x,y),0)<=a['z'],(a,x,y)
   omap[x,y]=a['z']+a['h']
print('Inverse build sequence ok')
# separating-axis test. In the ground plane in studs relative to rear pivot.
# Frames include their panes, the two cylinder pulls are enclosed by 1 x .4 boxes.
# Matched hinge barrels share their specified pin at the origin.
boxes=[]
for a in parts:
 if a['mov'] or a['kind']!='normal' or a['z']>=20 or a['z']+a['h']<=1:continue
 x=a['x']-10;y=a['y']-26
 boxes.append([x+a['w']/2,y+a['d']/2,a['w']/2,a['d']/2])
f=np.array(boxes)
for i in range(361):
 theta=math.radians(i*.25);C,S=math.cos(theta),math.sin(theta)
 for x,y,w,d in [(7,-.5,7,.5),(13,.2,1,.2)]:
  dx=f[:,0]-(C*x-S*y);dy=f[:,1]-(S*x+C*y);a,b=f[:,2],f[:,3];tol=1e-8
  overlap=(abs(dx)<a+C*w+S*d-tol)&(abs(dy)<b+S*w+C*d-tol)&(abs(dx*C+dy*S)<w+C*a+S*b-tol)&(abs(-dx*S+dy*C)<d+S*a+C*b-tol)
  assert not overlap.any(),(theta,f[overlap])
print('361 sampled opening positions clear')
for a in parts:
 if not a['mov'] or a['kind']!='normal':continue
 if a['z']==1:assert all((x,25,1) not in stud for x in range(a['x'],a['x']+a['w']))
 if a['z']+a['h']==20:assert db[a['p']][3].startswith('Tile')
print('Sill and head clear of studs')
print(len(parts),len(occ),len(edges))

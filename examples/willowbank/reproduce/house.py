from collections import Counter,defaultdict
import numpy as np, math, random,json
bk,bl,gn,red,gr,yel,wh,tan,org,dk,br,lg,dg,dr,az,sky,earth=0,1,2,4,10,14,15,19,25,28,70,71,72,320,322,323,288
colors={0:('Black','282831',11),1:('Blue','1567B4',7),2:('Green','24824B',6),4:('Red','CF2A2C',5),10:('Bright green','52AF46',36),14:('Yellow','FFCB26',3),15:('White','FCFBF5',1),19:('Tan','E6C288',2),25:('Orange','FF852A',4),28:('Dark tan','AA9474',69),70:('Reddish brown','7D4127',88),71:('Light bluish gray','AFB5BA',86),72:('Dark bluish gray','646976',85),320:('Dark red','861E28',59),322:('Medium azure','35AEDE',156),323:('Light aqua','ACDFDE',152),288:('Dark green','1D5542',80),46:('Trans-yellow','FFBF24',19),41:('Trans-light blue','7CCEE8',15),47:('Trans-clear','CEE5E1',12)}
# LDraw id, Rebrickable id, BrickLink id
db={}
def spec(p,w,d,h,n,r=None,b=None):
 p=str(p); db[p]=(w,d,h,n,str(r or p),str(b or p))
for k,hh,n in [('B',3,[[3005,3004,3622,3010,3009,3008,6111,6112,2465],[None,3003,3002,3001,2456,3007]]),('P',1,[[3024,3023,3623,3710,3666,3460,4477,60479,6119],[None,3022,3021,3020,3795,3034,3832,2445,4282]]),('T',1,[[3070,'3069b',63864,2431,6636,4162],[None,'3068b',26603,87079]])]:
 for j,ids in enumerate(n):
  for w,p in zip([1,2,3,4,6,8,10,12,16],ids):
   if p:spec(p,w,j+1,hh,{'B':'Brick','P':'Plate','T':'Tile'}[k]+f' {j+1} × {w}',{3070:'3070b'}.get(p),{3070:'3070b'}.get(p))
for p,w,d in [(3031,4,4),(3032,6,4),(3035,8,4),(3030,10,4),(3029,12,4),(3958,6,6),(3036,8,6),(3033,10,6),(3028,12,6),(41539,8,8),(92438,16,8)]:spec(p,w,d,1,f'Plate {d} × {w}')
normal={(x[3][0],x[0],x[1]):p for p,x in db.items()}
spec(3811,32,32,0,'Baseplate 32 × 32')
spec(3830,2,1,3,'Hinge top 1 × 2')
spec(3831,2,1,3,'Hinge base 1 × 2')
spec(60594,4,1,9,'Window 1 × 4 × 3')
spec(60607,0,0,0,'Lattice 1 × 2 × 3')
spec(60596,4,1,18,'Door frame 1 × 4 × 6')
spec(60623,0,0,0,'Four-pane door')
spec(98283,2,1,3,'Masonry 1 × 2')
spec(11211,2,1,3,'Side studs 1 × 2')
spec(87087,1,1,3,'Side stud 1 × 1')
spec('2412b',2,1,1,'Grille 1 × 2')
spec('3040b',1,2,3,'45° slope 1 × 2',None,'3040')
spec(3039,2,2,3,'45° slope 2 × 2')
spec(33303,4,1,6,'Pickets 1 × 4 × 2')
spec('3062b',1,1,3,'Round brick 1 × 1')
spec(24866,1,1,1,'Flower 1 × 1')
spec(6141,1,1,1,'Round plate 1 × 1',None,4073)
spec(98138,1,1,1,'Round tile 1 × 1')
spec('93552p06',0,0,0,'Brush • blue tip','93552pat0003','93552pb06')
spec('93552p04',0,0,0,'Brush • green tip','93552pat0002','93552pb04')
spec('970c00',2,1,5,'Black legs','970c03','970c00')
spec('973c01',0,0,0,'Blue torso • yellow hands','973c28h01','973c007')
spec('3626cp01',0,0,0,'Smiling head','3626cpr0001','3626p01')
spec('90386',0,0,0,'Beret')
spec('14716',1,1,9,'Brick 1 × 1 × 3')
spec('22886',1,1,3,'Round cone 1 × 1')
spec(3941,2,2,3,'Round brick 2 × 2')
spec(4032,2,2,1,'Round plate 2 × 2','4032a')
for m in ["3068b","3069b","3062b"]:db[m]=(*db[m][:-1],m[:-1])
R=[np.linalg.matrix_power(np.array([[0,0,-1],[0,1,0],[1,0,0]]),j) for j in range(4)]
def pos(x,y,h):return np.array([(x-16.5)*20,-h*8,(y-16.5)*20])
parts=[];steps=[];section='';moving=False
def step(title,note,angle=25,el=33):
 steps.append(dict(title=title,note=note,az=angle,el=el,sec=section,start=len(parts),id=len(steps)+1))
def raw(p,c,t,m,x,y,z,w,d,h,q=0,kind='normal',on=-1):
 i=len(parts)
 parts.append(dict(p=str(p),c=c,t=np.round(t,4).tolist(),m=np.array(m,dtype=int).tolist(),x=x,y=y,z=z,w=w,d=d,h=h,q=q,kind=kind,on=on,id=i,mov=moving,s=len(steps)))
 return i
def add(p,c,x,y,z,q=0):
 p=str(p); w,d,h,*_=db[p]
 if q%2:w,d=d,w
 t=pos(x+(w-1)/2,y+(d-1)/2,z+h)
 if p in ('3040b','3039'):t+=R[q]@[0,0,10]
 if p=='3830' or p=='3831':t=pos(9.5,25.5,z+h)
 return raw(p,c,t,R[q],x,y,z,w,d,h,q)
def rect(k,c,x,y,z,w,d=1):
 return add(normal[k,max(w,d),min(w,d)],c,x,y,z,int(d>w))
def B(c,*args):return rect('B',c,*args)
def P(c,*args):return rect('P',c,*args)
def T(c,*args):return rect('T',c,*args)
def attach(p,c,i,dt,mat=np.eye(3,dtype=int),k='insert'):
 a=parts[i];o=np.array(a['m'])
 return raw(p,c,np.array(a['t'])+o@dt,o@mat,a['x'],a['y'],a['z'],a['w'],a['d'],0,a['q'],k,i)
def facade(i,p,c):
 return attach(p,c,i,[0,10,-18],[[1,0,0],[0,0,-1],[0,1,0]],'face')
def window(x,y,z,q=0):
 # pane hardware opens to +local Z
 i=add(60594,br,x,y,z,(q+2)%4)
 for f in [-1,1]:attach(60607,bk,i,[33*f,6,3.5],R[(-f)%4])
def shutter(x,y,z,q=0):
 for j in range(3):facade(add(11211,bl,x,y,z+j*3,q),'2412b',bl)
def door(x,y,z):
 a=add(60596,tan,x,y,z,2)
 b=attach(60623,br,a,[-32,2,5])
 attach(98138,yel,b,[58,68,11],[[1,0,0],[0,0,1],[0,-1,0]],'knob')
def flower(x,y,z,c):
 add(6141,gn,x,y,z);add(24866,c,x,y,z+1)
def group(s,note,fn,a=25,e=32):
 step(s,note,a,e);fn()
section='01   /   Grounds'
step('A bend in the path','Start with the gate facing you. Row 1 is the front. Follow the one-stud jog towards the door.',24,57)
add(3811,gr,1,1,0)
for j in range(5):
 x=17 if j>=2 else 18
 T(lg,x,1+2*j,0,2,2);T(dg if j%2==1 else dk,x+2,1+2*j,0,2,2)
T(lg,17,11,0,4)
step('The lily pool','Place the smooth blue tiles directly on the grass. Offset the edges with round stones and a single water lily.',32,52)
for x,y,c in [(23,4,bl),(25,4,az),(27,4,bl),(24,6,az),(26,6,bl)]:T(c,x,y,0,2,2)
for x,y,c in [(22,5,lg),(23,6,dg),(23,7,lg),(26,3,dg),(28,6,lg),(29,5,dg),(25,8,lg)]:add(98138,c,x,y,0)
flower(28,7,0,wh)
step('White garden rails','Set the panels end to end along the front and sides. Leave the path open from column 17 through 21.',19,41)
for x in (1,5,9,13,22,26):add(33303,wh,x,1,0)
for x in (1,30):
 for y in (2,6,10,14,18,22):add(33303,wh,x,y,0,3 if x==1 else 1)
step('Pickets and gateposts','Build five posts two bricks high. Add a round cap to each one. Keep the rear lawn clear.',29,33)
for x,y in [(30,1),(1,26),(30,26),(16,2),(22,2)]:
 for z in [0,3]:B(wh,x,y,z,1)
 add(6141,wh,x,y,6)
step('The painter’s sign','Stack two brown bricks, then center the four-stud board. Press a blue, yellow and red paint dot and a white blossom onto its front.',-18,24)
for z in (0,3):B(br,14,4,z,2)
P(br,13,4,6,4)
for j,c in enumerate([bl, yel,red,wh]):
 i=add(87087,tan,13+j,4,7)
 facade(i,98138 if j<3 else 24866,c)
T(br,13,4,10,4)
step('Meadow flowers','Each flower sits on a green round plate. Plant the two colors in loose pairs around the sign and pool.',22,53)
for x,y,c in [(3,3,yel),(4,5,red),(6,4,yel),(10,5,red),(12,4,yel),(16,7,red),(22,9,yel),(28,9,red)]:flower(x,y,0,c)
section='02   /   The studio'
step('Oak floorboards','Lay the floor plates flush on the base. The front bay starts at column 4, row 8. Leave rows 24 and 25 for the sill.',22,54)
for x in [4,16]:
 for y in [12,18]:P(tan,x,y,0,12,6)
P(dk,4,8,0,12,4)
step('The sliding surface','Cover columns 10–23 on row 25 with smooth tiles. The rear wall must glide across them. Put studded plates on the rest.',-158,54)
for x in [4,12,20]:P(tan,x,24,0,8)
P(tan,4,25,0,6);T(dk,10,25,0,8);T(dk,18,25,0,6);P(tan,24,25,0,4)
step('Two easels','Make two pairs of brown legs, each one brick tall. Lay one plate across the rear studs of each pair. Both paintings face the rear of the house.',155,30)
for x,y,w in [(10,16,6),(19,17,4)]:
 for a in [x,x+w-1]:B(br,a,y,1,1,2)
 P(br,x,y+1,4,w)
step('River study','Stack each line from the bottom upward. Begin with dark green, then a blue stream, then the low grassy bank.',180,12)
def art(x,y,z,rows):
 for j,row in enumerate(rows):
  a=x
  for n,c in row:P(c,a,y,z+j,n);a+=n
art(10,17,5,[[(6,earth)],[(2,gn),(3,bl),(1,earth)],[(1,gn),(3,az),(2,gn)],[(2,gn),(2,az),(2,earth)]])
step('The setting sun','Lay the grassy horizon, then two bands of orange around a yellow sun. Add the pale sky and a brown top rail.',180,12)
art(10,17,9,[[(3,earth),(3,gn)],[(2,org),(2,yel),(2,org)],[(2,org),(2,yel),(2,org)],[(6,wh)],[(6,az)],[(6,br)]])
step('A second canvas','Stack the red and blue blocks on the shorter easel. Add the white stripe halfway up, then the yellow and blue blocks.',180,13)
art(19,18,5,[[(4,wh)],[(1,bl),(3,red)],[(1,bl),(3,red)],[(4,wh)],[(2,yel),(2,bl)],[(2,yel),(2,bl)],[(4,wh)],[(4,br)]])
step('Mixing bench','Put the long bench under the smaller painting. Add a square stool and two short shelves to the left of the river scene.',152,32)
for a in [17,22]:B(br,a,20,1,1,2)
P(dk,17,20,4,6,2)
B(br,16,17,1,2,2);T(red,16,17,4,2,2)
for a in [7,10]:B(br,a,20,1,1,2)
P(dk,7,20,4,4,2)
for a in [7,10]:B(br,a,20,5,1,2)
P(dk,7,20,8,4,2)
step('Brushes and pigment','Insert each brush handle into a hollow round brick until it grips. Put the paint pots along the front of the table and the folded paper behind them.',154,31)
for x,p in [(17,'93552p06'),(18,'93552p04')]:
 i=add('3062b',wh,x,20,5);attach(p,br,i,[0,10,0],k='brush')
for j,c in enumerate([red,yel,bl,wh,gn,org]):
 add(6141,c,17+j,21,5)
T(wh,19,20,5,4)
step('A shelf of supplies','Fill the high shelf with four colored jars. Leave the middle of the studio free so the artist can move between the two projects.',-150,26)
for j,c in enumerate([yel,gn,red,bl]):
 add('3062b',c,7+j,21,9);add(98138,wh,7+j,21,12)
step('Meet the artist','Fit the blue torso to the legs. Press on the smiling head and black beret. Stand the figure on columns 12 and 13, row 21, facing the back.',168,19)
i=add('970c00',bk,12,21,1,2)
for p,c,dy in [('973c01',bl,-32),('3626cp01',yel,-56),('90386',bk,-56)]:attach(p,c,i,[0,dy,0],k='figure')
section='03   /   Stone and plaster'
step('Foot of the chimney','Lay the gray pad just outside the right wall. Stagger the red masonry with the solid bricks. Keep the pad between the house and the rail.',52,35)
P(dg,28,17,0,2,4)
def stack(a,b):
 for i in range(a,b):
  z=1+3*i
  if i in (8,13):
   for y in [17,19]:B(tan if i==8 else br,27,y,z,3,2)
  elif i%3==0:
   for x in [28,29]:
    for y in [17,19]:add(98283,dr if (x+y+i)%3 else br,x,y,z,1)
  elif i%3==1:B(dr,28,17,z,2,4)
  else:
   for y in [17,19]:B(br if (i+y)%3==1 else dr,28,y,z,2,2)
stack(0,5)
step('Stone foundation','Frame the front bay in alternating stone. Face the small brick pattern towards the path. Leave four studs open at the entrance.',21,40)
for x in range(4,16,2):add(98283,lg if x%3 else dg,x,8,1)
B(lg,15,9,1,1,3);B(dg,15,12,1,2)
for x in [21,23,25]:add(98283,lg if x!=23 else dg,x,12,1)
B(lg,27,12,1,1)
step('The side foundations','Build back from the front corners. Seat each long brick flat against the edge of the floor.',-29,49)
for x,y in [(4,9),(27,13)]:
 B(lg,x,y,1,1,4)
 for yy in range(y+4,25,2):add(98283,dg if yy%3==0 else lg,x,yy,1,3 if x==4 else 1)
step('Hinge posts','Snap the top and base halves together before mounting. The pivot faces the lawn between columns 9 and 10. Rest the free bricks on the sill until the next step.',-162,29)
B(lg,4,25,1,4)
def hinge(z):
 global moving
 add(3830,lg,8,25,z,2)
 moving=True;add(3831,lg,10,25,z,2);moving=False
hinge(1)
moving=True
B(lg,12,25,1,8);B(lg,20,25,1,4)
moving=False
B(lg,23,24,1,2);B(lg,25,25,1,3)
step('Lock the lower rail','Keep the joint beside the hinge clear. Press the two long bricks across the moving section while it rests on the sill. The gray pair sits one row inside as a stop.',160,28)
B(dk,4,25,4,6)
moving=True
B(tan,10,25,4,8);B(dk,18,25,4,6)
moving=False
B(lg,23,24,4,2);B(tan,25,25,4,3)
for x in [4,27]:B(lg,x,19,4,1,6)
step('The flower ledge','Let the eight-stud sill project one stud towards the garden. Place the three masonry bricks and the square corner brick below the right window.',22,31)
B(tan,6,7,4,8,2)
for x in [4,14]:add(98283,lg,x,8,4)
B(lg,15,9,4,1,4);B(tan,16,12,4,1)
for x in [21,23,25]:add(98283,lg,x,12,4)
B(lg,27,12,4,1)
for x,y,n in [(4,9,4),(4,13,6),(27,13,6)]:B(lg,x,y,4,1,n)
step('Fit the front door','Snap the door into its frame before placing it. The hinges go on your right when viewed from the path. Push the yellow round tile onto the outer handle.',13,22)
door(17,12,1)
for x,c in [(6,red),(8,yel),(9,wh),(11,red),(13,yel)]:flower(x,7,7,c)
step('Leaded glass','Clip two black diamond panes into each brown frame, pivots at the outside edges. Face the opening side towards the garden. Leave the panes closed.',10,19)
for x,y in [(6,8),(10,8),(22,12)]:window(x,y,7)
step('Oak jambs','Stand the tall posts against the windows. At each end of the projecting bay, alternate white plaster and pale timber.',24,26)
for x,y,c in [(4,8,tan),(5,8,wh),(14,8,wh),(15,8,tan),(26,12,wh),(27,12,tan)]:add(14716,c,x,y,7)
for z in [7,10,13]:B(wh,15,9,z,1,4)
step('Porch lights','Build the two jambs in three courses. Point the upper studs towards the path. Fit a black mounting plate, a translucent yellow lens and a yellow tile on each.',18,19)
for x in (16,21):
 B(tan,x,12,7,1)
 B(tan,x,12,10,1)
 i=add(87087,tan,x,12,13)
 for j,(v,c) in enumerate([(6141,bk),(6141,46),(98138,yel)]):
  attach(v,c,i,[0,10,-18-8*j],[[1,0,0],[0,0,-1],[0,1,0]],'face')
step('West wall','Place the two windows on the left wall with their patterned panes facing out. Build the white returns up to the top of the frames.',-72,25)
for y in [11,19]:window(4,y,7,3)
for z in [7,10,13]:
 for y,l in [(9,2),(15,4),(23,2)]:B(wh,4,y,z,1,l)
step('Hearth wall','Fit one window towards the back and one towards the street. Fill between them behind the red chimney. Finish the three fixed studs on the back corner.',103,28)
for y in [13,21]:window(27,y,7,1)
for z in [7,10,13]:
 B(wh,27,17,z,1,4);B(wh,25,25,z,3);B(lg,23,24,z,2)
step('The studio windows','Build the fixed pier first. Add two windows to the moving wall. Space them two studs apart. Add the uprights on the left and in the center, leaving the right end for step 30.',172,25)
for z in [7,10,13]:B(wh,4,25,z,6)
moving=True
for x in (12,18):window(x,25,7,2)
for x in (10,11,16,17):add(14716,tan if x in [10,17] else wh,x,25,7)
step('The opening edge','Face the side studs towards the rear and fit the two yellow knobs. Add the second hinge directly above the first.',-165,22)
B(wh,22,25,7,2)
i=add(11211,tan,22,25,10,2)
# twin pulls
for xx in [10,-10]:attach(98138,yel,i,[xx,10,-18],[[1,0,0],[0,0,-1],[0,1,0]],'face')
B(wh,22,25,13,2)
moving=False
hinge(16)
moving=True
B(tan,12,25,16,6);B(tan,18,25,16,6)
T(tan,10,25,19,6);T(tan,16,25,19,8)
moving=False
B(tan,4,25,16,4);B(lg,23,24,16,2);B(tan,25,25,16,3)
step('Window headers','Run the tan band across the windows. Overlap the corners to tie the walls together. Finish the chimney to just above this band.',32,35)
for x in [4,27]:
 B(tan,x,17,16,1,8)
B(tan,4,9,16,1,8);B(tan,27,13,16,1,4)
B(tan,4,8,16,6);B(tan,10,8,16,6);B(tan,15,9,16,1,3)
B(tan,15,12,16,2);B(tan,21,12,16,6);B(tan,27,12,16,1)
stack(5,7)
step('Smooth sliding joint','Cap the fixed studs around the opening with plates. Test the wall through a quarter turn, supporting its free end. Check the top of the swinging section for exposed studs.',-150,36)
for x,n in [(4,6),(25,3)]:P(br,x,25,19,n)
P(br,23,24,19,2)
for x,y,n in [(4,9,8),(4,17,8),(27,13,6),(27,19,6),(15,9,4)]:P(br,x,y,19,1,n)
for x,y,n in [(4,8,6),(10,8,6),(16,12,6),(22,12,6)]:P(br,x,y,19,n)
step('Bridge the opening','Stack three 2 × 16 plates over the opening. The first grips the hinge post and the recessed stop on row 24. Press at the ends with the panel closed.',160,31)
for z in [20,21,22]:P(tan,9,24,z,16,2)
B(tan,4,25,20,3);B(tan,7,25,20,2);B(tan,25,25,20,3)
for x in (4,27):
 B(tan,x,17,20,1,8)
B(tan,4,9,20,1,8);B(tan,27,13,20,1,4)
step('Tie the front corners','Cover the front windows and the door. Keep the bay square by bringing its short return all the way to row 12.',25,30)
B(wh,4,8,20,8);B(wh,12,8,20,4);B(wh,15,9,20,1,4)
B(wh,16,12,20,8);B(wh,24,12,20,4)
section='04   /   Upper storey'
step('Ceiling over the studio','Lay the three square plates across the rear. The two tan plates at the front meet on the center line. Press on the wall edges to seat them.',28,50)
for x in [4,12,20]:P(dk,x,18,23,8,8)
for x in [4,16]:P(tan,x,12,23,12,6)
P(dk,4,8,23,12,4)
step('Bond the floor','Bridge the seams with the second set of plates. Let the new floor extend one stud towards both the front and rear gardens.',26,51)
for x in [4,12,20]:P(tan,x,11,24,8,16)
for x in [4,10]:P(tan,x,7,24,6,4)
# second story retains original walls, leaving sill visible
step('High window boxes','Seat both planters on the projecting row. Put the green plates directly beneath the flowers. The blossoms sit below the shutter line.',24,25)
for x,y in [(7,7),(19,11)]:
 P(dk,x,y,25,6)
 for j,c in [(0,red),(2,wh),(3,yel),(5,red)]:flower(x+j,y,26,c)
step('The jetty','Add the first plaster panels above the bay and entry. Light tan uprights mark the corners. Keep the projecting stud row outside the walls.',19,26)
for x,y in [(4,8),(16,12)]:
 for a,n,c in [(0,1,tan),(1,4,wh),(5,2,tan),(7,4,wh),(11,1,tan)]:B(c,x+a,y,25,n)
B(wh,15,9,25,1,4)
step('Side panels','Build the first white course around both sides. The tan uprights divide the longer wall. The chimney continues just outside the right wall.',-36,46)
for x,y in [(4,9),(27,13)]:
 if x==4:B(wh,x,9,25,1,4)
 for a,n,c in [(13,3,wh),(16,1,tan),(17,4,wh),(21,1,tan),(22,3,wh)]:
  if (x,a)!=(27,17):B(c,x,a,25,1,n)
step('Rear panels','Continue the same pale frame at the back. The last two tan bricks link the chimney into the wall.',141,31)
for x in [4,16]:
 for a,n,c in [(0,1,tan),(1,4,wh),(5,2,tan),(7,4,wh),(11,1,tan)]:B(c,x+a,25,25,n)
stack(7,9)
step('A continuous sill','Wrap a tan row around the building. Keep the window seats level. Join the two rear corners to the side walls.',30,48)
for x,y,n in [(4,8,6),(10,8,6),(16,12,6),(22,12,6),(5,25,8),(13,25,8),(21,25,6)]:B(tan,x,y,28,n)
for x,y,n in [(4,9,8),(4,17,6),(4,23,3),(27,13,8),(27,21,3),(27,24,2),(15,9,4)]:B(tan,x,y,28,1,n)
step('Front casements','Fit the lattice panels as before. Center one window over the flower ledge and one above the entry bay. Stand the tall posts at their sides.',18,22)
for x,y in [(4,8),(16,12)]:
 window(x+4,y,31)
 for a,c in [(0,tan),(1,wh),(10,wh),(11,tan)]:add(14716,c,x+a,y,31)
step('Blue shutters • west','Build three courses of side-stud bricks on each side of the left window. Press one blue grille onto each outward-facing pair of studs.',-16,19)
for x in [6,12]:shutter(x,8,31)
step('Blue shutters • east','Repeat on the other window. The slats run horizontally. Keep the upper studs clear for the beam above.',22,19)
for x in [18,24]:shutter(x,12,31)
step('The bay return','Fill the short return behind the projecting gable. Add two windows to the left wall, both with the opening side facing out.',-56,31)
for z in [31,34,37]:B(wh,15,9,z,1,4)
for y in [11,19]:window(4,y,31,3)
for y in [9,23]:add(14716,wh,4,y,31);add(14716,tan,4,y+1,31)
step('Side timbers','Build the four-stud white panels between the pairs of side windows. Add the right-hand frames immediately ahead of and behind the chimney.',65,43)
for x,y in [(4,15),(27,17)]:
 for z in [31,34,37]:B(wh,x,y,z,1,4)
for y in [13,21]:window(27,y,31,1)
step('Garden casements','Center the two frames on the rear wall. Build the white piers and cap their outer edges with upright oak beams.',162,24)
for x in [4,16]:
 window(x+4,25,31,2)
 for t in [x,x+11]:add(14716,tan,t,25,31)
 for z in [31,34,37]:B(wh,x+1,25,z,3)
step('Finish the rear wall','Fill both remaining three-stud openings beside the windows. Add two courses to the chimney.',131,25)
for x in [12,24]:
 for z in [31,34,37]:B(wh,x,25,z,3)
stack(9,11)
step('Wall plates','Tie the shutter stacks and the tall posts together with tan bricks. Work around the upper edge and press only over the supporting walls.',30,45)
for x,y,n in [(4,8,8),(12,8,4),(15,12,6),(21,12,6),(27,12,1),(4,25,8),(12,25,8),(20,25,8)]:B(tan,x,y,40,n)
for x,y,n in [(4,9,8),(4,17,8),(27,13,4),(27,21,4),(15,9,3)]:B(tan,x,y,40,1,n)
step('The attic floor','Build the chimney courses first. The two brown bricks reach into the wall at level 40. Then lay the six ceiling plates at level 43.',38,51)
stack(11,15)
for x in [4,12,20]:P(dk,x,18,43,8,8)
for x in [4,16]:P(tan,x,12,43,12,6)
P(dk,4,8,43,12,4)
step('Set the eaves','Extend the roof deck one stud past the walls. The right end stops flush against the chimney. Check the outer corners before adding any slopes.',23,50)
for x in (3,11,19):P(tan,x,11,44,8,16)
# from 3..26 three slabs. x27 strip attaches lower floor.
for y in [11,19]:P(tan,27,y,44,1,8)
for x,l in [(3,8),(11,6)]:P(tan,x,7,44,l,4)
section='05   /   Cross gables'
rng=random.Random(171)
def line(x,y,z,n,q):
 # low edge of each shingle is towards the indicated eave
 j=0
 while j<n:
  w=1 if rng.random()<0.64 or j==n-1 else 2
  c=dr if rng.random()<.56 else red
  if j==0 or j+w==n:c=dr
  add('3040b' if w==1 else 3039,c,x+(j if q%2==0 else 0),y+(j if q%2==1 else 0),z,q)
  j+=w
def fill(x,y,z,w,d):
 # Stagger longitudinal joints each row. Use a single-stud pier when required.
 for j in range(0,d,2):
  row=2 if j+1<d else 1
  order=[8,8,6,1] if w==23 else []
  if not order:
   m=w
   for n in [8,6,4,3,2,1]:
    while m>=n:order.append(n);m-=n
  if (j//2+z//3)%2==1:order.reverse()
  if (j//2+z//3)%3==0:order=order[1:]+order[:1]
  xx=x
  for n in order:
   B(wh,xx,y+j,z,n,row);xx+=n
def ribs(x,z,i):
 y=13+i; w=12-2*i
 if i==0:arr=[(6,tan),(6,tan)]
 if i==1:arr=[(1,tan),(3,wh),(2,tan),(3,wh),(1,tan)]
 if i==2:arr=[(1,tan),(2,wh),(2,tan),(2,wh),(1,tan)]
 if i==3:arr=[(1,tan),(1,wh),(2,tan),(1,wh),(1,tan)]
 if i==4:arr=[(1,wh),(2,tan),(1,wh)]
 if i==5:arr=[(2,tan)]
 for n,c in arr:B(c,x,y,z,1,n);y+=n
def front(x,z,i):
 if i==0:arr=[(2,tan),(6,wh),(2,tan)]
 if i==1:arr=[(1,tan),(1,wh),(4,None),(1,wh),(1,tan)]
 if i==2:arr=[(1,tan),(4,None),(1,tan)]
 if i==3:arr=[(4,None)]
 if i==4:arr=[(2,tan)]
 for n,c in arr:
  if c is None:
   if i==1:window(x,7,z)
  else:B(c,x,7,z,n)
  x+=n
for j in range(7):
 z=45+j*3
 if j<6:
  if j<3:
   step(f'Roof {j+1}  /  Front and side gables',['Build the oak sill at the left and right ends. Fill the front face with white between the tan corner blocks.','Center the last lattice window in the projecting gable. The narrow posts stand either side of the frame.','Fit the smaller panels against both side gables. Narrow the front triangle with a tan brick on each side of the window.'][j],-33,38)
   front(5+j,z,j);ribs(3,z,j);ribs(27,z,j)
  else:
   step(f'Roof {j+1}  /  Narrow the gables',['Finish the two strips of side timber. The frame already occupies the front. Leave its top studs exposed.','Seat the tan brick above the attic window. Tuck the short white bricks between the two slopes.','Close the two ends of the long ridge with tan bricks. Lock the white center across the last open strip.'][j-3],-33,36)
   if j==4:front(5+j,z,j)
   ribs(3,z,j);ribs(27,z,j)
   if j==5:fill(4,18,z,23,2)
  if j<5:
   step(f'Roof {j+1}  /  Bay support','Fill behind the front gable first. Then build the white support across the front of the main roof, between the two end walls.',25,56)
   fill(5+j,8,z,10-2*j,5+j)
   k=2 if j<=2 else 4-2*(j-3)
   fill(4,13+j,z,23,k)
   if j<=3 and 12-j*2-k>0:
    if j==0:
     step('Roof 1  /  The cross beams','Add two more rows of white bricks. Switch the position of the narrow end brick as indicated on the plan.',-155,54)
     fill(4,15,z,23,4);k+=4
    if j==1:
     step('Roof 2  /  The cross beams','Follow the staggered joints shown below. Keep the outside row available for the next run of red slopes.',-155,56)
     fill(4,16,z,23,4);k+=4
    step(f'Roof {j+1}  /  Rear support','Fill the remaining white strip. Check that the supporting bricks reach both end walls without covering the slope below.',157,56)
    fill(4,13+j+k,z,23,12-2*j-k)
  step(f'Roof {j+1}  /  The projecting peak','Point the low ends left and right, away from the attic window. Align the leading pair with row 7. Work towards the valley at the back.',16,42)
  line(3+j,7,z,6+j,3);line(15-j,7,z,6+j,1)
 step(f'Roof {j+1}  /  Street shingles','Face every low edge towards row 1. Mix the individual shingles with the two-stud slopes in the exact order shown on the plan.',18,38)
 if j<6:
  if j:line(3,11+j,z,j,0)
  line(17-j,11+j,z,11+j,0)
 else:line(3,17,z,25,0)
 step(f'Roof {j+1}  /  Garden shingles','Work from the garden side. The low edges face row 32. The plan keeps the front at the bottom, even when the view turns.',162,38)
 line(3,25-j,z,25,2)
 if j in [1,4,6]:
  a,b={1:(15,17),4:(17,20),6:(20,23)}[j]
  step('Flue  /  '+{1:'Brickwork',4:'Upper shaft',6:'Above the ridge'}[j],'Alternate the brick courses around the flue. Follow the level numbers for the base of each course.' if j!=6 else 'Raise the shaft past the ridge. Finish with two square bricks. The cap will overhang by one stud.',55,30)
  stack(a,b)
section='06   /   Finishing touches'
step('Cap the short ridge','Tile both rows of studs on the short ridge. Stop at the foot of the last main slope. The smooth caps cover ten studs front to back.',-28,44)
for y in range(7,17,2):T(dr if y in [7,11,15] else red,9,y,63,2,2)
step('Cap the long ridge','Fit square caps over the two high rows, then finish beside the chimney with a narrow tile. Check the meeting point of the two ridges.',28,40)
for x in range(3,27,2):T(red if x in [7,15,21] else dr,x,18,66,2,2)
T(dr,27,18,66,1,2)
step('Twin chimney pots','Center the dark cornice over the shaft. Add the inset cap. Stack two round bricks on each pot and top both with a black hollow rim.',48,30)
P(dg,27,16,70,4,6)
P(lg,28,17,71,2,4)
for y in [17,19]:
 for z in [72,75]:add(3941,br,28,y,z)
 add(4032,bk,28,y,78)

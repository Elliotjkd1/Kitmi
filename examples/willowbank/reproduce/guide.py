from export import *
from reportlab import rl_config
rl_config.useA85=0
from reportlab.pdfgen import canvas as canv
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
import math,sys
W,H=1000,745
fonts={'reg':'dm-sans/DMSans_400Regular','bold':'dm-sans/DMSans_700Bold','num':'dm-mono/DMMono_400Regular','serif':'fraunces/Fraunces_400Regular','display':'fraunces/Fraunces_700Bold','it':'fraunces/Fraunces_400Regular_Italic'}
for a,b in fonts.items():fm.registerFont(TTFont(a,'vendor/fonts/'+b+'.ttf'))
ink='17373C';pine='145759';dust='506C71';redink='A33829';rust='C54730';paper='F8F6EF';rule='D6E1DE';foam='EAF2EE';gold='F5D49B';blue='1F6788';snow='FFFFFF'
def col(a):return HexColor('#'+a)
def text(x,y,v,size=12,font='reg',fill=ink,align='l',mw=None):
 v=str(v);sw=fm.stringWidth(v,font,size)
 if mw and sw>mw:size=size*mw/sw
 pdf.setFillColor(col(fill));pdf.setFont(font,size)
 {'l':pdf.drawString,'r':pdf.drawRightString,'c':pdf.drawCentredString}[align](x,H-y,v)
def box(x,y,w,h,fill=None,bd=None,bw=.7,r=0):
 if fill:pdf.setFillColor(col(fill))
 if bd:pdf.setStrokeColor(col(bd));pdf.setLineWidth(bw)
 pdf.roundRect(x,H-y-h,w,h,r,stroke=int(bool(bd)),fill=int(bool(fill)))
def ln(x,y,u,v,c=rule,w=.8):
 pdf.setLineWidth(w);pdf.setStrokeColor(col(c));pdf.line(x,H-y,u,H-v)
def circ(x,y,r,c,bd=None,bw=.6):
 pdf.setFillColor(col(c));pdf.setLineWidth(bw);pdf.setStrokeColor(col(bd or c));pdf.circle(x,H-y,r,fill=1,stroke=int(bool(bd)))
def para(x,y,s,width,size=13,lead=18,font='reg',fill=ink):
 l=''
 for word in s.split(' '):
  if fm.stringWidth(l+' '+word,font,size)>width and l:
   text(x,y,l,size,font,fill);l='';y+=lead
  l+=((' ' if l else '')+word)
 if l:text(x,y,l,size,font,fill)
 return y+lead
def img(path,x,y,w,h):
 pdf.drawImage(str(path),x,H-h-y,w,h,preserveAspectRatio=True,anchor='c')
def href(x,y,w,h,url):
 pdf.linkURL(url,(x,H-y-h,x+w,H-y),relative=0,thickness=0)
def jump(x,y,w,h,ref):
 pdf.linkRect('',ref,(x,H-y-h,x+w,H-y),relative=0,thickness=0)
def head(title,sub):
 text(31,33,'WILLOWBANK    /    THE ARTIST’S COTTAGE',12,'bold',pine)
 text(969,33,sub.upper(),11,'num',dust,'r')
 ln(30,47,970,47);text(30,93,title,35,'serif')
def foot(label='Willowbank   /   The artist’s cottage',n=None):
 ln(30,704,970,704)
 text(31,726,label,11,'bold',pine)
 text(969,727,f'{n or pdf.getPageNumber():03d}',11,'num',dust,'r')
def mark(t,ref):
 pdf.bookmarkPage(ref);pdf.addOutlineEntry(t,ref,0,False)
def symbol(x,y,s=1,c=pine):
 for off in [0,8,16]:
  ln(x+off*s,y+10*s,x+(off+11)*s,y-1*s,c,2.5*s);ln(x+(off+11)*s,y-1*s,x+(off+22)*s,y+10*s,c,2.5*s)
 ln(x+2*s,y+10*s,x+2*s,y+22*s,c,2*s);ln(x+36*s,y+10*s,x+36*s,y+22*s,c,2*s);ln(x+1*s,y+22*s,x+37*s,y+22*s,c,2*s)
def end():pdf.showPage()
def pic(which):
 fs={'front':['front1800','front1850'],'rear':['rear1280','rear1400'],'studio':['studio1400'],'inside':['interior1260'],'reveal':['reveal1080']}
 return next(Path('assets')/(f+'.jpg') for f in fs[which] if (Path('assets')/(f+'.jpg')).exists())
def cover():
 mark('Willowbank','cover');box(0,0,W,H,paper)
 box(0,0,306,H,pine)
 symbol(33,58,1.1,gold)
 text(33,132,'W I L L O W B A N K',15,'bold',gold)
 text(31,205,'The artist’s',45,'serif',snow,mw=258);text(31,256,'cottage',49,'it',snow)
 ln(32,295,274,295,'628E86')
 para(33,330,'A two-storey Tudor house with a studio behind a swinging garden wall.',228,16,23,'reg',snow)
 for j,(k,v) in enumerate([('PIECES','1,084'),('BUILD STEPS','94'),('BASE','32 × 32 studs')]):
  y=461+46*j;ln(32,y-24,274,y-24,'477F78');text(33,y,k,11,'num',gold);text(274,y,v,15,'bold',snow,'r')
 text(33,671,'Illustrated building guide',14,'bold',snow);text(33,692,'Independent design   /   Edition 1',11,'reg',gold)
 img(pic('front'),306,62,694,598)
 text(336,41,'MODEL  01    /    ENGLISH TUDOR',11,'num',pine);text(968,703,'GARDEN ELEVATION    /    CLOSED',10,'num',dust,'r')
 end()
def intro():
 mark('Getting started','start');head('Before you lay the first brick','Field guide    /    01')
 img(pic('rear'),30,115,482,415)
 text(30,562,'Leave room for the wall',24,'serif')
 para(30,591,'The base is about 25.6 cm square. Keep 6 cm of clear table behind the base to open the studio. The wall is 14 studs wide and swings through a quarter turn.',455,14,20)
 text(550,132,'Build sequence',25,'serif')
 for j,sid in enumerate([1,7,17,35,52,92]):
  s=steps[sid-1];y=165+j*43;ns=[6,16,34,51,91,94][j]
  ln(550,y-13,969,y-13)
  text(550,y+10,f'{sid:02d} – {ns:02d}',13,'num',redink);text(641,y+10,s['sec'].split('/')[1].strip(),15,'bold')
  text(969,y+10,f'{sum(1 for a in parts if sid<=a["s"]<=ns)} pcs',12,'num',dust,'r')
  jump(549,y-12,420,41,'step'+str(sid))
 text(550,448,'Sort and check',23,'serif')
 yy=para(550,475,'Sort by the six sections in the inventory. Separate smooth tiles from studded plates. Build on a firm surface and support the underside when pressing down on wide spans.',414,13.4,18.5)
 yy=para(550,yy+12,'The model was checked digitally. Clutch strength, hinge friction and roof stiffness still need a physical test. Trial-fit the wall at step 32, then again after step 33.',415,13.4,18.5)
 text(550,665,'Shopping list and part index    →',14,'bold',redink)
 jump(549,637,420,38,'buy')
 foot();end()
 mark('How to read a step','key')
 head('How to read the drawings','Field guide    /    02')
 img('work/steps/56.jpg',30,119,488,325)
 text(30,476,'The garden gate is the front.',23,'serif')
 para(30,503,'The 3D view turns to show your work. The map always puts the gate at the bottom. Count columns from the left and rows from the front, starting at 1.',474,14,20)
 box(30,586,492,83,foam,r=9)
 text(46,614,'L45     B (15, 8)',16,'num',pine)
 para(46,636,'Set piece B at column 15, row 8, with its underside 45 plates above the baseplate. Count the front-left corner of the footprint.',458,12.4,16)
 items=[('Find the pieces','Each tray letter is local to one step. The number beside × is the quantity. The number under a part is its LEGO element ID. The base uses set number 11023.'),('Read the map','The grid is cropped to the work area. Colored letters mark the uppermost new pieces. A white dot on a roof slope marks its high, studded edge. Pale shapes are earlier work.'),('Stack from the bottom','Use the lines below the map for layers hidden from above. L00 is the baseplate surface. One plate or tile adds one level. A standard brick adds three. Build the lowest level first.'),('Fit the accessories','Panes, grilles, brushes, door hardware and figure parts attach to a host piece. They appear in the tray and 3D view. Their hosts supply the map positions.'),('Make a hinge pair','Orient both knuckles along the back edge on row 25. The fixed top grips columns 8–9 and the moving base sits on 10–11. Snap each pair together first.')]
 for j,(k,v) in enumerate(items):
  y=132+j*111
  text(552,y,f'0{j+1}',13,'num',redink);text(592,y,k,17,'bold')
  para(592,y+23,v,372,12.7,16.7)
 foot();end()
def chart(ps,codes):
 now=[a for a in ps if a['kind']=='normal' and a['p']!='3811']
 x0=max(1,min(a['x'] for a in now)-2);x1=min(32,max(a['x']+a['w']-1 for a in now)+2)
 y0=max(1,min(a['y'] for a in now)-2);y1=min(32,max(a['y']+a['d']-1 for a in now)+2)
 if ps[0]['s']==1:x0=y0=1;x1=y1=32
 def expand(i,j,n):
  if j-i+1>=n:return i,j
  i=max(1,min(33-n,(i+j+1-n)//2));return i,i+n-1
 x0,x1=expand(x0,x1,10);y0,y1=expand(y0,y1,7)
 w=x1-x0+1;h=y1-y0+1
 cell=min(356/w,286/h,31)
 cx=780.5;cy=307
 def u(x):return cx-w*cell/2+(x-x0)*cell
 def v(y):return cy+h*cell/2-(y-y0)*cell
 box(u(x0),v(y1+1),w*cell,h*cell,'F7FAF9')
 for a in parts[:ps[0]['id']]:
  if a['kind']!='normal' or a['p']=='3811':continue
  l=max(x0,a['x']);r=min(x1+1,a['x']+a['w']);f=max(y0,a['y']);b=min(y1+1,a['y']+a['d'])
  if l>=r or f>=b:continue
  box(u(l),v(b),(r-l)*cell,(b-f)*cell,'DEE7E5')
 for j in range(x0,x1+2):
  ln(u(j),v(y0),u(j),v(y1+1),'BDCDCB' if (j-1)%4==0 else 'CFDCDB',.68 if (j-1)%4==0 else .4)
  if j<=x1:text(u(j+.5),v(y0)+12,j,min(10,cell*.8), 'num',dust,'c')
 for j in range(y0,y1+2):
  ln(u(x0),v(j),u(x1+1),v(j),'BDCDCB' if (j-1)%4==0 else 'CFDCDB',.68 if (j-1)%4==0 else .4)
  if j<=y1:text(u(x0)-4,v(j+.5)+min(3,cell*.29),j,min(10,cell*.8),'num',dust,'r')
 for a in sorted(now,key=lambda a:a['z']):
  p,c=key(a)
  x,y,l,n,q=a['x'],a['y'],a['w'],a['d'],a['q']
  c1=colors[c][1];fg=snow if c in (0,1,2,4,70,72,288,320) else '152F38'
  box(u(x)+.3,v(y+n)+.3,l*cell-.6,n*cell-.6,c1,ink,.86,min(1.5,cell*.12))
  tx=x+l/2;ty=y+n/2
  if p in ('3040b','3039'):
   dx,dy=[(0,1),(-1,0),(0,-1),(1,0)][q]
   tx-=dx*.5;ty-=dy*.5
   for j in range(l if q%2==0 else n):
    xx=x+j+.5 if q%2==0 else tx+dx
    yy=y+j+.5 if q%2 else ty+dy
    circ(u(xx),v(yy),cell*.18,'FFF7DA')
  fs=min(12,cell*.765)
  text(u(tx),v(ty)+fs*.34,codes[p,c],fs,'bold',fg,'c')
 text(780,476,'FRONT    /    GARDEN GATE',9.7,'num',dust,'c')
def levels(ps,codes):
 groups=defaultdict(list)
 for a in ps:
  if a['kind']=='normal' and a['p']!='3811':groups[a['z']].append(f"{codes[key(a)]}({a['x']},{a['y']})")
 # flowing level key
 x=183;y=520
 box(30,495,940,68,foam,r=7)
 text(45,518,'PLACEMENT',11,'bold',pine);text(45,536,'Level   (col,row)',10,'num',dust)
 for z in sorted(groups):
  start=True
  for token in groups[z]:
   if x+78+(35 if start else 0)>960:
    x=183;y+=16;start=True
   if start:
    text(x,y,f'L{z:02d}',11.7,'bold',redink);x+=30;start=False
   text(x,y,token,11.4,'num',ink)
   x+=fm.stringWidth(token,'num',11.4)+12
  x+=11
 if y>556: print('level overflow',ps[0]['s'],y)
def tray(ps,codes):
 counts=Counter(key(a) for a in ps)
 w=min(139,940/len(counts))
 x0=(1000-w*len(counts))/2
 for j,(p,c) in enumerate(counts):
  x=x0+w*j;cx=x+w*.5
  if j:ln(x,580,x,692)
  circ(cx-15,588,9.4,pine);text(cx-15,591.6,codes[p,c],10,'bold',snow,'c')
  text(cx+1,593,str(counts[p,c])+'×',14,'bold')
  img(f'work/icons/{p}-{c}.png',cx-min(90,w-6)*.5,601,min(90,w-6),50)
  text(cx,664,db[p][3],11,'bold',ink,'c',w-7)
  text(cx,678,colors[c][0],10.5,'reg',dust,'c',w-6)
  text(cx,691,'11023' if p=='3811' else el[p,c],10,'num',pine,'c')
def stepPage(i):
 s=steps[i-1];ps=[a for a in parts if a['s']==i]; codes=letters(ps)
 pdf.bookmarkPage('step'+str(i))
 if i in (1,7,17,35,52,92):pdf.addOutlineEntry(s['sec'].replace('   ',' '),'step'+str(i),0,False)
 box(30,22,82,76,pine,r=9);text(71,41,'STEP',10.5,'bold',gold,'c');text(71,84,f'{i:02d}',40,'display',snow,'c')
 text(133,34,s['sec'].upper(),11,'num',redink)
 text(133,65,s['title'],27,'serif',ink,'l',645)
 text(969,42,f'{len(ps)} pieces',15,'bold',pine,'r')
 text(969,61,f'{ps[-1]["id"]+1:,} / 1,084',11,'num',dust,'r')
 if para(133,86,s['note'],828,13.3,16.8)>122:print('OVER',i)
 ln(30,116,970,116)
 text(30,136,'BUILD VIEW',10.8,'bold',pine)
 text(561,136,'NEW PIECES IN COLOR',10,'num',dust,'r')
 text(590,136,'STUD MAP',10.8,'bold',pine)
 text(970,136,'TOP VIEW',10,'num',dust,'r')
 img(f'work/steps/{i:02d}.jpg',30,144,531,343)
 ln(574,128,574,481);chart(ps,codes);levels(ps,codes);tray(ps,codes)
 ln(30,704,970,704);text(30,725,'WILLOWBANK',11,'bold',pine)
 text(142,725,f'{i:02d} / 94',10.8,'num',dust)
 box(213,718,635,4,'D9E4DF',r=1.8);box(213,718,635*i/94,4,'B3442B',r=1.8)
 text(968,726,f'{pdf.getPageNumber():03d}',11,'num',dust,'r')
 end()
def hingePage():
 mark('Hinge check','swing')
 head('Test the studio wall','Mechanism    /    After step 32')
 img(pic('reveal'),30,113,516,441)
 text(31,590,'A clear quarter turn',24,'serif')
 para(30,618,'Swing the panel towards the back edge, supporting the free end. The painting table and supplies stay in the house. Close the panel before you build the bridge in step 33.',498,14,19)
 text(573,139,'Plan at the hinge',19,'bold')
 # Enlarged rear wall plan from the front, shown at two angles
 x=655;y=375;u=16.1
 box(x-3*u,y,3*u,u,'BCCBC9',ink,1)
 box(x,y,14*u,u,'87BECD',ink,1)
 box(x+13*u,y+u,2*u,u,'ADBCC1',ink,1)
 box(x+15*u,y,3*u,u,'BCCBC9',ink,1)
 box(x-2*u,y,2*u,u,lgcol:='92A2AC',ink,1);box(x,y,2*u,u,'558DA1',ink,1)
 box(x,y-14*u,u,14*u,'F3D09A',ink,1)
 for k in range(14):circ(x+(.5+k)*u,y+.5*u,3.1,snow)
 for k in range(14):circ(x+.5*u,y-(k+.5)*u,3.1,'FFF4D9')
 circ(x,y,6,rust)
 pts=[]
 for a in range(9,83,2):
  pts.append((x+146*math.cos(math.radians(a)),y-146*math.sin(math.radians(a))))
 for a,b in zip(pts,pts[1:]):ln(*a,*b,redink,1.8)
 x1,y1=pts[-1];ln(x1,y1,x1+9,y1-4,redink,1.8);ln(x1,y1,x1+8,y1+6,redink,1.8)
 text(694,196,'Garden',12,'bold',dust);text(697,307,'90°',22,'serif',redink)
 text(638,326,'Pivot',12,'bold',redink,'r');ln(622,334,650,370,redink,1)
 text(766,365,'Closed panel',11,'bold',pine,'c')
 text(900,428,'Recessed stop',10.5,'bold',dust,'c')
 text(569,450,'Schematic   /   Gate towards you',10,'num',dust)
 items=[('01','Two matching pairs','The upper and lower pivot centers must line up. Both barrels point towards the rear lawn.'),('02','Check the smooth faces','Only tiles touch the moving section at the sill and top. Keep every stud of the 14-stud span covered.'),('03','Check under load','The three long plates grip the fixed posts. If the panel rubs after step 33, reseat them. Avoid forcing it.')]
 for j,(n,t,v) in enumerate(items):
  y=490+j*71;text(570,y,n,11,'num',redink);text(599,y,t,14,'bold');para(599,y+18,v,365,12.4,15.2)
 foot();end()
def closeup():
 mark('Inside the finished studio','inside')
 head('Behind the garden wall','Finished model    /    The studio')
 img(pic('studio'),30,114,556,325);img(pic('inside'),30,450,556,224)
 text(612,150,'A place to paint',27,'serif')
 y=para(612,187,'Two easels face the garden. A sunset over water fills the wide one, and blocks of primary color fill the other. The palette and brush pots sit on a separate mixing bench.',345,14.2,21)
 text(612,343,'Opening the studio',18,'bold',pine)
 y=para(612,373,'Turn the model so the chimney is on your left. Hold the base flat, pull gently at the twin yellow studs and support the swinging wall with your other hand.',348,13.5,19)
 y=para(612,y+15,'The lower image shows the furniture before the walls went up. For a similar view in the digital model, use the studio cutaway.',348,13.5,19)
 text(612,593,'Moving the model',17,'bold',pine)
 para(612,615,'Close the panel and move the house on a rigid board. Keep the load off the chimney, ridge tiles and shutters.',345,13,18)
 foot();end()
def buy():
 mark('Ordering the pieces','buy')
 head('Sourcing the kit','Parts    /    US estimate • 21 December 2026')
 for j,(label,n,num) in enumerate([('PICK A BRICK','1,083 pieces   /   136 lots','$187.85'),('GREEN BASEPLATE','Classic 11023   /   1 piece','$7.99'),('ESTIMATED TOTAL','Before tax, fees and shipping','$195.84')]):
  x=30+j*318;box(x,121,304,124,pine if j==2 else foam,r=9)
  text(x+19,147,label,11.6,'num',gold if j==2 else pine)
  text(x+19,195,num,33,'serif',snow if j==2 else ink)
  text(x+19,222,n,12.7,'reg',snow if j==2 else ink)
 text(30,295,'Ordering from LEGO US',22,'serif')
 for i,(lead,msg,url) in enumerate([
 ('1    Open Pick a Brick','Choose Upload List and select Pick-a-Brick-US.csv from the kit. Review the returned colors, quantities and any unavailable lines before ordering.','https://www.lego.com/en-us/pick-and-build/pick-a-brick'),
 ('2    Add the green base','The upload excludes the 32 × 32 baseplate. Add Classic 11023 separately if you need it. The complete inventory and the BrickLink file already include it.','https://www.lego.com/en-us/product/green-baseplate-11023'),
 ('3    Check the specialized parts','Confirm the two different brushes, both hinge halves, and the black diamond panes. The store can display more than one color under a single design.','https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=6396678+6359662+4211461+6327412+6478177')]):
  y=332+112*i;text(30,y,lead+'   →',14.4,'bold',redink);href(30,y-18,320,24,url)
  para(30,y+23,msg,435,13.4,18.4)
 text(517,295,'Using BrickLink',22,'serif')
 text(517,332,'Import a Wanted List   →',14.4,'bold',redink)
 href(517,315,340,26,'https://www.bricklink.com/v2/wanted/upload.page')
 y=para(517,355,'For a complete alternative, use the XML tab and paste the contents of BrickLink-Wanted.xml. If you have already ordered some pieces, keep only the missing lines. Check the parsed lots before saving.',432,13.4,18.4)
 text(517,455,'What the estimate covers',19,'serif')
 para(517,480,'The total uses displayed US catalog prices for each design and the listed baseplate price. Searches returned all specified element IDs, with the two brush colors checked separately. Stock and quantity limits can change. No cart was submitted.',435,13.2,18)
 text(517,606,'Count convention',15,'bold',pine)
 para(517,628,'One torso with arms and hands counts as one item. A pair of legs also counts as one. Each half of a hinge and each opening pane counts separately. No spares are included.',439,12.9,17)
 foot();end()
def inventory():
 for j in range(5):
  if j==0:mark('Illustrated inventory','inventory')
  head('Parts by first use',f'Inventory    /    {j+1} of 5')
  for k in range(2):
   x=30+k*478
   for off,st in [(3,'PART'),(71,'COLOR AND SIZE'),(244,'ELEMENT'),(328,'FIRST'),(396,'QTY')]:
    text(x+off,125,st,10.3,'num',pine)
   ln(x,135,x+454,135,pine)
   for r in range(14):
    idx=j*28+k*14+r
    if idx>=len(order):break
    p,c=order[idx];y=136+r*39
    if r%2==1:box(x+64,y,387,39,'F4F7F5')
    img(f'work/icons/{p}-{c}.png',x+2,y+1,58,36)
    text(x+71,y+15,db[p][3],11.9,'bold',ink,'l',165)
    text(x+71,y+30,colors[c][0],10.8,'reg',dust)
    text(x+244,y+23,el[p,c],11.6,'num',redink)
    href(x+233,y,74,39,link[p,c]);text(x+343,y+23,'%02d'%inst[p,c][0],11,'num',dust,'c')
    jump(x+320,y,50,38,'step'+str(inst[p,c][0]));text(x+418,y+24,str(lots[p,c]),15,'bold',pine,'c')
  foot('Select a red element number to see the store listing. Select the first step number to return to the build.');end()
def credits():
 mark('Fit and references','credits')
 head('Fit and references','Willowbank    /    Edition 1')
 img(pic('front'),28,129,480,414)
 text(30,581,'Approximate dimensions',20,'serif')
 para(30,610,'25.6 cm wide × 25.6 cm deep × 25.6 cm tall. The hinged panel reaches about 5.6 cm past the rear edge at 90°. Allow extra clearance for your hands.',464,13.8,19)
 text(546,147,'What was checked',21,'serif')
 y=para(546,177,'The placement model has one connected structure, a 25-piece swinging section and no double-filled cells on the stud-and-plate grid. Its nominal sweep was checked at 0.25° increments from closed to 90°.',413,13.4,18.3)
 y=para(546,y+13,'This is a digital design. The calculation excludes pin friction, clutch tolerances, sag and flex. The 3D drawings use nominal part geometry. Test the hinge before adding the next storey.',413,13.4,18.3)
 text(546,387,'Catalog and drawing sources',19,'serif')
 entries=[('LDraw.org official parts library','Geometry for the illustrations and 3D model.','https://library.ldraw.org/'),('Rebrickable downloads','Part colors, inventories and LEGO element mappings.','https://rebrickable.com/downloads/'),('LEGO US Pick a Brick','Element lookups, list template and price estimates.','https://www.lego.com/en-us/pick-and-build/pick-a-brick'),('BrickLink catalog and XML reference','Part and color identifiers for the alternative order list.','https://www.bricklink.com/help.asp?helpID=2567')]
 for j,(name,desc,url) in enumerate(entries):
  y=419+j*51;text(546,y,name+'   →',13,'bold',redink);href(544,y-16,400,20,url);text(546,y+18,desc,12,'reg',dust)
 para(546,640,'An independent fan design. LEGO is a trademark of the LEGO Group, which does not sponsor or endorse this project.',410,11.8,16)
 foot();end()
if __name__=='__main__':
 test=len(sys.argv)>1
 pdf=canv.Canvas('work/samples.pdf' if test else 'out/Willowbank-Guide.pdf',pagesize=(W,H),pageCompression=1)
 pdf.setTitle('Willowbank • The artist’s cottage | 94 illustrated building steps');pdf.setAuthor('Willowbank')
 cover();intro()
 for i in range(1,95):
  if test and i not in [1,5,7,10,14,16,17,20,26,30,31,32,33,35,37,39,42,43,50,52,56,58,64,91,92,94]:pdf.bookmarkPage('step'+str(i));continue
  stepPage(i)
  if i==32:hingePage()
 closeup();buy();inventory();credits();pdf.save()

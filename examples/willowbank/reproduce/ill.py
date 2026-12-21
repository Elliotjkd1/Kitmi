import os,ctypes,geo,math,numpy as np,struct,sys,collections
from PIL import Image
from house import *
from ctypes import c_int as I,c_float as F,c_void_p as V
draw=ctypes.CDLL(os.path.abspath('work/draw.dll' if os.name=='nt' else 'work/draw.so')).draw
draw.argtypes=[V,I,I,I,V,I,V,F,F,F,I,I]
draw.restype=None
def camera(az,el):
 a,e=map(math.radians,[az,el])
 s,c=math.sin(a),math.cos(a);S,C=math.sin(e),math.cos(e)
 return np.array([[c,s,0],[-s*S,c*S,C],[s*C,-c*C,S]],np.float32)
def tri(p,c,i,R,t):
 tr,cc,_=geo.mesh(p)
 data=np.empty((len(tr),13),'f')
 data[:,:9]=((tr@np.array(R).T+np.array(t))[:,:,[0,2,1]]*[.05,.05,-.05]).reshape(-1,9)
 for num in set(cc):
  data[cc==num,9:12]=list(bytes.fromhex(colors[(c if num==16 else num)][1]))
 data[:,12]=i
 return data
def scene():
 global alltri,split
 ts=[tri(a['p'],a['c'],a['id'],a['m'],a['t']) for a in parts]
 split=np.cumsum([0]+[len(t) for t in ts]);alltri=np.concatenate(ts)
def run(fn,cam,trs,new,fromtri,W,H,ext=1.1,minzone=0,mode=1,mult=2):
 xyz=trs[fromtri:,:9].reshape((-1,3))@cam[:2].T
 x0,y0=xyz.min(axis=0);x1,y1=xyz.max(axis=0)
 scale=min(W/max(x1-x0,minzone),H/max(y1-y0,minzone*.6))/ext
 dx=W*.5-scale*(x0+x1)*.5
 dy=H*.5+scale*(y0+y1)*.5
 im=np.empty((H,W,3),'uint8')
 draw(im.ctypes.data,W,H,mult,trs.ctypes.data,len(trs),cam.ctypes.data,scale,dx,dy,new,mode)
 img=Image.fromarray(im)
 if fn.endswith('.jpg'):img.save(fn,quality=92,subsampling=0)
 else:img.save(fn)
def stepimg(i,W=1280,H=850):
 s=steps[i-1]
 first=s['start'];end=steps[i]['start'] if i<len(steps) else len(parts)
 A,E=s['az'],s['el']
 overrides={1:(18,64),2:(23,51),3:(25,54),4:(29,51),6:(18,54),8:(-160,55),9:(158,38),10:(180,9),11:(180,9),12:(180,8),13:(151,37),14:(-155,42),15:(163,27),16:(163,14),17:(56,29),19:(-35,57),20:(-158,29),21:(162,32),22:(15,48),25:(25,28),28:(123,33),30:(-169,24),31:(32,48),32:(-149,51),33:(160,43),39:(-42,52),40:(145,36),45:(-60,30),46:(60,38),49:(29,54),50:(28,53),94:(55,29)}
 cam=camera(*overrides.get(i,(A,E)))
 run('work/steps/%02d.jpg'%i,cam,alltri[:split[end]],first,split[first],W,H,1.14 if i not in (1,3,4,7,35,36,50,51) else 1.055,8 if i not in (5,16,30,94) else 6)
def icon(p,c):
 q,el=(29,27)
 if p in ('60594','60596','60623'):q=155
 if p=='60607':q=-67
 if p in ('3040b','3039'):q=38
 if p in ('6141','98138','24866','2412b'):el=41
 run(f'work/icons/{p}-{c}.png',camera(q,el),tri(p,c,0,np.eye(3),[0,0,0]),0,0,190,118,1.09,1.48,0)
if __name__=='__main__':
 os.makedirs('work/steps',exist_ok=True);os.makedirs('work/icons',exist_ok=True)
 if not sys.argv[1:] or 'icons' in sys.argv:
  for p,c in set((a['p'],a['c']) for a in parts):icon(p,c)
 scene()
 for i in range(1,len(steps)+1) if not sys.argv[1:] else map(int,[s for s in sys.argv[1:] if s.isdigit()]):stepimg(i)

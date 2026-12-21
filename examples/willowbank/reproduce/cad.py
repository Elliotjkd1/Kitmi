from export import *
from scipy.spatial.transform import Rotation
import struct,zlib,base64,geo
meshes={p:geo.mesh(p) for p in sorted(set(a['p'] for a in parts))}
D=np.diag([1,-1,-1]);scale=.0004
credits=geo.creds
creditnote="""WILLOWBANK   /   3D COMPONENT CREDITS

The digital parts in the 3D model come from the official LDraw.org library.
The source for each component is https://library.ldraw.org/library/official/ followed by its path below.
The component geometry has been expanded, triangulated, rescaled, positioned and colored for this model.
A slight seam is used on standard parts for clarity. File headers and histories identify licenses and individual contributions.

CC BY 4.0    https://creativecommons.org/licenses/by/4.0/
CC BY 2.0    https://creativecommons.org/licenses/by/2.0/
Dual entries use the contributors' respective terms as specified by LDraw.org.
https://library.ldraw.org/library/official/CAreadme.txt

"""
record=[]
for f in sorted(credits):
 s=(Path('data/ldraw')/f).read_text(encoding='utf8',errors='replace').splitlines()
 author=next((l[10:].strip() for l in s if l.startswith('0 Author:')),'LDraw authors')
 lic=next((l[11:].strip() for l in s if l.startswith('0 !LICENSE')),'')
 typ='CC BY 2.0 + 4.0' if '2.0' in lic and '4.0' in lic else ('CC BY 4.0' if '4.0' in lic else 'CC BY 2.0')
 record.append(f+'   |   '+author+'   |   '+typ)
creditnote+='\n'.join(record)
mit=Path('vendor/three/MIT').read_text(encoding='utf8')
(out/'Credits.txt').write_text(creditnote+'\n\nOFFLINE VIEWER   /   THREE.JS\n\n'+mit,encoding='utf8')
doc={'asset':{'version':'2.0','generator':'Willowbank LDraw to glTF','copyright':'Parts by the LDraw.org contributors, CC BY 4.0 and CC BY 2.0. See asset.extras for authors and links.','extras':{'credits':creditnote}},'scene':0,'scenes':[{'name':'Willowbank • The artist’s cottage','nodes':[0,1]}],'nodes':[{'name':'Fixed structure','children':[]},{'name':'Studio wall • Y rotation 0 to +90 degrees','children':[]}],'meshes':[],'materials':[],'bufferViews':[],'accessors':[]}
def clean(m):return [float(round(float(x),10)) for x in m]
pivot=D@pos(9.5,25.5,0)*scale
doc['nodes'][1]['translation']=clean(pivot)
mats={};buf=bytearray()
def material(c):
 if c in mats:return mats[c]
 mats[c]=j=len(doc['materials']);name,hexv,_=colors[c]
 def tone(u):return u/12.92 if u<=.04045 else ((u+.055)/1.055)**2.4
 rgb=clean(tone(int(hexv[i:i+2],16)/255.) for i in [0,2,4])
 doc['materials'].append({'name':name,'pbrMetallicRoughness':{'baseColorFactor':rgb+[1.0],'metallicFactor':0,'roughnessFactor':.42},'doubleSided':True})
 return j
def accessor(x,vertices):
 typ='VEC3' if vertices else 'SCALAR'
 x=np.ascontiguousarray(x,dtype='<f4' if vertices else '<u4')
 assert len(x)>0
 j=len(doc['bufferViews'])
 doc['bufferViews'].append({'buffer':0,'byteLength':x.nbytes,'byteOffset':len(buf),'target':34962 if vertices else 34963})
 doc['accessors'].append({'bufferView':j,'componentType':5126 if vertices else 5125,'count':len(x),'type':typ,'max':x.reshape(len(x),-1).max(axis=0).tolist(),'min':x.reshape(len(x),-1).min(axis=0).tolist()})
 buf.extend(x.tobytes())
 return j
shapes={}
for p in sorted(meshes):
 tri,cols,edges=meshes[p]
 shapes[p]=[]
 for ci in np.unique(cols):
  t=tri[cols==ci]
  coords,ii=np.unique(t.reshape(-1,3).round(5),return_inverse=True,axis=0)
  if db[p][2]>0 and p not in ['3830','3831','970c00']:
   cen=(coords.min(axis=0)+coords.max(axis=0))/2
   coords=cen+(coords-cen)*(1-np.minimum(.14/np.maximum(np.ptp(coords,axis=0),1),.007))
  shapes[p].append((accessor(coords*scale,True),accessor(ii.reshape(-1),False),int(ci)))
lookup={}
for p,c in order:
 idx=len(doc['meshes']);lookup[p,c]=idx
 doc['meshes'].append({'name':db[p][3]+' • '+colors[c][0],'primitives':[{'attributes':{'POSITION':vi},'indices':ii,'material':material(c if ci==16 else ci)}for vi,ii,ci in shapes[p]],'extras':{'element':el[p,c],'LDraw':p}})
for a in parts:
 p,c=key(a);i=a['id'];mv=int(a['mov']);r=Rotation.from_matrix(D@a['m']).as_quat();t=D@a['t']*scale-pivot*mv
 doc['nodes'][mv]['children'].append(len(doc['nodes']))
 doc['nodes'].append({'name':f"{i+1:04d}  {db[p][3]}  {colors[c][0]}",'translation':clean(t),'rotation':clean(r),'mesh':lookup[p,c],'extras':{'step':a['s'],'wall':mv,'piece':i+1}})
doc['buffers']=[{'byteLength':len(buf)}]
g=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode('utf8');g+=b' '*(-len(g)%4)
glb=struct.pack('<4sIIII',b'glTF',2,len(buf)+len(g)+28,len(g),0x4e4f534a)+g+struct.pack('<I4s',len(buf),b'BIN\x00')+buf
(out/'Willowbank.glb').write_bytes(glb)
print('GLB',len(glb),'nodes',len(doc['nodes']),'shapes',len(shapes),'compressed',len(zlib.compress(glb,8)))
stages=[]
for s in steps:
 ps=[a for a in parts if a['s']==s['id']];cnt=Counter(key(a)for a in ps)
 stages.append(dict(**s,n=len(ps),items=[[k,db[p][3],colors[c][0],colors[c][1],cnt[p,c],el[p,c]] for (p,c),k in letters(ps).items()]))
def pack():
 s=Path('viewer.html').read_text(encoding='utf8').replace('/*__three__*/','/* '+mit+' */\n'+Path('vendor/three/three.js').read_text(encoding='utf8')).replace('__model__',base64.b64encode(zlib.compress(glb,8)).decode()).replace('__steps__',json.dumps(stages,separators=(',',':'),ensure_ascii=False))
 (out/'Willowbank-3D.html').write_text(s,encoding='utf8')
if Path('viewer.html').exists():pack()

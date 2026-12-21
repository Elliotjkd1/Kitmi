import bpy,sys,os,math,mathutils,numpy as np
from mathutils import Matrix,Vector
from math import *
args=sys.argv[sys.argv.index('--')+1:]
mode=args[0];size=int(args[1]);samples=int(args[2])
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from house import parts,colors
import geo
meshes={p:geo.mesh(p) for p in sorted(set(a['p'] for a in parts))}
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=samples;scene.cycles.adaptive_threshold=0.035;scene.cycles.use_denoising=False;scene.cycles.max_bounces=4;scene.cycles.diffuse_bounces=2;scene.cycles.glossy_bounces=2;scene.cycles.sample_clamp_indirect=2.5
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=0.15
scene.render.resolution_percentage=100
scene.render.resolution_x=size;scene.render.resolution_y=int(size*.86)
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB'
world=scene.world=bpy.data.worlds.new('Softbox');world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.81,.89,1,1);world.node_tree.nodes.get('Background').inputs[1].default_value=.48
def material(name,hex,rough=.35,bevel=.018):
 m=bpy.data.materials.new(str(name));m.use_nodes=True;tree=m.node_tree
 def lin(c):
  v=c/255
  return v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4
 rgb=[lin(x) for x in bytes.fromhex(hex)]
 b=tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*rgb,1);b.inputs['Roughness'].default_value=rough
 b.inputs['IOR'].default_value=1.48
 if bevel:
  no=tree.nodes.new('ShaderNodeBevel');no.samples=3;no.inputs[0].default_value=bevel
  tree.links.new(no.outputs[0],b.inputs['Normal'])
 return m
mats={c:material(c,col[1]) for c,col in colors.items()}
cache={}
def getmesh(p,c):
 if (p,c) in cache:return cache[p,c]
 t,cs,ed=meshes[p];cs=np.where(cs==16,c,cs)
 geo=bpy.data.meshes.new(p)
 v,ind=np.unique(np.round(t.reshape(-1,3),4),return_inverse=True,axis=0)
 v=v/20;v[:,0]*=.995 if (v[:,0].max()-v[:,0].min())<4 else .998
 v[:,2]*=.995 if (v[:,2].max()-v[:,2].min())<4 else .998
 v[:,1]*=.996 if p!='3811' else 1
 geo.from_pydata(v.tolist(),[],ind.reshape((-1,3)).tolist());geo.update()
 for cid in sorted(set(cs)):geo.materials.append(mats[cid])
 if len(set(cs))>1:
  for poly,cid in zip(geo.polygons,cs):poly.material_index=sorted(set(cs)).index(cid)
 cache[p,c]=geo
 return geo
def link(obj):
 scene.collection.objects.link(obj);return obj
basis=Matrix(((1,0,0),(0,0,1),(0,-1,0)))
def trans(a):return basis@Vector(a)/20
pts=[]
for a in parts:
 if mode=='studio' and (a['s']>34 or a['mov'] and a['s']<33): continue
 if mode=='interior' and a['s']>16: continue
 if mode=='reveal' and a['s']>32: continue
 if mode=='hinge' and a['s']>32: continue
 m=getmesh(a['p'],a['c']);ob=link(bpy.data.objects.new(str(a['p']),m))
 mat=(basis@Matrix(a['m'])).to_4x4();mat.translation=trans(a['t'])
 if a['mov'] and mode in ('rear','studio','reveal','hinge'):
  pivot=Matrix.Translation((-7,9,0));mat=pivot@Matrix.Rotation(radians(90),4,'Z')@pivot.inverted()@mat
 ob.matrix_world=mat
 for p in ob.bound_box:pts.append(mat@Vector(p))
def point(o,to):o.rotation_euler=(Vector(to)-o.location).to_track_quat('-Z','Y').to_euler()
def softbox(name,loc,to,power,width,color):
 light=bpy.data.lights.new(name,'AREA');light.energy=power;light.shape='DISK';light.size=width;light.color=color
 o=link(bpy.data.objects.new(name,light));o.location=loc;point(o,to)
softbox('Sun',(-31,-41,58),(1,0,8),33000,25,(1,.9,.77))
softbox('Rim',(-21,30,42),(0,0,9),15600,23,(.88,.93,1))
softbox('Cloud',(42,-9,27),(0,0,11),11000,24,(.92,.95,1))
if mode in ['rear','studio','interior','reveal','hinge']:
 softbox('Bounce',(3,19,8),(1,2,3),2100,12,(1,.94,.9))
camdata=bpy.data.cameras.new('Camera');cam=link(bpy.data.objects.new('Camera',camdata));scene.camera=cam
camdata.type='ORTHO';camdata.clip_end=400
az,el={'front':(27,23),'left':(-34,22),'rear':(161,16),'studio':(175,8),'interior':(164,24),'reveal':(150,34),'hinge':(-157,34),'straight':(0,7)}[mode]
az,el=radians(az),radians(el)
cam.location=Vector((sin(az)*cos(el),-cos(az)*cos(el),sin(el)))*100;point(cam,(0,0,0))
rot=cam.rotation_euler.to_matrix();vv=np.array([list(rot.transposed()@v) for v in pts]);v0=vv.min(axis=0);v1=vv.max(axis=0)
center=rot@Vector((v0+v1)/2)
camdata.ortho_scale=1.115*max(v1[0]-v0[0],(v1[1]-v0[1])/.86)
if mode=='studio':center=Vector((.1,5.5,4.15));camdata.ortho_scale=20;scene.render.resolution_y=int(size*.585)
if mode=='interior':center=Vector((-1,2.1,3.1));camdata.ortho_scale=24;scene.render.resolution_y=int(size*.555)
if mode=='reveal':center=Vector((-.4,3.35,5));camdata.ortho_scale=39
cam.location+=center
bpy.ops.mesh.primitive_plane_add(size=2000,location=(0,0,-.208))
ground=bpy.context.object;ground.data.materials.append(material('Mat','E7E2D7',.91,0))
scene.render.filepath=os.path.abspath('work/'+mode+str(size)+'.png')
bpy.ops.render.render(write_still=True)

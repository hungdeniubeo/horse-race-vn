"""Original full-body enamel equine sculpture; exports indexed 3D geometry for WebGL.
Blender 4.x: blender -b -t 8 -P assets/model/create_horse_mesh.py -- /tmp/equine
"""
import bpy, math, sys, os, json, struct, base64
from mathutils import Vector
from math import sin,cos,pi
out=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/equine'
os.makedirs(out,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
parts=[]
def material(name,color,rough):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=.12
 return m
mats=[material('Glazed body',(.47,.055,.05),.28),material('Sculpted mane and hooves',(.32,.035,.027),.34),material('Stepped plinth',(.40,.04,.035),.24),material('Eye detail',(.09,.02,.017),.37)]
body=[]
def finish(o,name,part=0,group=None):
 o.name=name;o.data.materials.clear();o.data.materials.append(mats[part]);o['part']=part
 for p in o.data.polygons:p.use_smooth=True
 if group is not None:group.append(o)
 return o
def ell(name,pos,scale,part=0,group=None,axis=None):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=18,location=pos);o=bpy.context.object;o.scale=scale
 if axis is not None:o.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler()
 return finish(o,name,part,group)
def spline(points,radii,quality=5):
 pts=[Vector(p) for p in points];rs=[Vector((r,r)) if isinstance(r,(int,float)) else Vector(r) for r in radii]
 def cat(a,b,c,d,t):return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)
 q=[];r=[]
 for i in range(len(pts)-1):
  for j in range(quality):
   t=j/quality;q.append(cat(pts[max(i-1,0)],pts[i],pts[i+1],pts[min(i+2,len(pts)-1)],t));r.append(cat(rs[max(i-1,0)],rs[i],rs[i+1],rs[min(i+2,len(rs)-1)],t))
 return q+[pts[-1]],r+[rs[-1]]
def tube(name,pts,radii,part=0,group=None,sides=16,quality=5):
 pts,rr=spline(pts,radii,quality);verts=[];faces=[]
 for i,(p,r) in enumerate(zip(pts,rr)):
  t=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
  a=t.cross(Vector((0,1,0))).normalized()
  if a.length<.1:a=t.cross(Vector((0,0,1))).normalized()
  b=t.cross(a).normalized()
  for j in range(sides):
   u=2*pi*j/sides;verts.append(p+a*cos(u)*max(.008,r[0])+b*sin(u)*max(.008,r[1]))
 for i in range(len(pts)-1):
  for j in range(sides):
   a=i*sides+j;b=i*sides+(j+1)%sides;faces.append((a,b,b+sides,a+sides))
 faces.extend([tuple(reversed(range(sides))),tuple((len(pts)-1)*sides+j for j in range(sides))])
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
 return finish(o,name,part,group)
def join_union(objects,name,part,voxel=.022,ratio=.45):
 bpy.ops.object.select_all(action='DESELECT')
 for o in objects:
  o.select_set(True);bpy.context.view_layer.objects.active=o
  bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();o=bpy.context.object
 rem=o.modifiers.new('Sculpt union','REMESH');rem.mode='VOXEL';rem.voxel_size=voxel;rem.use_smooth_shade=True;bpy.ops.object.modifier_apply(modifier=rem.name)
 sm=o.modifiers.new('Polished sculpture','SMOOTH');sm.factor=.65;sm.iterations=5;bpy.ops.object.modifier_apply(modifier=sm.name)
 dec=o.modifiers.new('Optimized real-time mesh','DECIMATE');dec.ratio=ratio;bpy.ops.object.modifier_apply(modifier=dec.name)
 finish(o,name,part)
 return o
# Elegant anatomically proportioned, compact standing horse: long legs, tapered
# barrel, defined shoulders, high arched neck and smaller refined head.
ell('Barrel',(-.16,0,1.48),(.68,.265,.285),group=body)
ell('Ribcage',(.13,0,1.52),(.43,.30,.31),group=body)
ell('Chest',(.45,0,1.51),(.29,.28,.35),group=body,axis=(.22,0,1))
ell('Hindquarters',(-.61,0,1.53),(.34,.285,.33),group=body)
ell('Flank',(-.41,0,1.36),(.29,.20,.19),group=body)
# A single sculpted curved crest, lighter head scale and a squared muzzle.
tube('Arched neck',[(.34,0,1.48),(.47,0,1.72),(.52,0,1.99),(.60,0,2.23),(.76,0,2.40)],[(.285,.245),(.28,.215),(.22,.17),(.16,.13),(.12,.105)],group=body)
ell('Poll',(.80,0,2.39),(.155,.13,.17),group=body)
tube('Sloped face',[(.79,0,2.40),(.94,0,2.34),(1.09,0,2.18),(1.19,0,2.11)],[(.15,.115),(.135,.10),(.102,.088),(.096,.084)],group=body)
ell('Cheek',(.83,0,2.25),(.16,.128,.155),group=body)
ell('Muzzle',(1.19,0,2.10),(.125,.108,.099),group=body)
# Two fore legs and two hind legs, with visible fetlocks and muscular haunch.
legs=[
 ('far hind',[(-.60,.16,1.48),(-.66,.18,1.14),(-.89,.18,.87),(-.72,.19,.57),(-.70,.19,.32)],[.16,.135,.083,.049,.056]),
 ('near hind',[(-.62,-.16,1.48),(-.48,-.21,1.13),(-.71,-.23,.84),(-.52,-.23,.52),(-.49,-.23,.32)],[.175,.13,.075,.047,.055]),
 ('far fore',[(.40,.16,1.48),(.47,.18,1.16),(.43,.19,.82),(.46,.19,.54),(.49,.19,.32)],[.145,.10,.066,.048,.055]),
 ('near fore',[(.41,-.16,1.49),(.48,-.19,1.18),(.65,-.22,.93),(.83,-.22,.85),(.87,-.22,.64)],[.153,.105,.07,.047,.054])
]
for name,points,r in legs:
 tube(name,points,r,group=body)
 x,y,z=points[-1];ell(name+' hoof',(x+.022,y,z-.043),(.09,.069,.062),1)
# Ears are small and sculpted into the head; smooth union of the silhouette.
for y in (-.075,.075):
 tube('Ear',[(.77,y,2.48),(.74,y*1.32,2.58),(.77,y*1.43,2.69)],[(.055,.04),(.043,.028),(.009,.007)],group=body,quality=5)
join_union(body,'Continuous equine sculpture',0,.025,.22)
# Mane as a continuous flowing profile, sculpted with subtle trailing ridges.
mane=[]
tube('Main crest',[(.75,0,2.49),(.57,.028,2.45),(.43,.045,2.27),(.35,.06,2.05),(.23,.07,1.83),(.25,.025,1.65)],[(.064,.075),(.10,.12),(.095,.135),(.105,.14),(.09,.13),(.018,.02)],1,mane)
for j in range(7):
 x=.60-.054*j;z=2.43-.105*j
 tube('Mane wave',[(x,.005,z),(x-.085,-.070,z-.035),(x-.145,-.105,z-.14),(x-.18,-.12,z-.21)],[.055,.064,.04,.008],1,mane)
tube('Forelock',[(.79,0,2.50),(.89,-.027,2.45),(.94,-.08,2.37),(.96,-.09,2.32)],[.055,.059,.037,.008],1,mane)
join_union(mane,'Sculpted flowing mane',1,.024,.24)
tail=[]
tube('Sculpted tail',[(-.83,0,1.57),(-1.04,.015,1.50),(-1.16,.015,1.30),(-1.21,-.02,1.02),(-1.18,-.07,.76),(-1.02,-.12,.58),(-.88,-.15,.60)],[(.10,.09),(.13,.11),(.13,.105),(.12,.09),(.105,.078),(.068,.059),(.012,.013)],1,tail,sides=20)
for offset in [-.045,.04]:
 tube('Tail lock',[(-.92,offset,1.52),(-1.13,offset,1.32),(-1.17,offset-.02,1.00),(-1.11,offset-.07,.76),(-.94,offset-.13,.61)],[.05,.055,.05,.036,.006],1,tail)
join_union(tail,'Integrated flowing tail',1,.024,.24)
# Restrained sculpting details, no cartoon eyeballs.
for y in [-1,1]:
 ell('Eye',(.89,y*.121,2.36),(.024,.012,.022),3)
 ell('Nostril',(1.23,y*.090,2.12),(.019,.010,.013),3)
# Compact round plinth with two molded bevels, not an oversized oval disk.
def plinth(name,z,r,h):
 bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=h,location=(0,0,z));o=bpy.context.object;o.scale=(1.11,.76,1);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('Rounded rim','BEVEL');mod.width=.035;mod.segments=3
 mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');finish(o,name,2)
plinth('Lower rim',.075,1.02,.15);plinth('Raised base',.19,.97,.105)
# Grounded hooves sit on the top surface. Export every evaluated mesh, in
# right-handed Y-up coordinates, quantized and indexed per material.
deps=bpy.context.evaluated_depsgraph_get();meshes=[];allpos=[]
for o in bpy.context.scene.objects:
 if o.type!='MESH':continue
 ev=o.evaluated_get(deps);me=ev.to_mesh();me.calc_loop_triangles()
 normalMat=ev.matrix_world.to_3x3().inverted().transposed()
 vertices=[];indices=[];seen={}
 for tri in me.loop_triangles:
  for li in tri.loops:
   loop=me.loops[li];v=me.vertices[loop.vertex_index];p=ev.matrix_world@v.co;n=(normalMat @ loop.normal).normalized();xyz=(p.x,p.z,-p.y);nn=(n.x,n.z,-n.y)
   key=tuple(round(a,5) for a in (*xyz,*nn))
   if key not in seen:
    seen[key]=len(vertices);vertices.append((xyz,nn,int(o.get('part',0))));allpos.append(xyz)
   indices.append(seen[key])
 ev.to_mesh_clear();meshes.append((vertices,indices))
bounds=[(min(v[i] for v in allpos),max(v[i] for v in allpos)) for i in range(3)]
center=[(a+b)/2 for a,b in bounds];scale=max(b-a for a,b in bounds)/2
raw=bytearray();idx=bytearray();offset=0
for vertices,indices in meshes:
 for p,n,part in vertices:
  raw+=struct.pack('<hhhbbbB',*(round((p[i]-center[i])/scale*16000) for i in range(3)),*(round(x*127) for x in n),part)
 for i in indices:idx+=struct.pack('<H',i+offset)
 offset+=len(vertices)
assert offset<65536
payload={'vertices':base64.b64encode(raw).decode(),'indices':base64.b64encode(idx).decode(),'vertexCount':offset,'indexCount':len(idx)//2}
open(os.path.join(out,'horse-mesh.js'),'w').write('// Original sculpture generated by assets/model/create_horse_mesh.py. Real indexed 3D geometry.\nexport const HORSE_MESH = '+json.dumps(payload,separators=(',',':'))+';\n')
print('Mesh vertices',offset,'triangles',len(idx)//6,'bounds',bounds)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,'horse_mesh.blend'))
# Preview for artists only (not shipped or used at runtime).
bpy.ops.object.camera_add(location=(4.6,-8.8,4.4));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,1.37))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=3.3;bpy.context.scene.camera=cam
for loc,power,size in [((2,-4,6),600,4),((-4,-2,5),350,3),((1,3,5),700,3)]:
 bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.data.energy=power;l.data.shape='DISK';l.data.size=size;l.rotation_euler=(Vector((0,0,1.3))-l.location).to_track_quat('-Z','Y').to_euler()
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=80;s.cycles.use_denoising=False;s.render.film_transparent=True;s.render.resolution_x=480;s.render.resolution_y=480;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.filepath=os.path.join(out,'preview.png');bpy.ops.render.render(write_still=True)

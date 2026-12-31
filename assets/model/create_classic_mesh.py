"""Original traditional molded horse-head tabletop token; exports indexed 3D geometry for WebGL.
Blender 4.x: blender -b -t 8 -P assets/model/create_classic_mesh.py -- /tmp/equine
"""
import bpy, math, sys, os, json, struct, base64
from mathutils import Vector
from math import sin,cos,pi
# Proportion knobs (1.0 = original shape).
HEAD=1.15      # head size: muzzle, ears, eyes, top of mane
NECK=0.89      # neck height (smaller = shorter)
GIRTH=1.08     # neck thickness
FOOT=0.93      # base radius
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
# Original traditional chess-style horse token. A single stylized head and
# neck, with a flared circular base and sculpted mane. Not copied from a product.
# Neck: gradual taper from the molded base to the poll, gently angled forward.
tube('Sculpted neck',[(0,0,.37),(-.085,0,.62),(-.12,0,.93),(-.09,0,1.22),(.06,0,1.46)],[(.42,.31),(.37,.28),(.30,.25),(.25,.21),(.19,.17)],group=body,sides=24,quality=8)
ell('Neck base',(0,0,.44),(.445,.33,.20),group=body)
# Hollow below the jaw, convex crest, angular but smoothly molded forehead.
ell('Poll',(.08,0,1.48),(.21,.18,.24),group=body)
ell('Jaw',(.20,0,1.34),(.24,.215,.205),group=body)
tube('Horse head',[(.07,0,1.56),(.26,0,1.47),(.44,0,1.32),(.545,0,1.20)],[(.205,.17),(.19,.165),(.155,.135),(.15,.128)],group=body,quality=7,sides=24)
ell('Muzzle',(.565,0,1.20),(.165,.157,.128),group=body)
# Rounded pointed ears, and small sculptural brows. Monochrome plastic finish.
for y in (-.135,.135):
 tube('Ear',[(.04,y,1.638),(.012,y*1.14,1.765),(.070,y*1.24,1.865)],[(.082,.062),(.062,.048),(.020,.015)],group=body,quality=7)
for side in [-1,1]:
 ell('Brow',(.23,side*.178,1.49),(.086,.022,.038),group=body,axis=(1,0,-.2))
join_union(body,'Classic horse head and neck',0,.021,.16)
# Mane follows the back of the neck, with sculpted tapered ridges flowing down.
mane=[]
tube('Sweeping mane',[(-.02,0,1.69),(-.22,0,1.53),(-.32,0,1.31),(-.36,0,1.05),(-.39,0,.79),(-.405,0,.55),(-.34,0,.41)],[(.08,.10),(.12,.13),(.13,.15),(.12,.17),(.11,.185),(.09,.158),(.026,.055)],1,mane,quality=7,sides=20)
for j in range(9):
 x=-.23-.023*j; z=1.52-.115*j
 for side in [-1,1]:
  tube('Mane relief',[(x,side*.035,z),(x-.064,side*.115,z-.02),(x-.025,side*.168,z-.10),(x+.055,side*.17,z-.155)],[.048,.050,.032,.009],1,mane,quality=4)
tube('Forelock',[(.055,0,1.70),(.17,0,1.66),(.245,-.07,1.55),(.27,-.145,1.49)],[.07,.07,.045,.012],1,mane)
join_union(mane,'Classic flowing carved mane',1,.021,.15)
for side in [-1,1]:
 ell('Eye relief',(.253,side*.195,1.478),(.035,.016,.025),3)
 ell('Nostril relief',(.608,side*.143,1.217),(.027,.010,.018),3)
# Single molded, gently tapered round foot; no stacked rings or tall pedestal.
profile=[(0,.015),(.43,.015),(.51,.025),(.55,.052),(.565,.09),(.558,.123),(.535,.148),(.503,.169),(.483,.193),(.459,.228),(.445,.27),(.434,.322),(.421,.365),(.402,.398),(0,.398)]
sides=64;verts=[];faces=[]
for radius,z in profile:
 radius*=FOOT
 for i in range(sides):
  theta=2*pi*i/sides;verts.append((radius*cos(theta),radius*sin(theta),z))
for j in range(len(profile)-1):
 for i in range(sides):
  a=j*sides+i;b=j*sides+(i+1)%sides;faces.append((a,b,b+sides,a+sides))
mesh=bpy.data.meshes.new('Continuous molded foot');mesh.from_pydata(verts,[],faces);mesh.update()
o=bpy.data.objects.new('Continuous molded foot',mesh);bpy.context.collection.objects.link(o);finish(o,'Continuous molded foot',2)
bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0001);bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
# Reshape everything above the foot with one smooth warp, so mane, eyes and
# nostrils stay attached while the proportions change.
def smooth(a,b,x):
 t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)
BASE_Z=.398;PIVOT=Vector((.02,0,BASE_Z+(1.40-BASE_Z)*NECK))
def warp(p):
 w=smooth(1.0,1.36,p.z+.5*p.x)                      # 0 = neck, 1 = head
 g=1+(GIRTH-1)*(1-w)
 q=Vector((-.1+(p.x+.1)*g,p.y*g,p.z))
 if q.z>BASE_Z:q.z=BASE_Z+(q.z-BASE_Z)*NECK
 return PIVOT+(q-PIVOT)*(1+(HEAD-1)*w)
bpy.context.view_layer.update()
for o in bpy.context.scene.objects:
 if o.type!='MESH' or o.name.startswith('Continuous molded foot'):continue
 M=o.matrix_world.copy();Mi=M.inverted()
 for v in o.data.vertices:v.co=Mi@warp(M@v.co)
 o.data.update()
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
open(os.path.join(out,'classic-mesh.js'),'w').write('// Original sculpture generated by assets/model/create_classic_mesh.py. Real indexed 3D geometry.\nexport const CLASSIC_MESH = '+json.dumps(payload,separators=(',',':'))+';\n')
print('Mesh vertices',offset,'triangles',len(idx)//6,'bounds',bounds)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,'classic_mesh.blend'))
# Preview for artists only (not shipped or used at runtime).
if '--no-preview' in sys.argv: sys.exit(0)
bpy.ops.object.camera_add(location=(4.4,-8.5,4.4));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,.95))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=2.3;bpy.context.scene.camera=cam
for loc,power,size in [((2,-4,6),600,4),((-4,-2,5),350,3),((1,3,5),700,3)]:
 bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.data.energy=power;l.data.shape='DISK';l.data.size=size;l.rotation_euler=(Vector((0,0,1.3))-l.location).to_track_quat('-Z','Y').to_euler()
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=80;s.cycles.use_denoising=False;s.render.film_transparent=True;s.render.resolution_x=480;s.render.resolution_y=480;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.filepath=os.path.join(out,'preview.png');bpy.ops.render.render(write_still=True)
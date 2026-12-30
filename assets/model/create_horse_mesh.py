"""Original molded full-body tabletop horse sculpture; exports indexed 3D geometry for WebGL.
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
# Original classic molded tabletop figurine. Compact proportions, thick
# legs and connected silhouette rather than a miniature anatomical horse.
ell('Compact barrel',(-.10,0,1.10),(.64,.30,.29),group=body)
ell('Shoulder',(.34,0,1.15),(.30,.30,.35),group=body,axis=(.20,0,1))
ell('Rounded hindquarters',(-.56,0,1.14),(.34,.31,.32),group=body)
ell('Lower belly',(-.12,0,1.01),(.46,.25,.20),group=body)
# Graceful short, arched neck, with a defined throat and compact head.
tube('Arched neck',[(.22,0,1.13),(.37,0,1.34),(.43,0,1.57),(.53,0,1.79),(.65,0,1.96)],[(.28,.25),(.28,.24),(.23,.20),(.19,.16),(.145,.13)],group=body)
ell('Poll',(.67,0,1.94),(.18,.15,.175),group=body)
ell('Jaw',(.73,0,1.80),(.19,.17,.17),group=body)
tube('Forehead and muzzle',[(.69,0,1.99),(.85,0,1.91),(.98,0,1.78),(1.065,0,1.72)],[(.155,.13),(.15,.125),(.12,.11),(.115,.10)],group=body)
ell('Muzzle', (1.065,0,1.719),(.145,.125,.108),group=body)
# Four sturdy molded legs with rounded, flattened hooves and one poised foreleg.
legs=[
 ('far hind',[(-.53,.175,1.15),(-.61,.20,.94),(-.75,.21,.69),(-.62,.21,.46),(-.58,.21,.28)],[.188,.155,.116,.082,.083]),
 ('near hind',[(-.56,-.17,1.13),(-.43,-.215,.91),(-.60,-.23,.66),(-.49,-.23,.43),(-.43,-.23,.28)],[.20,.16,.115,.082,.083]),
 ('far fore',[(.36,.165,1.14),(.42,.20,.92),(.45,.22,.67),(.42,.22,.44),(.47,.22,.28)],[.165,.133,.096,.076,.084]),
 ('near fore',[(.36,-.165,1.15),(.46,-.20,.94),(.65,-.22,.77),(.78,-.23,.72),(.78,-.23,.54)],[.18,.13,.096,.077,.083])
]
for name,points,r in legs:
 tube(name,points,r,group=body,sides=20)
 x,y,z=points[-1];ell(name+' integrated hoof',(x+.035,y,z-.032),(.13,.10,.065),group=body)
# Small rounded triangular ears are part of the mold rather than floating details.
for y in (-.09,.09):
 tube('Ear',[(.63,y,2.045),(.605,y*1.21,2.15),(.648,y*1.29,2.25)],[(.063,.052),(.052,.038),(.016,.012)],group=body,quality=6)
# Subtle eyelid bumps create an equine profile even at game scale.
for side in [-1,1]:
 ell('Brow',(.78,side*.125,1.957),(.085,.035,.045),group=body,axis=(.9,0,-.2))
join_union(body,'Continuous molded horse',0,.021,.16)
# Single continuous plastic mane with controlled, sloped grooves.
mane=[]
tube('Mane crest',[(.63,0,2.06),(.48,0,2.00),(.36,.005,1.86),(.26,.018,1.66),(.18,.025,1.46),(.10,.0,1.23)],[(.06,.07),(.09,.10),(.10,.12),(.11,.13),(.095,.12),(.025,.04)],1,mane)
for j in range(7):
 x=.50-.054*j;z=2.00-.101*j
 tube('Molded hair ridge',[(x,.0,z),(x-.07,-.07,z-.025),(x-.12,-.12,z-.09),(x-.14,-.13,z-.17)],[.065,.06,.037,.014],1,mane,quality=4)
tube('Forelock',[(.68,0,2.06),(.77,-.016,2.01),(.84,-.08,1.95),(.87,-.11,1.89)],[.054,.06,.045,.02],1,mane)
join_union(mane,'Molded mane',1,.021,.18)
# Tail sits close to the hind leg, with a subtle sweeping S-curve.
tail=[]
tube('Solid tail',[(-.83,0,1.28),(-.99,.01,1.21),(-1.065,.01,1.02),(-1.06,-.025,.80),(-.98,-.08,.60),(-.84,-.14,.43),(-.69,-.17,.40)],[(.115,.12),(.13,.12),(.145,.115),(.13,.105),(.112,.09),(.09,.075),(.032,.035)],1,tail,sides=20)
for offset in [-.045,.04]:
 tube('Tail relief',[(-.96,offset,1.23),(-1.06,offset,1.02),(-1.04,offset-.02,.77),(-.94,offset-.07,.58),(-.80,offset-.13,.43)],[.05,.057,.053,.037,.01],1,tail,quality=4)
join_union(tail,'Molded tail',1,.021,.20)
# Tiny low-relief details, deliberately monochrome; no painted cartoon face.
for side in [-1,1]:
 ell('Eye relief',(.795,side*.157,1.948),(.029,.014,.022),3)
 ell('Nostril relief',(1.12,side*.116,1.747),(.025,.012,.018),3)
# A broad lathed two-step circular base, as on an injection-molded board token.
def plinth(name,z,r,h):
 bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=h,location=(0,0,z));o=bpy.context.object
 mod=o.modifiers.new('Rounded rim','BEVEL');mod.width=.036;mod.segments=3
 mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');finish(o,name,2)
plinth('Round base',.077,1.02,.154)
plinth('Beveled upper lip',.183,.94,.105)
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
if '--no-preview' in sys.argv: sys.exit(0)
bpy.ops.object.camera_add(location=(4.5,-8.8,4.8));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,1.13))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=2.85;bpy.context.scene.camera=cam
for loc,power,size in [((2,-4,6),600,4),((-4,-2,5),350,3),((1,3,5),700,3)]:
 bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.data.energy=power;l.data.shape='DISK';l.data.size=size;l.rotation_euler=(Vector((0,0,1.3))-l.location).to_track_quat('-Z','Y').to_euler()
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=80;s.cycles.use_denoising=False;s.render.film_transparent=True;s.render.resolution_x=480;s.render.resolution_y=480;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.filepath=os.path.join(out,'preview.png');bpy.ops.render.render(write_still=True)

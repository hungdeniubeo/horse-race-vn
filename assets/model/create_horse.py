"""Original stylized horse sculpture. Run with Blender 4.x in background.
blender -b -t 4 -P assets/model/create_horse.py -- /tmp/horse-model
"""
import bpy, math, sys, os
from mathutils import Vector
from math import sin, cos, pi
out=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/horse-model'
os.makedirs(out,exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)

def mat(name, color=(.4,.08,.04,1), rough=.29,metal=.06):
 m=bpy.data.materials.new(name);m.diffuse_color=color;m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=color;bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 return m
coat=mat('Enamel / body');mane=mat('Enamel / mane and hooves',rough=.34);plinth=mat('Plinth / glazed base',rough=.23);eyes=mat('Obsidian detail',(.014,.009,.007,1),.23)
body=[]
def finish(o,name,m=None,group=None):
 o.name=name
 if m:o.data.materials.append(m)
 for p in o.data.polygons:p.use_smooth=True
 if group is not None:group.append(o)
 return o
def ell(name,loc,scale,m=None,group=None,direction=None):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,location=loc)
 o=bpy.context.object;o.scale=scale
 if direction:o.rotation_euler=Vector(direction).to_track_quat('Z','Y').to_euler()
 return finish(o,name,m,group)
def long(name,a,b,rx,ry,m=None,group=None):
 a,b=Vector(a),Vector(b);return ell(name,(a+b)/2,(rx,ry,(b-a).length*.59),m,group,b-a)
def tube(name,points,radii,m=None,group=None,sides=16):
 # Tapered sculpted path: each ring normal follows the tangent.
 verts=[];faces=[];pts=[Vector(p) for p in points]
 for i,(pt,rr) in enumerate(zip(pts,radii)):
  tangent=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
  side=tangent.cross(Vector((0,1,0))).normalized()
  if side.length<.05:side=tangent.cross(Vector((0,0,1))).normalized()
  side2=tangent.cross(side).normalized()
  r1,r2=(rr,rr) if isinstance(rr,(int,float)) else rr
  for j in range(sides):
   a=2*pi*j/sides;verts.append(pt+side*cos(a)*r1+side2*sin(a)*r2)
 for i in range(len(pts)-1):
  for j in range(sides):
   a=i*sides+j;b=i*sides+(j+1)%sides;faces.append((a,b,b+sides,a+sides))
 faces.extend([tuple(reversed(range(sides))),tuple((len(pts)-1)*sides+j for j in range(sides))])
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
 return finish(o,name,m,group)
def bevel_cyl(name,loc,rad,depth):
 bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=rad,depth=depth,location=loc)
 o=bpy.context.object;o.scale.x=1.22;o.scale.y=.85
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('rounded edge','BEVEL');mod.width=.045;mod.segments=4
 mod=o.modifiers.new('weighted normals','WEIGHTED_NORMAL')
 return finish(o,name,plinth)
# Sculpture oriented toward +X; an asymmetrical stepping stance and a swept mane.
ell('Barrel',(-.10,0,1.28),(.78,.32,.38),group=body)
ell('Chest',(.42,0,1.38),(.36,.34,.43),group=body)
ell('Rump',(-.61,0,1.35),(.39,.33,.40),group=body)
ell('Belly',(-.15,0,1.18),(.58,.28,.31),group=body)
tube('arched neck',[(.34,0,1.35),(.48,0,1.60),(.64,0,1.91),(.82,0,2.12),(.91,0,2.31)],[(.32,.28),(.32,.25),(.25,.20),(.20,.15),(.15,.13)],group=body)
ell('Poll',(.88,0,2.25),(.22,.17,.23),group=body)
long('Face',(.87,0,2.29),(1.28,0,2.07),.185,.145,group=body)
ell('Muzzle',(1.29,0,2.075),(.225,.15,.13),group=body)
ell('Jaw',(.91,0,2.08),(.22,.17,.18),group=body)
# Back legs are set slightly apart; one foreleg is lifted in a natural prancing pose.
legs=[
 ('far hind',[(-.61,.19,1.36),(-.72,.22,.97),(-.94,.23,.70),(-.83,.23,.44),(-.83,.23,.28)],[.17,.14,.105,.065,.078]),
 ('near hind',[(-.60,-.19,1.35),(-.47,-.23,1.01),(-.68,-.25,.72),(-.58,-.25,.45),(-.55,-.25,.28)],[.18,.14,.105,.066,.078]),
 ('far fore',[(.45,.19,1.38),(.51,.22,1.04),(.54,.23,.72),(.52,.23,.42),(.54,.23,.28)],[.16,.12,.086,.062,.078]),
 ('near lifted fore',[(.47,-.19,1.39),(.58,-.23,1.10),(.83,-.27,.86),(.68,-.29,.69),(.60,-.29,.66)],[.175,.12,.088,.068,.08])
]
for name,points,r in legs:
 tube(name,points,r,group=body)
 ell(name+' shoulder',points[1],(.135,.12,.22),group=body)
 # Hooves slightly darkened glaze; grounded ones sit precisely on the plinth.
 x,y,z=points[-1];ell(name+' hoof',(x+.028,y,z-.025),(.135,.095,.080),mane)
# Sculpt union with a smooth, uninterrupted surface.
bpy.ops.object.select_all(action='DESELECT')
for o in body:
 o.select_set(True)
 bpy.context.view_layer.objects.active=o
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
bpy.context.view_layer.objects.active=body[0];bpy.ops.object.join();horse=bpy.context.object;horse.name='Horse sculpture / united body'
rem=horse.modifiers.new('Sculpt union','REMESH');rem.mode='VOXEL';rem.voxel_size=.025;rem.use_smooth_shade=True;bpy.ops.object.modifier_apply(modifier=rem.name)
sm=horse.modifiers.new('Sculpt polish','SMOOTH');sm.factor=.66;sm.iterations=5;bpy.ops.object.modifier_apply(modifier=sm.name)
sub=horse.modifiers.new('Fine surface','SUBSURF');sub.levels=1;sub.render_levels=1
horse.data.materials.append(coat)
for p in horse.data.polygons:p.use_smooth=True
# Sculpted ears, shaded forelock, mane following the neck, curled tail.
for y in (-.105,.105):
 tube('Pointed ear',[(.83,y,2.36),(.80,y*1.24,2.51),(.83,y*1.4,2.65),(.87,y*1.42,2.69)],[.082,.067,.035,.004],coat)
 ell('Eye',(.99,y*1.50,2.26),(.039,.021,.035),eyes)
 ell('Nostril',(1.401,y*1.27,2.095),(.029,.015,.022),eyes)
# Mane is layered as integrated sweeping ribbons; not a copied mesh.
for j in range(6):
 z=2.31-j*.145;x=.67-j*.048
 tube('Swept mane lock %d'%j,[(x,.015,z),(x-.13,-.032,z-.025),(x-.22,-.12,z-.14),(x-.18,-.18,z-.235)],[.095,.105,.081,.009],mane)
tube('Forelock',[(.85,-.03,2.43),(1.01,-.045,2.41),(1.09,-.10,2.32),(1.10,-.12,2.26)],[.083,.075,.045,.006],mane)
tube('Tail',[(-.87,0,1.47),(-1.13,0,1.45),(-1.37,-.04,1.26),(-1.51,-.08,.95),(-1.45,-.13,.72),(-1.25,-.17,.57),(-1.06,-.19,.64)],[(.14,.13),(.16,.15),(.17,.14),(.145,.13),(.12,.10),(.079,.068),(.015,.018)],mane, sides=24)
for y in [-.12,.01,.10]:
 tube('Tail strand',[(-1.04,y,1.43),(-1.32,y-.04,1.24),(-1.46,y-.08,.94),(-1.37,y-.12,.73),(-1.24,y-.15,.63)],[.065,.071,.06,.042,.006],mane)
for o in bpy.context.scene.objects:
 if o.type=='MESH' and o.name.startswith(('Tail','Swept mane','Forelock','Pointed ear')):
  m=o.modifiers.new('Sculpt polish','SUBSURF');m.levels=2;m.render_levels=2
bevel_cyl('Lower oval plinth',(0,0,.075),1.27,.15)
bevel_cyl('Upper oval plinth',(0,0,.19),1.18,.105)
# Studio camera; clean alpha, shadows added in game.
bpy.ops.object.camera_add(location=(4.9,-8.7,3.9))
cam=bpy.context.object;target=Vector((0,0,1.32));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=3.55;bpy.context.scene.camera=cam
def area(loc,energy,size,color):
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.data.energy=energy;o.data.shape='DISK';o.data.size=size;o.data.color=color;o.rotation_euler=(Vector((0,0,1.35))-o.location).to_track_quat('-Z','Y').to_euler()
area((1,-4,6),520,4.0,(1,.93,.82))
area((-4,-1,3.5),320,3.0,(.79,.87,1))
area((2,3,5),650,2.8,(1,.96,.90))
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=192;scene.cycles.use_denoising=False
scene.world.color=(.20,.20,.20);scene.render.film_transparent=True
scene.render.resolution_x=360;scene.render.resolution_y=360;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
colors=[('red',(.62,.025,.045)),('gold',(.72,.34,.022)),('blue',(.025,.19,.65)),('green',(.025,.40,.15))]
def tint(material,rgb,scale):
 v=tuple(c*scale for c in rgb)+(1,);material.diffuse_color=v;material.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=v
for name,rgb in colors:
 tint(coat,rgb,1);tint(mane,rgb,.69);tint(plinth,rgb,.76)
 scene.render.filepath=os.path.join(out,name+'.png');bpy.ops.render.render(write_still=True)
# Preserve editable geometry in a native Blender source file, optional local output.
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,'horse_sculpture.blend'))

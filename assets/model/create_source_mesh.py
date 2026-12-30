"""Real 3D interpretation of the horse SVG supplied in co-ca-ngua-source.zip.
Run: blender -b -t 4 -P assets/model/create_source_mesh.py -- /tmp/source-model
The outline comes from Board.tsx; a rounded solid extrusion and circular foot
make the same silhouette readable as a tabletop token from different angles.
"""
import bpy, math, sys, os, json, struct, base64
from mathutils import Vector
from math import sin,cos,pi
out=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/source-model'
os.makedirs(out,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
# Exact SVG cubic outline from the user-provided source (including the ear).
start=(31,86)
commands=[('C',(30,72),(37,64),(41,53)),('C',(35,55),(28,62),(21,58)),('C',(15,54),(17,46),(22,43)),('C',(31,36),(36,25),(45,20)),('L',(42,6)),('L',(54,16)),('C',(71,17),(82,32),(81,52)),('C',(80,66),(73,74),(73,86)),('L',start)]
# Sample the original silhouette; each section remains a continuous cubic curve.
pts=[start];p=start
for cmd,*v in commands:
 if cmd=='L': pts.append(v[0]);p=v[0];continue
 a,b,c=v
 for i in range(1,17):
  t=i/16;u=1-t;pts.append(tuple(u**3*p[j]+3*u*u*t*a[j]+3*u*t*t*b[j]+t**3*c[j] for j in range(2)))
 p=c
pts.pop()
def xy(p):return ((51-p[0])/47,(96-p[1])/47)
# Curve extrude is a true solid, bevel rounds the edge on both opposing faces.
def outline(name,points,depth,bevel,part):
 cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='2D';cu.fill_mode='BOTH';cu.resolution_u=12;cu.extrude=depth;cu.bevel_depth=bevel;cu.bevel_resolution=4
 s=cu.splines.new('POLY');s.points.add(len(points)-1)
 for i,p in enumerate(points):s.points[i].co=(*xy(p),0,1)
 s.use_cyclic_u=True
 o=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(o);o.rotation_euler.x=pi/2;o['part']=part
 bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o=bpy.context.object;o.select_set(False)
 # Recalculate normals for the closed extruded shape.
 bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
 for f in o.data.polygons:f.use_smooth=True
 mod=o.modifiers.new('Rounded plastic weighted normals','WEIGHTED_NORMAL');mod.keep_sharp=True;mod.weight=35
 return o
outline('Source horse profile',pts,.245,.055,0)
# True round molded foot, equivalent to the source rounded rectangle.
def plinth(name,z,r,h):
 bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=h,location=(0,0,z));o=bpy.context.object;o.name=name;o['part']=2
 mod=o.modifiers.new('Soft molded rim','BEVEL');mod.width=min(.025,h*.30);mod.segments=3
 mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 for f in o.data.polygons:f.use_smooth=True
 return o
plinth('Lower round foot',.065,.69,.13);plinth('Foot collar',.157,.63,.115);plinth('Neck seat',.227,.49,.09)
# Raised mane line from the exact source SVG, rendered as a small rounded relief.
def detail(name,points,r,side,part):
 cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=3
 s=cu.splines.new('POLY');s.points.add(len(points)-1)
 for i,p in enumerate(points):x,z=xy(p);s.points[i].co=(x,side*.305,z,1)
 o=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(o);o['part']=part
 bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');bpy.context.object.select_set(False)
 for f in o.data.polygons:f.use_smooth=True
mane=[]
for i in range(25):
 t=i/24;u=1-t;points=[(58,20),(70,26),(75,40),(72,56)];mane.append(tuple(u**3*points[0][j]+3*u*u*t*points[1][j]+3*u*t*t*points[2][j]+t**3*points[3][j] for j in range(2)))
for side in (-1,1):
 detail('Raised mane',mane,.026,side,1)
 x,z=xy((44,31));bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,location=(x,side*.305,z));o=bpy.context.object;o.name='Eye relief';o.scale=(.061,.031,.061);o['part']=3
 for f in o.data.polygons:f.use_smooth=True
# Export in the existing renderer's Y-up packed geometry format.
deps=bpy.context.evaluated_depsgraph_get();meshes=[];allpos=[]
for o in bpy.context.scene.objects:
 if o.type!='MESH':continue
 ev=o.evaluated_get(deps);me=ev.to_mesh();me.calc_loop_triangles();normalMat=ev.matrix_world.to_3x3().inverted().transposed()
 vertices=[];indices=[];seen={}
 for tri in me.loop_triangles:
  for li in tri.loops:
   loop=me.loops[li];v=me.vertices[loop.vertex_index];p=ev.matrix_world@v.co;n=(normalMat@loop.normal).normalized();xyz=(p.x,p.z,-p.y);nn=(n.x,n.z,-n.y)
   key=tuple(round(a,5) for a in (*xyz,*nn))
   if key not in seen:seen[key]=len(vertices);vertices.append((xyz,nn,int(o.get('part',0))));allpos.append(xyz)
   indices.append(seen[key])
 ev.to_mesh_clear();meshes.append((vertices,indices))
bounds=[(min(v[i] for v in allpos),max(v[i] for v in allpos)) for i in range(3)];center=[(a+b)/2 for a,b in bounds];scale=max(b-a for a,b in bounds)/2
raw=bytearray();idx=bytearray();offset=0
for vertices,indices in meshes:
 for p,n,part in vertices:raw+=struct.pack('<hhhbbbB',*(round((p[i]-center[i])/scale*16000) for i in range(3)),*(round(x*127) for x in n),part)
 for i in indices:idx+=struct.pack('<H',i+offset)
 offset+=len(vertices)
assert offset<65536
payload={'vertices':base64.b64encode(raw).decode(),'indices':base64.b64encode(idx).decode(),'vertexCount':offset,'indexCount':len(idx)//2}
open(os.path.join(out,'source-mesh.js'),'w').write('// Adapted from the user-provided Board.tsx silhouette; solid beveled 3D geometry.\nexport const SOURCE_MESH = '+json.dumps(payload,separators=(',',':'))+';\n')
print('Mesh vertices',offset,'triangles',len(idx)//6,'bounds',bounds)

# Editable Blender project: named material slots make the parts easy to select.
for part,name,color in [(0,'Body',(.65,.06,.055)),(1,'Mane',(.52,.035,.03)),(2,'Round base',(.61,.05,.045)),(3,'Eye',(.20,.015,.012))]:
 mat=bpy.data.materials.new(name);mat.diffuse_color=(*color,1)
 for obj in bpy.context.scene.objects:
  if obj.type=='MESH' and int(obj.get('part',0))==part:
   obj.data.materials.clear();obj.data.materials.append(mat)
bpy.ops.object.select_all(action='DESELECT')
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   space=area.spaces.active;space.shading.color_type='MATERIAL'
   space.region_3d.view_location=Vector((0,0,.95))
   space.region_3d.view_distance=4.6
   space.region_3d.view_rotation=Vector((2.4,-6,3.1)).to_track_quat('Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,'source_mesh.blend'))

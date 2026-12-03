# Cria o cubo de teste (24 quadros) e a miniatura dele.
import bpy, sys, math
blend, mini = sys.argv[sys.argv.index('--') + 1:]; bpy.ops.wm.read_factory_settings(use_empty=True); c = bpy.context.scene
def mat(n, cor):
    m = bpy.data.materials.new(n); m.use_nodes = True
    next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (*cor, 1); return m
bpy.ops.mesh.primitive_plane_add(size=30); bpy.context.object.data.materials.append(mat('Chão', (.5, .35, .6)))
bpy.ops.mesh.primitive_cube_add(location=(0, 0, 1)); o = bpy.context.object; o.name = 'Cubo'; o.data.materials.append(mat('Azul', (.03, .45, .8)))
for q, g in ((1, 0), (25, 90)): o.rotation_euler.z = math.radians(g); o.keyframe_insert('rotation_euler', frame=q)
bpy.ops.object.light_add(type='SUN', rotation=(.7, .2, .5)); bpy.context.object.data.energy = 3
bpy.ops.object.camera_add(location=(6, -7, 5)); k = bpy.context.object; k.rotation_euler = (math.radians(66), 0, math.radians(40.6)); c.camera = k
c.world = bpy.data.worlds.new('Mundo'); c.world.color = (.6, .75, .95)
r = c.render; r.resolution_x, r.resolution_y = 1280, 720; c.frame_start, c.frame_end = 1, 24
bpy.ops.wm.save_as_mainfile(filepath=blend)
r.resolution_percentage = 25; r.image_settings.file_format = 'PNG'; r.filepath = mini; bpy.ops.render.render(write_still=True)

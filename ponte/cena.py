# Lê um cenário (câmeras, quadros, tamanho, o que falta) e faz a miniatura. Com destino, guarda uma CÓPIA. Nunca salva o arquivo aberto.
import bpy, sys, os, json
origem, destino, info, mini = sys.argv[sys.argv.index('--') + 1:]
if not bpy.data.filepath or not os.path.samefile(bpy.data.filepath, origem): os._exit(3)  # o Blender não conseguiu abrir
if destino != '-':  # leva as texturas junto
    for op in (bpy.ops.file.pack_libraries, bpy.ops.file.pack_all):
        try: op()
        except Exception as e: print(e)
    bpy.ops.wm.save_as_mainfile(filepath=destino, copy=True, relative_remap=True)
c = bpy.context.scene; r = c.render
achou = lambda x: os.path.exists(bpy.path.abspath(x.filepath, library=getattr(x, 'library', None)))
faltam = [os.path.basename(bpy.path.abspath(x.filepath).replace('\\', '/')) for x in (*bpy.data.images, *bpy.data.libraries) if x.filepath and not x.packed_file and getattr(x, 'source', 'FILE') == 'FILE' and not achou(x)]
d = dict(cameras=[o.name for o in c.objects if o.type == 'CAMERA'], camera=c.camera and c.camera.name, marcadores=any(m.camera for m in c.timeline_markers), inicio=c.frame_start, fim=c.frame_end, passo=c.frame_step,
         largura=r.resolution_x * r.resolution_percentage // 100, altura=r.resolution_y * r.resolution_percentage // 100, qps=round(r.fps / r.fps_base, 2), faltam=sorted(set(faltam)))
with open(info + '.tmp', 'w', encoding='utf8') as f: json.dump(d, f, ensure_ascii=False)
os.replace(info + '.tmp', info)
if c.camera:  # miniatura leve, seja qual for o motor do cenário
    try:
        r.engine = 'BLENDER_EEVEE'; c.eevee.taa_render_samples = 8; i = r.image_settings
        if hasattr(i, 'media_type'): i.media_type = 'IMAGE'
        i.file_format = 'PNG'; r.resolution_percentage = max(1, min(100, 48000 // max(r.resolution_x, r.resolution_y))); r.use_compositing = False; r.use_sequencer = False
        c.frame_set(c.frame_start); r.filepath = mini; bpy.ops.render.render(write_still=True)
    except Exception as e: print(e)
sys.stdout.flush(); os._exit(0)

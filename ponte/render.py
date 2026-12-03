# Roda dentro do Blender: desenha um quadro por vez e conta o andamento. Quadro pronto não é refeito.
import bpy, sys, os, json, threading
pasta = sys.argv[sys.argv.index('--') + 1]; parar = threading.Event()
def diz(**d): print('\n@PN ' + json.dumps(d), flush=True)
def ouve():  # "pausa" = para depois deste quadro; ponte fechada = sai já
    while True:
        b = os.read(0, 64)
        if not b: os._exit(9)
        if b'pausa' in b: parar.set()
threading.Thread(target=ouve, daemon=True).start()
c = bpy.context.scene; r = c.render; i = r.image_settings
if hasattr(i, 'media_type'): i.media_type = 'IMAGE'
i.file_format = 'PNG'; r.use_overwrite = True; r.use_placeholder = False
if not c.camera: diz(erro='Este cenário não tem câmera.'); os._exit(3)
todos = list(range(c.frame_start, c.frame_end + 1, c.frame_step)); nome = lambda q: os.path.join(pasta, '%04d.png' % q)
diz(total=len(todos), prontos=[q for q in todos if os.path.exists(nome(q))])
for q in todos:
    if os.path.exists(nome(q)): continue
    if parar.is_set(): diz(pausado=True); break
    diz(quadro=q); c.frame_set(q); tmp = os.path.join(pasta, 'parcial.png'); r.filepath = tmp
    bpy.ops.render.render(write_still=True); os.replace(tmp, nome(q)); diz(pronto=q)
else: diz(fim=True)
sys.stdout.flush(); os._exit(0)

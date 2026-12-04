"""Render a fold scene spec in Blender, headless.

    blender -b --factory-startup --python-exit-code 3 -P tools/blender/fold_blender.py -- \
        --spec shot.json --assets assets.json --look look.json --tier tier.json --out frames/ [--frames 0-47]

Inputs are all plain JSON, validated before anything is built; any problem stops the run with exit code 2
and a readable message (fail visibly rather than render something wrong). The spec's channels are keyed at
the frames the fold sampled, with linear interpolation, so Blender reproduces exactly what the fold said.
Writes frame_0000.png … and receipt.json (versions, settings, per-asset build time, per-frame render time,
wall and CPU seconds)."""
import argparse, json, math, os, platform, sys, time
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from builders import BUILDERS, Kit  # noqa: E402

T_START = time.time(); CPU_START = time.process_time()


def fail(msg):
    print(f'FOLD_BLENDER_ERROR: {msg}', file=sys.stderr); sys.stderr.flush(); os._exit(2)


def args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    for a in ('--spec', '--assets', '--look', '--tier', '--out'): ap.add_argument(a, required=True)
    ap.add_argument('--frames'); ap.add_argument('--blend', help='also save the built scene as a .blend')
    return ap.parse_args(argv)


A = args()
load = lambda p: json.load(open(p))
spec, assets, look, tier = load(A.spec), load(A.assets), load(A.look), load(A.tier)

# ---------- validate ----------
W3 = {'pos': 3, 'rot': 3, 'scale': 1, 'visible': 1, 'target': 3, 'color': 3, 'energy': 1, 'size': 1, 'spot': 1, 'lens': 1, 'roll': 1, 'sky': 3, 'strength': 1}
errs = []
if spec.get('format') != 'fold.scene3d/1': errs.append(f"unknown format {spec.get('format')}")
N = spec.get('frames', 0)
def check_ch(where, ch, width):
    rows = [ch['c']] if 'c' in ch else [k[1:] for k in ch.get('k', [])]
    if 'k' in ch and any(not (0 <= k[0] < N) for k in ch['k']): errs.append(f'{where}: key outside 0..{N - 1}')
    for r in rows:
        if any(not isinstance(v, (int, float)) or v != v or abs(v) == float('inf') for v in r): errs.append(f'{where}: non-finite'); break
        if width and len(r) != width: errs.append(f'{where}: expected {width} values'); break
for nid, n in spec['nodes'].items():
    a = assets.get(n['asset'])
    if not a: errs.append(f"node {nid}: asset {n['asset']} not in the store"); continue
    if a['builder'] not in BUILDERS: errs.append(f"asset {n['asset']}: no builder '{a['builder']}'")
    for c in n['ch']:
        if c.startswith('ch.') and c[3:] not in a.get('channels', {}): errs.append(f"node {nid}: asset {n['asset']} has no channel '{c[3:]}'")
        check_ch(f'node {nid}.{c}', n['ch'][c], 1 if c.startswith('ch.') else W3.get(c))
for lid, L in spec['lights'].items():
    if L['kind'] not in ('sun', 'point', 'spot', 'area'): errs.append(f"light {lid}: kind {L['kind']}")
    for c, ch in L['ch'].items(): check_ch(f'light {lid}.{c}', ch, W3.get(c))
for c, ch in spec['camera'].items(): check_ch(f'camera.{c}', ch, W3.get(c))
if tier.get('engine') not in ('WORKBENCH', 'EEVEE', 'CYCLES'): errs.append(f"tier engine {tier.get('engine')}")
if errs: fail('invalid spec:\n  ' + '\n  '.join(errs[:20]))

f0, f1 = 0, N
if A.frames: a, b = A.frames.split('-'); f0, f1 = int(a), int(b) + 1

# ---------- scene ----------
for ob in list(bpy.data.objects): bpy.data.objects.remove(ob)
scene = bpy.context.scene
scene.frame_start, scene.frame_end = 1, N
scene.render.fps = int(round(spec['fps'])); scene.render.fps_base = scene.render.fps / spec['fps']
scene.unit_settings.system = 'METRIC'
coll = scene.collection

# materials from the look: semantic slots → shading
MATS = {}
def material(slot):
    if slot in MATS: return MATS[slot]
    pal = look['palette']; s = pal.get(slot) or pal.get(look.get('fallback', 'default')) or {'color': [0.6, 0.6, 0.6]}
    if look.get('override'): s = {**s, **look['override'], 'emit': s.get('emit', 0) if look['override'].get('keep_emit', True) else 0}
    m = bpy.data.materials.new(f'{look["name"]}:{slot}'); m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    c = s.get('color', [0.6, 0.6, 0.6])
    bsdf.inputs['Base Color'].default_value = (*c, 1)
    bsdf.inputs['Roughness'].default_value = s.get('rough', 0.8)
    bsdf.inputs['Metallic'].default_value = s.get('metal', 0.0)
    ec = s.get('emit_color', c)
    bsdf.inputs['Emission Color'].default_value = (*ec, 1)
    bsdf.inputs['Emission Strength'].default_value = s.get('emit', 0.0)
    if s.get('alpha', 1) < 1:
        bsdf.inputs['Alpha'].default_value = s['alpha']
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
    m.diffuse_color = (*c, 1)  # what Workbench shows in MATERIAL colour mode
    MATS[slot] = m; return m

# keyframing helpers
def key(id_data, path, ch, width, f_off=0, interp='LINEAR', transform=None):
    """Write a channel as keyframes on id_data.path (frames are 1-based in Blender)."""
    if 'c' in ch:
        vals = ch['c']; vals = transform(vals) if transform else vals
        prop = id_data.path_resolve(path)
        if width == 1 and not hasattr(prop, '__len__'): setattr_path(id_data, path, type(prop)(vals[0]) if isinstance(prop, bool) else vals[0])
        else:
            for i in range(width): prop[i] = vals[i]
        return
    K = ch['k']
    # keyframe_insert makes the action *and* its slot (Blender 4.4+ ignores an action without a slot);
    # the remaining keys are bulk-written into the F-curve it created.
    first = transform(K[0][1:]) if transform else K[0][1:]
    if width == 1 and not hasattr(id_data.path_resolve(path), '__len__'): setattr_path(id_data, path, first[0])
    else:
        prop = id_data.path_resolve(path)
        for i in range(width): prop[i] = first[i]
    for i in range(width):
        id_data.keyframe_insert(path, index=i if hasattr(id_data.path_resolve(path), '__len__') else -1, frame=K[0][0] + 1 + f_off)
    fcs = fcurves_of(id_data)
    for i in range(width):
        fc = next((c for c in fcs if c.data_path == path and (c.array_index == i or width == 1)), None)
        if fc is None: fail(f'no F-curve for {id_data.name}.{path}[{i}] after keyframe_insert')
        rest = K[1:]
        if rest:
            n0 = len(fc.keyframe_points); fc.keyframe_points.add(len(rest))
            for j, k in enumerate(rest):
                kp = fc.keyframe_points[n0 + j]
                kp.co = (k[0] + 1 + f_off, (transform(k[1:]) if transform else k[1:])[i])
        for kp in fc.keyframe_points:
            kp.interpolation = interp; kp.handle_left_type = kp.handle_right_type = 'VECTOR'
        fc.update()


def fcurves_of(id_data):
    """The F-curves of this ID's own slot (Blender 4.4+ can share one action between an object and its data)."""
    ad = id_data.animation_data; act = ad.action
    slot = getattr(ad, 'action_slot', None)
    if slot is not None:
        from bpy_extras import anim_utils
        cb = anim_utils.action_get_channelbag_for_slot(act, slot)
        return list(cb.fcurves) if cb else []
    return list(act.fcurves)


def setattr_path(id_data, path, v):
    if path.startswith('["'): id_data[path[2:-2]] = v; return
    if '.' in path:
        head, _, tail = path.rpartition('.')
        target = id_data.path_resolve(head) if head else id_data
        setattr(target, tail, v)
    else: setattr(id_data, path, v)

rad = lambda v: [math.radians(x) for x in v]

# ---------- build assets, one instance per node ----------
build_times = {}
roots = {}
for nid, n in spec['nodes'].items():
    a = assets[n['asset']]; t = time.time()
    root = bpy.data.objects.new(f'node:{nid}', None); coll.objects.link(root)
    for chan in a.get('channels', {}): root['ch_' + chan] = 0.0
    kit = Kit(root, nid, material, coll)
    try: BUILDERS[a['builder']](kit, a.get('params', {}))
    except Exception as e: fail(f"builder '{a['builder']}' for node {nid}: {e}")
    roots[nid] = (root, kit)
    build_times[n['asset']] = build_times.get(n['asset'], 0) + (time.time() - t)
for nid, n in spec['nodes'].items():
    root, kit = roots[nid]
    if n.get('parent'): root.parent = roots[n['parent']][0]
    ch = n['ch']
    key(root, 'location', ch['pos'], 3)
    key(root, 'rotation_euler', ch['rot'], 3, transform=rad)
    key(root, 'scale', ch['scale'], 3, transform=lambda v: [v[0]] * 3)
    for c, chv in ch.items():
        if c.startswith('ch.'): key(root, f'["ch_{c[3:]}"]', chv, 1)
    vis = ch['visible']
    if not ('c' in vis and vis['c'][0] == 1):
        for ob in [root] + kit.objects:
            key(ob, 'hide_render', vis, 1, interp='CONSTANT', transform=lambda v: [0 if v[0] >= .5 else 1])

# ---------- lights ----------
for lid, L in spec['lights'].items():
    d = bpy.data.lights.new(lid, {'sun': 'SUN', 'point': 'POINT', 'spot': 'SPOT', 'area': 'AREA'}[L['kind']])
    ob = bpy.data.objects.new(f'light:{lid}', d); coll.objects.link(ob)
    tgt = bpy.data.objects.new(f'light:{lid}:target', None); coll.objects.link(tgt)
    c = ob.constraints.new('TRACK_TO'); c.target = tgt; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
    key(ob, 'location', L['ch']['pos'], 3); key(tgt, 'location', L['ch']['target'], 3)
    key(d, 'color', L['ch']['color'], 3); key(d, 'energy', L['ch']['energy'], 1)
    if L['kind'] == 'sun': key(d, 'angle', L['ch']['size'], 1, transform=lambda v: [math.radians(v[0])])
    elif L['kind'] == 'area': key(d, 'size', L['ch']['size'], 1)
    else: key(d, 'shadow_soft_size', L['ch']['size'], 1)
    if L['kind'] == 'spot' and 'spot' in L['ch']: key(d, 'spot_size', L['ch']['spot'], 1, transform=lambda v: [math.radians(v[0])])

# ---------- camera ----------
cd = bpy.data.cameras.new('camera'); cam = bpy.data.objects.new('camera', cd); coll.objects.link(cam)
ct = bpy.data.objects.new('camera:target', None); coll.objects.link(ct)
c = cam.constraints.new('TRACK_TO'); c.target = ct; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
key(cam, 'location', spec['camera']['pos'], 3); key(ct, 'location', spec['camera']['target'], 3)
key(cd, 'lens', spec['camera']['lens'], 1); cd.sensor_width = 36; cd.clip_start = 0.05; cd.clip_end = 200
scene.camera = cam

# ---------- world ----------
world = bpy.data.worlds.new('world'); scene.world = world; world.use_nodes = True
key(world.node_tree, 'nodes["Background"].inputs[0].default_value', spec['world']['sky'], 3)  # RGB of the RGBA colour
key(world.node_tree, 'nodes["Background"].inputs[1].default_value', spec['world']['strength'], 1)

# ---------- render settings: look × tier ----------
r = scene.render
r.resolution_x, r.resolution_y, r.resolution_percentage = tier['w'], tier['h'], 100
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGB'; r.image_settings.compression = 15
r.film_transparent = False
vt = look.get('view_transform', 'AgX')
try: scene.view_settings.view_transform = vt
except TypeError: pass
scene.view_settings.look = look.get('cm_look', 'None') if vt == 'AgX' else 'None'
scene.view_settings.exposure = look.get('exposure', 0)
eng = tier['engine']
if eng == 'WORKBENCH':
    r.engine = 'BLENDER_WORKBENCH'; sh = scene.display.shading
    sh.light = look.get('workbench_light', 'STUDIO'); sh.color_type = look.get('workbench_color', 'MATERIAL')
    sh.show_shadows = True; sh.show_cavity = look.get('cavity', True); sh.cavity_type = 'WORLD'
    sh.show_object_outline = look.get('outline', False)
    if look.get('single_color'): sh.color_type = 'SINGLE'; sh.single_color = look['single_color']
    scene.display.render_aa = tier.get('aa', '8')
elif eng == 'EEVEE':
    r.engine = 'BLENDER_EEVEE_NEXT'; e = scene.eevee
    e.taa_render_samples = tier.get('samples', 16); e.use_shadows = True
    e.use_raytracing = tier.get('raytrace', False)
else:
    r.engine = 'CYCLES'; cy = scene.cycles
    cy.device = 'CPU'; cy.samples = tier.get('samples', 16); cy.use_adaptive_sampling = True
    cy.use_denoising = tier.get('denoise', True); cy.max_bounces = tier.get('bounces', 4)
    cy.diffuse_bounces = min(cy.max_bounces, 2); cy.glossy_bounces = min(cy.max_bounces, 2)
    cy.transparent_max_bounces = 4; cy.caustics_reflective = False; cy.caustics_refractive = False
    cy.use_fast_gi = tier.get('fast_gi', True)
if look.get('flat'):
    for ob in bpy.data.objects:
        if ob.type == 'MESH':
            for poly in ob.data.polygons: poly.use_smooth = False
if A.blend: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(A.blend))

# ---------- render ----------
os.makedirs(A.out, exist_ok=True)
build_s = time.time() - T_START
per_frame = []
for f in range(f0, f1):
    t = time.time(); scene.frame_set(f + 1)
    r.filepath = os.path.join(os.path.abspath(A.out), f'frame_{f:04d}.png')
    bpy.ops.render.render(write_still=True)
    per_frame.append(round(time.time() - t, 3))
    if (f - f0) % 24 == 0: print(f'FOLD_BLENDER_PROGRESS {f - f0 + 1}/{f1 - f0} {per_frame[-1]}s', flush=True)

receipt = {
    'blender': bpy.app.version_string, 'python': platform.python_version(), 'machine': platform.machine(), 'cpus': os.cpu_count(),
    'engine': eng, 'tier': tier, 'look': look['name'], 'size': [tier['w'], tier['h']], 'frames': [f0, f1],
    'build_seconds': round(build_s, 3), 'asset_build_seconds': {k: round(v, 4) for k, v in build_times.items()},
    'render_seconds': round(sum(per_frame), 3), 'per_frame_seconds': per_frame,
    'wall_seconds': round(time.time() - T_START, 3), 'cpu_seconds': round(time.process_time() - CPU_START, 3),
    'objects': len(bpy.data.objects), 'triangles': sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'),
}
json.dump(receipt, open(os.path.join(A.out, 'receipt.json'), 'w'), indent=1)
print('FOLD_BLENDER_DONE', json.dumps({k: receipt[k] for k in ('engine', 'frames', 'build_seconds', 'render_seconds', 'cpu_seconds')}), flush=True)

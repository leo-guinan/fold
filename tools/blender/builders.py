"""Asset builders: procedural, low-poly geometry for studio assets, run inside Blender.

A builder makes one instance of an asset under a parent empty, from the asset's params. It never chooses
colours: it asks for semantic material slots ("wood", "brass", "glow") and the active look decides what
those are. Channels an asset exposes ("glow", "spin", "build") are wired as drivers that read the node's
custom properties, so animation stays declarative: the scene spec keys numbers, drivers do the rest.

Every builder is registered with @builder("name"); the studio's asset JSON names the builder to use."""
import math, random
import bmesh, bpy
from mathutils import Matrix, Vector

BUILDERS = {}


def builder(name):
    def deco(fn): BUILDERS[name] = fn; return fn
    return deco


class Kit:
    """What a builder gets: where to put things, how to get a material, how to wire a channel."""
    def __init__(self, root, node_id, material, collection):
        self.root, self.node_id, self.material, self.coll = root, node_id, material, collection
        self.objects = []

    def mesh(self, name, bm, slot, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
        me = bpy.data.meshes.new(f"{self.node_id}:{name}")
        bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new(f"{self.node_id}:{name}", me)
        ob.location = loc; ob.rotation_euler = [math.radians(a) for a in rot]
        ob.parent = parent or self.root
        me.materials.append(self.material(slot))
        self.coll.objects.link(ob); self.objects.append(ob)
        return ob

    def box(self, name, size, loc, slot, rot=(0, 0, 0), parent=None):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
        return self.mesh(name, bm, slot, loc, rot, parent)

    def cyl(self, name, r, h, loc, slot, seg=10, rot=(0, 0, 0), r2=None, parent=None):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
        return self.mesh(name, bm, slot, loc, rot, parent)

    def ball(self, name, r, loc, slot, sub=1, parent=None):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        return self.mesh(name, bm, slot, loc, (0, 0, 0), parent)

    def torus(self, name, R, r, loc, slot, seg=16, rseg=4, rot=(0, 0, 0), parent=None):
        bm = bmesh.new()
        verts = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            ring = []
            for j in range(rseg):
                b = 2 * math.pi * j / rseg
                ring.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
            verts.append(ring)
        for i in range(seg):
            for j in range(rseg):
                bm.faces.new((verts[i][j], verts[(i + 1) % seg][j], verts[(i + 1) % seg][(j + 1) % rseg], verts[i][(j + 1) % rseg]))
        return self.mesh(name, bm, slot, loc, rot, parent)

    def empty(self, name, loc=(0, 0, 0), parent=None):
        ob = bpy.data.objects.new(f"{self.node_id}:{name}", None); ob.location = loc
        ob.parent = parent or self.root; self.coll.objects.link(ob); self.objects.append(ob); return ob

    def drive(self, id_data, path, channel, expr='var', index=-1):
        """Drive id_data.path from the node's channel `channel` (custom property ch_<channel> on the root)."""
        prop = 'ch_' + channel
        if prop not in self.root: self.root[prop] = 0.0
        fc = id_data.driver_add(path, index) if index >= 0 else id_data.driver_add(path)
        d = fc.driver; d.type = 'SCRIPTED'
        v = d.variables.new(); v.name = 'var'; v.type = 'SINGLE_PROP'
        v.targets[0].id_type = 'OBJECT'; v.targets[0].id = self.root; v.targets[0].data_path = f'["{prop}"]'
        d.expression = expr
        if not d.is_simple_expression:
            raise RuntimeError(f'driver expression "{expr}" is not a simple expression (would need script auto-exec)')
        return fc

    def drive_emission(self, ob, channel, expr='var'):
        """Give `ob` its own copy of its material and drive the emission strength from a channel."""
        m = ob.active_material.copy(); ob.material_slots[0].material = m
        bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        self.drive(m.node_tree, f'nodes["{bsdf.name}"].inputs["Emission Strength"].default_value', channel, expr)
        return m


# ---------- the Future Radio workshop ----------

@builder('room')
def room(k, p):
    W, D, H = p.get('w', 10), p.get('d', 7), p.get('h', 3.6)
    k.box('floor', (W, D, 0.1), (0, 0, -0.05), 'floor')
    for i in range(int(W / 0.5)):  # plank seams: thin dark strips
        k.box(f'seam{i}', (0.012, D, 0.004), (-W / 2 + i * 0.5, 0, 0.002), 'floor_dark')
    # back wall at +y with two tall windows
    wy = D / 2; t = 0.2
    win = p.get('windows', [[-2.6, 1.0, 1.3, 2.0], [2.0, 1.0, 1.3, 2.0]])  # x, sill height, width, height
    xs = sorted(win)
    cursor = -W / 2
    for (x, sill, ww, wh) in xs:
        a = x - ww / 2
        if a > cursor: k.box(f'wall{x}', (a - cursor, t, H), ((cursor + a) / 2, wy, H / 2), 'plaster')
        k.box(f'sill{x}', (ww, t, sill), (x, wy, sill / 2), 'plaster')
        k.box(f'lintel{x}', (ww, t, H - sill - wh), (x, wy, (sill + wh + H) / 2), 'plaster')
        for dx in (-ww / 2, 0, ww / 2):
            k.box(f'mullion{x}{dx}', (0.06, 0.08, wh), (x + dx, wy - 0.05, sill + wh / 2), 'wood_dark')
        for dz in (0, wh / 2, wh):
            k.box(f'transom{x}{dz}', (ww, 0.08, 0.06), (x, wy - 0.05, sill + dz), 'wood_dark')
        cursor = x + ww / 2
    if cursor < W / 2: k.box('wall_end', (W / 2 - cursor, t, H), ((cursor + W / 2) / 2, wy, H / 2), 'plaster')
    # outside: a bright backdrop the windows look onto (lit by the sky; the look decides its colour)
    out = k.box('outside', (W * 1.6, 0.05, H * 2.2), (0, wy + 3.2, H * 0.6), 'sky')
    k.drive_emission(out, 'daylight', 'var*4')
    # left wall; right wall with a door
    k.box('wall_left', (t, D, H), (-W / 2, 0, H / 2), 'plaster')
    dy, dw, dh = p.get('door', [0.6, 1.1, 2.2])  # door centre (y), width, height
    k.box('wall_right_a', (t, (dy - dw / 2) + D / 2, H), (W / 2, (-D / 2 + dy - dw / 2) / 2, H / 2), 'plaster')
    k.box('wall_right_b', (t, D / 2 - (dy + dw / 2), H), (W / 2, (dy + dw / 2 + D / 2) / 2, H / 2), 'plaster')
    k.box('wall_right_top', (t, dw, H - dh), (W / 2, dy, (dh + H) / 2), 'plaster')
    # v3: the door hangs on a hinge at its back edge; channel `door` (0 closed .. 1 open, about 100° into the room).
    # Closed, every piece sits exactly where v2 put it. Beyond the doorway, a bright backdrop lit by `daylight`;
    # it is scaled to nothing while the door is shut, so a closed room renders as before.
    hinge = k.empty('door_hinge', (W / 2 + 0.05, dy + dw / 2, 0))
    k.drive(hinge, 'rotation_euler', 'door', 'var*-1.75', index=2)
    k.box('door', (0.06, dw, dh), (0, -dw / 2, dh / 2), 'wood_dark', parent=hinge)
    for dz in (0.4, 1.6): k.box(f'door_strap{dz}', (0.08, dw * 0.9, 0.06), (-0.05, -dw / 2, dz), 'iron', parent=hinge)
    beyond = k.box('beyond_door', (0.05, dw * 4, dh * 2.4), (W / 2 + 2.2, dy, dh), 'sky')
    k.drive_emission(beyond, 'daylight', 'var*4')
    for i in range(3): k.drive(beyond, 'scale', 'door', 'min(var*50, 1)', index=i)
    for i in range(4):
        k.box(f'beam{i}', (W, 0.18, 0.22), (0, -D / 2 + 2.2 + i * (D - 2.6) / 3, H - 0.11), 'wood_dark')
    k.box('rug', (3.2, 2.0, 0.02), (-0.4, 0.4, 0.01), 'cloth')


@builder('writing_desk')
def writing_desk(k, p):
    k.box('top', (1.6, 0.8, 0.06), (0, 0, 0.76), 'wood')
    for sx in (-0.72, 0.72):
        for sy in (-0.32, 0.32): k.box(f'leg{sx}{sy}', (0.06, 0.06, 0.76), (sx, sy, 0.38), 'wood_dark')
    k.box('drawer', (0.6, 0.6, 0.14), (0.45, 0, 0.66), 'wood_dark')
    for i, (x, y, r) in enumerate([(-0.3, 0.05, 8), (-0.05, -0.1, -5), (0.25, 0.12, 14)]):
        k.box(f'paper{i}', (0.32, 0.44, 0.004), (x, y, 0.792 + i * 0.002), 'paper', rot=(0, 0, r))
    k.cyl('inkwell', 0.045, 0.07, (0.55, 0.22, 0.825), 'glass_dark', seg=8)
    q = k.cyl('quill', 0.008, 0.38, (0.5, 0.2, 0.95), 'paper', seg=5, rot=(25, 0, 30), r2=0.03)
    k.cyl('candle', 0.035, 0.18, (-0.62, 0.25, 0.88), 'wax', seg=8)
    flame = k.ball('flame', 0.025, (-0.62, 0.25, 0.995), 'flame', sub=1)
    k.drive_emission(flame, 'flame', 'var*12')
    flame.scale = (1, 1, 1.8)


@builder('bookshelf')
def bookshelf(k, p):
    W, H, D = p.get('w', 2.4), p.get('h', 2.6), 0.4
    rnd = random.Random(p.get('seed', 7))
    k.box('back', (W, 0.04, H), (0, D / 2, H / 2), 'wood_dark')
    for sx in (-W / 2, W / 2): k.box(f'side{sx}', (0.05, D, H), (sx, 0, H / 2), 'wood')
    shelves = p.get('shelves', 5)
    for i in range(shelves + 1):
        z = 0.06 + i * (H - 0.12) / shelves
        k.box(f'shelf{i}', (W, D, 0.04), (0, 0, z), 'wood')
        if i == shelves: break
        x = -W / 2 + 0.06
        while x < W / 2 - 0.12:
            bw = rnd.uniform(0.03, 0.08); bh = rnd.uniform(0.24, (H - 0.12) / shelves - 0.06)
            if rnd.random() < 0.08: x += bw * 2; continue
            lean = rnd.choice([0, 0, 0, rnd.uniform(-12, 12)])
            k.box(f'book{i}_{x:.2f}', (bw, D * 0.8, bh), (x + bw / 2, -0.02, z + 0.02 + bh / 2), rnd.choice(['book_a', 'book_b', 'book_c', 'book_d']), rot=(0, lean, 0))
            x += bw + 0.004


@builder('ledger_station')
def ledger_station(k, p):
    k.box('stand', (0.9, 0.6, 1.0), (0, 0, 0.5), 'wood_dark')
    top = k.box('slope', (1.0, 0.7, 0.05), (0, 0, 1.08), 'wood', rot=(-18, 0, 0))
    for sx in (-0.24, 0.24):
        k.box(f'page{sx}', (0.46, 0.6, 0.012), (sx, -0.01, 1.115), 'paper', rot=(-18, 0, sx * 12))
    k.box('spine', (0.04, 0.6, 0.03), (0, -0.01, 1.11), 'book_b', rot=(-18, 0, 0))
    # abacus: frame and beads; the beads slide with channel "tally"
    k.box('abacus_frame', (0.5, 0.05, 0.32), (0.75, 0.1, 1.16), 'wood_dark')
    for r in range(4):
        z = 1.05 + r * 0.07
        k.cyl(f'rod{r}', 0.004, 0.46, (0.75, 0.08, z), 'brass', seg=6, rot=(0, 90, 0))
        for b in range(5):
            bead = k.ball(f'bead{r}_{b}', 0.018, (0.56 + b * 0.04, 0.08, z), 'book_a' if r % 2 else 'book_c', sub=1)
            # bead b of row r slides right as the tally passes it
            k.drive(bead, 'location', 'tally', f'0.56 + {b}*0.04 + clamp(var*20 - {r * 5 + b}, 0, 1)*0.18', index=0)
    k.cyl('stool', 0.2, 0.62, (0, -0.7, 0.31), 'wood', seg=8)


@builder('radio')
def radio(k, p):
    k.box('table', (1.2, 0.6, 0.72), (0, 0, 0.36), 'wood_dark')
    cab = k.box('cabinet', (0.8, 0.42, 0.62), (0, 0, 1.03), 'wood')
    k.box('cab_top', (0.86, 0.46, 0.05), (0, 0, 1.36), 'wood_dark')
    grille = k.box('grille', (0.44, 0.02, 0.34), (-0.12, -0.215, 1.05), 'cloth')
    dial = k.cyl('dial', 0.085, 0.03, (0.24, -0.22, 1.12), 'glow', seg=16, rot=(90, 0, 0))
    k.drive_emission(dial, 'glow', 'var*6')
    for i, x in enumerate((0.16, 0.32)):
        k.cyl(f'knob{i}', 0.03, 0.04, (x, -0.23, 0.9), 'brass', seg=8, rot=(90, 0, 0))
    for i, x in enumerate((-0.25, -0.12, 0.01)):
        tube = k.cyl(f'tube{i}', 0.03, 0.12, (x, 0.05, 1.45), 'glass', seg=8)
        t2 = k.ball(f'filament{i}', 0.014, (x, 0.05, 1.45), 'glow', sub=1)
        k.drive_emission(t2, 'glow', f'var*{10 + i * 2}')
    # antenna mast: the rings are a separate effect (vfx/ring), placed by the lens at the mast's tip
    k.cyl('mast', 0.012, 1.1, (0.3, 0.08, 1.9), 'brass', seg=6)
    k.ball('tip', 0.03, (0.3, 0.08, 2.46), 'brass', sub=1)
    k.box('mic_stand', (0.02, 0.02, 0.3), (-0.42, -0.1, 1.5), 'brass')
    mic = k.cyl('mic', 0.045, 0.1, (-0.42, -0.1, 1.68), 'brass', seg=10)
    on_air = k.box('on_air', (0.3, 0.03, 0.08), (0, -0.24, 1.3), 'glow_red')
    k.drive_emission(on_air, 'on_air', 'var*8')


@builder('invention_bench')
def invention_bench(k, p):
    k.box('top', (2.0, 0.9, 0.08), (0, 0, 0.88), 'wood')
    for sx in (-0.9, 0.9):
        for sy in (-0.38, 0.38): k.box(f'leg{sx}{sy}', (0.09, 0.09, 0.88), (sx, sy, 0.44), 'wood_dark')
    k.box('shelf', (1.8, 0.7, 0.04), (0, 0, 0.25), 'wood_dark')
    # gears on axles: each spins with channel "spin" (turns), meshed gears counter-rotate
    gears = [(-0.55, 0.15, 0.22, 12, 1), (-0.22, 0.15, 0.14, 8, -1.57), (0.05, 0.15, 0.1, 6, 2.2)]
    for i, (x, y, r, teeth, ratio) in enumerate(gears):
        hub = k.empty(f'axle{i}', (x, y, 0.92 + r + 0.05))
        hub.rotation_euler = (math.radians(90), 0, 0)
        g = k.cyl(f'gear{i}', r, 0.04, (0, 0, 0), 'brass', seg=teeth * 2, parent=hub)
        for t in range(teeth):
            a = 2 * math.pi * t / teeth
            k.box(f'tooth{i}_{t}', (0.035, 0.035, 0.04), (math.cos(a) * (r + 0.015), math.sin(a) * (r + 0.015), 0), 'brass', rot=(0, 0, math.degrees(a)), parent=hub)
        k.cyl(f'post{i}', 0.012, r + 0.05, (x, y + 0.04, 0.92 + (r + 0.05) / 2), 'wood_dark', seg=6)
        # hub is turned 90° about X, so its own axle is world Y: in XYZ Euler order, Y spins it in its plane
        k.drive(hub, 'rotation_euler', 'spin', f'var*6.2832*{ratio}', index=1)
    k.box('saw', (0.4, 0.01, 0.12), (0.6, -0.2, 0.93), 'iron', rot=(0, 0, 20))
    k.cyl('mallet', 0.04, 0.16, (0.45, 0.25, 0.97), 'wood', seg=8, rot=(0, 90, 0))
    k.box('plans', (0.5, 0.36, 0.004), (0.55, 0.05, 0.922), 'paper', rot=(0, 0, -8))


@builder('ring')
def ring(k, p):
    """A broadcast ring: one emissive torus. Its size and glow come from the node's scale and channel."""
    r = k.torus('ring', p.get('R', 0.3), p.get('r', 0.012), (0, 0, 0), 'glow', seg=24, rseg=4)
    k.drive_emission(r, 'glow', 'var*14')


@builder('window_light')
def window_light(k, p):
    """A shaft of light through a window: a thin emissive slab whose strength follows channel 'shaft'."""
    s = k.box('shaft', (p.get('w', 1.2), 0.01, p.get('h', 2.0)), (0, 0, 0), 'shaft')
    k.drive_emission(s, 'shaft', 'var*1.5')


@builder('maquette')
def maquette(k, p):
    """A wooden figure, a placeholder for a cast member until a real character model exists."""
    body = k.cyl('robe', 0.26, 1.1, (0, 0, 0.55), p.get('robe', 'cloth_red'), seg=10, r2=0.14)
    k.ball('head', 0.13, (0, 0, 1.27), 'wood', sub=2)
    k.cyl('cap', 0.12, 0.08, (0, 0, 1.38), p.get('cap', 'cloth_red'), seg=10, r2=0.1)
    for s in (-1, 1):
        arm = k.empty(f'shoulder{s}', (0.18 * s, 0, 1.0))
        k.cyl(f'arm{s}', 0.05, 0.55, (0, 0, -0.27), p.get('robe', 'cloth_red'), seg=6, parent=arm)
        k.drive(arm, 'rotation_euler', 'reach', f'-var*1.3', index=0)


@builder('ornithopter')
def ornithopter(k, p):
    """Leonardo's flying machine. Channel 'build' (0..1) assembles it part by part; 'flap' beats the wings."""
    parts = []
    parts.append(k.box('keel', (0.08, 1.6, 0.08), (0, 0, 0), 'wood'))
    parts.append(k.box('spar', (2.2, 0.06, 0.06), (0, 0.15, 0.05), 'wood'))
    parts.append(k.cyl('mast', 0.025, 0.6, (0, 0.15, 0.3), 'wood', seg=6))
    parts.append(k.box('tail', (0.6, 0.4, 0.01), (0, -0.85, 0.05), 'canvas', rot=(0, 0, 0)))
    parts.append(k.box('crank', (0.3, 0.05, 0.05), (0, 0.4, -0.12), 'iron'))
    for s in (-1, 1):
        hinge = k.empty(f'hinge{s}', (0.1 * s, 0.15, 0.06))
        k.drive(hinge, 'rotation_euler', 'flap', f'{s}*sin(var*6.2832)*0.45', index=1)
        for j in range(4):
            parts.append(k.box(f'rib{s}{j}', (1.2, 0.025, 0.025), (0.6 * s, -0.15 + j * 0.2, 0), 'wood', rot=(0, 0, -s * (j - 1.5) * 8), parent=hinge))
        parts.append(k.box(f'membrane{s}', (1.15, 0.65, 0.006), (0.62 * s, 0.13, -0.01), 'canvas', parent=hinge))
    n = len(parts)
    for i, ob in enumerate(parts):
        # part i grows in during its slice of the build: scale clamp(build*n - i, 0, 1)
        for ax in range(3): k.drive(ob, 'scale', 'build', f'clamp(var*{n} - {i}, 0, 1)', index=ax)


# ---------- Experiment 7: a minimal visual vocabulary for signals ----------

@builder('signal_mark')
def signal_mark(k, p):
    """A small emissive diamond in the 'signal' colour: marks a source or a receiver. Channel glow (emission)."""
    r, h = p.get('r', 0.09), p.get('h', 0.13)
    for s, nm in ((1, 'top'), (-1, 'bot')):
        m = k.cyl(f'diamond_{nm}', r, h, (0, 0, s * h / 2), 'signal', seg=4, r2=0.0, rot=(0 if s > 0 else 180, 0, 45))
        k.drive_emission(m, 'glow', 'var*3')


@builder('signal_line')
def signal_line(k, p):
    """A thin emissive line in the 'signal' colour from the node's origin along its +x axis. Channel len (metres
    drawn from the origin) and glow (emission). Turn the node to aim it: rot z = heading, rot y = -elevation."""
    hub = k.empty('line_hub', (0, 0, 0))
    t = p.get('t', 0.022)
    seg = k.box('line', (1.0, t, t), (0.5, 0, 0), 'signal', parent=hub)
    k.drive(hub, 'scale', 'len', 'max(var, 0.001)', index=0)
    k.drive_emission(seg, 'glow', 'var*2.5')


# ---------- Experiment 9: assets engineered to keep their identity at 320x180 ----------

@builder('ornithopter_v2')
def ornithopter_v2(k, p):
    """Flying machine, revised for recognition at low resolution (Exp 9). Same channels as v1: 'build', 'flap'.
    A solid boat-shaped body with a nose and a tail fin (front and rear readable), two large bat-wings: thick dark
    leading-edge spars, five dark ribs fanning back, pale canvas panels between them with a scalloped trailing edge,
    held at a raised resting angle (a V from the front) and beating through a wide arc."""
    import math
    parts = []
    parts.append(k.cyl('body', 0.13, 1.5, (0, 0, 0), 'wood_dark', seg=10, rot=(90, 0, 0)))          # along y
    parts.append(k.cyl('nose', 0.13, 0.35, (0, 0.92, 0), 'brass', seg=10, rot=(-90, 0, 0), r2=0.0))  # points +y (front)
    parts.append(k.cyl('tailcone', 0.13, 0.3, (0, -0.9, 0), 'wood_dark', seg=10, rot=(90, 0, 0), r2=0.04))
    parts.append(k.box('fin', (0.02, 0.38, 0.42), (0, -0.95, 0.24), 'canvas'))                     # vertical tail fin
    parts.append(k.box('tailplane', (0.7, 0.26, 0.02), (0, -1.0, 0.02), 'canvas'))
    parts.append(k.box('seat', (0.22, 0.25, 0.08), (0, 0.15, 0.14), 'cloth_red'))                  # a place for a pilot
    rest, amp = p.get('rest_deg', 16), p.get('amp', 0.65)
    for s in (-1, 1):
        hinge = k.empty(f'hinge{s}', (0.12 * s, 0.25, 0.05))
        k.drive(hinge, 'rotation_euler', 'flap', f'{s}*(-{math.radians(rest):.4f} - sin(var*6.2832)*{amp})', index=1)
        span = 1.5
        parts.append(k.box(f'spar{s}', (span, 0.06, 0.06), (s * span / 2, 0.0, 0), 'wood_dark', parent=hinge))
        for j in range(5):            # ribs fan backwards from the root: the bat-wing outline
            ang = 8 + j * 16; L = span * (1.0 - 0.13 * j)
            x, y = s * math.cos(math.radians(ang)) * L / 2, -math.sin(math.radians(ang)) * L / 2
            parts.append(k.box(f'rib{s}{j}', (L, 0.035, 0.035), (x, y, 0.005), 'wood_dark', rot=(0, 0, -s * ang), parent=hinge))
        for j in range(4):            # pale membrane panels between ribs, shorter towards the back (scalloped)
            ang = 16 + j * 16; L = span * (0.92 - 0.14 * j)
            x, y = s * math.cos(math.radians(ang)) * L / 2.15, -math.sin(math.radians(ang)) * L / 2.15
            parts.append(k.box(f'membrane{s}{j}', (L * 0.95, 0.5, 0.008), (x, y, -0.004 * j), 'canvas', rot=(0, 0, -s * ang), parent=hinge))   # wide enough to overlap: one continuous wing
    n = len(parts)
    for i, ob in enumerate(parts):
        for ax in range(3): k.drive(ob, 'scale', 'build', f'clamp(var*{n} - {i}, 0, 1)', index=ax)


@builder('ledger_station_v2')
def ledger_station_v2(k, p):
    """Ledger station with an abacus revised for recognition at low resolution (Exp 9). Same channel: 'tally'.
    The abacus stands upright on its own feet at the station's end: an OPEN frame (four thick bars, no backing board),
    four thick brass rods, six large flattened beads per row in two contrasting colours, and a wide empty run on the
    right so displacement shows. Bead b of row r slides right as the tally passes (r*6 + b)/24."""
    k.box('stand', (0.9, 0.6, 1.0), (0, 0, 0.5), 'wood_dark')
    k.box('slope', (1.0, 0.7, 0.05), (0, 0, 1.08), 'wood', rot=(-18, 0, 0))
    for sx in (-0.24, 0.24):
        k.box(f'page{sx}', (0.46, 0.6, 0.012), (sx, -0.01, 1.115), 'paper', rot=(-18, 0, sx * 12))
    k.box('spine', (0.04, 0.6, 0.03), (0, -0.01, 1.11), 'book_b', rot=(-18, 0, 0))
    X0, W, Z0, Hh = 0.95, 0.9, 1.08, 0.62           # frame: centre x, width, bottom z, height
    k.box('ab_top', (W, 0.07, 0.06), (X0, 0.05, Z0 + Hh), 'wood')
    k.box('ab_bot', (W, 0.07, 0.06), (X0, 0.05, Z0), 'wood')
    for sx in (-1, 1):
        k.box(f'ab_side{sx}', (0.06, 0.07, Hh + 0.06), (X0 + sx * W / 2, 0.05, Z0 + Hh / 2), 'wood')
        k.box(f'ab_foot{sx}', (0.08, 0.3, 0.04), (X0 + sx * W / 2, 0.05, Z0 - 0.04), 'wood')
    k.box('ab_post', (0.1, 0.1, 0.1), (X0, 0.05, 1.03), 'wood_dark')
    for r in range(4):
        z = Z0 + 0.12 + r * 0.13
        k.cyl(f'rod{r}', 0.012, W - 0.04, (X0, 0.05, z), 'brass', seg=8, rot=(0, 90, 0))
        for b in range(6):
            x0 = X0 - W / 2 + 0.08 + b * 0.075
            bead = k.ball(f'bead{r}_{b}', 0.045, (x0, 0.05, z), 'cloth_red' if r % 2 else 'wax', sub=1)
            bead.scale = (0.55, 1.0, 1.0)
            k.drive(bead, 'location', 'tally', f'{x0:.4f} + clamp(var*24 - {r * 6 + b}, 0, 1)*0.34', index=0)
    k.cyl('stool', 0.2, 0.62, (0, -0.7, 0.31), 'wood', seg=8)


# ---------- Experiment 10: controls for the observer-history test ----------

@builder('glider')
def glider(k, p):
    """A DIFFERENT flying machine (Exp10 control D): a fixed-wing glider. Long straight canvas wings on a slim body,
    tailplane and fin, a small propeller. Same 'build'/'flap' channels as the ornithopter (flap does nothing)."""
    k.cyl('g_body', 0.09, 1.7, (0, 0, 0), 'wood', seg=8, rot=(90, 0, 0))
    k.cyl('g_nose', 0.09, 0.25, (0, 0.97, 0), 'brass', seg=8, rot=(-90, 0, 0), r2=0.02)
    for s in (-1, 1):
        k.box(f'g_wing{s}', (1.4, 0.42, 0.03), (s * 0.75, 0.15, 0.05), 'paper')
        k.box(f'g_edge{s}', (1.4, 0.05, 0.05), (s * 0.75, 0.36, 0.06), 'wood_dark')
    k.box('g_tailplane', (0.8, 0.22, 0.02), (0, -0.85, 0.04), 'paper')
    k.box('g_fin', (0.02, 0.28, 0.35), (0, -0.88, 0.2), 'paper')
    k.box('g_prop', (0.5, 0.03, 0.06), (0, 1.1, 0), 'wood_dark', rot=(0, 25, 0))


@builder('fan_decoy')
def fan_decoy(k, p):
    """NOT a flying machine (Exp10 negative target): a hanging pair of decorative paper fans on a ceiling hook, built to
    share the ornithopter-v2 underside silhouette (two fanned, ribbed, scalloped panels) with no body, nose or fin."""
    import math
    k.cyl('hook', 0.015, 0.35, (0, 0, 0.2), 'iron', seg=6)
    k.ball('hub', 0.06, (0, 0, 0), 'brass', sub=1)
    if p.get('seat'):   # Exp11 misleading detail: a red block like the flying machine's seat
        k.box('f_seat', (0.22, 0.25, 0.08), (0, 0.05, -0.06), 'cloth_red')
    for s in (-1, 1):
        for j in range(5):
            ang = 8 + j * 16; L = 1.5 * (1.0 - 0.13 * j)
            k.box(f'f_rib{s}{j}', (L, 0.035, 0.035), (s * math.cos(math.radians(ang)) * L / 2, -math.sin(math.radians(ang)) * L / 2, 0), 'wood_dark', rot=(0, 0, -s * ang))
        for j in range(4):
            ang = 16 + j * 16; L = 1.5 * (0.92 - 0.14 * j)
            k.box(f'f_panel{s}{j}', (L * 0.95, 0.5, 0.008), (s * math.cos(math.radians(ang)) * L / 2.15, -math.sin(math.radians(ang)) * L / 2.15, -0.004 * j), 'paper', rot=(0, 0, -s * ang))


# ---------- Experiment 11b: a directional connector for Gate 3 ----------

@builder('signal_arrow')
def signal_arrow(k, p):
    """A tapered teal connector from the node origin along +x, thick at the source and thin at the far end, with an
    arrowhead at the far end. Channels len (metres) and glow. Paired with a source DISC (signal_disc), unlike the
    receiver's diamond, so source and receiver look different."""
    hub = k.empty('arrow_hub', (0, 0, 0))
    body = k.cyl('arrow_body', 0.05, 0.86, (0.43, 0, 0), 'signal', seg=8, rot=(0, 90, 0), r2=0.015, parent=hub)
    head = k.cyl('arrow_head', 0.09, 0.14, (0.93, 0, 0), 'signal', seg=8, rot=(0, 90, 0), r2=0.0, parent=hub)
    k.drive(hub, 'scale', 'len', 'max(var, 0.001)', index=0)
    for m in (body, head): k.drive_emission(m, 'glow', 'var*3')


@builder('signal_disc')
def signal_disc(k, p):
    """A flat teal disc: the source mark of the directional connector. Channel glow."""
    m = k.cyl('disc', 0.14, 0.03, (0, 0, 0), 'signal', seg=16, rot=(90, 0, 0))
    k.drive_emission(m, 'glow', 'var*3')


# ---------- Experiment 14: minimal physical-interaction kit (v1 maquette, ropes and props untouched) ----------

@builder('maquette2')
def maquette2(k, p):
    """Maquette v2: the v1 figure with one arm channel covering the full swing. 'arms' 0 = hanging, 0.44 = forward
    (carrying), 0.83 = raised overhead (supporting). Hands sit 0.55 m from the shoulders at (0, 0, 1.0)."""
    body = k.cyl('robe', 0.26, 1.1, (0, 0, 0.55), p.get('robe', 'cloth_red'), seg=10, r2=0.14)
    k.ball('head', 0.13, (0, 0, 1.27), 'wood', sub=2)
    k.cyl('cap', 0.12, 0.08, (0, 0, 1.38), p.get('cap', 'cloth_red'), seg=10, r2=0.1)
    for s in (-1, 1):
        arm = k.empty(f'shoulder{s}', (0.18 * s, 0, 1.0))
        k.cyl(f'arm{s}', 0.05, 0.55, (0, 0, -0.27), p.get('robe', 'cloth_red'), seg=6, parent=arm)
        k.ball(f'hand{s}', 0.06, (0, 0, -0.56), 'wood', sub=1, parent=arm)
        k.drive(arm, 'rotation_euler', 'arms', '-var*3.14159', index=0)


@builder('rope')
def rope(k, p):
    """A hanging rope: from the node origin straight down. Channel 'len' (metres)."""
    hub = k.empty('rope_hub', (0, 0, 0))
    k.cyl('rope', 0.014, 1.0, (0, 0, -0.5), 'wood_dark', seg=6, parent=hub)
    k.drive(hub, 'scale', 'len', 'max(var, 0.001)', index=2)


@builder('hook')
def hook(k, p):
    """An iron ceiling hook: a plate and a short eye."""
    k.box('plate', (0.16, 0.16, 0.03), (0, 0, 0), 'iron')
    k.cyl('stem', 0.02, 0.12, (0, 0, -0.07), 'iron', seg=6)
    k.cyl('eye', 0.05, 0.03, (0, 0, -0.15), 'iron', seg=10, rot=(90, 0, 0))


# ---------- Experiment 14: a new look-alike pair (closed book / wooden box) and two context props ----------

@builder('closed_book')
def closed_book(k, p):
    """A closed book, 0.34 x 0.25 x 0.075: dark covers overhanging a cream page block on three sides, a rounded spine
    along the -x edge. From directly above it is a plain dark rectangle."""
    W, D, H, c = 0.34, 0.25, 0.075, 0.012
    k.box('cover_bottom', (W, D, c), (0, 0, c / 2), 'wood_dark')
    k.box('pages', (W - 0.02, D - 0.02, H - 2 * c), (0.01, 0, H / 2), 'paper')
    k.box('cover_top', (W, D, c), (0, 0, H - c / 2), 'wood_dark')
    k.cyl('spine', H / 2, D, (-W / 2, 0, H / 2), 'wood_dark', seg=12, rot=(90, 0, 0))


@builder('wood_box')
def wood_box(k, p):
    """A small wooden box with the same footprint and dark top as the closed book: solid dark sides, a lid seam,
    a brass clasp on the front (+x) face and two brass hinges at the back (-x)."""
    W, D, H = 0.34, 0.25, 0.075
    k.box('body', (W, D, H - 0.022), (0, 0, (H - 0.022) / 2), 'wood_dark')
    k.box('seam', (W - 0.006, D - 0.006, 0.004), (0, 0, H - 0.020), 'iron')
    k.box('lid', (W, D, 0.018), (0, 0, H - 0.009), 'wood_dark')
    k.box('clasp', (0.008, 0.05, 0.045), (W / 2 + 0.004, 0, H - 0.03), 'brass')
    for y in (-0.07, 0.07): k.box(f'hinge{y}', (0.008, 0.035, 0.03), (-W / 2 - 0.004, y, H - 0.022), 'brass')


@builder('ink_quill')
def ink_quill(k, p):
    """Context prop: an inkpot with a quill standing in it."""
    k.cyl('pot', 0.04, 0.06, (0, 0, 0.03), 'glass_dark', seg=10)
    k.cyl('quill', 0.007, 0.32, (0.04, 0, 0.17), 'paper', seg=5, rot=(0, 20, 0), r2=0.025)


@builder('iron_key')
def iron_key(k, p):
    """Context prop: a large iron key lying flat."""
    k.cyl('bow', 0.035, 0.012, (0, 0, 0.006), 'iron', seg=10)
    k.box('shank', (0.14, 0.016, 0.012), (0.1, 0, 0.006), 'iron')
    k.box('bit', (0.025, 0.035, 0.012), (0.16, 0.022, 0.006), 'iron')

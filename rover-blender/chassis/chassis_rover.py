"""The Chronos rover students build in the Pre-University Program, from code.

The lab's printed chassis (chassis_rover_final.3mf, black PLA whose first two layers'
walls are red) used the way it mounts: flipped, so the brackets hang down and the face
printed on the bed is the deck. On it go the parts its holes and cutouts were designed
for: four TT gear motors in the brackets, an L298N driver on the four-hole square, an
SG90 servo in the front cutout panning an HC-SR04, a printed 3x18650 battery box on the
rear deck with an ESP32 on its lid, and the leads between them (motor leads up through
the slots beside the driver). The wheels, the ESP32 board and the HC-SR04 come from the
earlier model (../chronos_rover.blend); the wordmark is src/assets/brand's.

The chassis file is the lab's print file and is not kept in this public repo. The
builder reads it from $CHRONOS_CHASSIS_3MF, by default ~/chronos/prints/rover/parts/chassis/v1/.

    import chassis_rover
    root = chassis_rover.build()   # an empty named "Chassis rover" holding everything

Units are metres. The rover's front is -X, +Z is up, its wheels stand on z = 0, and
its deck top is 53.3 mm up. Cycles: render it on CUDA, not OptiX. Its bevel shaders
make OptiX compile a kernel at render time, which needs more than 3 GB of memory.
"""
import math
import os
import re

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
CHASSIS_3MF = os.environ.get("CHRONOS_CHASSIS_3MF",
                             os.path.expanduser("~/chronos/prints/rover/parts/chassis/v1/chassis_rover_final.3mf"))
OLD_ROVER = os.path.join(REPO, "rover-blender", "chronos_rover.blend")
WORDMARK_SVG = os.path.join(REPO, "src", "assets", "brand", "chronos-wordmark-white.svg")
MM = 0.001

# ---------------------------------------------------------------- chassis numbers (mm)
SHAFT_X_FRONT, SHAFT_X_REAR, SHAFT_Z = -58.0, 58.0, 17.3
BRACKET_IN_Y = 48.0          # inner face of the motor brackets
PLATE_TOP = 3.0              # CAD: plate 0..3, brackets rise to 30 (as printed)
DECK = 0.0                   # in use the plate is flipped: the bed face is the deck top
L298_C = (-37.08, 0.0)       # centre of the 36.55 mm hole square
SERVO_C = (-85.87, 0.0)      # front cutout 12.3 x 23.2
WHEEL_R = 36.0               # the wheel model is 72 mm across
WHEEL_W = 24.0
WHEEL_Y = 50.0 + 2.5 + WHEEL_W / 2   # bracket outer face + shaft gap
LIFT = WHEEL_R + SHAFT_Z      # deck top above the ground (axles hang 17.3 mm below it)



def build(name="Chassis rover", chassis_3mf=None, old_rover=OLD_ROVER, wordmark_svg=WORDMARK_SVG,
          reset_scene=False):
    """Build the rover into the current scene and return its root empty."""
    chassis_3mf = chassis_3mf or CHASSIS_3MF
    if not os.path.isfile(chassis_3mf):
        raise FileNotFoundError(f"The chassis print file isn't at {chassis_3mf}: set CHRONOS_CHASSIS_3MF")
    # ---------------------------------------------------------------- scene reset
    if reset_scene:
        bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    ROOT = bpy.data.objects.new(name, None)
    scene.collection.objects.link(ROOT)


    def link(o, parent=ROOT):
        if o.name not in scene.collection.objects:
            scene.collection.objects.link(o)
        if parent is not None and o.parent is None:
            o.parent = parent
        return o


    # ---------------------------------------------------------------- materials
    def mat(name, color, rough=0.5, metal=0.0, **kw):
        m = bpy.data.materials.get(name)
        if m:
            return m
        m = bpy.data.materials.new(name)
        try:
            m.use_nodes = True
        except Exception:
            pass
        b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        if isinstance(color, str):
            color = hexrgb(color)
        b.inputs["Base Color"].default_value = (*color, 1)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        for k, v in kw.items():
            inp = {"coat": "Coat Weight", "coat_rough": "Coat Roughness", "trans": "Transmission Weight",
                   "spec": "Specular IOR Level", "aniso": "Anisotropic", "emit": "Emission Strength",
                   "emit_col": "Emission Color", "ior": "IOR", "sss": "Subsurface Weight",
                   "sheen": "Sheen Weight", "alpha": "Alpha"}[k]
            b.inputs[inp].default_value = (*v, 1) if k == "emit_col" else v
        m.diffuse_color = (*color, 1)
        return m


    def hexrgb(h):
        h = h.lstrip("#")
        c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


    def add_bevel_normal(m, radius=0.25 * MM, bump=None):
        """Cycles bevel shader so CAD edges catch light like real moulded/printed edges."""
        nt = m.node_tree
        if any(n.type == "BEVEL" for n in nt.nodes):
            return
        b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        bev = nt.nodes.new("ShaderNodeBevel")
        bev.inputs["Radius"].default_value = radius
        bev.samples = 8
        if bump is not None:
            nt.links.new(bev.outputs["Normal"], bump.inputs["Normal"])
            nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
        else:
            nt.links.new(bev.outputs["Normal"], b.inputs["Normal"])


    def pla_material(name, color, red_stripe=False):
        """Matte FDM PLA: 0.2 mm layer lines on walls, 45 degree skin lines on top faces."""
        if name in bpy.data.materials:
            return bpy.data.materials[name]
        m = mat(name, color, rough=0.48, spec=0.45)
        nt = m.node_tree
        b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        tc = nt.nodes.new("ShaderNodeTexCoord")
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        # layer lines (period 0.2 mm along object Z)
        walls = nt.nodes.new("ShaderNodeTexWave")
        walls.wave_type = "BANDS"; walls.bands_direction = "Z"; walls.wave_profile = "SIN"
        walls.inputs["Scale"].default_value = 0.314 / 0.0002
        walls.inputs["Distortion"].default_value = 0.0
        nt.links.new(tc.outputs["Object"], walls.inputs["Vector"])
        skin = nt.nodes.new("ShaderNodeTexWave")
        skin.wave_type = "BANDS"; skin.bands_direction = "DIAGONAL"; skin.wave_profile = "SIN"
        skin.inputs["Scale"].default_value = 0.314 / 0.00045
        nt.links.new(tc.outputs["Object"], skin.inputs["Vector"])
        # which pattern: by how flat the face is (object normal)
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        vt = nt.nodes.new("ShaderNodeVectorTransform")
        vt.vector_type = "NORMAL"; vt.convert_from = "WORLD"; vt.convert_to = "OBJECT"
        nt.links.new(geo.outputs["Normal"], vt.inputs["Vector"])
        nt.links.new(vt.outputs["Vector"], sep.inputs["Vector"])
        absz = nt.nodes.new("ShaderNodeMath"); absz.operation = "ABSOLUTE"
        nt.links.new(sep.outputs["Z"], absz.inputs[0])
        flat = nt.nodes.new("ShaderNodeMath"); flat.operation = "GREATER_THAN"; flat.inputs[1].default_value = 0.7
        nt.links.new(absz.outputs[0], flat.inputs[0])
        mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "FLOAT"
        nt.links.new(flat.outputs[0], mix.inputs["Factor"])
        nt.links.new(walls.outputs["Fac"], mix.inputs["A"])
        nt.links.new(skin.outputs["Fac"], mix.inputs["B"])
        # the face printed on the textured PEI plate: fine matte grain
        pei = nt.nodes.new("ShaderNodeTexNoise")
        pei.inputs["Scale"].default_value = 5200.0; pei.inputs["Detail"].default_value = 3.0
        nt.links.new(tc.outputs["Object"], pei.inputs["Vector"])
        bed = nt.nodes.new("ShaderNodeMath"); bed.operation = "LESS_THAN"; bed.inputs[1].default_value = -0.7
        nt.links.new(sep.outputs["Z"], bed.inputs[0])
        mix2 = nt.nodes.new("ShaderNodeMix"); mix2.data_type = "FLOAT"
        nt.links.new(bed.outputs[0], mix2.inputs["Factor"])
        nt.links.new(mix.outputs["Result"], mix2.inputs["A"])
        nt.links.new(pei.outputs["Fac"], mix2.inputs["B"])
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.22
        bump.inputs["Distance"].default_value = 0.00004
        nt.links.new(mix2.outputs["Result"], bump.inputs["Height"])
        add_bevel_normal(m, 0.3 * MM, bump)
        # slight sheen variation between layers (real prints shimmer a little)
        rmix = nt.nodes.new("ShaderNodeMapRange")
        rmix.inputs["To Min"].default_value = 0.42; rmix.inputs["To Max"].default_value = 0.55
        nt.links.new(mix.outputs["Result"], rmix.inputs["Value"])
        rbed = nt.nodes.new("ShaderNodeMix"); rbed.data_type = "FLOAT"
        rbed.inputs["B"].default_value = 0.66
        nt.links.new(bed.outputs[0], rbed.inputs["Factor"])
        nt.links.new(rmix.outputs["Result"], rbed.inputs["A"])
        nt.links.new(rbed.outputs["Result"], b.inputs["Roughness"])
        if red_stripe:  # first two layers' walls were printed in red filament
            zlow = nt.nodes.new("ShaderNodeMath"); zlow.operation = "LESS_THAN"; zlow.inputs[1].default_value = 0.0004
            sepo = nt.nodes.new("ShaderNodeSeparateXYZ")
            nt.links.new(tc.outputs["Object"], sepo.inputs["Vector"])
            nt.links.new(sepo.outputs["Z"], zlow.inputs[0])
            notflat = nt.nodes.new("ShaderNodeMath"); notflat.operation = "SUBTRACT"; notflat.inputs[0].default_value = 1
            nt.links.new(flat.outputs[0], notflat.inputs[1])
            f = nt.nodes.new("ShaderNodeMath"); f.operation = "MULTIPLY"
            nt.links.new(zlow.outputs[0], f.inputs[0]); nt.links.new(notflat.outputs[0], f.inputs[1])
            cm = nt.nodes.new("ShaderNodeMix"); cm.data_type = "RGBA"
            base = hexrgb(color) if isinstance(color, str) else color
            sock = {s.identifier: s for s in cm.inputs}
            sock["A_Color"].default_value = (*base, 1)
            sock["B_Color"].default_value = (*hexrgb("#c0262b"), 1)
            nt.links.new(f.outputs[0], sock["Factor_Float"])
            out = {s.identifier: s for s in cm.outputs}["Result_Color"]
            nt.links.new(out, b.inputs["Base Color"])
        return m


    M = {}
    M["pla_black"] = pla_material("PLA black", (0.016, 0.016, 0.018), red_stripe=True)
    M["pla_black_plain"] = pla_material("PLA black (parts)", (0.018, 0.018, 0.02))
    M["pla_red"] = pla_material("PLA red", hexrgb("#a8282b"))
    M["pla_red_first"] = pla_material("PLA red (first layers)", hexrgb("#b3201f"))
    M["gear_black"] = mat("Gearbox black ABS", (0.02, 0.02, 0.022), rough=0.33, spec=0.5)
    add_bevel_normal(M["gear_black"], 0.5 * MM)
    M["steel"] = mat("Motor can steel", (0.75, 0.75, 0.74), rough=0.22, metal=1.0, aniso=0.6)
    M["steel_dark"] = mat("Screw black oxide", (0.05, 0.05, 0.055), rough=0.32, metal=1.0)
    add_bevel_normal(M["steel_dark"], 0.15 * MM)
    M["zinc"] = mat("Zinc plated", (0.8, 0.8, 0.82), rough=0.28, metal=1.0)
    M["brass"] = mat("Brass", (0.85, 0.62, 0.32), rough=0.25, metal=1.0)
    M["copper"] = mat("Copper", (0.95, 0.5, 0.33), rough=0.3, metal=1.0)
    M["gold"] = mat("Gold pins", (1.0, 0.78, 0.38), rough=0.2, metal=1.0)
    M["shaft"] = mat("Shaft nylon", (0.85, 0.84, 0.8), rough=0.4)
    M["pcb_red"] = mat("L298N red mask", hexrgb("#8f1d1f"), rough=0.22, coat=0.6, coat_rough=0.1)
    add_bevel_normal(M["pcb_red"], 0.2 * MM)
    M["pcb_black"] = mat("Black mask", (0.012, 0.014, 0.016), rough=0.25, coat=0.6, coat_rough=0.12)
    M["heatsink"] = mat("Black anodised aluminium", (0.018, 0.018, 0.02), rough=0.38, metal=0.9)
    add_bevel_normal(M["heatsink"], 0.25 * MM)
    M["epoxy"] = mat("IC epoxy", (0.025, 0.025, 0.027), rough=0.55)
    M["term_blue"] = mat("Terminal block blue", hexrgb("#2f7fb6"), rough=0.38, spec=0.5)
    add_bevel_normal(M["term_blue"], 0.3 * MM)
    M["header_black"] = mat("Header nylon", (0.02, 0.02, 0.02), rough=0.45)
    M["jumper_yellow"] = mat("Jumper cap", hexrgb("#e5b62e"), rough=0.4)
    M["cap_sleeve"] = mat("Capacitor sleeve", hexrgb("#1d3d66"), rough=0.3, coat=0.4)
    M["cap_top"] = mat("Capacitor top", (0.75, 0.75, 0.76), rough=0.3, metal=1.0)
    M["silk"] = mat("Silkscreen", (0.85, 0.85, 0.82), rough=0.5)
    M["led_red"] = mat("LED red", (1, 0.1, 0.08), rough=0.2, emit=3.0, emit_col=(1, 0.08, 0.05))
    M["led_blue"] = mat("LED blue", (0.2, 0.5, 1), rough=0.2, emit=4.0, emit_col=(0.15, 0.45, 1.0))
    M["servo_blue"] = mat("SG90 blue", hexrgb("#2b6fd6"), rough=0.18, trans=0.35, ior=1.49, spec=0.6)
    add_bevel_normal(M["servo_blue"], 0.3 * MM)
    M["horn_white"] = mat("Servo horn", (0.86, 0.86, 0.84), rough=0.35)
    M["rubber"] = mat("Foam tape", (0.03, 0.03, 0.03), rough=0.9)
    W_INS = {c: mat(f"Wire {c}", hexrgb(h), rough=0.32, spec=0.5, coat=0.3)
             for c, h in {"red": "#c8202a", "black": "#141414", "yellow": "#e8b819", "orange": "#ec7a1c",
                          "brown": "#5a3418", "blue": "#2a6bd1", "green": "#2f9d48", "white": "#e9e9e6",
                          "purple": "#7c4bc4", "grey": "#8a8d90"}.items()}


    # ---------------------------------------------------------------- mesh helpers
    def box(name, size, loc, m, bevel=0.0, seg=2, parent=ROOT, rot=(0, 0, 0)):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])) * MM
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(name, me)
        o.location = Vector(loc) * MM
        o.rotation_euler = rot
        o.data.materials.append(m)
        link(o, parent)
        if bevel > 0:
            md = o.modifiers.new("bevel", "BEVEL"); md.width = bevel * MM; md.segments = seg
            md.limit_method = "ANGLE"; md.harden_normals = False
            o.data.shade_smooth() if seg > 1 else None
            if seg > 1:
                try:
                    o.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True
                except Exception:
                    pass
        return o


    def cyl(name, r, h, loc, m, axis="Z", verts=48, parent=ROOT, bevel=0.0, r2=None):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r * MM, radius2=(r2 if r2 is not None else r) * MM,
                              depth=h * MM)
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(name, me)
        o.location = Vector(loc) * MM
        o.rotation_euler = {"Z": (0, 0, 0), "X": (0, math.pi / 2, 0), "Y": (math.pi / 2, 0, 0)}[axis]
        o.data.materials.append(m)
        for p in o.data.polygons:
            p.use_smooth = len(p.vertices) == 4
        link(o, parent)
        if bevel > 0:
            md = o.modifiers.new("bevel", "BEVEL"); md.width = bevel * MM; md.segments = 2; md.limit_method = "ANGLE"
        return o


    def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=ROOT):
        e = bpy.data.objects.new(name, None)
        e.location = Vector(loc) * MM; e.rotation_euler = rot
        link(e, parent)
        return e


    def wire(name, pts_mm, m, r=0.7, parent=ROOT, res=12):
        cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"
        cu.bevel_depth = r * MM; cu.bevel_resolution = 4; cu.use_fill_caps = True
        sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts_mm) - 1)
        for bp, p in zip(sp.bezier_points, pts_mm):
            bp.co = Vector(p) * MM; bp.handle_left_type = bp.handle_right_type = "AUTO"
        cu.resolution_u = res
        o = bpy.data.objects.new(name, cu); o.data.materials.append(m)
        link(o, parent)
        return o


    # ---------------------------------------------------------------- the printed chassis
    def import_3mf(path, name, m):
        import zipfile
        with zipfile.ZipFile(path) as z:
            xml = z.read("3D/3dmodel.model").decode()
        v = np.array(re.findall(r'<vertex x="([-\d.e]+)" y="([-\d.e]+)" z="([-\d.e]+)"', xml), dtype=np.float32) * MM
        t = np.array(re.findall(r'<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"', xml), dtype=np.int32)
        me = bpy.data.meshes.new(name)
        me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel())
        me.loops.add(t.size); me.loops.foreach_set("vertex_index", t.ravel())
        me.polygons.add(len(t)); me.polygons.foreach_set("loop_start", np.arange(0, t.size, 3, dtype=np.int32))
        me.update(calc_edges=True)
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00001)
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(0.5), verts=bm.verts, edges=bm.edges,
                                 delimit={"NORMAL"})
        # first two layers' walls were red: a 0.85 mm red border round every edge of the bed face
        bedfaces = [f for f in bm.faces if f.normal.z < -0.99 and abs(f.calc_center_median().z) < 1e-5]
        res = bmesh.ops.inset_region(bm, faces=bedfaces, thickness=0.85 * MM, depth=0.0,
                                     use_even_offset=True, use_boundary=True)
        for f in res["faces"]:
            f.material_index = 1
        bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(name, me); o.data.materials.append(m); o.data.materials.append(M["pla_red_first"])
        link(o, CH)
        # smooth curved walls (holes, rounded corners), keep flats crisp
        me.shade_smooth()
        bm = bmesh.new(); bm.from_mesh(me)
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle() > math.radians(35):
                e.smooth = False
        bm.to_mesh(me); bm.free()
        return o


    CH = empty("Chassis frame (CAD, flipped)", rot=(math.pi, 0, 0))   # CAD +Z now points down
    import_3mf(chassis_3mf, "Chassis (printed PLA)", M["pla_black"])

    # ---------------------------------------------------------------- TT gear motors
    def tt_motor(tag, shaft_x, side):
        """Local frame: shaft axis through the origin on the gearbox face that sits against the
        bracket, +Y out through the bracket, body runs along -X."""
        e = empty(f"Motor_{tag}", parent=CH)
        sy = 1 if side > 0 else -1
        front = shaft_x < 0
        # orientation: local -X must point to the rover centre, local +Y outward
        lx = Vector((1 if not front else -1, 0, 0)); ly = Vector((0, sy, 0)); lz = lx.cross(ly)
        e.matrix_basis = Matrix.Translation(Vector((shaft_x, sy * BRACKET_IN_Y, SHAFT_Z)) * MM) @ \
            Matrix((lx.to_4d(), ly.to_4d(), lz.to_4d(), (0, 0, 0, 1))).transposed()
        # two gearbox shells with a seam
        box(f"{tag}_gearbox_a", (37, 9.2, 22.5), (-7.25, -4.6, 0), M["gear_black"], bevel=1.0, parent=e)
        box(f"{tag}_gearbox_b", (37, 9.2, 22.5), (-7.25, -14.2, 0), M["gear_black"], bevel=1.0, parent=e)
        # bosses round the shaft and the locating peg
        cyl(f"{tag}_boss", 3.6, 1.6, (0, 0.6, 0), M["gear_black"], axis="Y", parent=e)
        cyl(f"{tag}_peg", 2.3, 2.0, (-11.0, 0.8, 0), M["gear_black"], axis="Y", parent=e)
        # double-D shaft both sides
        cyl(f"{tag}_shaft", 2.7, 33.0, (0, -4.5, 0), M["shaft"], axis="Y", parent=e, verts=24)
        # motor can, flattened sides
        can = cyl(f"{tag}_can", 10.0, 25.0, (-38.25, -9.4, 0), M["steel"], axis="X", parent=e, verts=64)
        sx = can.data
        bm = bmesh.new(); bm.from_mesh(sx)
        for v in bm.verts:
            if abs(v.co.y) > 7.5 * MM:
                v.co.y = math.copysign(7.5 * MM, v.co.y)
        bm.to_mesh(sx); bm.free()
        cap = cyl(f"{tag}_endcap", 9.4, 2.6, (-52.05, -9.4, 0), M["gear_black"], axis="X", parent=e, verts=48)
        bm = bmesh.new(); bm.from_mesh(cap.data)
        for v in bm.verts:
            if abs(v.co.y) > 7.0 * MM:
                v.co.y = math.copysign(7.0 * MM, v.co.y)
        bm.to_mesh(cap.data); bm.free()
        cyl(f"{tag}_bearing", 2.6, 1.4, (-54.0, -9.4, 0), M["zinc"], axis="X", parent=e, verts=24)
        for i, zz in enumerate((5.2, -5.2)):
            box(f"{tag}_tab{i}", (3.0, 2.6, 0.4), (-54.6, -9.4, zz), M["brass"], parent=e)
        # M3 screws through bracket + gearbox, nuts on the inside face
        for i, zz in enumerate((8.65, -8.65)):
            cyl(f"{tag}_screwhead{i}", 2.8, 1.65, (-20.5, 2.0 + 0.83, zz), M["steel_dark"], axis="Y", parent=e, bevel=0.4)
            cyl(f"{tag}_nut{i}", 3.15, 2.4, (-20.5, -18.8 - 1.2, zz), M["zinc"], axis="Y", parent=e, verts=6)
        return e


    for tag, x, side in (("FR", SHAFT_X_FRONT, 1), ("FL", SHAFT_X_FRONT, -1), ("RR", SHAFT_X_REAR, 1), ("RL", SHAFT_X_REAR, -1)):
        tt_motor(tag, x, side)


    # ---------------------------------------------------------------- parts from the lab's earlier rover model
    def load_old(prefixes):
        """Append objects by name; returns {name in the file: object here} (names may get a suffix)."""
        with bpy.data.libraries.load(old_rover, link=False) as (src, dst):
            names = [n for n in src.objects if n.startswith(prefixes)]
            dst.objects = list(names)
        found = {n: o for n, o in zip(names, dst.objects) if o}
        for o in found.values():
            scene.collection.objects.link(o)
        return found


    old = load_old(("Wheel_FR", "Ultrasonic_", "UltrasonicSensor", "ESP32"))
    wheel_src = old["Wheel_FR__Assembly"]
    us_src = old["UltrasonicSensor__Assembly"]
    esp_src = old["ESP32_Controller__Assembly"]


    def clone_tree(root, newname):
        mp = {}
        for o in [root] + list(root.children_recursive):
            c = o.copy()
            if o.data is not None:
                c.data = o.data  # share mesh
            scene.collection.objects.link(c)
            mp[o] = c
        for o, c in mp.items():
            if o.parent in mp:
                c.parent = mp[o.parent]
                c.matrix_parent_inverse = o.matrix_parent_inverse.copy()
        mp[root].name = newname
        mp[root].parent = None
        return mp[root]


    # tyre rubber: a touch less sheen so the shoulders don't read as grey plastic
    tm = next((m for o in wheel_src.children_recursive if o.type == "MESH" for m in o.data.materials
               if m and m.name.startswith("Matte tire rubber")), None)
    if tm and not tm.get("chronos_tuned"):
        tm["chronos_tuned"] = 1
        tb = next(n for n in tm.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        tb.inputs["Base Color"].default_value = (0.011, 0.011, 0.012, 1)
        tb.inputs["Roughness"].default_value = 0.72
        tb.inputs["Specular IOR Level"].default_value = 0.22
        tn = tm.node_tree.nodes.new("ShaderNodeTexNoise"); tn.inputs["Scale"].default_value = 2500.0
        tbm = tm.node_tree.nodes.new("ShaderNodeBump"); tbm.inputs["Strength"].default_value = 0.15
        tbm.inputs["Distance"].default_value = 0.00005
        tm.node_tree.links.new(tn.outputs["Fac"], tbm.inputs["Height"])
        tm.node_tree.links.new(tbm.outputs["Normal"], tb.inputs["Normal"])
    # wheel rims in Lab red anodising, hub cap dark
    M["anod_red"] = mat("Anodised Lab red", hexrgb("#9c3231"), rough=0.3, metal=1.0, aniso=0.3)
    for o in wheel_src.children_recursive:
        if o.type == "MESH" and ("Rim" in o.name or "Spoke" in o.name):
            o.data.materials.clear(); o.data.materials.append(M["anod_red"])
        if o.type == "MESH" and ("HubCap" in o.name or "AxleHub" in o.name):
            o.data.materials.clear(); o.data.materials.append(M["steel_dark"])

    for tag, x, sy in (("FR", SHAFT_X_FRONT, 1), ("FL", SHAFT_X_FRONT, -1), ("RR", SHAFT_X_REAR, 1), ("RL", SHAFT_X_REAR, -1)):
        w = clone_tree(wheel_src, f"Wheel_{tag}__Assembly")   # the exhibit turns Wheel_*__Assembly
        # source wheel's outer face is +X; turn it so the outer face points to sy * Y
        w.parent = CH
        w.matrix_parent_inverse = Matrix()
        w.matrix_basis = Matrix.Translation(Vector((x, sy * WHEEL_Y, SHAFT_Z)) * MM) @ Matrix.Rotation(sy * math.pi / 2, 4, "Z")
    for o in [wheel_src] + list(wheel_src.children_recursive):
        bpy.data.objects.remove(o, do_unlink=True)


    # ---------------------------------------------------------------- L298N dual H-bridge on 6 mm standoffs
    def l298n():
        e = empty("L298N", (L298_C[0], L298_C[1], DECK + 6.0))
        box("L298N_pcb", (43, 43, 1.6), (0, 0, 0.8), M["pcb_red"], bevel=1.5, seg=4, parent=e)
        for sx in (-1, 1):
            for sy in (-1, 1):
                cyl(f"L298N_standoff_{sx}{sy}", 2.75, 6.0, (sx * 18.27, sy * 18.27, -3.0), M["brass"], parent=e, verts=6)
                cyl(f"L298N_screw_{sx}{sy}", 2.7, 1.6, (sx * 18.27, sy * 18.27, 2.4), M["steel_dark"], parent=e, bevel=0.35)
        # heatsink at the front edge, fins facing forward
        hs_x = -14.5
        box("L298N_hs_base", (3.0, 23, 25), (hs_x, 0, 1.6 + 12.5), M["heatsink"], bevel=0.3, parent=e)
        for i in range(9):
            y = -11 + i * 2.75
            box(f"L298N_fin{i}", (6.5, 1.0, 25), (hs_x - 4.6, y, 1.6 + 12.5), M["heatsink"], bevel=0.2, parent=e)
        box("L298N_ic", (4.5, 20, 10), (hs_x + 3.75, 0, 1.6 + 9.0), M["epoxy"], bevel=0.3, parent=e)
        for i in range(15):
            box(f"L298N_leg{i}", (0.6, 0.5, 4.5), (hs_x + 3.5 + (i % 2) * 1.2, -8.9 + i * 1.27, 1.6 + 2.2), M["zinc"], parent=e)
        # screw terminals: motor A / motor B on the sides, power at the back
        def term(name, n, loc, rot_z, cols=None):
            t = empty(name, loc, (0, 0, rot_z), parent=e)
            box(name + "_body", (5.0 * n, 7.6, 10), (0, 0, 5.0), M["term_blue"], bevel=0.4, parent=t)
            for k in range(n):
                xk = (k - (n - 1) / 2) * 5.0
                cyl(name + f"_screw{k}", 1.6, 0.8, (xk, -1.2, 10.2), M["zinc"], parent=t, verts=24)
                box(name + f"_slot{k}", (2.6, 0.45, 0.5), (xk, -1.2, 10.55), M["steel_dark"], parent=t)
                box(name + f"_hole{k}", (3.2, 0.2, 3.4), (xk, 3.85, 3.8), M["steel_dark"], parent=t)
            return t
        term("L298N_outA", 2, (2.0, 18.2, 1.6), 0.0)          # +Y side, opening faces +Y
        term("L298N_outB", 2, (2.0, -18.2, 1.6), math.pi)      # -Y side, opening faces -Y
        term("L298N_pwr", 3, (17.4, 9.0, 1.6), -math.pi / 2)    # rear edge, opening faces +X
        # logic header (ENA IN1 IN2 IN3 IN4 ENB) at the rear edge
        box("L298N_hdr", (2.5, 15.2, 2.5), (19.0, -10.0, 1.6 + 1.25), M["header_black"], parent=e)
        for k in range(6):
            box(f"L298N_pin{k}", (0.64, 0.64, 8.5), (19.0, -16.35 + k * 2.54, 1.6 + 3.5), M["gold"], parent=e)
        for k, (xx, yy) in enumerate(((13.0, -19.5), (11.5, -0.5))):
            box(f"L298N_jmp{k}", (2.5, 5.0, 6.0), (xx, yy, 1.6 + 3.0), M["jumper_yellow"] if k == 0 else M["header_black"], bevel=0.3, parent=e)
        # electrolytics, regulator, LED, diodes
        for k, (xx, yy) in enumerate(((2.0, 6.5), (2.0, -6.5))):
            cyl(f"L298N_cap{k}", 3.15, 11.0, (xx, yy, 1.6 + 5.5), M["cap_sleeve"], parent=e, verts=32)
            cyl(f"L298N_captop{k}", 2.9, 0.3, (xx, yy, 1.6 + 11.1), M["cap_top"], parent=e, verts=32)
        box("L298N_78m05", (6.5, 6.0, 2.3), (6.5, 0.0, 1.6 + 1.15), M["epoxy"], parent=e)
        box("L298N_78m05_tab", (5.2, 4.0, 0.5), (9.4, 0.0, 1.6 + 0.25), M["zinc"], parent=e)
        for k in range(4):
            box(f"L298N_diode{k}", (4.0, 2.4, 1.9), (-6.0 + k * 0.0, -12 + k * 8.0, 1.6 + 0.95), M["epoxy"], parent=e)
        box("L298N_led", (1.6, 0.8, 0.6), (9.0, 17.0, 1.6 + 0.3), M["led_red"], parent=e)
        box("L298N_silk1", (14, 0.3, 0.02), (-6, 15.5, 1.61), M["silk"], parent=e)
        box("L298N_silk2", (14, 0.3, 0.02), (-6, -15.5, 1.61), M["silk"], parent=e)
        return e


    l298n()


    # ---------------------------------------------------------------- SG90 servo in the front cutout + sensor on it
    def servo_and_sensor():
        e = empty("Servo", (SERVO_C[0], SERVO_C[1], DECK))
        box("SG90_body", (12.2, 22.8, 22.7), (0, 0, -15.9 + 11.35), M["servo_blue"], bevel=0.6, parent=e)
        box("SG90_tabs", (12.2, 32.2, 2.5), (0, 0, 1.25), M["servo_blue"], bevel=0.4, parent=e)
        for sy in (-1, 1):
            cyl(f"SG90_tabscrew{sy}", 1.9, 1.1, (0, sy * 13.75, 3.05), M["steel_dark"], parent=e, verts=24, bevel=0.3)
        cyl("SG90_gearhood", 5.9, 4.0, (0, 5.3, 6.8 + 2.0), M["servo_blue"], parent=e, verts=48)
        cyl("SG90_gearhood2", 3.0, 2.0, (0, -0.8, 6.8 + 1.0), M["servo_blue"], parent=e, verts=32)
        cyl("SG90_spline", 2.4, 3.0, (0, 5.3, 12.3), M["horn_white"], parent=e, verts=24)
        cyl("SG90_horn", 3.8, 2.0, (0, 5.3, 14.8), M["horn_white"], parent=e, verts=32)
        box("SG90_horn_arm", (5.0, 14.0, 1.6), (0, 5.3, 14.6), M["horn_white"], bevel=0.8, seg=3, parent=e)
        # printed sensor bracket (red PLA): plate on the horn and an upright behind the sensor board
        box("Sensor_bracket_base", (14, 26, 3.0), (-1.0, 2.0, 17.3), M["pla_red"], bevel=0.8, seg=3, parent=e)
        box("Sensor_bracket_upright", (3.0, 48, 24), (-6.5, 0.0, 17.3 + 10.5), M["pla_red"], bevel=0.8, seg=3, parent=e)
        box("Sensor_bracket_gusset", (6, 3, 7), (-3.5, 9.0, 21.5), M["pla_red"], bevel=0.5, parent=e)
        box("Sensor_bracket_gusset2", (6, 3, 7), (-3.5, -5.0, 21.5), M["pla_red"], bevel=0.5, parent=e)
        cyl("Sensor_bracket_screw", 2.0, 1.2, (-1.0, 5.3, 19.4), M["steel_dark"], parent=e, verts=24, bevel=0.3)
        # the HC-SR04 from the earlier model: its cans face -Y, rotate so they face -X (forward)
        us = clone_tree(us_src, "HC-SR04")
        us.parent = e
        us.matrix_parent_inverse = Matrix()
        us.matrix_basis = Matrix.Translation(Vector((-8.0 - 8.2, 0.0, 17.3 + 12.5)) * MM) @ Matrix.Rotation(-math.pi / 2, 4, "Z")
        for o in [us_src] + list(us_src.children_recursive):
            bpy.data.objects.remove(o, do_unlink=True)
        return e


    servo_and_sensor()

    # ---------------------------------------------------------------- battery box (3 x 18650, printed) on the rear deck
    BAT = dict(x=42.5, z0=DECK, L=61.0, W=75.3, H=19.3)
    bx = empty("Battery", (BAT["x"], 0, BAT["z0"]))
    box("Battery_box", (BAT["L"], BAT["W"], BAT["H"] - 2.2), (0, 0, (BAT["H"] - 2.2) / 2), M["pla_black_plain"], bevel=1.6, seg=3, parent=bx)
    box("Battery_lid", (BAT["L"] - 0.4, BAT["W"] - 0.4, 2.0), (0, 0, BAT["H"] - 1.0), M["pla_black_plain"], bevel=1.4, seg=3, parent=bx)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(f"Battery_lidscrew{sx}{sy}", 2.6, 0.9, (sx * 26.5, sy * 33.6, BAT["H"] + 0.45), M["steel_dark"], parent=bx, bevel=0.3)
    # rocker switch on the rear face
    box("Battery_switch_bezel", (2.0, 15.0, 10.0), (BAT["L"] / 2 + 1.0, -18.0, 9.0), M["header_black"], bevel=0.6, seg=3, parent=bx)
    box("Battery_switch_rocker", (2.2, 12.0, 7.0), (BAT["L"] / 2 + 2.0, -18.0, 9.0), M["pla_red"], bevel=0.8, seg=3, parent=bx,
        rot=(math.radians(8), 0, 0))
    # a red line round the lid, echoing the chassis' red first layers
    box("Battery_inlay", (BAT["L"] - 0.2, BAT["W"] - 0.2, 0.5), (0, 0, BAT["H"] - 2.35), M["pla_red_first"], bevel=0.3, parent=bx)

    # Chronos wordmark embossed 0.3 mm on the box's left side (the side the hero camera sees), red PLA


    def svg_polys(path):
        t = open(path).read()
        vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', t).group(1).split()]
        d = re.search(r' d="([^"]+)"', t).group(1)
        polys = []
        for sub in re.findall(r"M[^MZ]+Z?", d):
            pts = [(float(x), float(y)) for x, y in re.findall(r"([-\d.]+)[ ,]([-\d.]+)", sub)]
            polys.append(pts)
        return vb, polys


    def wordmark(name, width_mm, centre, parent, depth=0.3):
        vb, polys = svg_polys(wordmark_svg)
        sc = width_mm / vb[2]
        cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"
        cu.extrude = depth / 2 * MM
        for pts in polys:
            sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
            for p_, (u, v) in zip(sp.points, pts):
                p_.co = ((u - vb[2] / 2) * sc * MM, -(v - vb[3] / 2) * sc * MM, 0, 1)
        o = bpy.data.objects.new(name, cu); o.data.materials.append(M["pla_red_first"])
        link(o, parent)
        # curve XY plane -> the box's -Y face: x stays x, curve y -> z, normal -> -Y
        o.matrix_basis = Matrix.Translation(Vector(centre) * MM) @ Matrix.Rotation(math.pi / 2, 4, "X")
        return o


    wordmark("Battery_wordmark", 40.0, (0.0, -BAT["W"] / 2 - 0.15, 8.6), bx)

    # ---------------------------------------------------------------- ESP32 controller on the lid
    esp = clone_tree(esp_src, "ESP32")
    esp.parent = bx
    esp.matrix_parent_inverse = Matrix()
    esp.matrix_basis = Matrix.Translation(Vector((2.0, 0.0, BAT["H"] + 6.5)) * MM)
    for o in [esp_src] + list(esp_src.children_recursive):
        bpy.data.objects.remove(o, do_unlink=True)
    for o in esp.children_recursive:
        if o.type == "MESH" and o.name.startswith("ESP32_Controller_PCB") and "Standoff" not in o.name and "Screw" not in o.name:
            o.data.materials.clear(); o.data.materials.append(M["pcb_black"])
        if o.type == "MESH" and "Standoff" in o.name:
            o.data.materials.clear(); o.data.materials.append(M["brass"])
    bpy.context.view_layer.update()


    def bbox_mm(o):
        cs = [o.matrix_world @ Vector(c) for c in o.bound_box]
        return ([min(c[i] for c in cs) / MM for i in range(3)], [max(c[i] for c in cs) / MM for i in range(3)])


    pcb_mn, pcb_mx = bbox_mm(next(o for o in esp.children_recursive if o.name.startswith("ESP32_Controller_PCB")
                                  and "Standoff" not in o.name and "Screw" not in o.name))
    rows = sorted((bbox_mm(o) for o in esp.children_recursive if o.name.startswith("ESP32_Header_") and "Pins" in o.name),
                  key=lambda b: b[0][0])
    (hmn, hmx) = rows[0]                       # the row facing the front of the rover
    ROW_X = (hmn[0] + hmx[0]) / 2
    ROW_YC = (hmn[1] + hmx[1]) / 2
    PINS_UP = hmx[2] > pcb_mx[2] + 1.0
    ROW_TOP = hmx[2] if PINS_UP else pcb_mx[2]


    def dupont(name, x, y, z_bottom, n=1, along="Y"):
        size = (2.5, 2.54 * n, 14.0) if along == "Y" else (2.54 * n, 2.5, 14.0)
        return box(name, size, (x, y, z_bottom + 7.0), M["header_black"], bevel=0.3)


    # ---------------------------------------------------------------- wiring (rover frame, mm, deck top = 0)
    TERM_Z = DECK + 6.0 + 1.6 + 3.8          # wire openings of the L298N screw terminals
    TX = L298_C[0] + 2.0                     # motor terminal blocks' centre x
    # motor leads: from each motor's solder tabs under the deck, up through the side slot, into the terminal
    for s in (1, -1):
        j = 0
        for label, tip_x, inward in (("F", -1.9, 1), ("R", 1.9, -1)):
            for k, c in enumerate(("red", "black")):
                zt = -SHAFT_Z + (5.2 if k == 0 else -5.2)
                ox = 2.5 if k == 0 else -2.5
                slot_x = -21.5 - j * 1.7; j += 1
                pts = [(tip_x, s * 38.6, zt), (tip_x + inward * 1.2, s * 35.5, zt + 1.0),
                       (inward * -0.6, s * 30.5, -9.5), (-10.0, s * 27.8, -6.8), (slot_x, s * 26.2, -3.8),
                       (slot_x, s * 26.0, 1.2), (TX + ox, s * 25.2, TERM_Z - 0.4), (TX + ox, s * 22.1, TERM_Z)]
                wire(f"MotorLead_{s}{label}_{c}", pts, W_INS[c], r=0.62)
    # battery -> L298N power terminal (V+ and GND)
    for k, c in enumerate(("red", "black")):
        yt = 14.0 - k * 5.0
        y = 10.0 - k * 3.2
        x0 = BAT["x"] - BAT["L"] / 2
        wire(f"Power_{c}", [(x0 - 0.2, y, 4.2), (x0 - 5.0, y, 1.6), (-4.0, yt, 1.6), (-11.5, yt, 6.5),
                             (-13.8, yt, TERM_Z), (-15.9, yt, TERM_Z)], W_INS[c], r=0.75)
    # ESP32 -> L298N logic header: six dupont jumpers in one tidy arc
    L_HDR_X = L298_C[0] + 19.0
    L_TOP = DECK + 6.0 + 1.6 + 2.5
    for k, c in enumerate(("purple", "blue", "green", "yellow", "orange", "white")):
        py = -16.35 + k * 2.54
        ey = ROW_YC - 2.0 + k * 2.54
        ez = ROW_TOP if PINS_UP else pcb_mx[2]
        dupont(f"Dupont_L298N_{k}", L_HDR_X, py, L_TOP)
        dupont(f"Dupont_ESP32_{k}", ROW_X, ey, ez - 6.0)
        pts = [(L_HDR_X, py, L_TOP + 14.0), (L_HDR_X + 0.5, py, L_TOP + 19.0),
               ((L_HDR_X + ROW_X) / 2 - 6.0, (py + ey) / 2, ez + 9.0),
               (ROW_X - 2.5, ey, ez + 11.0), (ROW_X, ey, ez + 8.0)]
        wire(f"Jumper_{c}", pts, W_INS[c], r=0.6)
    # servo lead: under the deck from the servo, up through the centre slot, to the ESP32
    for k, c in enumerate(("brown", "red", "orange")):
        yy = -19.0 + k * 1.05
        ey = ROW_YC - 2.0 - 4 * 2.54 + k * 2.54
        ez = ROW_TOP if PINS_UP else pcb_mx[2]
        sx0 = SERVO_C[0]
        pts = [(sx0 + 6.1, -1.0 + k * 1.05, -9.0), (sx0 + 14.0, -4.0 + k * 1.05, -8.5), (sx0 + 40.0, yy, -6.5),
               (-11.0, yy, -5.5), (-8.6, yy, -1.5), (-8.4, yy, 3.0), (6.0, (yy + ey) / 2, ez + 16.0),
               (ROW_X - 0.8, ey, ez + 11.0), (ROW_X, ey, ez + 8.0)]
        wire(f"Servo_lead_{c}", pts, W_INS[c], r=0.5)
    dupont("Dupont_servo", ROW_X, ROW_YC - 2.0 - 3 * 2.54, (ROW_TOP if PINS_UP else pcb_mx[2]) - 6.0, n=3)

    # ---------------------------------------------------------------- lift the rover onto its wheels
    ROOT.location = (0, 0, LIFT * MM)
    return ROOT


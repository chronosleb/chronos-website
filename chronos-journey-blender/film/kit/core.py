"""Shared building blocks for the film scenes (Blender 5.1, Cycles).

Everything here is plain bpy: meshes with real bevels, physically based
materials, Poly Haven assets, lights, the camera and the render settings.
Sizes are metres, Z is up, and meshes keep unit object scale so textures
mapped in object space come out at their real size.
"""

import math
import os

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

FILM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.path.dirname(os.path.dirname(FILM))
ASSETS = os.environ.get(
    "CHRONOS_FILM_ASSETS", os.path.join(REPO, ".cache", "film", "assets")
)
PH = os.path.join(ASSETS, "polyhaven")
# The site's own colours (src/styles/design.css), as linear RGB.
RED = (0.332, 0.032, 0.031)
NAVY = (0.0033, 0.0086, 0.0168)


def srgb(hex_or_rgb):
    """An sRGB colour ("#9c3231" or 0-255 triple) as linear RGB."""
    if isinstance(hex_or_rgb, str):
        h = hex_or_rgb.lstrip("#")
        hex_or_rgb = [int(h[i : i + 2], 16) for i in (0, 2, 4)]

    def lin(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return tuple(lin(c) for c in hex_or_rgb)


def kelvin(k):
    """An approximate linear RGB colour for a black body at k kelvin."""
    t = k / 100
    r = 255 if t <= 66 else 329.698727446 * (t - 60) ** -0.1332047592
    g = (
        99.4708025861 * math.log(t) - 161.1195681661
        if t <= 66
        else 288.1221695283 * (t - 60) ** -0.0755148492
    )
    b = (
        255
        if t >= 66
        else 0
        if t <= 19
        else 138.5177312231 * math.log(t - 10) - 305.0447927307
    )
    return srgb([max(0, min(255, c)) for c in (r, g, b)])


# --------------------------------------------------------------------------
# Scene and render
# --------------------------------------------------------------------------


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    _models.clear()
    return scene


def _set_enum(owner, prop, wanted):
    """Set an enum to the first of `wanted` this Blender has."""
    have = [i.identifier for i in owner.bl_rna.properties[prop].enum_items]
    for value in wanted:
        if value in have:
            setattr(owner, prop, value)
            return value
    return getattr(owner, prop)


def setup_render(scene, width, height, samples=192, noise=0.02, transparent=False):
    """`transparent` renders the subject alone, with alpha, to sit on the page's own background."""
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == kind
                scene.cycles.device = "GPU"
                break
        except TypeError:
            continue
    c = scene.cycles
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = noise
    c.use_denoising = True
    _set_enum(c, "denoiser", ["OPENIMAGEDENOISE", "OPTIX"])
    try:
        c.denoising_use_gpu = True
        c.denoising_prefilter = "ACCURATE"
        c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    except (AttributeError, TypeError):
        pass
    c.max_bounces = 8
    c.diffuse_bounces = 3
    c.glossy_bounces = 4
    c.transmission_bounces = 8
    c.transparent_max_bounces = 12
    c.volume_bounces = 0
    c.sample_clamp_indirect = 8
    c.blur_glossy = 0.6
    c.caustics_reflective = False
    c.caustics_refractive = False
    # The same noise pattern on every frame: what the denoiser leaves behind
    # then sits still when the film is scrubbed, instead of flickering.
    c.seed = 11
    c.use_animated_seed = False
    r = scene.render
    r.resolution_x = width
    r.resolution_y = height
    r.resolution_percentage = 100
    r.use_persistent_data = True
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGBA" if transparent else "RGB"
    r.film_transparent = transparent
    r.image_settings.color_depth = "16"
    r.image_settings.compression = 20
    _set_enum(scene.view_settings, "view_transform", ["AgX", "Filmic", "Standard"])
    _set_enum(
        scene.view_settings,
        "look",
        ["AgX - Medium High Contrast", "Medium High Contrast", "None"],
    )
    scene.view_settings.exposure = 0
    scene.display_settings.display_device = "sRGB"


def bloom(scene, strength=0.35, threshold=1.6, size=0.55, maximum=None, mist=None):
    """Finish the scene-linear render: a soft bloom around bright lights, and optional distance haze.

    `mist` is (start, depth, colour, amount): beyond `start` metres the picture
    fades towards `colour`, fully at start + depth. It is how far things get
    their air without rendering a kilometre of fog.
    """
    tree = bpy.data.node_groups.new("FilmPost", "CompositorNodeTree")
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    layers = tree.nodes.new("CompositorNodeRLayers")
    glare = tree.nodes.new("CompositorNodeGlare")
    out = tree.nodes.new("NodeGroupOutput")
    settings = [
        ("Type", "Bloom"),
        ("Quality", "High"),
        ("Threshold", threshold),
        ("Smoothness", 0.4),
        ("Strength", strength),
        ("Saturation", 1.0),
        ("Size", size),
    ]
    if maximum:
        settings += [("Clamp", True), ("Maximum", maximum)]
    for name, value in settings:
        try:
            glare.inputs[name].default_value = value
        except (KeyError, TypeError) as error:
            print("bloom: skipped", name, error)
    image = layers.outputs["Image"]
    if mist:
        start, depth, colour, amount = mist
        bpy.context.view_layer.use_pass_mist = True
        scene.world.mist_settings.start = start
        scene.world.mist_settings.depth = depth
        scene.world.mist_settings.falloff = "QUADRATIC"
        factor = tree.nodes.new("ShaderNodeMath")
        factor.operation = "MULTIPLY"
        factor.inputs[1].default_value = amount
        tree.links.new(layers.outputs["Mist"], factor.inputs[0])
        fade = tree.nodes.new("ShaderNodeMix")
        fade.data_type = "RGBA"
        fade.inputs[7].default_value = _rgba(colour)
        tree.links.new(factor.outputs[0], fade.inputs[0])
        tree.links.new(image, fade.inputs[6])
        image = fade.outputs[2]
    tree.links.new(image, glare.inputs["Image"])
    tree.links.new(glare.outputs["Image"], out.inputs[0])
    scene.compositing_node_group = tree
    scene.render.use_compositing = True


# --------------------------------------------------------------------------
# Objects and meshes
# --------------------------------------------------------------------------


def _link(obj, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj)
    return obj


def _place(obj, loc, rot):
    obj.location = loc
    obj.rotation_euler = Euler([math.radians(a) for a in rot], "XYZ")
    return obj


def _finish(name, bm, mat, loc, rot, smooth, coll, weighted=False):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        mesh.shade_smooth()
    if mat:
        mesh.materials.append(mat)
    obj = _link(bpy.data.objects.new(name, mesh), coll)
    if weighted:
        mod = obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
        mod.keep_sharp = True
        mod.weight = 100
    return _place(obj, loc, rot)


def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), coll=None):
    obj = _link(bpy.data.objects.new(name, None), coll)
    obj.empty_display_size = 0.2
    return _place(obj, loc, rot)


def parent(children, to):
    for child in children if isinstance(children, (list, tuple)) else [children]:
        child.parent = to
    return to


def box(
    name,
    size,
    loc=(0, 0, 0),
    rot=(0, 0, 0),
    mat=None,
    bevel=0.0,
    segs=3,
    base=False,
    coll=None,
):
    """A box of `size` (x, y, z). `bevel` rounds every edge; `base` puts the origin on the bottom face."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z = v.co.z * size[2] + (size[2] / 2 if base else 0)
    if bevel > 0:
        bevel = min(bevel, min(size) * 0.49)
        bmesh.ops.bevel(
            bm,
            geom=bm.edges[:],
            offset=bevel,
            segments=segs,
            profile=0.5,
            affect="EDGES",
        )
    return _finish(name, bm, mat, loc, rot, bevel > 0, coll, weighted=bevel > 0)


def cylinder(
    name,
    radius,
    depth,
    loc=(0, 0, 0),
    rot=(0, 0, 0),
    mat=None,
    verts=48,
    bevel=0.0,
    radius_top=None,
    base=False,
    coll=None,
):
    """A cylinder along Z (or a cone when radius_top differs)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        segments=verts,
        radius1=radius,
        radius2=radius if radius_top is None else radius_top,
        depth=depth,
    )
    if base:
        for v in bm.verts:
            v.co.z += depth / 2
    if bevel > 0:
        # The two rims: edges between a cap and the side.
        rim = [
            e
            for e in bm.edges
            if len(e.link_faces) == 2
            and (abs(e.link_faces[0].normal.z) > 0.9) != (abs(e.link_faces[1].normal.z) > 0.9)
        ]
        bmesh.ops.bevel(
            bm, geom=rim, offset=bevel, segments=3, profile=0.5, affect="EDGES"
        )
    return _finish(name, bm, mat, loc, rot, True, coll, weighted=True)


def plane(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, coll=None):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
    bm.faces.ensure_lookup_table()
    uv = bm.loops.layers.uv.new("UVMap")
    for face in bm.faces:
        for loop in face.loops:
            loop[uv].uv = (loop.vert.co.x / size[0] + 0.5, loop.vert.co.y / size[1] + 0.5)
    return _finish(name, bm, mat, loc, rot, False, coll)


def sphere(name, radius, loc=(0, 0, 0), mat=None, segs=32, scale=(1, 1, 1), coll=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2, radius=radius)
    for v in bm.verts:
        v.co.x *= scale[0]
        v.co.y *= scale[1]
        v.co.z *= scale[2]
    return _finish(name, bm, mat, loc, (0, 0, 0), True, coll)


def prism(
    name,
    profile,
    length,
    loc=(0, 0, 0),
    rot=(0, 0, 0),
    mat=None,
    closed=True,
    smooth=False,
    bevel=0.0,
    coll=None,
):
    """Extrude a 2D profile [(x, z), ...] along Y, centred on Y."""
    bm = bmesh.new()
    front = [bm.verts.new((x, -length / 2, z)) for x, z in profile]
    back = [bm.verts.new((x, length / 2, z)) for x, z in profile]
    n = len(profile)
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        bm.faces.new((front[i], front[j], back[j], back[i]))
    if closed:
        bm.faces.new(front[::-1])
        bm.faces.new(back)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bevel > 0:
        bmesh.ops.bevel(
            bm, geom=bm.edges[:], offset=bevel, segments=2, profile=0.5, affect="EDGES"
        )
    return _finish(name, bm, mat, loc, rot, smooth or bevel > 0, coll, weighted=bevel > 0)


def lathe(name, profile, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, segs=48, coll=None):
    """Revolve a profile [(radius, z), ...] around Z."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        rings.append(
            [
                bm.verts.new(
                    (r * math.cos(2 * math.pi * i / segs), r * math.sin(2 * math.pi * i / segs), z)
                )
                for i in range(segs)
            ]
        )
    for a, b in zip(rings, rings[1:]):
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    obj = _finish(name, bm, mat, loc, rot, True, coll)
    obj.data.set_sharp_from_angle(angle=math.radians(40))
    return obj


def tube(name, points, radius, mat=None, cyclic=False, res=6, smooth_path=True, coll=None):
    """A round tube through `points` (a pipe, cable, rail or handle)."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = res
    curve.resolution_u = 12
    curve.use_fill_caps = True
    if smooth_path:
        spline = curve.splines.new("NURBS")
        spline.points.add(len(points) - 1)
        for p, co in zip(spline.points, points):
            p.co = (*co, 1)
        spline.use_endpoint_u = True
        spline.order_u = min(4, len(points))
    else:
        spline = curve.splines.new("POLY")
        spline.points.add(len(points) - 1)
        for p, co in zip(spline.points, points):
            p.co = (*co, 1)
    spline.use_cyclic_u = cyclic
    if mat:
        curve.materials.append(mat)
    return _link(bpy.data.objects.new(name, curve), coll)


def text(
    name,
    body,
    size,
    loc=(0, 0, 0),
    rot=(90, 0, 0),
    mat=None,
    extrude=0.0,
    align="CENTER",
    font=None,
    spacing=1.0,
    coll=None,
):
    """Text for signs and screens. The default rotation stands it up, facing -Y."""
    curve = bpy.data.curves.new(name, "FONT")
    curve.body = body
    curve.size = size
    curve.extrude = extrude
    curve.align_x = align
    curve.align_y = "CENTER"
    curve.space_character = spacing
    if font:
        curve.font = font
    if mat:
        curve.materials.append(mat)
    return _place(_link(bpy.data.objects.new(name, curve), coll), loc, rot)


def load_font(path):
    return bpy.data.fonts.load(path, check_existing=True)


def copy(obj, loc=None, rot=None, scale=None, name=None, coll=None):
    """A linked copy of obj and its children: shares the mesh data, so it's cheap."""

    def clone(src, new_parent):
        dup = src.copy()
        _link(dup, coll)
        if new_parent:
            dup.parent = new_parent
            dup.matrix_parent_inverse = src.matrix_parent_inverse.copy()
        for child in src.children:
            clone(child, dup)
        return dup

    dup = clone(obj, None)
    dup.hide_render = False
    dup.hide_viewport = False
    if name:
        dup.name = name
    if loc is not None:
        dup.location = loc
    if rot is not None:
        dup.rotation_euler = Euler([math.radians(a) for a in rot], "XYZ")
    if scale is not None:
        dup.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return dup


def join(objs, name):
    """Join meshes into one object (applies their transforms)."""
    objs = [o for o in objs if o.type == "MESH"]
    with bpy.context.temp_override(
        active_object=objs[0], selected_editable_objects=objs, selected_objects=objs
    ):
        bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


# --------------------------------------------------------------------------
# Materials
# --------------------------------------------------------------------------


def _bsdf(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def _rgba(c):
    return (*c[:3], 1.0)


def principled(
    name,
    color=(0.8, 0.8, 0.8),
    rough=0.5,
    metal=0.0,
    spec=0.5,
    coat=0.0,
    coat_rough=0.08,
    emit=None,
    emit_strength=1.0,
    transmission=0.0,
    ior=1.45,
    sheen=0.0,
    alpha=1.0,
):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    b = _bsdf(mat)
    b.inputs["Base Color"].default_value = _rgba(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Specular IOR Level"].default_value = spec
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = coat_rough
    b.inputs["Transmission Weight"].default_value = transmission
    b.inputs["IOR"].default_value = ior
    b.inputs["Sheen Weight"].default_value = sheen
    b.inputs["Alpha"].default_value = alpha
    if emit:
        b.inputs["Emission Color"].default_value = _rgba(emit)
        b.inputs["Emission Strength"].default_value = emit_strength
    return mat


def emission(name, color, strength=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = _rgba(color)
    emit.inputs["Strength"].default_value = strength
    links.new(emit.outputs[0], out.inputs["Surface"])
    return mat


def glass(name, tint=(0.92, 0.96, 0.97), rough=0.0, reflect=1.0, ior=1.5):
    """Window glass: lets light straight through and reflects by angle. No refraction, so it's fast and clean."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    mix = nodes.new("ShaderNodeMixShader")
    fresnel = nodes.new("ShaderNodeFresnel")
    fresnel.inputs["IOR"].default_value = ior
    scale = nodes.new("ShaderNodeMath")
    scale.operation = "MULTIPLY"
    scale.inputs[1].default_value = reflect
    through = nodes.new("ShaderNodeBsdfTransparent")
    through.inputs["Color"].default_value = _rgba(tint)
    gloss = nodes.new("ShaderNodeBsdfGlossy")
    gloss.inputs["Roughness"].default_value = rough
    links.new(fresnel.outputs[0], scale.inputs[0])
    links.new(scale.outputs[0], mix.inputs[0])
    links.new(through.outputs[0], mix.inputs[1])
    links.new(gloss.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], out.inputs["Surface"])
    return mat


def _image(path, colour=True):
    img = bpy.data.images.load(path, check_existing=True)
    if not colour:
        img.colorspace_settings.name = "Non-Color"
    return img


def add_noise_roughness(mat, scale=3.0, amount=0.15, detail=4.0):
    """Break up a flat material's roughness with soft noise (smudges, wear)."""
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    b = _bsdf(mat)
    coord = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = detail
    links.new(coord.outputs["Object"], noise.inputs["Vector"])
    base = b.inputs["Roughness"].default_value
    ramp = nodes.new("ShaderNodeMapRange")
    ramp.inputs["To Min"].default_value = max(0.0, base - amount)
    ramp.inputs["To Max"].default_value = min(1.0, base + amount)
    links.new(noise.outputs["Fac"], ramp.inputs["Value"])
    links.new(ramp.outputs[0], b.inputs["Roughness"])
    return mat


def add_bump_noise(mat, scale=40.0, strength=0.1, distance=0.002):
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    b = _bsdf(mat)
    coord = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 6
    links.new(coord.outputs["Object"], noise.inputs["Vector"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs[0], b.inputs["Normal"])
    return mat


def painted_steel(name, colour, wear=0.5, rust=0.35, gloss=0.5):
    """Painted steel that has lived outdoors: faded, streaked by rain, rusting in patches."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    b = _bsdf(mat)
    coord = nodes.new("ShaderNodeTexCoord")

    def noise(scale, detail=4.0, stretch=(1, 1, 1), rough=0.6):
        mapping = nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = stretch
        links.new(coord.outputs["Object"], mapping.inputs["Vector"])
        node = nodes.new("ShaderNodeTexNoise")
        node.inputs["Scale"].default_value = scale
        node.inputs["Detail"].default_value = detail
        node.inputs["Roughness"].default_value = rough
        links.new(mapping.outputs[0], node.inputs["Vector"])
        return node.outputs["Fac"]

    def ramp(value, lo, hi, out_lo=0.0, out_hi=1.0):
        node = nodes.new("ShaderNodeMapRange")
        node.inputs["From Min"].default_value = lo
        node.inputs["From Max"].default_value = hi
        node.inputs["To Min"].default_value = out_lo
        node.inputs["To Max"].default_value = out_hi
        links.new(value, node.inputs["Value"])
        return node.outputs[0]

    def mix(factor, a, b_, blend="MIX"):
        node = nodes.new("ShaderNodeMix")
        node.data_type = "RGBA"
        node.blend_type = blend
        if isinstance(factor, (int, float)):
            node.inputs[0].default_value = factor
        else:
            links.new(factor, node.inputs[0])
        for socket, value in ((node.inputs[6], a), (node.inputs[7], b_)):
            if isinstance(value, tuple):
                socket.default_value = _rgba(value)
            else:
                links.new(value, socket)
        return node.outputs[2]

    faded = tuple(c * 0.75 + 0.06 for c in colour[:3])
    paint = mix(ramp(noise(0.35, 3), 0.35, 0.7), colour, faded)
    # Rain streaks: noise stretched down the wall.
    streaks = ramp(noise(5.0, 5, (1.0, 1.0, 0.05)), 0.5, 0.8, 0.0, 0.55 * wear)
    paint = mix(streaks, paint, (0.03, 0.028, 0.026))
    grime = ramp(noise(9.0, 6), 0.55, 0.85, 0.0, 0.35 * wear)
    paint = mix(grime, paint, (0.05, 0.045, 0.04))
    patches = ramp(noise(1.6, 8, rough=0.75), 0.68 - 0.14 * rust, 0.74 - 0.12 * rust)
    colour_out = mix(patches, paint, mix(noise(30, 4), (0.09, 0.028, 0.012), (0.2, 0.075, 0.03)))
    links.new(colour_out, b.inputs["Base Color"])
    rough = nodes.new("ShaderNodeMath")
    rough.operation = "ADD"
    rough.use_clamp = True
    links.new(ramp(noise(3.0, 5), 0.3, 0.8, 0.62 - 0.3 * gloss, 0.78 - 0.2 * gloss), rough.inputs[0])
    links.new(ramp(patches, 0, 1, 0.0, 0.3), rough.inputs[1])
    links.new(rough.outputs[0], b.inputs["Roughness"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    bump.inputs["Distance"].default_value = 0.004
    height = nodes.new("ShaderNodeMath")
    height.operation = "ADD"
    links.new(noise(2.2, 2), height.inputs[0])
    links.new(patches, height.inputs[1])
    links.new(height.outputs[0], bump.inputs["Height"])
    links.new(bump.outputs[0], b.inputs["Normal"])
    b.inputs["Coat Weight"].default_value = 0.15 * gloss
    return mat


# --------------------------------------------------------------------------
# World and lights
# --------------------------------------------------------------------------


def world_hdri(scene, asset, strength=1.0, rotate=0.0, camera_strength=None, saturation=1.0):
    """Light the scene with a Poly Haven sky. `camera_strength` sets how bright the sky itself looks."""
    folder = os.path.join(PH, "hdris", asset)
    path = os.path.join(folder, sorted(os.listdir(folder))[-1])
    world = bpy.data.worlds.new(asset)
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputWorld")
    bg = nodes.new("ShaderNodeBackground")
    coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Rotation"].default_value = (0, 0, math.radians(rotate))
    env = nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(path, check_existing=True)
    grade = nodes.new("ShaderNodeHueSaturation")
    grade.inputs["Saturation"].default_value = saturation
    links.new(coord.outputs["Generated"], mapping.inputs["Vector"])
    links.new(mapping.outputs[0], env.inputs["Vector"])
    links.new(env.outputs["Color"], grade.inputs["Color"])
    links.new(grade.outputs["Color"], bg.inputs["Color"])
    if camera_strength is None:
        bg.inputs["Strength"].default_value = strength
    else:
        path_node = nodes.new("ShaderNodeLightPath")
        pick = nodes.new("ShaderNodeMix")
        pick.data_type = "FLOAT"
        pick.inputs[2].default_value = strength
        pick.inputs[3].default_value = camera_strength
        links.new(path_node.outputs["Is Camera Ray"], pick.inputs[0])
        links.new(pick.outputs[0], bg.inputs["Strength"])
    links.new(bg.outputs[0], out.inputs["Surface"])
    scene.world = world
    return world


def world_colour(scene, colour, strength=1.0):
    world = bpy.data.worlds.new("World")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = _rgba(colour)
    bg.inputs["Strength"].default_value = strength
    scene.world = world
    return world


def _aim(obj, target):
    direction = Vector(target) - Vector(obj.location)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def _light(name, kind, loc, power, colour, coll=None):
    data = bpy.data.lights.new(name, kind)
    data.energy = power
    data.color = colour[:3]
    obj = _link(bpy.data.objects.new(name, data), coll)
    obj.location = loc
    # Fill lights stand in for bounce light: they shouldn't show up as bright
    # shapes in glass and polished floors. Set visible_glossy for a real lamp.
    obj.visible_glossy = False
    obj.visible_camera = False
    return obj


def area_light(name, loc, target, power, size=1.0, colour=(1, 1, 1), size_y=None, spread=180, coll=None):
    obj = _light(name, "AREA", loc, power, colour, coll)
    obj.data.size = size
    if size_y:
        obj.data.shape = "RECTANGLE"
        obj.data.size_y = size_y
    obj.data.spread = math.radians(spread)
    _aim(obj, target)
    return obj


def spot_light(name, loc, target, power, angle=60, blend=0.4, colour=(1, 1, 1), radius=0.05, coll=None):
    obj = _light(name, "SPOT", loc, power, colour, coll)
    obj.data.spot_size = math.radians(angle)
    obj.data.spot_blend = blend
    obj.data.shadow_soft_size = radius
    _aim(obj, target)
    return obj


def sun_light(name, direction_to, strength, colour=(1, 1, 1), angle=1.0, coll=None):
    """A sun shining towards `direction_to` (a vector)."""
    obj = _light(name, "SUN", (0, 0, 10), strength, colour, coll)
    obj.data.angle = math.radians(angle)
    obj.rotation_euler = Vector(direction_to).to_track_quat("-Z", "Y").to_euler()
    return obj


def studio(scene, key=900.0, warmth=4300, rim=700.0, fill=160.0, radius=1.0, ambient=0.012):
    """A dark product studio around the origin, sized by `radius` (metres).

    Three soft boxes that show up in reflections: a warm key high on the left,
    a cool rim behind on the right, a low fill in front. The surround is the
    page's own dark blue, so what a glossy part mirrors matches where it sits.
    """
    world_colour(scene, (0.03, 0.06, 0.09), ambient * 10)
    r = radius
    lights = [
        area_light("key", (-2.2 * r, -2.4 * r, 3.2 * r), (0, 0, 0.2 * r), key * r * r, 2.4 * r, kelvin(warmth)),
        area_light("rim", (2.6 * r, 2.4 * r, 2.2 * r), (0, 0, 0.3 * r), rim * r * r, 1.8 * r, (0.62, 0.78, 1.0)),
        area_light("fill", (1.2 * r, -3.2 * r, 0.9 * r), (0, 0, 0.3 * r), fill * r * r, 3.0 * r, (0.8, 0.88, 1.0)),
        area_light("top", (0.3 * r, 0.4 * r, 4.2 * r), (0, 0, 0), key * 0.35 * r * r, 3.0 * r, (1.0, 0.97, 0.94)),
    ]
    for light in lights:
        light.visible_glossy = True
    return lights


def shadow_catcher(size=4.0, z=0.0):
    """An invisible floor that only shows the subject's shadow, so it sits on the page."""
    floor = plane("shadow", (size, size), (0, 0, z))
    floor.is_shadow_catcher = True
    return floor


# --------------------------------------------------------------------------
# Poly Haven models
# --------------------------------------------------------------------------

_models = {}


def bounds(obj):
    """World-space bounding box (min, max) of obj and its children."""
    bpy.context.view_layer.update()
    lo = Vector((1e9,) * 3)
    hi = Vector((-1e9,) * 3)
    for o in [obj, *obj.children_recursive]:
        if o.type not in ("MESH", "CURVE", "FONT"):
            continue
        for corner in o.bound_box:
            p = o.matrix_world @ Vector(corner)
            lo = Vector(map(min, lo, p))
            hi = Vector(map(max, hi, p))
    return lo, hi


# --------------------------------------------------------------------------
# Camera
# --------------------------------------------------------------------------


class Camera:
    """A camera that looks at a point. Scenes move it per frame: no keyframes."""

    def __init__(self, scene, lens=35.0, sensor=36.0):
        data = bpy.data.cameras.new("Camera")
        data.lens = lens
        data.sensor_width = sensor
        data.sensor_fit = "HORIZONTAL"
        data.clip_start = 0.05
        data.clip_end = 30000
        data.dof.use_dof = True
        data.dof.aperture_blades = 9
        self.data = data
        self.obj = _link(bpy.data.objects.new("Camera", data))
        scene.camera = self.obj

    def set(self, eye, target, lens=None, focus=None, fstop=2.8, roll=0.0, shift=(0.0, 0.0)):
        eye, target = Vector(eye), Vector(target)
        self.obj.location = eye
        quat = (target - eye).to_track_quat("-Z", "Y")
        self.obj.rotation_euler = (quat.to_matrix() @ Matrix.Rotation(math.radians(roll), 3, "Z")).to_euler()
        if lens:
            self.data.lens = lens
        self.data.dof.focus_distance = (
            (Vector(focus) - eye).length if focus is not None else (target - eye).length
        )
        self.data.dof.aperture_fstop = fstop
        self.data.shift_x, self.data.shift_y = shift


def lerp(a, b, t):
    if isinstance(a, (int, float)):
        return a + (b - a) * t
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def ease(t):
    """Smooth start and stop."""
    return t * t * (3 - 2 * t)

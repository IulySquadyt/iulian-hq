bl_info = {
    "name": "Iulian Tools (Godot export + asset budget)",
    "author": "Iulian's toolkit",
    "version": (1, 0, 0),
    "blender": (4, 2, 0),
    "location": "3D Viewport > Sidebar (N) > Iulian Tools",
    "description": "Batch-export assets to glTF for Godot and check them against polycount, texture and naming budgets.",
    "category": "Import-Export",
}

import os
import re

import bpy
from bpy.props import BoolProperty, EnumProperty, IntProperty, PointerProperty, StringProperty
from bpy.types import Operator, Panel, PropertyGroup


# ---------------------------------------------------------------- settings

class IT_Settings(PropertyGroup):
    export_dir: StringProperty(name="Export folder", subtype="DIR_PATH", default="//export/")
    export_mode: EnumProperty(
        name="Export",
        items=[
            ("OBJECT", "One file per selected object", ""),
            ("COLLECTION", "One file per collection", ""),
        ],
        default="OBJECT",
    )
    file_format: EnumProperty(
        name="Format",
        items=[("GLB", "glTF Binary (.glb)", ""), ("GLTF_SEPARATE", "glTF + textures (.gltf)", "")],
        default="GLB",
    )
    apply_modifiers: BoolProperty(name="Apply modifiers", default=True)
    include_animations: BoolProperty(name="Include animations", default=True)
    move_to_origin: BoolProperty(name="Export each object at world origin", default=True)
    check_before_export: BoolProperty(name="Run budget check first", default=True)

    max_tris: IntProperty(name="Max triangles per object", default=5000, min=1)
    max_texture: IntProperty(name="Max texture size (px)", default=2048, min=1)
    name_pattern: StringProperty(
        name="Name pattern (regex)",
        description="Object names must match this. Default: SM_ (static mesh) or SK_ (skinned) prefix, then letters/digits/_",
        default=r"^(SM|SK)_[A-Za-z0-9_]+$",
    )


# ---------------------------------------------------------------- helpers

def safe_name(name):
    return re.sub(r"[^A-Za-z0-9_\-]+", "_", name).strip("_") or "asset"


def tri_count(obj, depsgraph):
    if obj.type != "MESH":
        return 0
    eval_obj = obj.evaluated_get(depsgraph)
    mesh = eval_obj.to_mesh()
    try:
        mesh.calc_loop_triangles()
        return len(mesh.loop_triangles)
    finally:
        eval_obj.to_mesh_clear()


def object_images(obj):
    imgs = set()
    for slot in getattr(obj, "material_slots", []):
        mat = slot.material
        if mat and mat.use_nodes and mat.node_tree:
            for node in mat.node_tree.nodes:
                if node.type == "TEX_IMAGE" and node.image:
                    imgs.add(node.image)
    return imgs


def budget_report(context, objects):
    s = context.scene.iulian_tools
    depsgraph = context.evaluated_depsgraph_get()
    try:
        pattern = re.compile(s.name_pattern)
    except re.error:
        pattern = None
    problems, lines = [], []
    for obj in objects:
        if obj.type not in {"MESH", "ARMATURE", "EMPTY"}:
            continue
        issues = []
        tris = tri_count(obj, depsgraph)
        if obj.type == "MESH" and tris > s.max_tris:
            issues.append(f"{tris} tris > {s.max_tris}")
        if pattern and obj.type == "MESH" and not pattern.match(obj.name):
            issues.append("name doesn't match pattern")
        for img in object_images(obj):
            w, h = img.size[0], img.size[1]
            if max(w, h) > s.max_texture:
                issues.append(f"texture {img.name} {w}x{h} > {s.max_texture}")
            if w and h and (w & (w - 1) or h & (h - 1)):
                issues.append(f"texture {img.name} {w}x{h} not power of two")
        if obj.type == "MESH" and any(abs(v - 1.0) > 1e-4 for v in obj.scale):
            issues.append(f"unapplied scale {tuple(round(v, 3) for v in obj.scale)}")
        status = "OK" if not issues else "; ".join(issues)
        lines.append(f"{obj.name}: {tris} tris - {status}")
        if issues:
            problems.append(obj.name)
    return problems, lines


def write_report(lines, title="Iulian Tools report"):
    text = bpy.data.texts.get(title) or bpy.data.texts.new(title)
    text.clear()
    text.write("\n".join(lines) + "\n")
    return text


def export_gltf(filepath, s, use_selection=True, collection_name=None):
    kwargs = dict(
        filepath=filepath,
        export_format=s.file_format,
        use_selection=use_selection,
        export_apply=s.apply_modifiers,
        export_animations=s.include_animations,
        export_yup=True,
    )
    if collection_name:
        kwargs.update(use_selection=False, use_active_collection=False, collection=collection_name)
    try:
        bpy.ops.export_scene.gltf(**kwargs)
    except TypeError:
        # Older Blender without the `collection` argument: fall back to selection.
        kwargs.pop("collection", None)
        kwargs["use_selection"] = True
        bpy.ops.export_scene.gltf(**kwargs)


# ---------------------------------------------------------------- operators

class IT_OT_check(Operator):
    bl_idname = "iulian_tools.check_budget"
    bl_label = "Check budget (selected)"
    bl_description = "Check selected objects against the polycount, texture and naming budget"

    def execute(self, context):
        objs = context.selected_objects or list(context.scene.objects)
        problems, lines = budget_report(context, objs)
        write_report(lines)
        if problems:
            self.report({"WARNING"}, f"{len(problems)} object(s) over budget - see Text Editor: 'Iulian Tools report'")
        else:
            self.report({"INFO"}, f"All {len(lines)} object(s) within budget")
        return {"FINISHED"}


class IT_OT_export(Operator):
    bl_idname = "iulian_tools.export_godot"
    bl_label = "Export for Godot"
    bl_description = "Export selected objects (or collections) to glTF files in the export folder"

    def execute(self, context):
        s = context.scene.iulian_tools
        out_dir = bpy.path.abspath(s.export_dir)
        os.makedirs(out_dir, exist_ok=True)
        ext = ".glb" if s.file_format == "GLB" else ".gltf"
        selected = list(context.selected_objects)
        if not selected and s.export_mode == "OBJECT":
            self.report({"ERROR"}, "Select the objects to export")
            return {"CANCELLED"}

        if s.check_before_export:
            problems, lines = budget_report(context, selected or list(context.scene.objects))
            write_report(lines)
            if problems:
                self.report({"WARNING"}, f"Exporting anyway; {len(problems)} object(s) over budget (see report)")

        written = []
        if s.export_mode == "OBJECT":
            active = context.view_layer.objects.active
            for obj in selected:
                bpy.ops.object.select_all(action="DESELECT")
                obj.select_set(True)
                for child in obj.children_recursive:
                    child.select_set(True)
                context.view_layer.objects.active = obj
                old_loc = obj.location.copy()
                if s.move_to_origin and obj.parent is None:
                    obj.location = (0.0, 0.0, 0.0)
                try:
                    path = os.path.join(out_dir, safe_name(obj.name) + ext)
                    export_gltf(path, s, use_selection=True)
                    written.append(path)
                finally:
                    obj.location = old_loc
            bpy.ops.object.select_all(action="DESELECT")
            for obj in selected:
                obj.select_set(True)
            context.view_layer.objects.active = active
        else:
            cols = {c for o in selected for c in o.users_collection} if selected else set(context.scene.collection.children)
            for col in cols:
                is_root = col == context.scene.collection
                name = context.scene.name if is_root else col.name
                path = os.path.join(out_dir, safe_name(name) + ext)
                bpy.ops.object.select_all(action="DESELECT")
                for o in (col.objects if is_root else col.all_objects):
                    o.select_set(True)
                export_gltf(path, s, use_selection=True)
                written.append(path)

        write_report(["Exported:"] + written, "Iulian Tools exports")
        self.report({"INFO"}, f"Exported {len(written)} file(s) to {out_dir}")
        return {"FINISHED"}


class IT_OT_origin_bottom(Operator):
    bl_idname = "iulian_tools.origin_bottom"
    bl_label = "Origin to bottom-centre"
    bl_description = "Move each selected mesh's origin to the centre of its bounding-box bottom (good for props placed on floors)"

    def execute(self, context):
        from mathutils import Matrix, Vector

        count = 0
        for obj in context.selected_objects:
            if obj.type != "MESH":
                continue
            corners = [Vector(c) for c in obj.bound_box]
            min_z = min(c.z for c in corners)
            cx = sum(c.x for c in corners) / 8
            cy = sum(c.y for c in corners) / 8
            offset = Vector((cx, cy, min_z))
            obj.data.transform(Matrix.Translation(-offset))
            obj.matrix_world = obj.matrix_world @ Matrix.Translation(offset)
            count += 1
        self.report({"INFO"}, f"Moved origin on {count} mesh(es)")
        return {"FINISHED"}


# ---------------------------------------------------------------- UI

class IT_PT_panel(Panel):
    bl_label = "Iulian Tools"
    bl_idname = "IT_PT_panel"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "Iulian Tools"

    def draw(self, context):
        s = context.scene.iulian_tools
        col = self.layout.column()
        col.label(text="Asset budget")
        col.prop(s, "max_tris")
        col.prop(s, "max_texture")
        col.prop(s, "name_pattern")
        col.operator("iulian_tools.check_budget", icon="CHECKMARK")
        col.separator()
        col.label(text="Export for Godot")
        col.prop(s, "export_dir")
        col.prop(s, "export_mode")
        col.prop(s, "file_format")
        col.prop(s, "apply_modifiers")
        col.prop(s, "include_animations")
        col.prop(s, "move_to_origin")
        col.prop(s, "check_before_export")
        col.operator("iulian_tools.origin_bottom", icon="OBJECT_ORIGIN")
        col.operator("iulian_tools.export_godot", icon="EXPORT")


classes = (IT_Settings, IT_OT_check, IT_OT_export, IT_OT_origin_bottom, IT_PT_panel)


def register():
    for c in classes:
        bpy.utils.register_class(c)
    bpy.types.Scene.iulian_tools = PointerProperty(type=IT_Settings)


def unregister():
    del bpy.types.Scene.iulian_tools
    for c in reversed(classes):
        bpy.utils.unregister_class(c)


if __name__ == "__main__":
    register()

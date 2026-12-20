# Iulian's local toolkit

Four tools that run on your PC. Nothing runs in the background: each one runs only when you start it.

| Tool | What it does | File |
| --- | --- | --- |
| Blender add-on | Export to glTF for Godot, budget check, origin to bottom | `blender/iulian_tools.py` |
| Asset budget checker | Checks a folder of exported .glb/.gltf and textures against your limits | `scripts/asset_budget_check.py` |
| Credits & licence auditor | Matches project files to your Asset register, writes CREDITS.md | `scripts/credits_auditor.py` |
| Folder cleanup | Sorts and renames messy folders, never deletes, can undo | `scripts/folder_cleanup.py` |

Limits and folder rules live in `config.json`. Edit it with any text editor.

## One-time setup (Windows)

1. Install Python 3 from python.org (tick "Add python.exe to PATH").
2. Open a terminal in this folder and run: `py -m pip install pillow`
3. Blender add-on: Blender > Edit > Preferences > Add-ons > the drop-down arrow (top right) > Install from Disk > pick `blender/iulian_tools.py` > tick it. The panel is in the 3D viewport sidebar (press N) > "Iulian Tools". Tested with Blender 5.3; written for 4.2+.

## Running the scripts

Open a terminal in this folder, then:

```
py scripts\asset_budget_check.py "D:\Games\MyGame\assets" --csv budget_report.csv
py scripts\credits_auditor.py "D:\Games\MyGame" "C:\Users\you\Downloads\Asset register.csv"
py scripts\folder_cleanup.py "C:\Users\you\Downloads\asset dump"
py scripts\folder_cleanup.py "C:\Users\you\Downloads\asset dump" --apply
py scripts\folder_cleanup.py --undo "C:\Users\you\Downloads\asset dump\_cleanup_undo_20261219_214406.csv"
```

- The budget checker and auditor exit with code 1 when they find problems, so you can tell from scripts.
- Folder cleanup previews by default. Don't use it inside a Godot project or on folders a .blend links textures from (moving files breaks references there).
- The Asset register CSV comes from the tool hub: open the "Asset register" tab and download it as CSV.

## Naming convention (default)

`SM_` static mesh, `SK_` skinned mesh, `T_` texture, `SFX_` sound effect, `MUS_` music, `UI_` interface art, followed by letters, digits and `_`. Change `file_name_pattern` in config.json (budget checker) or "Name pattern" in the Blender panel.

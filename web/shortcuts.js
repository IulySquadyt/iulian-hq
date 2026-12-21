// Default keyboard shortcuts. Rows: "Group|Action|Windows|macOS". Empty macOS = derived (Ctrl→Cmd, Alt→Opt, Backspace→Delete) unless mac:'same'.
// Defaults can change between versions; each program links to its official reference.
const SC_DATA={
blender:{name:'Blender',mac:'same',macNote:'On macOS, Blender keeps most keys as listed. App-level commands (save, open, undo, copy, paste) also accept Cmd.',url:'https://docs.blender.org/manual/en/latest/interface/keymap/blender_default.html',rows:`
General|Search menu (find any command)|F3
General|Save|Ctrl+S
General|Undo|Ctrl+Z
General|Redo|Ctrl+Shift+Z
General|Maximize / restore area|Ctrl+Space
General|Toggle sidebar|N
General|Toggle toolbar|T
General|Toggle Edit / Object mode|Tab
General|Mode pie menu|Ctrl+Tab
General|Render image|F12
General|Render animation|Ctrl+F12
General|File context menu|F4
Navigation|Orbit view|Middle mouse drag
Navigation|Pan view|Shift+Middle mouse drag
Navigation|Zoom view|Mouse wheel / Ctrl+Middle mouse drag
Navigation|Frame selected|Numpad .
Navigation|Frame all|Home
Navigation|Front / right / top view|Numpad 1 / 3 / 7
Navigation|Opposite view (back / left / bottom)|Ctrl+Numpad 1 / 3 / 7
Navigation|Toggle perspective / orthographic|Numpad 5
Navigation|Camera view|Numpad 0
Navigation|Set active object as camera|Ctrl+Numpad 0
Navigation|Align camera to view|Ctrl+Alt+Numpad 0
Navigation|View pie menu|\`
Navigation|Fly / walk navigation|Shift+\`
Navigation|Local view (isolate selection)|Numpad /
Navigation|Toggle X-ray|Alt+Z
Navigation|Shading pie menu|Z
Transform|Move|G
Transform|Rotate|R
Transform|Scale|S
Transform|Constrain to axis (after G/R/S)|X / Y / Z
Transform|Exclude axis (after G/R/S)|Shift+X / Shift+Y / Shift+Z
Transform|Clear location / rotation / scale|Alt+G / Alt+R / Alt+S
Transform|Apply menu (scale, rotation…)|Ctrl+A
Transform|Snap pie menu|Shift+S
Transform|Toggle proportional editing|O
Transform|Place 3D cursor|Shift+Right click
Objects|Add menu|Shift+A
Objects|Delete|X / Delete
Objects|Duplicate|Shift+D
Objects|Linked duplicate|Alt+D
Objects|Join|Ctrl+J
Objects|Parent|Ctrl+P
Objects|Clear parent|Alt+P
Objects|Move to collection|M
Objects|Hide selected|H
Objects|Unhide all|Alt+H
Objects|Hide unselected|Shift+H
Objects|Link / transfer data menu|Ctrl+L
Objects|Subdivision level 1–5|Ctrl+1 … Ctrl+5
Selection|Select all|A
Selection|Deselect all|Alt+A
Selection|Invert selection|Ctrl+I
Selection|Box select|B
Selection|Circle select|C
Selection|Select linked (Edit mode)|Ctrl+L
Selection|Select linked under cursor (Edit mode)|L
Selection|Select edge loop|Alt+Click
Selection|Select edge ring|Ctrl+Alt+Click
Modelling|Vertex / edge / face select|1 / 2 / 3
Modelling|Extrude|E
Modelling|Inset faces|I
Modelling|Loop cut|Ctrl+R
Modelling|Knife|K
Modelling|Bevel edges|Ctrl+B
Modelling|Bevel vertices|Ctrl+Shift+B
Modelling|Fill / make face or edge|F
Modelling|Merge menu|M
Modelling|Separate|P
Modelling|Rip|V
Modelling|Edge / vertex slide|G G
Modelling|Recalculate normals outside|Shift+N
Modelling|Normals menu|Alt+N
Modelling|Vertex / edge / face menus|Ctrl+V / Ctrl+E / Ctrl+F
Modelling|UV unwrap menu|U
Animation|Insert keyframe|I
Animation|Delete keyframe|Alt+I
Animation|Play / stop|Space
Animation|Jump to start / end|Shift+Left / Shift+Right
Animation|Previous / next keyframe|Down / Up
Animation|Previous / next frame|Left / Right
`},
godot:{name:'Godot',url:'https://docs.godotengine.org/en/stable/tutorials/editor/default_key_mapping.html',rows:`
General|Open 2D editor|Ctrl+F1|Opt+1
General|Open 3D editor|Ctrl+F2|Opt+2
General|Open script editor|Ctrl+F3|Opt+3
General|Search help|F1|Opt+Space
General|Command palette|Ctrl+Shift+P|Cmd+Shift+P
General|Run project|F5|Cmd+B
General|Run current scene|F6|Cmd+R
General|Run specific scene|Ctrl+Shift+F5|Cmd+Shift+R
General|Pause running scene|F7|Cmd+Ctrl+Y
General|Stop|F8|Cmd+.
General|New scene|Ctrl+N
General|Open scene|Ctrl+O
General|Quick open|Ctrl+Shift+O
General|Quick open script|Ctrl+Alt+O
General|Save scene|Ctrl+S
General|Close scene|Ctrl+Shift+W
General|Reopen closed scene|Ctrl+Shift+T
General|Undo|Ctrl+Z
General|Redo|Ctrl+Shift+Z
General|Distraction-free mode|Ctrl+Shift+F11|Cmd+Ctrl+D
General|Expand bottom panel|Shift+F12|Shift+F12
General|Next / previous scene tab|Ctrl+Tab / Ctrl+Shift+Tab
Scene tree|Add child node|Ctrl+A
Scene tree|Instantiate child scene|Ctrl+Shift+A
Scene tree|Duplicate node|Ctrl+D
Scene tree|Rename node|F2|Enter
Scene tree|Delete node|Delete|Cmd+Backspace
Scene tree|Move node up / down|Ctrl+Up / Ctrl+Down
2D editor|Select mode|Q|Q
2D editor|Move mode|W|W
2D editor|Rotate mode|E|E
2D editor|Scale mode|S|S
2D editor|Pan view|Space+drag|Space+drag
2D editor|Center selection|F|F
2D editor|Frame selection|Shift+F|Shift+F
2D editor|Toggle grid snap|Shift+G|Shift+G
2D editor|Zoom in / out / reset|Ctrl+= / Ctrl+- / Ctrl+0
2D editor|Insert animation key|Ins|Ins
3D editor|Select mode|Q|Q
3D editor|Move mode|W|W
3D editor|Rotate mode|E|E
3D editor|Scale mode|R|R
3D editor|Toggle local / global space|T|T
3D editor|Toggle snapping|Y|Y
3D editor|Focus selection|F|F
3D editor|Focus origin|O|O
3D editor|Toggle freelook|Shift+F|Shift+F
3D editor|Freelook move|W A S D Q E|W A S D Q E
3D editor|Front / right / top view|Num 1 / Num 3 / Num 7|Num 1 / Num 3 / Num 7
3D editor|Toggle perspective / orthogonal|Num 5|Num 5
3D editor|Snap object to floor|PgDown|PgDown
3D editor|Align transform with view|Ctrl+Alt+M|Opt+Cmd+M
3D editor|Insert animation key|K|K
Script editor|Find|Ctrl+F
Script editor|Replace|Ctrl+R
Script editor|Find in files|Ctrl+Shift+F
Script editor|Find next / previous|F3 / Shift+F3|Cmd+G / Cmd+Shift+G
Script editor|Code completion|Ctrl+Space
Script editor|Toggle comment|Ctrl+K
Script editor|Go to line|Ctrl+L
Script editor|Delete line|Ctrl+Shift+K
Script editor|Duplicate selection|Ctrl+Shift+D
Script editor|Move line up / down|Alt+Up / Alt+Down
Script editor|Go to definition|Ctrl+Click
Script editor|Toggle breakpoint|F9|Cmd+Shift+B
`},
aseprite:{name:'Aseprite',url:'https://www.aseprite.org/docs/keyboard-shortcuts/',rows:`
Tools|Pencil|B
Tools|Eraser|E
Tools|Paint bucket|G
Tools|Eyedropper (or hold Alt)|I
Tools|Line|L
Tools|Curve|Shift+L
Tools|Rectangle / ellipse (press again to cycle)|U
Tools|Filled rectangle / ellipse|Shift+U
Tools|Rectangular / elliptical marquee|M
Tools|Lasso|Q
Tools|Magic wand|W
Tools|Move|V
Tools|Hand (hold)|Space
Tools|Zoom|Z
Tools|Swap foreground / background colour|X
File|New sprite|Ctrl+N
File|Open|Ctrl+O
File|Save|Ctrl+S
File|Save as|Ctrl+Shift+S
File|Export as|Ctrl+Alt+Shift+S
File|Sprite properties|Ctrl+P
File|Keyboard shortcuts settings|Ctrl+Shift+K
Edit|Undo|Ctrl+Z
Edit|Redo|Ctrl+Y
Edit|Flip horizontally|Shift+H
Edit|Flip vertically|Shift+V
Edit|Snap to grid toggle|Shift+S
Edit|Show grid|Ctrl+'
Selection|Select all|Ctrl+A
Selection|Deselect|Ctrl+D
Selection|Reselect|Ctrl+Shift+D
Selection|Invert selection|Ctrl+Shift+I
Selection|Lock axis while moving|Shift (hold)
Animation|Play / stop animation|Enter
Animation|Previous / next frame|, / .
Animation|First / last frame|Home / End
Animation|New frame|Alt+N
Animation|Delete frame|Alt+C
Animation|Duplicate cel|Alt+D
Animation|Duplicate linked cel|Alt+M
Animation|New layer|Shift+N
Animation|Toggle timeline|Tab
`},
premiere:{name:'Premiere Pro',url:'https://helpx.adobe.com/premiere-pro/using/keyboard-shortcuts.html',rows:`
Tools|Selection|V
Tools|Track select forward|A
Tools|Ripple edit|B
Tools|Rolling edit|N
Tools|Rate stretch|R
Tools|Razor|C
Tools|Slip|Y
Tools|Slide|U
Tools|Pen|P
Tools|Hand|H
Tools|Zoom|Z
Tools|Type|T
Playback|Play / stop|Space
Playback|Shuttle back / stop / forward|J / K / L
Playback|Previous / next edit point|Up / Down
Playback|Step back / forward one frame|Left / Right
Playback|Match frame|F
Marking|Mark in / out|I / O
Marking|Mark clip|X
Marking|Clear in and out|Ctrl+Shift+X
Marking|Add marker|M
Editing|Add edit (cut at playhead)|Ctrl+K
Editing|Add edit to all tracks|Ctrl+Shift+K
Editing|Ripple delete|Shift+Delete|Opt+Delete
Editing|Ripple trim previous edit to playhead|Q
Editing|Ripple trim next edit to playhead|W
Editing|Insert|,
Editing|Overwrite|.
Editing|Lift|;
Editing|Extract|'
Editing|Link / unlink|Ctrl+L
Editing|Speed / duration|Ctrl+R
Editing|Apply default video transition|Ctrl+D
Editing|Apply default audio transition|Ctrl+Shift+D
Editing|Apply default audio and video transitions|Shift+D
Editing|Duplicate clip while dragging|Alt+drag
Timeline|Zoom in / out|= / -
Timeline|Zoom to sequence|\\
Timeline|Toggle snapping|S
Timeline|Render effects in to out|Enter|Return
Panels|Project / Source / Timeline / Program|Shift+1 / 2 / 3 / 4
Panels|Effect Controls / Effects|Shift+5 / Shift+7
Panels|Maximize panel under cursor|\`
File|New sequence|Ctrl+N
File|Import|Ctrl+I
File|Export media|Ctrl+M
General|Undo / redo|Ctrl+Z / Ctrl+Shift+Z
`},
resolve:{name:'DaVinci Resolve',url:'https://documents.blackmagicdesign.com/UserManuals/DaVinci-Resolve-15-Keyboard-Shortcuts.pdf',rows:`
Pages|Media / Cut / Edit / Fusion|Shift+2 / 3 / 4 / 5
Pages|Color / Fairlight / Deliver|Shift+6 / 7 / 8
Tools|Selection mode|A
Tools|Trim edit mode|T
Tools|Blade edit mode|B
Playback|Play / stop|Space
Playback|Play reverse / stop / play forward|J / K / L
Playback|Previous / next edit|Up / Down
Playback|Previous / next frame|Left / Right
Playback|First / last frame|; / '
Playback|Previous / next marker|Shift+Up / Shift+Down
Playback|Match frame|F
Marking|Mark in / out|I / O
Marking|Mark clip|X
Marking|Clear in and out|Alt+X
Marking|Add marker|M
Marking|Modify marker|Shift+M
Marking|Delete marker|Alt+M
Editing|Split clip at playhead (razor)|Ctrl+B
Editing|Ripple delete|Shift+Backspace|Shift+Delete
Editing|Insert / overwrite|F9 / F10
Editing|Replace / place on top|F11 / F12
Editing|Add default transition|Ctrl+T
Editing|Retime controls|Ctrl+R
Editing|Paste attributes|Alt+V
Timeline|Toggle snapping|N
Timeline|Linked selection|Ctrl+Shift+L
Timeline|Link / unlink clips|Ctrl+Alt+L
Timeline|Zoom in / out|Ctrl+= / Ctrl+-
Timeline|Zoom to fit|Shift+Z
Color|Add serial node|Alt+S
Color|Add parallel node|Alt+P
Color|Bypass all grades|Shift+D
General|Import media|Ctrl+I
General|Keyboard customization|Ctrl+Alt+K
General|Undo / redo|Ctrl+Z / Ctrl+Shift+Z
`},
photoshop:{name:'Photoshop',url:'https://helpx.adobe.com/photoshop/using/default-keyboard-shortcuts.html',rows:`
Tools|Move|V
Tools|Marquee|M
Tools|Lasso|L
Tools|Quick selection / magic wand|W
Tools|Crop|C
Tools|Eyedropper|I
Tools|Healing brush / spot healing|J
Tools|Brush|B
Tools|Clone stamp|S
Tools|History brush|Y
Tools|Eraser|E
Tools|Gradient / paint bucket|G
Tools|Dodge / burn|O
Tools|Pen|P
Tools|Type|T
Tools|Path selection|A
Tools|Shapes|U
Tools|Hand (or hold Space)|H
Tools|Zoom|Z
Tools|Rotate view|R
Tools|Cycle tools in the same group|Shift+tool key
Colour|Default colours|D
Colour|Swap foreground / background|X
Colour|Quick mask|Q
Brush|Smaller / larger brush|[ / ]
Brush|Softer / harder brush|Shift+[ / Shift+]
File|New|Ctrl+N
File|Open|Ctrl+O
File|Save|Ctrl+S
File|Save as|Ctrl+Shift+S
File|Export as|Ctrl+Alt+Shift+W
Edit|Undo (repeat for more steps)|Ctrl+Z
Edit|Redo|Ctrl+Shift+Z
Edit|Free transform|Ctrl+T
Edit|Fill dialog|Shift+F5
Edit|Fill with foreground / background|Alt+Backspace / Ctrl+Backspace
Layers|New layer|Ctrl+Shift+N
Layers|New layer via copy|Ctrl+J
Layers|Group layers|Ctrl+G
Layers|Merge down|Ctrl+E
Layers|Stamp visible to new layer|Ctrl+Alt+Shift+E
Layers|Create clipping mask|Ctrl+Alt+G
Selection|Select all|Ctrl+A
Selection|Deselect|Ctrl+D
Selection|Reselect|Ctrl+Shift+D
Selection|Invert selection|Ctrl+Shift+I
Adjustments|Levels|Ctrl+L
Adjustments|Curves|Ctrl+M
Adjustments|Hue / saturation|Ctrl+U
Adjustments|Colour balance|Ctrl+B
Adjustments|Invert|Ctrl+I
Adjustments|Desaturate|Ctrl+Shift+U
Image|Image size|Ctrl+Alt+I
Image|Canvas size|Ctrl+Alt+C
View|Zoom in / out|Ctrl++ / Ctrl+-
View|Fit on screen|Ctrl+0
View|100%|Ctrl+1
View|Rulers|Ctrl+R
View|Grid|Ctrl+'
View|Guides|Ctrl+;
View|Cycle screen modes|F
View|Hide panels|Tab
`},
aftereffects:{name:'After Effects',url:'https://helpx.adobe.com/after-effects/using/keyboard-shortcuts-reference.html',rows:`
Tools|Selection|V
Tools|Hand (or hold Space)|H
Tools|Zoom|Z
Tools|Rotation|W
Tools|Camera tools|C
Tools|Pan behind (anchor point)|Y
Tools|Shape tools|Q
Tools|Pen|G
Tools|Type|Ctrl+T
Tools|Brush / clone / eraser|Ctrl+B
Tools|Roto brush|Alt+W
Layer properties|Position|P
Layer properties|Scale|S
Layer properties|Rotation|R
Layer properties|Opacity|T
Layer properties|Anchor point|A
Layer properties|Show animated properties|U
Layer properties|Show modified properties|U U
Layer properties|Effects|E
Layer properties|Mask path / feather|M / F
Layer properties|Audio levels|L
Keyframes|Add keyframe for a property|Alt+Shift+property key
Keyframes|Easy ease|F9
Keyframes|Easy ease in / out|Shift+F9 / Ctrl+Shift+F9
Keyframes|Previous / next keyframe|J / K
Layers|Trim in / out point to current time|Alt+[ / Alt+]
Layers|Move in / out point to current time|[ / ]
Layers|Split layer|Ctrl+Shift+D
Layers|Precompose|Ctrl+Shift+C
Layers|Duplicate|Ctrl+D
Layers|Fit layer to composition|Ctrl+Alt+F
Layers|Enable time remapping|Ctrl+Alt+T
Layers|New solid|Ctrl+Y
Layers|New null|Ctrl+Alt+Shift+Y
Layers|New camera|Ctrl+Alt+Shift+C
Layers|New light|Ctrl+Alt+Shift+L
Time|Preview|Space
Time|Start / end of composition|Home / End
Time|Previous / next frame|PgUp / PgDn
Time|Set work area start / end|B / N
Composition|New composition|Ctrl+N
Composition|Composition settings|Ctrl+K
Composition|Add selected item to composition|Ctrl+/
Composition|Add to render queue|Ctrl+M
Composition|Add to Media Encoder queue|Ctrl+Alt+M
General|New project|Ctrl+Alt+N
General|Open project|Ctrl+O
General|Undo / redo|Ctrl+Z / Ctrl+Shift+Z
General|Deselect all|F2
General|Preferences|Ctrl+Alt+;
Panels|Project panel|Ctrl+0
Panels|Render queue panel|Ctrl+Alt+0
Panels|Effect controls panel|F3
`},
painter:{name:'Substance 3D Painter',url:'https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/settings/shortcuts',rows:`
Modes|Baking / painting / rendering mode|F8 / F9 / F10
Viewport|3D + 2D layout|F1
Viewport|3D only / 2D only|F2 / F3
Viewport|Swap 2D and 3D views|F4
Viewport|Hide interface|Tab
Viewport|Isolate current texture set|Alt+Q
Viewport|Show next channel|C
Viewport|Show material|M
Camera|Rotate camera|Alt+Left mouse
Camera|Pan camera|Alt+Middle mouse
Camera|Zoom camera|Alt+Right mouse
Camera|Frame mesh|F
Camera|Rotate environment light|Shift+Right mouse drag
Tools|Paint|1
Tools|Eraser|2
Tools|Projection|3
Tools|Translate / rotate / scale (manipulator)|W / E / R
Tools|Show / hide manipulator|Q
Tools|Cycle manipulator space|T
Tools|Larger / smaller manipulator|+ / -
Tools|Warp edit mode|Shift+V
Painting|Paint a straight line|Shift+Left mouse
Painting|Straight line with angle snapping|Ctrl+Shift+Left mouse
Painting|Invert quick mask|I
Layers|Copy / paste layer|Ctrl+C / Ctrl+V
Layers|Duplicate layer|Ctrl+D
Layers|Group layers|Ctrl+G
Layers|Delete layer|Delete
Project|New project|Ctrl+N
Project|Open project|Ctrl+O
Project|Save project|Ctrl+S
Project|Close project|Ctrl+F4|Cmd+W
Project|Bake mesh maps|Ctrl+Shift+B
Project|Export textures|Ctrl+Shift+E
Project|Undo / redo|Ctrl+Z / Ctrl+Y
`}
};

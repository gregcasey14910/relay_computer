# Import the reference STEP files into one FreeCAD document, with the v1 bracket
# placed where it mounts on the rev 6 board.
#   "D:\Program Files\freecad\bin\freecadcmd.exe" import_reference.py
# Output: reference/reference.FCStd plus a fit report on stdout.
#
# Board coordinates (EasyEDA export): PCB in the XY plane, top copper at Z=1.59,
# front edge along Y = -165.04 (the LED edge), X runs along the front edge.
# Bracket v1 (Fusion export): faceplate in the YZ plane (X 0..5), long axis Z,
# PCB flange in the XZ plane (Y 27.0..30.7) sticking out toward -X.
# The three 3.5 mm flange holes match board holes (0,-160.02) (116.84,-160.02)
# (89.92,-146.81): board = R * bracket + T with
#   x_board =  z_br - Z0 ,  y_board = -x_br - 165.04 ,  z_board = 27.0 - y_br
# i.e. the board's bottom face sits on the flange face at y_br = 27.0.
import os
import FreeCAD as App
import Import, Part

HERE = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(HERE, "reference")
PCB = os.path.join(REF, "3D_PCB_2026-12-09 (1).step")
BRK = os.path.join(REF, "bracket.step")
OUT = os.path.join(REF, "reference.FCStd")

doc = App.newDocument("reference")

def load(path, label):
    before = set(o.Name for o in doc.Objects)
    Import.insert(path, doc.Name)
    new = [o for o in doc.Objects if o.Name not in before]
    grp = doc.addObject("App::DocumentObjectGroup", label)
    for o in new:
        if not any(p in new for p in o.InList):
            grp.addObject(o)
    return new

def fmt(bb):
    return "X %.2f..%.2f  Y %.2f..%.2f  Z %.2f..%.2f" % (
        bb.XMin, bb.XMax, bb.YMin, bb.YMax, bb.ZMin, bb.ZMax)

brk_objs = load(BRK, "Bracket_v1")
pcb_objs = load(PCB, "PCB_rev6")
doc.recompute()

# --- keep only the front of the PCB: everything with Y < CUT_Y, sliced at CUT_Y ---
# Front edge is Y = -165.04; the bracket flange reaches 25.4 mm in. Parts that
# straddle the line (relays) are cut; everything behind it is dropped.
CUT_Y = -125.0
KEEP = ("Board", "TopSilkscreen", "BottomSilkscreen")
# not fitted on board #2 (ESP32 drives the selects/loads) - see BOARD2_BUILD.md
DNP = {"MK17", "MK18", "CK1", "CK2", "CK3", "CK4", "K36", "K37",
       "MD17", "MD18", "CD1", "CD2", "CD3", "CD4", "D36", "D37",
       "BUZ1"}   # BUZ1: not fitted on board #2 (bracket C11)
keep_box = Part.makeBox(400, CUT_Y + 400, 100, App.Vector(-200, -400, -50))
front = doc.addObject("App::DocumentObjectGroup", "PCB_front")
front_objs = []
for o in pcb_objs:
    lab = o.Label.split("~")
    is_instance = o.TypeId == "App::Part" and len(lab) >= 4      # REF~footprint~model~id
    is_layer = o.Label.startswith(KEEP)
    if not (is_instance or is_layer):
        continue
    if lab[0] in DNP:
        continue
    s = o.Shape.copy()
    if o.TypeId != "App::Part":
        s.Placement = o.getGlobalPlacement()
    if s.isNull() or s.BoundBox.YMin >= CUT_Y:
        continue
    if s.BoundBox.YMax > CUT_Y:
        s = s.common(keep_box)
        if s.isNull() or s.Volume < 1e-6 and s.Area < 1e-6:
            continue
    f = doc.addObject("Part::Feature", lab[0])
    f.Shape = s
    front.addObject(f)
    front_objs.append(f)
# drop the full PCB import
for o in sorted(pcb_objs, key=lambda o: -len(o.OutListRecursive)):
    try:
        doc.removeObject(o.Name)
    except Exception:
        pass
for g in [g for g in doc.Objects if g.Label == "PCB_rev6"]:
    doc.removeObject(g.Name)
doc.recompute()
pcb_objs = front_objs
print("PCB front: %d parts kept (Y < %.1f)" % (len(front_objs), CUT_Y))

bracket = [o for o in brk_objs if o.Label == "bracket"][0]
board = [o for o in pcb_objs if o.Label.startswith("Board")][0]

# flange holes in bracket coords (dia 3.5, axis Y) -> derive Z0 from the two outer ones
holes_br = sorted([(f.Surface.Center.z, f.Surface.Center.x) for f in bracket.Shape.Faces
                   if isinstance(f.Surface, Part.Cylinder) and abs(f.Surface.Radius - 1.75) < 0.01],
                  key=lambda h: h[0])
holes_bd = [(0.0, -160.02), (89.92, -146.81), (116.84, -160.02)]
Z0 = sum(zb - xb for (zb, _), (xb, _) in zip(holes_br, holes_bd)) / 3.0

rot = App.Rotation(App.Matrix(0, 0, 1, 0,
                              -1, 0, 0, 0,
                              0, -1, 0, 0,
                              0, 0, 0, 1))
pl = App.Placement(App.Vector(-Z0, -165.04, 27.0), rot)
# the bracket may sit inside a Part container: move its top-level parent
top = bracket
while top.InList and top.InList[0].TypeId == "App::Part":
    top = top.InList[0]
top.Placement = pl.multiply(top.Placement)
doc.recompute()

print("Z0 = %.3f" % Z0)
print("BOARD   :", fmt(board.Shape.BoundBox))
print("BRACKET :", fmt(bracket.Shape.BoundBox))
for (zb, xb), (bx, by) in zip(holes_br, holes_bd):
    p = pl.multVec(App.Vector(xb, 28.9, zb)) if top is bracket else None
    if p is not None:
        print("flange hole -> board (%.2f, %.2f)   board hole (%.2f, %.2f)" % (p.x, p.y, bx, by))
common = bracket.Shape.common(board.Shape)
print("bracket/board overlap volume: %.2f mm3" % common.Volume)

# --- 0.96" 128x64 OLED module in the faceplate window (C6, Greg 2026-12-09) ---
# v1 window, bracket coords: pocket from the back (x_br 0..3.6) y_br 3.81..34.29,
# z_br 120.14..150.11; through-opening (x_br 3.6..5) y_br 4.37..32.93,
# z_br 124.59..144.77.  OLED STEP: module PCB X +-14.2, Y +-13.7, top face Z 1.2;
# glass X +-13.3, Y -9.5..9.7, Z 1.2..2.7 (+0.2 film); header along +Y.
# Placement (Greg): glass long side horizontal, HEADER AT THE TOP, glass top
# up INTO the window opening (module PCB on the ledge), module DRESSED LEFT
# (seen from the front = toward -y_br, against the pocket wall), glass centred
# vertically in the opening.
OLED = os.path.join(REF, "oled_096_128x64.step")
LEDGE, POCKET_Y0 = 3.6, 3.81
WIN_Z0, WIN_Z1 = 124.59, 144.77
GLASS_Y0, GLASS_Y1 = -9.5, 9.7
oled_objs = load(OLED, "OLED_096")
# oled -> bracket: X_o -> +y_br, Y_o (header) -> +z_br (up), Z_o (face) -> +x_br (front)
o2br = App.Placement(App.Vector(LEDGE - 1.2,                                   # PCB top on the ledge
                                POCKET_Y0 + 14.2,                              # dressed left
                                (WIN_Z0 + WIN_Z1) / 2 - (GLASS_Y0 + GLASS_Y1) / 2),  # glass centred
                     App.Rotation(App.Matrix(0, 0, 1, 0,     # x_br = Z_o
                                             1, 0, 0, 0,     # y_br = X_o
                                             0, 1, 0, 0,     # z_br = Y_o
                                             0, 0, 0, 1)))
oled_pl = pl.multiply(o2br)          # pl = bracket -> board (above)
for o in oled_objs:
    if hasattr(o, "Placement") and not any(p in oled_objs for p in o.InList):
        o.Placement = oled_pl.multiply(o.Placement)
doc.recompute()
def global_shape(o):
    s = o.Shape.copy()
    s.Placement = o.getGlobalPlacement()
    return s

oled_shape = Part.makeCompound([global_shape(o) for o in oled_objs
                                if o.TypeId.startswith("Part::") and not o.Shape.isNull()])
if oled_shape.BoundBox.XMin < 50:
    raise SystemExit("OLED placement did not apply")
print("OLED    :", fmt(oled_shape.BoundBox))
print("OLED/board   overlap: %.2f mm3" % oled_shape.common(board.Shape).Volume)
print("OLED/bracket overlap: %.2f mm3" % oled_shape.common(bracket.Shape).Volume)
obb = oled_shape.BoundBox
for o in pcb_objs:
    if o.Label.startswith(KEEP):
        continue
    if not o.Shape.BoundBox.intersect(obb):
        continue
    v = oled_shape.common(o.Shape).Volume
    if v > 0.01:
        print("OLED hits %-8s %.1f mm3" % (o.Label.split("~")[0], v))

# --- ESP32-C3 Super Mini (U1) --------------------------------------------------
# U1 has no 3D model in the EasyEDA export and FreeCAD does not import the
# silkscreen, so the position comes from Greg's PCB screenshot (2026-12-09),
# calibrated on hole H5 (0,-160.02) and R106: USB-C silkscreen rectangle centred
# X ~12.5, its front ~0.5 mm past the board edge (Y ~ -165.5). Module sits flat
# on the PCB top (castellated pads), USB facing the front edge.  +-0.5 mm:
# replace with U1's exact X/Y from EasyEDA when available.
ESP_X, ESP_USB_FRONT_Y = 12.45, -165.5
ESP = os.path.join(REF, "esp32c3_supermini_simple.step")
if os.path.exists(ESP):
    esp_objs = load(ESP, "ESP32C3_SuperMini_U1")
    # stand-in model: USB face at Y = -12.56, PCB bottom at Z = 0
    esp_pl = App.Placement(App.Vector(ESP_X, ESP_USB_FRONT_Y + 12.56, 1.59), App.Rotation())
    for o in esp_objs:
        if hasattr(o, "Placement") and not any(p in esp_objs for p in o.InList):
            o.Placement = esp_pl.multiply(o.Placement)
    doc.recompute()
    esp_shape = Part.makeCompound([global_shape(o) for o in esp_objs
                                   if o.TypeId.startswith("Part::") and not o.Shape.isNull()])
    print("ESP32   :", fmt(esp_shape.BoundBox))
    print("ESP/board   overlap: %.2f mm3" % esp_shape.common(board.Shape).Volume)
    print("ESP/bracket overlap: %.2f mm3  (v1 has no USB opening)" % esp_shape.common(bracket.Shape).Volume)
    ebb = esp_shape.BoundBox
    for o in pcb_objs:
        if not o.Label.startswith(KEEP) and o.Shape.BoundBox.intersect(ebb):
            v = esp_shape.common(o.Shape).Volume
            if v > 0.01:
                print("ESP hits %-8s %.1f mm3" % (o.Label, v))

doc.saveAs(OUT)
print("saved", OUT)

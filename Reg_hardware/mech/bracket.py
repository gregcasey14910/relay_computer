# Front bracket v2: v1 (Fusion STEP) + the changes in BRACKET_V2_CHANGES.md.
#   "D:\Program Files\freecad\bin\freecadcmd.exe" bracket.py
# Writes out/bracket_v2.step, out/bracket_v2.stl and out/bracket_v2_assembly.FCStd
# (reference.FCStd + Bracket_v2), and prints a fit check.
#
# Coordinates: work in v1 BRACKET coordinates (faceplate X 0..5, front face at
# X = 5, long axis Z, PCB flange at Y 27.0..30.7). Seen from the front, +Y is
# to the RIGHT and +Z is UP; Y > 27 is below the PCB. import_reference.py has
# the bracket -> board transform.
import os
import FreeCAD as App
import Import, Part, Mesh

HERE = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(HERE, "reference")
OUTD = os.path.join(HERE, "out")
os.makedirs(OUTD, exist_ok=True)

# ---------------------------------------------------------------- parameters
FACE_X0, FACE_X1 = 0.0, 5.0            # faceplate back / front face
REG_HOLE_D = 5.5                        # register LED hole diameter (v1)
REG_PITCH = 6.35                        # vertical pitch (v1)
REG_Z = [70.9 + i * REG_PITCH for i in range(8)]   # 8 rows (v1)
REG_COLS_V1 = (16.4, 24.4)              # v1 column positions (Y)
CTRL_COLS = (14.8, 22.8, 30.8)          # control LED hole columns (v1)
REG_COLS = (CTRL_COLS[0], CTRL_COLS[1]) # C7: line up with the left 4 control holes

# bracket -> board transform (see import_reference.py)
Z0 = 31.746
BR2BD = App.Placement(App.Vector(-Z0, -165.04, 27.0),
                      App.Rotation(App.Matrix(0, 0, 1, 0, -1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 0, 1)))

def clean(s):
    # merge coplanar seam faces; keep the shape as-is if OCC's FuseEdges fails
    try:
        return s.removeSplitter()
    except Exception:
        return s

def hole(y, z, d, x0=FACE_X0 - 1, x1=FACE_X1 + 1):
    return Part.makeCylinder(d / 2, x1 - x0, App.Vector(x0, y, z), App.Vector(1, 0, 0))

def plug(y, z, d):
    """Solid that exactly refills a v1 through-hole in the faceplate."""
    return Part.makeCylinder(d / 2 + 0.01, FACE_X1 - FACE_X0, App.Vector(FACE_X0, y, z),
                             App.Vector(1, 0, 0))

# ---------------------------------------------------------------- v1 base
v1 = Part.Shape()
v1.read(os.path.join(REF, "bracket.step"))
v1 = v1.Solids[0]
br = v1.copy()

# ---------------------------------------------------------------- C7
# Move the 16 register LED holes left to the control-LED columns.
plugs = [plug(y, z, REG_HOLE_D) for y in REG_COLS_V1 for z in REG_Z]
br = clean(br.fuse(plugs))
br = clean(br.cut([hole(y, z, REG_HOLE_D) for y in REG_COLS for z in REG_Z]))

# ---------------------------------------------------------------- C8
# Enlarge the PCB flange (strength): shrink the LED slot behind the faceplate to
# X SLOT_X0..SLOT_X1 (board X), and push the flange's back edge to FLANGE_D.
# The profile is drawn in the board plane as (board X, d = mm back from the
# front edge), then extruded through the flange thickness (y_br 27.0..30.7).
SLOT_X0, SLOT_X1 = 23.9, 87.35   # C8 blue / red lines (v1: 8.9 .. 118.6 taper)
SLOT_D = 6.7                     # slot depth behind the faceplate (v1)
FLANGE_D = 36.0                  # C8 green line (v1: 14.2)
FL_RIGHT_X = 3.8                 # vertical side, clear of the header pins at X 0.8
LOBE_X, LOBE_D = 94.0, 25.4      # where the green line meets the v1 lobe
R_CONVEX, R_CONCAVE, R_SLOT = 5.0, 3.0, 2.0
FL_Y0 = 27.0                     # flange top = PCB bottom contact (fixed)
FL_Y1 = 32.0                     # C14-3: flange 5.0 thick, grown DOWNWARD (v1 30.7)
# C14 strengthening, all on the underside (y_br > FL_Y1, away from the PCB);
# the faceplate runs down to y_br 37.3, so ribs stop at RIB_Y1
RIB_Y1 = 37.0
GUSSET_X = (10.0, 44.0, 58.0, 72.0, 84.0)   # board X; clear of screw heads (X 0,
                                            # 89.9, 116.8), C10 window, OLED pocket
GUSSET_T, GUSSET_L = 3.0, 12.0              # thickness, length along the flange
FILLET_R = 3.0                              # underside flange/faceplate corner
LIP_T = 3.0                                 # back-edge lip thickness (d)
FL_X0, FL_X1 = -5.1, 121.9       # C12: flange sides = v1's outer sides (board edges)
# C10 window (board X / d): control-LED pins X 25.47..32.95 d 2.5..7.6,
# LED_5V/VDD X 25.40/27.94 d 11.4/15.2, CON1 X 34.29 d 14.0..21.5; +2 mm margin
WIN_X0, WIN_X1, WIN_D = 23.9, 36.3, 23.5
# C9 relief channel under the register-LED solder joints (rows d 2.48 / 5.02,
# pins X 38.10..85.09): blind, from the PCB-contact face
CH_X0, CH_X1, CH_D0, CH_D1, CH_DEPTH = 36.6, 86.6, 0.98, 6.52, 2.0
# C11 (red): no relief pockets in the lobe - BUZ1 and the relays at X 96..115
# are not fitted on board #2
RELIEF_SKIP_X = 88.0

def poly(pts):
    """Planar face in the (X, d) plane, z = 0, normal +Z."""
    w = Part.makePolygon([App.Vector(x, d, 0) for x, d in pts] + [App.Vector(pts[0][0], pts[0][1], 0)])
    f = Part.Face(w)
    if f.normalAt(0, 0).z < 0:
        f.reverse()
    return f

def prism(f):
    """Thin solid (z -0.5..0.5) from a planar face: 3D booleans are robust."""
    s = f.extrude(App.Vector(0, 0, 1))
    s.translate(App.Vector(0, 0, -0.5))
    return s

def flat(solid):
    """Back to ONE planar face (outer boundary + holes) at z = 0."""
    wires = solid.slice(App.Vector(0, 0, 1), 0.0)
    wires.sort(key=lambda w: -Part.Face(w).Area)
    f = Part.Face(wires[0])
    for w in wires[1:]:
        f = f.cut(Part.Face(w)).Faces[0]
    if f.normalAt(0, 0).z < 0:
        f.reverse()
    return f

def rounded(face, r_concave, r_convex):
    f = face
    if r_concave > 0:
        f = f.makeOffset2D(r_concave, join=0).makeOffset2D(-r_concave, join=0)
        f = flat(prism(f.Faces[0]))
    if r_convex > 0:
        f = f.makeOffset2D(-r_convex, join=0).makeOffset2D(r_convex, join=0)
        f = flat(prism(f.Faces[0]))
    return f

def rrect(x0, d0, x1, d1, r):
    return rounded(poly([(x0, d0), (x1, d0), (x1, d1), (x0, d1)]), 0, r)

# bracket <-> profile plane, both proper rotations (det +1):
#   X = z_br - Z0,  d = -x_br,  z = -(y_br - y_ref)
def br_to_plane(y_ref):
    return App.Matrix(0, 0, 1, -Z0,
                      -1, 0, 0, 0,
                      0, -1, 0, y_ref,
                      0, 0, 0, 1)

def plane_to_br(y_ref):
    return App.Matrix(0, -1, 0, 0,
                      0, 0, -1, y_ref,
                      1, 0, 0, Z0,
                      0, 0, 0, 1)

# v1 flange outline from a mid-plane slice (outer wire only), in (X, d)
YMID = (FL_Y0 + FL_Y1) / 2
sec = v1.slice(App.Vector(0, 1, 0), YMID)
outer = max(sec, key=lambda w: w.BoundBox.DiagonalLength)
v1_face = Part.Face(outer)
v1_face.transformShape(br_to_plane(YMID))      # rigid: keeps lines/arcs exact (no B-splines)
v1_face = v1_face if v1_face.normalAt(0, 0).z > 0 else v1_face.reversed()

HALF = prism(poly([(-200, 0), (300, 0), (300, 200), (-200, 200)]))   # d >= 0
grow = poly([(FL_RIGHT_X, 8.0), (FL_RIGHT_X, FLANGE_D), (LOBE_X - 9.0, FLANGE_D),
             (LOBE_X, LOBE_D), (LOBE_X + 12.0, LOBE_D), (LOBE_X + 12.0, 8.0)])
band = poly([(FL_RIGHT_X - 1.0, 8.0), (FL_RIGHT_X - 1.0, 14.2), (LOBE_X + 12.0, 14.2), (LOBE_X + 12.0, 8.0)])
fill = poly([(0.0, 0.0), (120.0, 0.0), (120.0, SLOT_D + 1.0), (0.0, SLOT_D + 1.0)])
# temporary strip standing in for the faceplate, so corners at d = 0 become
# concave fillets instead of being eroded; removed again by the d >= 0 crop
face_strip = poly([(-15.0, -3.0), (132.0, -3.0), (132.0, 0.0), (-15.0, 0.0)])

# C12: regular shape - one rectangle across the full flange width (v1's outer
# sides X -5.1 .. 121.9), FLANGE_D deep; replaces C8's green-line outline/lobe
rect = poly([(FL_X0, 0.0), (FL_X1, 0.0), (FL_X1, FLANGE_D), (FL_X0, FLANGE_D)])
solid = prism(v1_face).common(HALF)
solid = solid.fuse([prism(rect), prism(fill), prism(face_strip)])
# C9 (blue/yellow): the LED slot is CLOSED - the flange joins the faceplate along
# its whole length. (C8's slot X SLOT_X0..SLOT_X1 is no longer cut.)
# C10 (green): through-opening around the bottom control-LED pins, LED_5V/VDD and
# CON1, from the faceplate back; also clears the bottom-mounted control LED bodies.
solid = solid.cut(prism(rrect(WIN_X0, 0.0, WIN_X1, WIN_D, R_SLOT)))
prof = rounded(flat(solid), R_CONCAVE, R_CONVEX)
prof = flat(prism(prof).common(HALF))                                # behind faceplate
print("C8 flange profile: area %.0f mm2, X %.1f..%.1f, d %.1f..%.1f" % (
    prof.Area, prof.BoundBox.XMin, prof.BoundBox.XMax, prof.BoundBox.YMin, prof.BoundBox.YMax))
# profile plane z = 0 maps to y_br = FL_Y0; thickness goes +y_br (= -z)
flange = prof.extrude(App.Vector(0, 0, FL_Y1 - FL_Y0))               # z 0 .. 3.7 (outward normal)
flange.translate(App.Vector(0, 0, -(FL_Y1 - FL_Y0)))                 # z -3.7 .. 0
flange = Part.Solid(flange.Shells[0]) if flange.ShapeType != "Solid" else flange
if flange.Volume < 0:
    flange.complement()
flange.transformShape(plane_to_br(FL_Y0))                            # rigid move
# keep ONLY v1's faceplate (x_br >= 0); the v1 flange is dropped entirely so no
# old outline / seam edges survive - the new flange replaces it
br = br.Solids[0].common(Part.makeBox(20, 100, 260, App.Vector(0, -30, -30))).Solids[0]
fused = br.fuse(flange)
if not fused.Solids:                       # plain fuse can fail on coincident faces
    fused = br.multiFuse([flange], 1e-3)   # fuzzy fuse
br = clean(fused)
# re-cut the three 3.5 mm PCB screw holes (board coords -> bracket coords)
for X, d in ((0.0, 5.02), (89.92, 18.23), (116.84, 5.02)):
    br = br.cut(Part.makeCylinder(1.75, 10, App.Vector(-d, FL_Y0 - 3, X + Z0), App.Vector(0, 1, 0)))
br = clean(br)
C8_PROFILE = prof

# C10: window through the finished flange (also trims the screw-boss area cleanly)
win = rrect(WIN_X0, 0.0, WIN_X1, WIN_D, R_SLOT)
win = win.extrude(App.Vector(0, 0, -(FL_Y1 - FL_Y0 + 1.0)))          # z 0 .. -4.7
win.transformShape(plane_to_br(FL_Y0 - 0.5))                         # y_br 26.5 .. 31.2
br = clean(br.Solids[0].cut(win))

# C9: blind relief channel for the register-LED solder joints (slot is closed)
ch = rrect(CH_X0, CH_D0, CH_X1, CH_D1, (CH_D1 - CH_D0) / 2 - 0.01)
ch = ch.extrude(App.Vector(0, 0, -(CH_DEPTH + 0.5)))                 # z 0 .. -2.5
ch.transformShape(plane_to_br(FL_Y0 - 0.5))                          # y_br 26.5 .. 29.0
br = clean(br.Solids[0].cut(ch))

# ---------------------------------------------------------------- C8a
# Solder-joint relief: a blind pocket in the flange face that touches the PCB
# bottom, under every through-hole pin the flange covers (drill holes read
# from the PCB in reference.FCStd; mounting holes >= 2.5 mm are skipped).
RELIEF_D, RELIEF_DEPTH = 3.0, 2.0
_ref = App.openDocument(os.path.join(REF, "reference.FCStd"))
_board = [o for o in _ref.Objects if o.Label == "Board"][0].Shape
PCB_HOLES = sorted({(round(f.Surface.Center.x, 2), round(f.Surface.Center.y, 2), round(f.Surface.Radius * 2, 2))
                    for f in _board.Faces if isinstance(f.Surface, Part.Cylinder)
                    and abs(f.Surface.Axis.z) > 0.99 and 0.75 <= f.Surface.Radius * 2 < 2.5})
App.closeDocument(_ref.Name)
def relief_cyl(X, d):
    return Part.makeCylinder(RELIEF_D / 2, RELIEF_DEPTH + 0.5, App.Vector(-d, FL_Y0 - 0.5, X + Z0),
                             App.Vector(0, 1, 0))

need = []
for X, Y, dia in PCB_HOLES:
    if X > RELIEF_SKIP_X:          # C11: lobe parts not fitted - keep it solid
        continue
    d = Y + 165.04
    if relief_cyl(X, d).common(br).Volume > 1e-3:
        need.append((X, d))

# C13: pins closer than RELIEF_D merge into one straight slot (capsule) instead
# of a row of overlapping round pockets
groups = []
for p in need:
    hit = [g for g in groups if any((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 < (RELIEF_D + 0.1) ** 2 for q in g)]
    merged = [p] + [q for g in hit for q in g]
    groups = [g for g in groups if g not in hit] + [merged]
cuts, n_slots = [], 0
for g in groups:
    if len(g) == 1:
        cuts.append(relief_cyl(*g[0]))
        continue
    # capsule between the two farthest-apart pins (rows of pins are straight)
    a, b = max(((p, q) for p in g for q in g), key=lambda pq: (pq[0][0] - pq[1][0]) ** 2 + (pq[0][1] - pq[1][1]) ** 2)
    ca, cb = relief_cyl(*a), relief_cyl(*b)
    va, vb = App.Vector(-a[1], 0, a[0] + Z0), App.Vector(-b[1], 0, b[0] + Z0)
    axis = vb - va
    L = axis.Length
    side = App.Vector(axis.z, 0, -axis.x).normalize() * (RELIEF_D / 2)
    p0 = va + side
    pts = [p0, va - side, vb - side, vb + side, p0]
    face = Part.Face(Part.makePolygon([App.Vector(v.x, FL_Y0 - 0.5, v.z) for v in pts]))
    box = face.extrude(App.Vector(0, RELIEF_DEPTH + 0.5, 0))
    cuts.append(ca.fuse([cb, box]).removeSplitter())
    n_slots += 1
if cuts:
    br = clean(br.Solids[0].cut(cuts))
print("C8a/C13 solder relief: %d pins -> %d slots + %d round pockets (%.1f wide x %.1f deep)"
      % (len(need), n_slots, len(cuts) - n_slots, RELIEF_D, RELIEF_DEPTH))

# ---------------------------------------------------------------- C14
# Strengthening (Greg's items 1-4). Bracket coords: x_br = -d (behind the
# faceplate is x_br < 0), z_br = board X + Z0, underside = y_br > FL_Y1.
def zr(X0, X1):
    return X0 + Z0, X1 + Z0

ribs = []
# 1) gussets: triangle faceplate-back / flange-underside, overlapping both by 0.5
for X in GUSSET_X:
    z0 = X + Z0 - GUSSET_T / 2
    tri = Part.Face(Part.makePolygon([App.Vector(0.5, FL_Y1 - 0.5, z0),
                                      App.Vector(0.5, RIB_Y1, z0),
                                      App.Vector(-GUSSET_L, FL_Y1 - 0.5, z0),
                                      App.Vector(0.5, FL_Y1 - 0.5, z0)]))
    ribs.append(tri.extrude(App.Vector(0, 0, GUSSET_T)))
# 2) R3 fillet along the underside corner, wherever the flange meets the faceplate
for X0, X1 in ((FL_X0 + R_CONCAVE, WIN_X0 - R_SLOT), (WIN_X1 + R_SLOT, FL_X1 - R_CONCAVE)):
    za, zb = zr(X0, X1)
    sq = Part.makeBox(FILLET_R + 0.5, FILLET_R + 0.5, zb - za, App.Vector(-FILLET_R, FL_Y1 - 0.5, za))
    cyl = Part.makeCylinder(FILLET_R, zb - za, App.Vector(-FILLET_R, FL_Y1 + FILLET_R, za))
    ribs.append(sq.cut(cyl))
# 4) turned-down lip along the flange's back edge (inside the R5 back corners)
za, zb = zr(FL_X0 + R_CONVEX, FL_X1 - R_CONVEX)
lip = Part.makeBox(LIP_T, RIB_Y1 - FL_Y1 + 0.5, zb - za, App.Vector(-FLANGE_D, FL_Y1 - 0.5, za))
lip = lip.makeFillet(1.0, [e for e in lip.Edges if abs(e.tangentAt(e.FirstParameter).z) > 0.99
                          and e.BoundBox.YMin > FL_Y1])          # round the lip's lower edges
ribs.append(lip)
br = clean(br.Solids[0].multiFuse(ribs, 1e-3))
br = br.Solids[0] if len(br.Solids) == 1 else br
print("C14 strengthening: flange %.1f thick, %d gussets, R%.0f underside fillet, %.0fx%.0f back lip"
      % (FL_Y1 - FL_Y0, len(GUSSET_X), FILLET_R, LIP_T, RIB_Y1 - FL_Y1))

# ---------------------------------------------------------------- C5
# USB-C opening through the faceplate for the ESP32-C3 Super Mini (U1).
# Receptacle centre: board X ESP_X, USB_ZC above the PCB bottom (M5).
# Sized for bulky overmolded plugs; R USB_R corners.
ESP_X, USB_ZC = 12.45, 1.59 + 1.0 + 3.16 / 2       # PCB top + module PCB + half receptacle
USB_W, USB_H, USB_R = 13.0, 8.0, 2.0               # along board X / along board Z: 12 x 7 plug + 0.5/side (Greg 2026-12-09)
uz, uy = ESP_X + Z0, 27.0 - USB_ZC                  # bracket coords of the centre
ub = Part.makeBox(FACE_X1 - FACE_X0 + 2.0, USB_H, USB_W,
                  App.Vector(FACE_X0 - 0.01, uy - USB_H / 2, uz - USB_W / 2))
ub = ub.makeFillet(USB_R, [e for e in ub.Edges if abs(e.tangentAt(e.FirstParameter).x) > 0.99])
br = clean(br.Solids[0].cut(ub))
print("C5 USB opening %.0f x %.0f mm R%.0f centred board X %.2f, %.2f mm above PCB top"
      % (USB_W, USB_H, USB_R, ESP_X, USB_ZC - 1.59))

# ---------------------------------------------------------------- checks
assert br.isValid() and len(br.Solids) == 1, "bracket is not a single valid solid"
br = br.Solids[0]
n_reg = sum(1 for f in br.Faces if isinstance(f.Surface, Part.Cylinder)
            and abs(f.Surface.Radius - REG_HOLE_D / 2) < 0.01 and abs(f.Surface.Axis.x) > 0.99)
print("v1 volume %.0f mm3, v2 volume %.0f mm3" % (v1.Volume, br.Volume))
print("register-hole faces (5.5 mm, axis X): %d" % n_reg)
for y in REG_COLS:
    print("register column at bracket Y %.1f -> LED centreline %.1f mm above PCB top"
          % (y, (27.0 - y) - 1.59))
# minimum web between register holes and control holes / edges
print("left column to faceplate edge web: %.1f mm" % (REG_COLS[0] - REG_HOLE_D / 2))

# ---------------------------------------------------------------- outputs
br.exportStep(os.path.join(OUTD, "bracket_v2.step"))
Mesh.Mesh(br.tessellate(0.05)).write(os.path.join(OUTD, "bracket_v2.stl"))

refdoc = os.path.join(REF, "reference.FCStd")
if os.path.exists(refdoc):
    doc = App.openDocument(refdoc)
    placed = br.copy()
    placed.Placement = BR2BD
    f = doc.addObject("Part::Feature", "Bracket_v2")
    f.Shape = placed
    board = [o for o in doc.Objects if o.Label == "Board"]
    if board:
        print("v2/board overlap: %.2f mm3" % placed.common(board[0].Shape).Volume)
    doc.recompute()
    doc.saveAs(os.path.join(OUTD, "bracket_v2_assembly.FCStd"))
    print("saved", os.path.join(OUTD, "bracket_v2_assembly.FCStd"))
print("wrote out/bracket_v2.step and out/bracket_v2.stl")

# Fit checks for bracket v2 against the PCB front (run after bracket.py).
#   "D:\Program Files\freecad\bin\freecadcmd.exe" check_v2.py
# - every PCB drill hole (through-hole pin) covered by, or close to, the flange
# - overlaps with the OLED and ESP32
# - writes out/v2_bottom.png (view from below, like Greg's screenshot)
import os
import FreeCAD as App
import Part

HERE = os.path.dirname(os.path.abspath(__file__))
doc = App.openDocument(os.path.join(HERE, "out", "bracket_v2_assembly.FCStd"))
v2 = doc.getObject("Bracket_v2").Shape
board = [o for o in doc.Objects if o.Label == "Board"][0].Shape

# flange footprint on the board's bottom face (Z just below 0)
# (just below the pocket floors would hide the pins; slice at the contact face)
sec = v2.slice(App.Vector(0, 0, 1), -0.05)
# nesting: a wire inside an odd number of others is a hole (e.g. the LED slot)
wf = [Part.Face(w) for w in sec]
foot_faces = []
for i, f in enumerate(wf):
    depth = sum(1 for j, g in enumerate(wf) if j != i and g.Area > f.Area
                and g.isInside(f.Wires[0].Vertexes[0].Point, 1e-6, True))
    foot_faces.append((f, depth % 2 == 0))

holes = {}
for f in board.Faces:
    s = f.Surface
    if isinstance(s, Part.Cylinder) and abs(s.Axis.z) > 0.99 and s.Radius * 2 >= 0.75:
        holes[(round(s.Center.x, 2), round(s.Center.y, 2))] = s.Radius * 2

def covered(x, y):
    p = App.Vector(x, y, -0.05)
    n = sum(1 if solid else -1 for ff, solid in foot_faces if ff.isInside(p, 1e-6, False))
    return n > 0

def dist_to_edge(x, y):
    p = Part.Vertex(App.Vector(x, y, -0.05))
    return min(p.distToShape(w)[0] for w in sec)

under, near = [], []
for (x, y), d in sorted(holes.items()):
    if covered(x, y):
        under.append((x, y, d))
    else:
        e = dist_to_edge(x, y)
        if e < 2.0:
            near.append((x, y, d, e))
print("PCB drill holes UNDER the v2 flange: %d" % len(under))
for x, y, d in under:
    print("  hole %.2f at X %6.2f  Y %7.2f  (%.1f mm from front edge)" % (d, x, y, y + 165.04))
print("PCB drill holes within 2 mm OUTSIDE the flange edge: %d" % len(near))
for x, y, d, e in near:
    print("  hole %.2f at X %6.2f  Y %7.2f  edge gap %.2f mm" % (d, x, y, e))

for lab in ("OLED_096", "ESP32C3_SuperMini_U1"):
    grp = [o for o in doc.Objects if o.Label == lab]
    if grp:
        shapes = []
        for o in grp[0].Group:
            for c in [o] + list(getattr(o, "OutListRecursive", [])):
                if c.TypeId.startswith("Part::") and not c.Shape.isNull():
                    s = c.Shape.copy(); s.Placement = c.getGlobalPlacement(); shapes.append(s)
        comp = Part.makeCompound(shapes)
        print("%s / v2 overlap: %.2f mm3" % (lab, comp.common(v2).Volume))

# bottom-view drawing
import numpy as np
v, t = v2.tessellate(0.1)
np.save(os.path.join(HERE, "out", "_v2_tri.npy"), np.array([[list(v[i]) for i in tri] for tri in t]))
np.save(os.path.join(HERE, "out", "_holes.npy"), np.array([[x, y, d] for (x, y), d in holes.items()]))
bv, bt = board.tessellate(0.2)
np.save(os.path.join(HERE, "out", "_board_tri.npy"), np.array([[list(bv[i]) for i in tri] for tri in bt]))

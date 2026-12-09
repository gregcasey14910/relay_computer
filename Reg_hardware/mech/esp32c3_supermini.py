# Simple stand-in model of the ESP32-C3 Super Mini (for clearance work only).
# Writes reference/esp32c3_supermini_simple.step.  Replace with a vendor/GrabCAD
# STEP when available (https://grabcad.com/library/esp32-c3-super-mini-1).
#
# Model coords: PCB bottom at Z=0, top at Z=PCB_T. USB-C at the -Y end, centred
# on X; its front face overhangs the PCB edge by USB_OVERHANG.
# Dimensions from the common Super Mini drawing (22.52 x 18.0 mm board); USB-C
# receptacle is the usual 16-pin mid-mount-free SMT type (8.94 x 7.35 x 3.16).
import os
import FreeCAD as App, Part

PCB_L, PCB_W, PCB_T = 22.52, 18.0, 1.0      # Y length, X width, thickness
USB_W, USB_L, USB_H = 8.94, 7.35, 3.16      # receptacle width, depth, height
USB_OVERHANG = 1.3                          # past the PCB edge
PIN_PITCH, PIN_ROW_X = 2.54, 7.62           # 2 x 8 castellated pads, rows at +-X
BTN = (3.0, 4.0, 1.5)                       # BOOT / RESET tact switches

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "reference", "esp32c3_supermini_simple.step")

pcb = Part.makeBox(PCB_W, PCB_L, PCB_T, App.Vector(-PCB_W / 2, -PCB_L / 2, 0))
usb = Part.makeBox(USB_W, USB_L, USB_H,
                   App.Vector(-USB_W / 2, -PCB_L / 2 - USB_OVERHANG, PCB_T))
usb = usb.makeFillet(1.2, [e for e in usb.Edges
                           if abs(e.tangentAt(e.FirstParameter).y) > 0.99])
mcu = Part.makeBox(5.0, 5.0, 0.9, App.Vector(-2.5, 0.5, PCB_T))
btns = [Part.makeBox(*BTN, App.Vector(x - BTN[0] / 2, -PCB_L / 2 + USB_L - USB_OVERHANG + 1.0, PCB_T))
        for x in (-6.0, 6.0)]
ant = Part.makeBox(6.0, 2.0, 0.6, App.Vector(-3.0, PCB_L / 2 - 3.0, PCB_T))
shape = pcb.fuse([usb, mcu, ant] + btns).removeSplitter()
shape.exportStep(OUT)
bb = shape.BoundBox
print("wrote", OUT)
print("bbox X %.2f..%.2f Y %.2f..%.2f Z %.2f..%.2f" % (bb.XMin, bb.XMax, bb.YMin, bb.YMax, bb.ZMin, bb.ZMax))
print("USB-C opening centre (model coords): X 0, Z %.2f, face at Y %.2f" % (PCB_T + USB_H / 2, -PCB_L / 2 - USB_OVERHANG))

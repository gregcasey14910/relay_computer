# Register board front bracket (v2)

Parametric FreeCAD rebuild of the 3D-printed front bracket for the rev 6 register board.

## Files
- `reference/bracket.step`: old bracket (v1), exported from Fusion 360. Kept as a reference solid only.
- `reference/3D_PCB_2026-12-09 (1).step`: rev 6 register board exported from EasyEDA Pro.
- `reference/oled_096_128x64.step`: the 0.96" OLED module, copied from `D:\OneDrive\relay computer`. It is seated in the v1 window pocket. The header direction is a guess.
- `reference/esp32c3_supermini_simple.step`: a stand-in ESP32-C3 Super Mini made by `esp32c3_supermini.py`. It is parked off the board until its real position is known. Swap in the GrabCAD model when it's downloaded.
- `bracket.py`: the parametric script (still to be written). Run it headless with FreeCADCmd.
- `out/`: generated STEP, STL and preview PNGs. Not tracked in git; regenerate with the script.

## v2 changes
Every change requested for v2 is tracked in **[BRACKET_V2_CHANGES.md](BRACKET_V2_CHANGES.md)**, numbered C1, C2 and so on, each with a status.

## Reference model
`import_reference.py` (run it with FreeCADCmd) builds `reference/reference.FCStd`, which is not in git because the script regenerates it. It holds the PCB at EasyEDA coordinates and the v1 bracket moved to its mounted position. In those coordinates the PCB lies in XY, its top is at Z = 1.59, and the front (LED) edge is at Y = -165.04. The 3 flange holes land within 0.06 mm of the board holes at (0, -160.02), (89.92, -146.81) and (116.84, -160.02), and the bracket doesn't overlap the board anywhere.

## v1 bracket as measured (from the Fusion STEP)
- **Faceplate:** 180.3 x 37.3 x 5.0 mm. It extends 31.7 mm past the board at X = 0 and 26.6 mm past it at X = 122. Two 5.5 mm panel holes, 160.3 mm apart.
- **Register LED holes:** 16 at 5.5 mm, in 2 rows 8 mm apart, at 6.35 mm pitch. LED centrelines sit 1.0 and 9.0 mm above the PCB top.
- **Other LED holes:** 6 at 5.1 mm, at board X 26.5 and 32.9, at 3 heights: 10.6 and 2.6 mm above the top, and 3.8 mm below the bottom.
- **Window:** about 30 x 30 mm at board X 88-118. Holds the 0.96" OLED (see C6).
- **PCB flange:** 3.7 mm thick, under the board's bottom face, reaching 25.4 mm in from the front edge. It has large lightening cut-outs and joins the faceplate with a 2.8 mm fillet. This is the likely weak point.

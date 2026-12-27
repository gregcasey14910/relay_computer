"""Draws block_diagram.svg: ESP32, two MCP23017, SRAM and Am2910, with every signal and pin group."""
from pathlib import Path
o = []
INK, BLUE, RED, GREY = "#1a1a1a", "#1f5fa8", "#c0392b", "#666"
def text(x, y, t, size=15, anchor="start", color=INK, weight="normal"):
    o.append(f'<text x="{x}" y="{y}" font-size="{size}" text-anchor="{anchor}" fill="{color}" font-weight="{weight}">{t}</text>')
def box(x, y, w, h, title, sub, fill):
    o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="{INK}" stroke-width="2"/>')
    text(x + w / 2, y - 28, title, 19, "middle", weight="bold"); text(x + w / 2, y - 9, sub, 14, "middle", GREY)
def line(pts, label, bits=1, color=INK, both=False, lx=None, ly=None, arrow=True):
    p = " ".join(f"{x},{y}" for x, y in pts); c = {INK: "k", BLUE: "b", RED: "r"}[color]
    o.append(f'<polyline points="{p}" fill="none" stroke="{color}" stroke-width="{5 if bits > 1 else 2}"'
             + (f' marker-end="url(#{c}{"B" if bits > 1 else "L"})"' if arrow else "") + (f' marker-start="url(#{c}{"B" if bits > 1 else "L"})"' if both else "") + "/>")
    if label: text(lx, ly, label, 14, color=color, weight="bold")

for c, col in (("k", INK), ("b", BLUE), ("r", RED)):
    for n, s in (("B", 3.2), ("L", 6)):
        o.append(f'<defs><marker id="{c}{n}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="{s}" markerHeight="{s}" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{col}"/></marker></defs>')
text(40, 42, "2910 sequencer: ESP32, SRAM and Am2910", 25, weight="bold")

box(40, 330, 200, 330, "ESP32", "3.3 V", "#eef4fb")
box(420, 130, 220, 230, "MCP23017 no. 1", "I2C address 0x20, 3.3 V", "#eef7ee")
box(420, 600, 220, 370, "MCP23017 no. 2", "I2C address 0x21, 3.3 V", "#eef7ee")
box(1110, 130, 250, 430, "SRAM 32K x 8", "AS6C62256, 3.3 V", "#fdf6e3")
box(1110, 740, 250, 230, "Am2910", "5 V", "#fbeeee")

# ESP32
text(230, 445, "GPIO0  SDA", 15, "end"); text(230, 495, "GPIO1  SCL", 15, "end")
text(55, 600, "ESP-NOW radio:", 15); text(55, 620, "messages to the cards", 15)
line([(240, 440), (300, 440), (300, 210), (420, 210)], "SDA", both=True, lx=345, ly=203)
line([(300, 440), (300, 680), (420, 680)], "SDA", both=False, lx=345, ly=673)
line([(240, 490), (330, 490), (330, 260), (420, 260)], "SCL", lx=345, ly=253)
line([(330, 490), (330, 730), (420, 730)], "SCL", lx=345, ly=723)
for x, y in ((300, 440), (330, 490)): o.append(f'<circle cx="{x}" cy="{y}" r="5" fill="{INK}"/>')
text(429, 215, "SDA"); text(429, 265, "SCL"); text(429, 685, "SDA"); text(429, 735, "SCL")

def pins(rows, x, anchor):
    for y, t in rows: text(x, y + 5, t, 15, anchor)
pins([(190, "GPA0-7"), (290, "GPB0-7")], 631, "end")
pins([(640, "GPA5-6"), (685, "GPB6"), (730, "GPB7"), (785, "GPA0-4"), (830, "GPB0-3"), (870, "GPB4"), (910, "GPB5"), (950, "GPA7")], 631, "end")
pins([(190, "D0-D7"), (290, "A5-A12"), (350, "A13-A14"), (405, "/OE"), (460, "/WE"), (520, "A0-A4")], 1121, "start")
pins([(785, "Y0-Y4"), (830, "I0-I3"), (870, "/CC"), (910, "/OE"), (950, "CP")], 1121, "start")

line([(640, 190), (1110, 190)], "microcode byte, 8 bits", 8, both=True, lx=850, ly=179)
line([(640, 290), (1110, 290)], "opcode, 8 bits", 8, lx=850, ly=279)
line([(640, 640), (690, 640), (690, 350), (1110, 350)], "byte number 0-2, 2 bits", 2, lx=850, ly=339)
line([(640, 685), (730, 685), (730, 405), (1110, 405)], "SRAM output on", lx=850, ly=396)
line([(640, 730), (770, 730), (770, 460), (1110, 460)], "SRAM write (loading)", lx=850, ly=451)
line([(640, 785), (1110, 785)], "", 5, BLUE, arrow=False)
line([(810, 785), (810, 520), (1110, 520)], "STATE, 5 bits", 5, BLUE, lx=850, ly=509)
o.append(f'<circle cx="810" cy="785" r="8" fill="{BLUE}"/>')
text(850, 757, "The 2910 drives it when running,", 14, color=BLUE); text(850, 774, "the MCP while loading the SRAM", 14, color=BLUE)
line([(640, 830), (1110, 830)], "instruction: JZ, CJP or CONT", 4, lx=850, ly=820)
line([(640, 870), (1110, 870)], "condition (flags, for GOTO)", lx=850, ly=863)
line([(640, 910), (1110, 910)], "2910 outputs on", lx=850, ly=903)
line([(640, 950), (1110, 950)], "clock: next state", color=RED, lx=850, ly=943)

# fixed pins
for i, t in enumerate(("A0-A14 used: all", "/CE = GND")): text(1350, 200 + 22 * i, t, 13, "end", GREY)
for i, t in enumerate(("Fixed wiring:", "D0-D11 = 24", "CI = +5 V", "/CCEN = GND", "/RLD = +5 V", "Y5-Y11 not used")): text(1350, 795 + 24 * i, t, 13, "end", GREY)

text(40, 1030, "Each state:", 17, weight="bold")
for i, (a, b) in enumerate((("1  Read the word", "3 bytes, 24 bits, from the SRAM"), ("2  Do it", "ESP32 sends the ESP-NOW messages"),
                            ("3  Clock the 2910", "it takes up the next address"), ("4  Set I0-I3 and /CC", "the next state appears on Y0-Y4"))):
    x = 40 + i * 335
    o.append(f'<rect x="{x}" y="1048" width="315" height="62" rx="6" fill="#f5f5f5" stroke="{GREY}"/>')
    text(x + 14, 1073, a, 16, weight="bold"); text(x + 14, 1096, b, 14, color=GREY)
svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 1140" width="1400" height="1140" font-family="Arial, sans-serif" role="img" '
       'aria-label="Block diagram of the 2910 sequencer"><rect width="1400" height="1140" fill="white"/>' + "\n".join(o) + "</svg>")
Path(__file__).with_name("block_diagram.svg").write_text(svg, encoding="utf8")

"""J_card_rework_instructions.xlsx, from the same data as the drawings (imports j_card, which also redraws them)."""
import os, io, math
import j_card as J
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from openpyxl.drawing.image import Image as XI
from PIL import Image
from openpyxl.worksheet.pagebreak import Break
OUT=os.path.join(J.H,'J_card_rework_instructions.xlsx')
wb=Workbook(); FN='Arial'; HD=PatternFill('solid',fgColor='203A33'); IN=PatternFill('solid',fgColor='FFFF99'); WARN=PatternFill('solid',fgColor='F6D5C5'); OKF=PatternFill('solid',fgColor='DCE7E3')
thin=Side(style='thin',color='C5CCCC'); BD=Border(left=thin,right=thin,top=thin,bottom=thin); W=Alignment(wrap_text=True,vertical='center'); CT=Alignment(horizontal='center',vertical='center',wrap_text=True)
hole=lambda h:f'{h[0]}{J.LT(h[0])}, {h[1]}'
prog=[]
def sheet(name,title,note,heads,widths,rows,done=True,edit=(),center=()):
    ws=wb.create_sheet(name); ws['A1']=title; ws['A1'].font=Font(name=FN,size=14,bold=True,color='203A33'); ws['A2']=note; ws['A2'].font=Font(name=FN,size=10,color='555555'); ws['A2'].alignment=Alignment(wrap_text=True,vertical='top')
    if done: heads=heads+['Done']; widths=widths+[7]; rows=[list(r)+[None] for r in rows]
    n=len(heads); ws.merge_cells(start_row=2,start_column=1,end_row=2,end_column=n); ws.row_dimensions[2].height=14*max(1,math.ceil(len(note)/(sum(widths)*1.05)))+4
    for c,(h,w) in enumerate(zip(heads,widths),1):
        x=ws.cell(4,c,h); x.font=Font(name=FN,size=10,bold=True,color='FFFFFF'); x.fill=HD; x.alignment=CT; x.border=BD; ws.column_dimensions[x.column_letter].width=w
    for i,r in enumerate(rows,5):
        ln=1
        for c,v in enumerate(r,1):
            x=ws.cell(i,c,v); x.font=Font(name=FN,size=10); x.alignment=CT if heads[c-1] in center or heads[c-1] in('No.','Done') else W; x.border=BD
            if heads[c-1]=='Done' or heads[c-1] in edit: x.fill=IN
            if isinstance(v,str) and not v.startswith('='): ln=max(ln,sum(math.ceil(max(1,len(p))/(widths[c-1]*1.0)) for p in v.split('\n')))
        ws.row_dimensions[i].height=max(17,13.5*ln+4)
    last=4+len(rows); col=ws.cell(4,n).column_letter
    if done:
        dv=DataValidation(type='list',formula1='"x"',allow_blank=True); ws.add_data_validation(dv); dv.add(f'{col}5:{col}{last}')
        ws.conditional_formatting.add(f'A5:{col}{last}',FormulaRule(formula=[f'${col}5="x"'],fill=OKF,font=Font(color='7A8A85')))
        prog.append((name,f"'{name}'!${col}$5:${col}${last}",f"'{name}'!$A$5:$A${last}"))
    ws.freeze_panes='A5'; ws.print_title_rows='4:4'; ws.page_setup.orientation='landscape'; ws.page_setup.fitToWidth=1; ws.page_setup.fitToHeight=0; ws.sheet_properties.pageSetUpPr.fitToPage=True
    ws.sheet_view.showGridLines=False; ws.oddFooter.center.text='&A   page &P of &N'
    return ws
first=wb.active; first.title='Start here'
# ---------------------------------------------------------------- steps
S=[('Beep out the power cable: plug it into P4 (not soldered), other end where it will really go, power OFF. Find the pins that go to +5 V.','Tests, T1','The 4 pins at the right end (columns 46 and 47) = +5 V. If not: STOP, the +5 V and GND sides must be swapped.'),
('Count the holes of the uncut board.','Cut and drill','54 columns (A to Z, A to Z, A, B) and 33 rows.'),
('Saw through column G, counting from the end where the letters start at A. File the half holes off.','Cut and drill','47 columns left, about 5.0 in. Column 1 = H.'),
('Bracket: cut the strip out (dashed on the solder-side drawing) and cut the USB hole.','Cut and drill','Rows 1 to 4 are open from below in columns 7 to 35.'),
('Drill the holes, marked from the real bracket and the real MiniZed.','Cut and drill','Bracket sits flat; MiniZed sits on its 3 standoffs.'),
('Dry fit: bracket, MiniZed, one lower LED, USB-C plug. Then take the MiniZed off again.','LEDs','The LED rim fits between bracket and board (about 0.6 mm there, rim about 1 mm). If tight, file 0.5 mm off the front edge.'),
('Solder P4 and P5, then headers H1 to H6.','Parts to place','Straight, all pins through.'),
('Put in the power wires (top), then C1 and C2.','Wires on top','Insulation stays on where a wire crosses other holes. C1: + is on the right.'),
('Make the solder globs for power (bottom).','Solder side','No solder between columns 45 and 46, or 37 and 38.'),
('Meter check, then 5 V on P4 with nothing else connected.','Tests, T2 to T7','H4 pin 4 = +5.0 V. No short.'),
('Put in R1 to R22, each together with its LED wire (two leads in one hole), solder, then bridge header pin to resistor.','Parts to place + Wires on top','R20 and R21 are 100 ohm, the rest 470. Every resistor hole on the wire side has 2 leads in it before you solder.'),
('Screw the bracket on. Put in the LEDs, each + lead together with its wire. Bottom LEDs (LINUX, ERROR) come in from below.','LEDs','Long lead (+) in the right-hand hole of the pair.'),
('Solder the LEDs, then the bare GND wire on row 4 and its drops.','Solder side','No solder joints under the bracket.'),
('Put in the GND, 3.3 V, SDA and SCL wires.','Wires on top','Then bridge them to the header pins on the bottom.'),
('Test every LED from its header pin.','Tests, T12 to T33','Each pin lights only its own LED.'),
('Fit the SSD1306 in the window and connect it to H5.','Tests, T8 to T11','Module pin order matches H5: SDA, SCL, 3.3 V, GND.'),
('Mount the MiniZed and connect the cables, pin 1 to pin 1.','Cables','Beep one wire of each cable first.'),
('Power on from P4, no USB.','','The MiniZed boots and joins the Wi-Fi.'),
('Load the new FPGA file and mzreg.','','NOT WRITTEN YET. After it: LEDs and display = J on the CYD.')]
sheet('Steps','Build order','Do the steps from top to bottom. Column "Details" names the sheet with the hole numbers.',['No.','Do','Details','Check'],[6,62,20,52],[(i,*r) for i,r in enumerate(S,1)])
# ---------------------------------------------------------------- cut and drill
xy=lambda x,d:(round(120.5-x,1),round(d-0.64,1))
def cr(x,d): return f'column {47-(112.85-x)/2.54:.1f}, row {1+(d-5)/2.54:.1f}'
C=[('Saw line','Board','Through the holes of column G (the 7th)',127.1,None,'Removes about 23 mm. File smooth.')]
for n,(x,d) in zip('ABC',J.scr): C.append((f'Hole {n}','Board',cr(x,d) if n!='C' else 'Front right corner hole',*xy(x,d),'Bracket screw M3: drill 3.5 mm.' if n!='C' else 'Bracket screw M3: use the hole that is already there.'))
for n,(x,d) in zip('DEF',J.so): C.append((f'Hole {n}','Board',cr(x,d),*xy(x,d),'MiniZed standoff, 6 mm. Drill to fit its screw.'))
C+=[('Strip','Bracket','Under columns 7 to 35, just behind the faceplate',None,None,'Measured from the center of screw hole A: along the front from 11 mm to 84.5 mm. Start 1.7 mm behind the hole center and cut away everything to the back edge (9 mm at the left, 15 mm at the right).'),
    ('USB hole','Bracket','Left of the control LEDs',None,None,'About 13 x 9 mm, center about 16 mm right of screw hole A and 9 mm above the board. Mark it from the real adapter.')]
sheet('Cut and drill','Cut and drill','Seen from above, front (faceplate) toward you. Distances are from the right-hand edge and the front edge of the board. The MiniZed positions come from a photo (about 1 mm): mark them from the real parts.',['Item','Part','Where','From right edge (mm)','From front edge (mm)','What to do'],[12,10,38,14,14,56],C,center=('From right edge (mm)','From front edge (mm)'))
# ---------------------------------------------------------------- parts
P=[]; pn=lambda ref:sorted((h for h,v in J.pins.items() if v[0]==ref),key=lambda h:J.pins[h][1] if isinstance(J.pins[h][1],int) else 0)
for ref,t,nt in (('P4','2x5 right-angle box header, 2.54 mm','POWER IN. Shroud past the back edge.'),('P5','2x5 right-angle box header, 2.54 mm','POWER OUT to the next board.'),
    ('H1','Male header 2x6','Cable to PMOD 1.'),('H2','Male header 2x6','Cable to PMOD 2.'),('H3','Male header 1x6','Cable to JX3, pins 1 to 6.'),('H4','Male header 1x4','Cable to JX1, pins 2 to 5. Numbered like JX1, so its first pin is 2.'),('H5','Male header 1x4','Cable to the SSD1306.'),('H6','Male header 1x2','Cable to JX3, pins 9 and 10.')):
    h=pn(ref); cs=sorted({x[0] for x in h}); rs=sorted({x[1] for x in h}); f=h[0]
    P.append((ref,t,f'{J.pins[f][1]} at {hole(f)}',f'{J.pins[h[-1]][1]} at {hole(h[-1])}','Top',nt))
P+=[('C1','470 uF, 6.3 V or more, 5 mm lead spacing','+ at '+hole((47,22)),'\u2212 at '+hole((45,22)),'Top','Watch the polarity.'),('C2','100 nF',hole((47,19)),hole((45,19)),'Top','No polarity.')]
P=[p for p in P if p]
for n,a,b in J.res: P.append((n,f'{J.OHM(J.pins[a][2])} ohm, 1/4 W',hole(a),hole(b),'Top',f'To LED {J.pins[a][2]}. Bands: {"brown, black, brown" if J.OHM(J.pins[a][2])==100 else "yellow, violet, brown"}. Second hole also takes the LED wire.'))
ws=sheet('Parts to place','Parts to place','Hole = column number + printed letter, row. Row 1 is at the front. For a header: first and last pin.',['Ref','Part','First lead or pin','Second lead or last pin','Side','Note'],[8,38,20,22,8,58],P,center=('Ref','First lead or pin','Second lead or last pin','Side'))
for i in range(5,5+len(P)):
    if P[i-5][0][0]=='R':
        o=100 if P[i-5][1].startswith('100') else 470; c=ws.cell(i,2); c.fill=PatternFill('solid',fgColor=J.RBODY[o][0][1:]); c.font=Font(name=FN,size=10,bold=True,color='FFFFFF' if o==100 else '1D2426')
# ---------------------------------------------------------------- LEDs
mzp={**{f'J{15-i}':('H1',(1,2,3,4,7,8,9,10)[i],'PMOD 1') for i in range(8)},**{f'J{7-i}':('H2',(1,2,3,4,7,8,9,10)[i],'PMOD 2') for i in range(8)},**{n:('H3',i,'JX3') for i,n in enumerate(('LJ1','LJ2','SEJ','RADIO','LINUX','ERROR'),1)}}
rf=J.rf; LD=[]
order=[f'J{i}' for i in range(15,-1,-1)]+['LJ1','SEJ','LINUX','LJ2','RADIO','ERROR']
for n in order:
    _,k,a,cx,h,_w=J.L[n]; pos='Upper' if k[1]==2 else 'Lower' if k[1]==1 else 'Bottom'
    LD.append((n,J.led(n)[0],pos,'Bottom' if pos=='Bottom' else 'Top',k[1],hole(a),hole(k),h,rf[n],f'{mzp[n][0]} pin {mzp[n][1]}'))
ws=sheet('LEDs','LEDs: 5 mm, 22 pieces','+ = long lead = right-hand hole of the pair, together with the wire. \u2212 = short lead, flat side = left-hand hole. Height = LED center above the top of the board (a minus is below it).',['LED','Color','Place in bracket','Goes in from','Row','+ hole (long lead)','\u2212 hole (short lead)','Height (mm)','Resistor','Header pin'],[10,10,16,13,7,19,19,12,11,14],LD,center=('LED','Color','Place in bracket','Goes in from','Row','+ hole (long lead)','\u2212 hole (short lead)','Height (mm)','Resistor','Header pin'))
for i in range(5,27):
    c=ws.cell(i,2); a,b,t=J.led(ws.cell(i,1).value); c.fill=PatternFill('solid',fgColor=b[1:]); c.font=Font(name=FN,size=10,bold=True,color='FFFFFF' if t=='w' else '1D2426')
# ---------------------------------------------------------------- top wires
cname={J.RW:'Red',J.DK:'Black',J.OR:'Orange',J.RD:'Dark red',J.GO:'Gold',J.BL:'Blue','#C9187A':'Pink'}
T=[]; grp=lambda n:0 if 'P4' in n else 1 if 'C1' in n else 2 if 'to H4' in n else 3 if n in J.L else 4
for n,a,b,path,col,_ in sorted(J.top,key=lambda t:(grp(t[0]),order.index(t[0]) if t[0] in order else 0)):
    L=sum(abs(q[0]-p[0])+abs(q[1]-p[1]) for p,q in zip(path,path[1:]))*2.54
    how=f'Shares the hole with {rf[n]} at one end and the LED + lead at the other.' if n in J.L else 'Own holes. Joined by a solder glob on the bottom.' if grp(n)<3 else 'Own holes. Bridge to the header pin next to it on the bottom.'
    if n=='GND LEDs': how='From H4 pin 3 to the bare GND wire on row 4.'
    T.append((len(T)+1,n if n not in J.L else f'LED {n}',cname[col],hole(a),hole(b),round(L),None,how))
ws=sheet('Wires on top','Wires on top: 0.023 in solid, insulated (about 23 AWG)','Colors are the ones in the drawing; use what you have. Cut length = route + the allowance in cell L4, rounded up to 5 mm. Route wires flat under the MiniZed: 6 mm of height there.',['No.','Wire','Color in drawing','From hole','To hole','Route (mm)','Cut length (mm)','How it connects'],[6,20,12,13,13,10,12,58],T,center=('Color in drawing','From hole','To hole','Route (mm)','Cut length (mm)'))
ws['K4']='Allowance (mm)'; ws['L4']=25; ws['K4'].font=Font(name=FN,size=10,bold=True); ws['L4'].font=Font(name=FN,size=10,color='0000FF'); ws['L4'].fill=IN; ws['L4'].border=BD; ws.column_dimensions['K'].width=16; ws['K5']='Both ends + slack (my choice)'; ws['K5'].font=Font(name=FN,size=9,color='555555')
for i in range(5,5+len(T)): ws.cell(i,7,f'=ROUNDUP((F{i}+$L$4)/5,0)*5'); ws.cell(i,7).number_format='0'
ws.print_area=f'A1:I{4+len(T)}'
# ---------------------------------------------------------------- solder side
def span(a,b): (c,r),(e,f)=a,b; return f'Column {c}{J.LT(c)}, rows {min(r,f)} to {max(r,f)}' if c==e else f'Row {r}, columns {min(c,e)}{J.LT(min(c,e))} to {max(c,e)}{J.LT(max(c,e))}'
def what(a,b):
    o=[]
    for h in J.on(a,b):
        if h in J.pins and J.pins[h][0] not in o: o.append(J.pins[h][0]+(f'-{J.pins[h][1]}' if J.pins[h][0][0] in 'HP' else ''))
    return ', '.join(dict.fromkeys(o))
net=lambda a:next(iter(J.comp.get(J.fnd(a),{'?'}))).replace('_A','').replace('3V3','3.3 V').replace('+5V','+5 V')
B=[]; pw=set(J.PW)
for a,b in J.PW:
    n=len(J.on(a,b)); B.append(('Solder glob',net(a),span(a,b),n,what(a,b),'Lay a scrap of bare wire in it first.' if n>4 else ''))
bus=((12,4),(34,4)); B.append(('Bare wire','GND',span(*bus),len(J.on(*bus)),'All LED \u2212 leads','One straight bare wire. Do this one before the drops.'))
for a,b in J.back:
    if (a,b) in pw or (a,b)==bus: continue
    n=len(J.on(a,b)); led=a in J.pins and J.pins[a][1]=='K'
    B.append(('Drop to the GND wire' if led else 'Pad bridge',net(a),span(a,b),n,what(a,b),'Bend the LED \u2212 leads along the column.' if led else ''))
B=[(i,*r) for i,r in enumerate(B,1)]
sheet('Solder side','Solder side (bottom)','Hole numbers are the same as from above, but with the board turned over left to right column 1 is on your RIGHT. No solder under the bracket.',['No.','What','Net','Where','Holes','Joins','Note'],[6,22,10,36,8,34,40],B,center=('Net','Holes'))
# ---------------------------------------------------------------- tests
Q=[('T1','Power cable in P4, power off','P4 columns 46A and 47B','+5 V of the supply','Beep','Before P4 is soldered. If it beeps at the other end (columns 43 to 45), STOP.'),
('T2','Power off','P4-1','P4-5','No beep','May beep briefly while C1 charges.'),('T3','Power off','P4-1','P5-1','Beep','Also P4-3 to P5-3.'),('T4','Power off','P4-5','P5-5','Beep','Also pins 7 and 9.'),
('T5','Power off','P4-1','H4-4','Beep',''),('T6','Power off','P4-5','H4-2 and H4-3','Beep',''),('T7','5 V on P4, current limit 200 mA','H4-4 (+)','H4-3 (\u2212)','4.9 to 5.1 V','MiniZed NOT connected.'),
('T8','Power off','H5-3 to H4-5','H5-4 to H4-3','Beep','Two checks: 3.3 V and GND for the display. Compare the pin order printed on the module.'),('T9','Power off','H5-1 (SDA)','H6-9','Beep',''),('T10','Power off','H5-2 (SCL)','H6-10','Beep',''),('T11','Power off','H4-4','H4-5','No beep','+5 V must not touch 3.3 V.')]
for i,n in enumerate(order,12):
    h=mzp[n]; Q.append((f'T{i}','3.3 V on the header pin, \u2212 on H4-3',f'{h[0]}-{h[1]}','H4-3',f'Only LED {n} lights',f'{J.led(n)[0]}. Through {rf[n]}, {J.OHM(n)} ohm.'))
Q=[(*q[:5],None,q[5]) for q in Q]
sheet('Tests','Tests','Fill in "Measured" and mark Done when it matches "Expected". Use a 3.3 V supply for the LED tests, not 5 V.',['Test','State','Probe 1','Probe 2','Expected','Measured','Note'],[8,34,24,24,24,16,46],Q,edit=('Measured',),center=('Test','Measured'))
# ---------------------------------------------------------------- cables and parts to get
CB=[]
for n in order: h=mzp[n]; CB.append((f'{h[0]}-{h[1]}',f'{h[2]} pin {h[1]}',n))
CB=sorted(CB,key=lambda r:(r[0][:2],int(r[0].split('-')[1])))
CB+=[('H4-2','JX1 pin 2','GND'),('H4-3','JX1 pin 3','GND'),('H4-4','JX1 pin 4','+5 V into the MiniZed'),('H4-5','JX1 pin 5','3.3 V out, for the display'),('H6-9','JX3 pin 9','SDA'),('H6-10','JX3 pin 10','SCL'),('H5-1','SSD1306 SDA','SDA'),('H5-2','SSD1306 SCL','SCL'),('H5-3','SSD1306 VCC','3.3 V'),('H5-4','SSD1306 GND','GND')]
sheet('Cables','Cables, pin by pin','The MiniZed end needs right-angle MALE pins (its headers are sockets); the other end is female. Pins 5, 6, 11 and 12 of H1 and H2 are not used.',['Card','Other end','Signal'],[14,24,34],CB)
G=[('Vector board 150 x 90 mm',1,'On hand (photo)'),('Bracket v1',1,'On hand (photo)'),('MiniZed + USB-C adapter',1,'On hand (photo)'),('SSD1306 0.96 in',1,'On hand (photo)'),('Box header 2x5, right angle, 2.54 mm',2,'On hand (photo)'),
('Male header 2x6',2,'H1, H2'),('Male header 1x6',1,'H3'),('Male header 1x4',2,'H4, H5'),('Male header 1x2',1,'H6'),('Resistor 470 ohm, 1/4 W',20,'R1 to R19 and R22'),('Resistor 100 ohm, 1/4 W',2,'R20 (blue) and R21 (white)'),('LED 5 mm, red',17,'J15 to J0, ERROR'),('LED 5 mm, amber',2,'LJ1, LJ2'),('LED 5 mm, green',1,'SEJ'),('LED 5 mm, blue',1,'RADIO'),('LED 5 mm, white',1,'LINUX'),
('Capacitor 470 uF, 6.3 V or more',1,'C1'),('Capacitor 100 nF',1,'C2'),('Standoff 6 mm with screws',3,'MiniZed'),('Screw M3 with nut',3,'Bracket'),('Power cable 2x5',1,'P4 to the back plane'),('Ribbon cable 2x6, male right angle to female',2,'H1, H2'),('Cable 1x6, male right angle to female',1,'H3'),('Cable 1x4, male right angle to female',1,'H4'),('Cable 1x2, male right angle to female',1,'H6'),('Cable 1x4, female to female',1,'H5 to the display')]
ws=sheet('Parts list','Parts list','Type what you have in the yellow column. "To get" is worked out from it.',['Part','Need','Have','To get','Note'],[46,8,8,10,34],[(a,b,None,None,c) for a,b,c in G],done=False,edit=('Have',),center=('Need','Have','To get'))
for i in range(5,5+len(G)):
    ws.cell(i,4,f'=MAX(0,B{i}-C{i})').number_format='0'
    if G[i-5][2].startswith('On hand'): ws.cell(i,3).value=G[i-5][1]
# ---------------------------------------------------------------- drawings
ws=wb.create_sheet('Drawings'); ws.page_setup.orientation='landscape'; ws.print_area='A1:R140'; ws.sheet_view.showGridLines=False; r=1
for f,t,w in (('j_cut.png','Cut and drill, from above',900),('j_top.png','Wires on top',1100),('j_leds.png','LED holes, + and \u2212',1100),('j_side.png','LED leads, from the side',620),('j_back.png','Solder side: turned over left to right',1100)):
    im=Image.open(os.path.join(J.H,f)).convert('RGB'); im.thumbnail((1700,1700)); b=io.BytesIO(); im.save(b,'PNG',optimize=True); b.seek(0)
    if r>1: ws.row_breaks.append(Break(id=r-1))
    x=ws.cell(r,1,t); x.font=Font(name=FN,size=13,bold=True,color='203A33'); g=XI(b); g.height=w*im.height/im.width; g.width=w;
    if g.height>640: g.width*=640/g.height; g.height=640
    ws.add_image(g,f'A{r+1}'); r+=int(g.height/20)+4
ws.page_setup.fitToWidth=1; ws.page_setup.fitToHeight=0; ws.sheet_properties.pageSetUpPr.fitToPage=True
# ---------------------------------------------------------------- first sheet
ws=first; ws.sheet_view.showGridLines=False
for c,w in zip('ABCDE',(24,16,12,12,60)): ws.column_dimensions[c].width=w
def put(a,v,**k): ws[a]=v; ws[a].font=Font(name=FN,size=k.get('s',10),bold=k.get('b',False),color=k.get('c','1D2426')); ws[a].alignment=Alignment(wrap_text=True,vertical='center')
put('A1','Slot 5 (J) card: rework instructions',s=16,b=True,c='203A33'); ws['A1'].alignment=Alignment(wrap_text=False); put('A2','MiniZed on a vector board, with 22 LEDs, a display, and power in and out',c='555555'); ws['A2'].alignment=Alignment(wrap_text=False)
put('A4','STOP FIRST',b=True,s=11); ws.merge_cells('B4:E4'); put('B4','Do test T1 before you solder P4 or P5. +5 V is drawn on the right (columns 46 and 47), copied from the relay board CAD, but the pin-1 marks on your connectors look like they are on the left. If the cable beeps the other way, these sheets have +5 V and GND swapped. There is no fuse.')
for a in 'ABCDE': ws[f'{a}4'].fill=WARN
ws.row_dimensions[4].height=62
put('A6','How to read a hole',b=True); ws.merge_cells('B6:E6'); put('B6','"13T, 2" = column 13, printed letter T, row 2. Column 1 is at the sawn left edge, row 1 at the front (faceplate). Always counted from above.'); ws.row_dimensions[6].height=30
put('A7','Two leads in one hole',b=True); ws.merge_cells('B7:E7'); put('B7','At LEDs and resistors the wire goes in the same hole as the lead. Put both in, then solder. Header pins have a hole of their own.'); ws.row_dimensions[7].height=30
put('A8','What to fill in',b=True); ws.merge_cells('B8:E8'); put('B8','Yellow cells only. Done: pick x from the list. Measured: for example "beep" or "5.02 V".'); ws['A8'].fill=IN; ws.row_dimensions[8].height=18
for c,h in zip('ABCD',('Sheet','Finished','Total','Progress')): put(f'{c}10',h,b=True,c='FFFFFF'); ws[f'{c}10'].fill=HD; ws[f'{c}10'].border=BD
for i,(n,rg,ra) in enumerate(prog,11):
    put(f'A{i}',n); ws[f'A{i}'].hyperlink=f"#'{n}'!A1"; ws[f'A{i}'].font=Font(name=FN,size=10,color='0563C1',underline='single'); put(f'B{i}',f'=COUNTIF({rg},"x")'); put(f'C{i}',f'=COUNTA({ra})'); put(f'D{i}',f'=IF(C{i}=0,0,B{i}/C{i})'); ws[f'D{i}'].number_format='0%'
    for c in 'ABCD': ws[f'{c}{i}'].border=BD
e=10+len(prog); put(f'A{e+1}','All',b=True); put(f'B{e+1}',f'=SUM(B11:B{e})',b=True); put(f'C{e+1}',f'=SUM(C11:C{e})',b=True); put(f'D{e+1}',f'=IF(C{e+1}=0,0,B{e+1}/C{e+1})',b=True); ws[f'D{e+1}'].number_format='0%'
for c in 'ABCD': ws[f'{c}{e+1}'].border=BD
put(f'A{e+3}','Made from FPGA/j_card/j_card.py (the same data as the drawings) by make_rework.py.',c='555555'); ws[f'A{e+3}'].alignment=Alignment(wrap_text=False)
ws.page_setup.orientation='landscape'; ws.page_setup.fitToWidth=1; ws.page_setup.fitToHeight=0; ws.sheet_properties.pageSetUpPr.fitToPage=True
wb.save(OUT); print({w.title:w.max_row-4 for w in wb})

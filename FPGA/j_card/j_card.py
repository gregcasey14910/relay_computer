"""Slot 5 (J) card: MiniZed on a vector board. Cut drawing, wiring (top and back) and wire list.
   python j_card.py  ->  j_card.pdf (page 1 is 1:1), j_cut.png, j_top.png, j_back.png, wire_list.csv
   Holes are (column, row) of the CUT board, from above: column 1 at the sawn left edge, row 1 at the front.
   mm: X as on the relay boards (bracket screw at X = 0), D = distance back from the faceplate."""
import os, csv, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle as R, Circle as C, Polygon as P, FancyBboxPatch
from matplotlib.backends.backend_pdf import PdfPages
H=os.path.dirname(os.path.abspath(__file__)); plt.rcParams['font.family']='Calibri'
p=2.54; COLS,ROWS=47,33; XR=120.5; LT=lambda c:chr(65+(c+6)%26); X=lambda c:112.85-p*(47-c); D=lambda r:5+p*(r-1)
F0,F1=0.64,90.64                       # front and back edge of the board
G,DG,OR,GO,BL,GY,RD,DK='#2F6B57','#203A33','#B9602D','#E0AF4A','#4C6A92','#66737A','#9B3B3B','#1D2426'
# ------------------------------------------------------------------ the circuit
pins={}; back=[]; top=[]; res=[]       # hole->(ref, pin, net); back=bare links; top=insulated wires
def pin(h,ref,n,net): assert h not in pins,(h,ref,pins.get(h)); pins[h]=(ref,n,net)
K=[18,20,23,25,28,30,32,34]
leds=[]                                # name, K hole, A hole, LED centre X, height, wire hole
for i,a in enumerate(K):
    cx=39.15+6.35*i
    leds+=[(f'J{15-i}',(a,2),(a+1,2),cx,9,(a+1,2)),(f'J{7-i}',(a,1),(a+1,1),cx,1,(a+1,1))]
for a,cx,(hi,lo,bt) in ((12,26.5,('LJ1','SEJ','LINUX')),(15,32.9,('LJ2','RADIO','ERROR'))):
    leds+=[(hi,(a,2),(a+1,2),cx,10.6,(a+1,2)),(lo,(a,1),(a+1,1),cx,2.6,(a+1,1)),(bt,(a,3),(a+1,3),cx,-5.4,(a+1,3))]
L={l[0]:l for l in leds}
# LED colours (Greg, 2026-12-27): name, fill, text. Blue and white need about 3 V, so they get 100 ohm instead of 470.
COL={'LJ1':('Amber','#E0AF4A',DK),'LJ2':('Amber','#E0AF4A',DK),'SEJ':('Green','#2E8B4A','w'),'RADIO':('Blue','#2A62BE','w'),'LINUX':('White','#FFFFFF',DK),'ERROR':('Red',RD,'w')}
led=lambda n:COL.get(n,('Red',RD,'w'))
OHM=lambda n:100 if led(n)[0] in('Blue','White') else 470
for n,k,a,_,_,w in leds: pin(k,n,'K','GND'); pin(a,n,'A',n+'_A')          # the wire shares the anode hole (Greg, 2026-12-27)
for a in K+[12,15]: back.append(((a,1),(a,4)))
back+=[((12,4),(34,4)),((32,4),(32,5))]
rn=0
def header(ref,col,row1,left,right,npin):      # signals run away from the header through a resistor in the same row
    global rn
    for side,nets,c0,s in (('L',left,col,-1),('R',right,col+1,1)):
        for j,net in enumerate(nets):
            r=row1+j; pn=j+1+(npin if side=='R' else 0)
            if net is None: pin((c0,r),ref,pn,None); continue
            pin((c0,r),ref,pn,net); rn+=1
            pin((c0+s,r),f'R{rn}',1,net); pin((c0+5*s,r),f'R{rn}',2,net+'_A'); res.append((f'R{rn}',(c0+s,r),(c0+5*s,r)))
            back.append(((c0,r),(c0+s,r))); far[net]=(c0+5*s,r)   # wire and resistor lead share one hole
far={}; N=None
header('H1',33,23,['J15','J14','J13','J12',N,N],['J11','J10','J9','J8',N,N],6)
header('H2',33,16,['J7','J6','J5','J4',N,N],['J3','J2','J1','J0',N,N],6)
header('H3',33,10,['LJ1','LJ2','SEJ','RADIO','LINUX','ERROR'],[],10)
pin((37,10),'H6',9,'SDA'); pin((37,11),'H6',10,'SCL'); back+=[((37,11),(38,11)),((37,10),(38,10))]
for n,(r,net) in enumerate(((15,'GND'),(14,'GND'),(13,'+5V'),(12,'3V3')),2): pin((37,r),'H4',n,net)
back+=[((37,14),(37,15)),((36,14),(37,14)),((37,15),(38,15)),((37,12),(38,12))]
for c,net in ((43,'SDA'),(44,'SCL'),(45,'3V3'),(46,'GND')): pin((c,11),'H5',c-42,net)
back+=[((43,10),(43,11)),((44,11),(44,12)),((45,11),(45,12)),((46,11),(46,12))]
PW=[]                                   # power: solder globs on the bottom, 0.023 in insulated wires on top (Greg's sketch). Pin 1 at the right, odd pins to the back edge
for ref,c1 in (('P4',47),('P5',39)):      # as Greg placed them (photo 2026-12-27): last two rows, 8 columns apart
    for j in range(5):
        net='+5V' if j<2 else 'GND'
        pin((c1-j,33),ref,2*j+1,net); pin((c1-j,32),ref,2*j+2,net)
        PW.append(((c1-j,33),(c1-j,(30,31,28,27,29)[j])))   # one glob per pin pair, down to the hole of its own wire
PW+=[((46,32),(47,32)),((43,32),(45,32)),((47,30),(47,29)),((45,28),(45,27)),((47,24),(47,18)),((45,24),(45,18)),((37,13),(38,13)),((37,14),(38,14))]
back+=PW
pin((47,22),'C1','+','+5V'); pin((45,22),'C1','-','GND'); pin((47,19),'C2',1,'+5V'); pin((45,19),'C2',2,'GND')
# insulated wires on top: name, from hole, to hole, path in (col,row), colour, gauge
def wire(name,a,b,mid,col,g='30'): top.append((name,a,b,[a]+mid+[b],col,g))
order=['LJ1','SEJ','LINUX','LJ2','RADIO','ERROR','J15','J7','J14','J6','J13','J5','J12','J4']
tgt=lambda n:L[n][5]
order.sort(key=lambda n:(tgt(n)[0],tgt(n)[1]))
def drop(n):                                   # the low LED's wire passes beside the high LED's lead
    c,r=tgt(n); return (c,r),(c+.5 if r==1 else c-.4 if r==2 and c in(13,16) else c)
for k,n in enumerate(order):
    lane=19.6+k*.26; row=9.3-k*.22; t,x=drop(n)
    fr=far[n][1]; jog=[(26.3-(11-fr)*.25,fr),(26.3-(11-fr)*.25,12.55-(11-fr)*.25)] if fr<12 else []
    wire(n,far[n],t,jog+[(lane,jog[1][1] if jog else fr),(lane,row),(x,row),(x,t[1])],GO if n in('LJ1','LJ2','SEJ','RADIO','LINUX','ERROR') else OR if int(n[1:])>7 else RD)
order=sorted(['J11','J10','J9','J8','J3','J2','J1','J0'],key=lambda n:(-tgt(n)[0],tgt(n)[1]))
for k,n in enumerate(order):
    lane=40.5+(7-k)*.22; row=9.35-(7-k)*.2; t,x=drop(n)
    wire(n,far[n],t,[(lane,far[n][1]),(lane,9.35-k*.2),(x,9.35-k*.2),(x,t[1])],OR if int(n[1:])>7 else RD)
RW='#D01818'
for c,q,col in ((47,30,RW),(46,31,RW),(45,28,DK),(44,27,DK),(43,29,DK)): wire(f"P4 to P5, {'+5 V' if col==RW else 'GND'}",(c,q),(c-8,q),[],col,'20')
wire('+5 V to C1',(47,29),(47,24),[],RW,'20'); wire('GND to C1',(45,27),(45,24),[],DK,'20')
wire('+5 V to H4',(47,18),(38,13),[(47,13)],RW,'20'); wire('GND to H4',(45,18),(38,14),[(45,14)],DK,'20')
wire('GND H5',(38,15),(46,12),[(46,15)],DK,'26')
wire('GND LEDs',(36,14),(32,5),[(36,6.9),(32,6.9)],DK,'26')
wire('3.3 V',(38,12),(45,12),[(38.6,12.45),(45,12.45)],'#C9187A','26')
wire('SDA',(38,10),(43,10),[],BL,'30'); wire('SCL',(38,11),(44,12),[(42,11),(42,12)],BL,'30')
BX=[('H1',32.5,34.5,22.5,28.5),('H2',32.5,34.5,15.5,21.5),('H3',32.5,33.5,9.5,15.5),('H4',36.5,37.5,11.5,15.5),('H6',36.5,37.5,9.5,11.5),('H5',42.5,46.5,10.5,11.5),
    ('P4',41.01,49.07,31.4,37),('P5',32.93,40.99,31.4,37),('C1',44.03,47.97,20.03,23.97),('C2',44.6,47.4,18.5,19.5),('screw B',36.7,39.3,4.9,7.5)]
BX+=[(n,min(a[0],b[0])-.3,max(a[0],b[0])+.3,a[1]-.5,a[1]+.5) for n,a,b in res]      # bodies, in holes
# ------------------------------------------------------------------ checks
def on(a,b):
    (c,r),(e,f)=a,b
    if c==e: return [(c,y) for y in range(min(r,f),max(r,f)+1)]
    assert r==f,(a,b); return [(x,r) for x in range(min(c,e),max(c,e)+1)]
par={}
def fnd(x):
    par.setdefault(x,x)
    while par[x]!=x: x=par[x]
    return x
def uni(a,b): par[fnd(a)]=fnd(b)
used=set(pins)
for a,b in back:
    h=on(a,b); used|=set(h)
    for q in h[1:]: uni(h[0],q)
ends={}
for n,a,b,*_ in top:
    uni(a,b)
    for q in (a,b):
        assert q not in ends and (q not in pins or (n in L and pins[q][2]==n+'_A')),('hole used twice',q,n,pins.get(q),ends.get(q)); ends[q]=n; used.add(q)
comp={}
for h,(ref,n,net) in pins.items(): comp.setdefault(fnd(h),set()).add(net or f'NC {ref}-{n}')
bad=[v for v in comp.values() if len(v)>1]; nets={}
for k,v in comp.items():
    for n in v: nets.setdefault(n,[]).append(k)
opens=[n for n,v in nets.items() if len(v)>1]
def flange(c,r,m=0.9):                         # bracket plastic under the board after its strip is cut out
    x,d=X(c),D(r); return d-m<14.2 and x-m<11 or (x+m>84.5 and 6.7-m<d<25.4+m) or (x+m>103 and d<8)
clash=[(n,h) for n,a,b in res for h in list(pins)+list(ends) if h[1]==a[1] and min(a[0],b[0])<h[0]<max(a[0],b[0])]
clash+=[(a,b) for k,(a,x0,x1,y0,y1) in enumerate(BX) for b,u0,u1,v0,v1 in BX[k+1:] if x0<u1-.01 and u0<x1-.01 and y0<v1-.01 and v0<y1-.01]
hit=[h for h in used if flange(*h)]; out=[h for h in used if not(1<=h[0]<=COLS and 1<=h[1]<=ROWS)]
so=[(55.6,28.9),(55.6,56.1),(7,70.6)]; scr=[(0,5),(89.92,18.2),(116.84,5)]
near=[h for h in used for s in so+scr if ((X(h[0])-s[0])**2+(D(h[1])-s[1])**2)**.5<3.6]
print('bodies that clash',clash,'| shorts',bad,'| opens',opens,'| over the bracket',hit,'| off board',out,'| at screws',near)
print(len(nets),'nets',len(top),'top wires',len(res),'resistors',len(leds),'LEDs')
assert not(clash or bad or opens or hit or out or near)
nm=lambda h:f'{h[0]}{LT(h[0])}, {h[1]}'
with open(os.path.join(H,'wire_list.csv'),'w',newline='') as f:
    w=csv.writer(f); w.writerow(['Wire','From hole','To hole','AWG','From','To','MiniZed'])
    mz={**{f'J{15-i}':f'PMOD1-{(1,2,3,4,7,8,9,10)[i]}' for i in range(8)},**{f'J{7-i}':f'PMOD2-{(1,2,3,4,7,8,9,10)[i]}' for i in range(8)},
        **{n:f'JX3-{i}' for i,n in enumerate(('LJ1','LJ2','SEJ','RADIO','LINUX','ERROR'),1)},'SDA':'JX3-9','SCL':'JX3-10','+5 V to H4':'JX1-4','GND to H4':'JX1-2,3','3.3 V':'JX1-5'}
    rf={net:r for h,(r,k,net) in pins.items() if r[0]=='R' and r[1:].isdigit() and k==1}
    for n,a,b,_,_,g in top: w.writerow([n,nm(a),nm(b),'23 (0.023 in)',rf.get(n,''),f'LED {n} anode' if n in L else '',mz.get(n,'')])
# ------------------------------------------------------------------ drawing
def board(ax,x0,col=G,al=.16): ax.add_patch(R((x0,F0),XR-x0,F1-F0,fc=col,alpha=al,ec='none')); ax.add_patch(R((x0,F0),XR-x0,F1-F0,fc='none',ec=G,lw=1.2))
def pads(ax,cs,mark=(),fc='#B9A46A'):
    for c in cs:
        for r in range(1,ROWS+1):
            ax.add_patch(C((X(c),D(r)),.85,fc=fc,ec='none',alpha=.75)); ax.add_patch(C((X(c),D(r)),.45,fc='w',ec='none'))
LT=lambda c:chr(65+(c+6)%26)             # letter printed next to the column on the board
def letters(ax,cs,back=True):
    for c in cs:
        ax.text(X(c),2.3,LT(c),ha='center',va='center',size=5.5,color=DG,zorder=3)
        if back: ax.text(X(c),88.9,LT(c),ha='center',va='center',size=5.5,color=DG,zorder=3)
def fingers(ax,x):
    for i in range(30): ax.add_patch(R((x,D(1)+p*(i+1.05)),4,1.5,fc='#B9A46A',ec='none',alpha=.8))
def hole(ax,x,d,r,fc='w',ec=DK,lw=1): ax.add_patch(C((x,d),r,fc=fc,ec=ec,lw=lw,zorder=6))
def grid(ax,flip=False):
    for c in [1]+list(range(5,COLS+1,5)): ax.text(X(c),(101 if c>30 and not flip else 94.6),str(c),ha='center',va='center',size=6.5,color=GY)
    for r in [1]+list(range(5,ROWS+1,5)): ax.text(XR+3,D(r),str(r),ha='center',va='center',size=6.5,color=GY,zorder=9)
def fig(w,h,x0,x1,y0,y1):
    f=plt.figure(figsize=(w/25.4,h/25.4)); ax=f.add_axes([0,0,1,1]); ax.set_xlim(x0,x1); ax.set_ylim(y0,y1); ax.set_aspect('equal'); ax.axis('off'); return f,ax
def flat(ax,cut=True):
    a=[(-5.1,0),(7.7,0),(7.7,6.7),(94.8,6.7),(104.5,0),(121.9,0),(121.9,18),(116,25.4),(92,25.4),(84,19.7),(77.5,14.2),(-1,14.2),(-5.1,8)]
    ax.add_patch(P(a,fc='#8894A0',ec=DK,alpha=.55,lw=.8))
    if cut: ax.add_patch(P([(11,6.7),(84.5,6.7),(84.5,20),(84,19.7),(77.5,14.2),(11,14.2)],fc=OR,ec=OR,alpha=.75,lw=1))
pdf=PdfPages(os.path.join(H,'j_card.pdf'))
# ---- 1: cut and drill, 1:1 on letter paper
XL=XR-150; XC=X(1)-p
f,ax=fig(168,118,-38,130,-13,105)
board(ax,XC); ax.add_patch(R((XL,F0),XC-XL,F1-F0,fc=OR,alpha=.28,ec=OR,lw=1.2,hatch='//'))
pads(ax,range(-6,COLS+1)); letters(ax,range(-6,COLS+1)); fingers(ax,XR-5); fingers(ax,XL+1)
for x in (XL+3.7,XR-3.66):
    for d in (5,F1-4.36): hole(ax,x,d,1.6)
ax.plot([XC,XC],[F0-6,F1+5],color=OR,lw=2.2); ax.text(XC,F1+6,'SAW HERE: through column G (the 7th)',ha='center',va='bottom',size=10,weight='bold',color=OR)
ax.annotate('',(XL,-6),(XC,-6),arrowprops=dict(arrowstyle='<->',color=OR)); ax.text((XL+XC)/2,-9,'23 mm off',ha='center',size=9,color=OR,weight='bold')
ax.annotate('',(XC,-6),(XR,-6),arrowprops=dict(arrowstyle='<->',color=DK)); ax.text(60,-9,'keep 127 mm = 5.0 in (47 columns)',ha='center',size=9,color=DK,weight='bold')
ax.text(-18.2,46,'SCRAP',rotation=90,ha='center',va='center',size=15,weight='bold',color=OR,bbox=dict(fc='w',ec='none',alpha=.85))
for n,(x,d) in zip('ABC',scr): hole(ax,x,d,1.75,RD if n!='C' else G,'w'); ax.text(x+(3 if n!='C' else -3),d+3.2,n,ha='center',va='center',size=11,weight='bold',color='w',bbox=dict(boxstyle='circle,pad=.18',fc=RD if n!='C' else G,ec='w'),zorder=7)
for n,(x,d) in zip('DEF',so): hole(ax,x,d,1.6,BL,'w'); ax.text(x+4,d+3.2,n,ha='center',va='center',size=11,weight='bold',color='w',bbox=dict(boxstyle='circle,pad=.2',fc=BL,ec='w'),zorder=7)
ax.add_patch(R((-9,13),70,74,fc='none',ec=DG,lw=1.4,ls='--')); ax.text(26,48,'MiniZed',ha='center',va='center',size=15,weight='bold',color=DG,bbox=dict(fc='w',ec='none',alpha=.85))
ax.text(60,-2.6,'FRONT EDGE (faceplate side)',ha='center',va='center',size=8,color=GY)
ax.annotate('',(76,95),(126,95),arrowprops=dict(arrowstyle='<->',color=GY)); ax.text(101,95,'50 mm',ha='center',va='center',size=8,color=GY,bbox=dict(fc='w',ec='none'))
f.savefig(os.path.join(H,'j_cut.png'),dpi=300)
f.set_size_inches(279.4/25.4,215.9/25.4); ax.set_position([(279.4-168)/2/279.4,40/215.9,168/279.4,118/215.9])
t=f.text(.5,.86,'Slot 5 card: cut and drill, seen from above. Print at 100 % and check that the 50 mm line is 50 mm.',ha='center',size=12,color=DK); pdf.savefig(f); plt.close(f)
# ---- 2: top
def body(ax,c0,r0,c1,r1,fc,t='',size=7,tc='w',al=.93,z=4,rot=0):
    x0,x1=X(c0)-1.2,X(c1)+1.2; y0,y1=D(r0)-1.2,D(r1)+1.2
    ax.add_patch(R((x0,y0),x1-x0,y1-y0,fc=fc,ec='w',lw=.5,alpha=al,zorder=z)); ax.text((x0+x1)/2,(y0+y1)/2,t,ha='center',va='center',size=size,color=tc,weight='bold',zorder=z+1,rotation=rot)
RBODY={470:('#E6CF9F','#8A6B35',DK),100:('#2A62BE','#163C7A','w')}; BANDS={470:('#F2C500','#7A3FA0','#6B3A1E'),100:('#6B3A1E','#111111','#6B3A1E')}
def rlegend(ax,x,d):
    ax.add_patch(R((x-2,d-8.4),48,15.8,fc='w',ec=DG,lw=.8,alpha=.94,zorder=11)); ax.text(x-.4,d+5.2,'Resistors, 1/4 W: value in ohm',ha='left',va='center',size=7,weight='bold',color=DK,zorder=12)
    for i,(o,t) in enumerate(((470,'20 pieces: yellow, violet, brown'),(100,'R20, R21: brown, black, brown'))):
        y=d+1.4-6.2*i; ax.plot([x-1,x+12.5],[y,y],color='#777',lw=1.1,zorder=12); ax.add_patch(R((x+.8,y-1.5),9.9,3,fc='#E9DABB',ec='#8A6B35',lw=.5,zorder=12))
        for j,c in enumerate(BANDS[o]+('#C9A227',)): ax.add_patch(R((x+(1.8,3.6,5.4,8.6)[j],y-1.5),1,3,fc=c,ec='none',zorder=13))
        ax.add_patch(R((x+13.6,y-1.6),6,3.2,fc=RBODY[o][0],ec=RBODY[o][1],lw=.5,zorder=12)); ax.text(x+16.6,y-.1,str(o),ha='center',va='center',size=6.5,weight='bold',color=RBODY[o][2],zorder=13); ax.text(x+20.6,y-.1,t,ha='left',va='center',size=5,color=DK,zorder=13)
def parts(ax):
    for n,a,b in res: 
        x0,x1=sorted((X(a[0]),X(b[0]))); y=D(a[1]); ax.plot([x0,x1],[y,y],color='#777',lw=1,zorder=4); o=OHM(pins[a][2]); fc,ec,tc=RBODY[o]; ax.add_patch(R((x0+1.35,y-1),x1-x0-2.7,2,fc=fc,ec=ec,lw=.4,zorder=8)); ax.text((x0+x1)/2,y-.08,f'{n}  {o}',ha='center',va='center',size=4.6,color=tc,weight='bold',zorder=9)
    for h,(ref,n,net) in pins.items():
        if ref[0]=='H':
            ax.add_patch(R((X(h[0])-1.2,D(h[1])-1.2),2.4,2.4,fc='#333',ec='#777',lw=.3,zorder=4)); ax.text(X(h[0]),D(h[1])-.1,str(n),ha='center',va='center',size=5,color='w',zorder=5)
    for ref,c1,t in (('P4',47,'P4  POWER IN'),('P5',39,'P5  POWER OUT')):   # shroud 20.7 x 8.8 mm from the relay board CAD
        xm=X(c1-2); y0=D(33)+2.7
        ax.add_patch(R((xm-10.35,y0),20.7,8.8,fc=RD,ec='w',lw=.8,zorder=4,alpha=.95)); ax.add_patch(R((xm-2.55,y0+6.9),5.1,1.9,fc='w',ec='none',zorder=5,alpha=.9))
        ax.text(xm,y0+3.2,t,ha='center',va='center',size=8,color='w',weight='bold',zorder=6)
        for j in range(5):
            for q in (0,1):
                h=(c1-j,33-q); ax.add_patch(C((X(h[0]),D(h[1])),1.1,fc='#D01818' if j<2 else DK,ec='w',lw=.5,zorder=5)); ax.text(X(h[0]),D(h[1])-.05,str(2*j+1+q),ha='center',va='center',size=5,color='w',zorder=6)
    ax.add_patch(C((X(46),D(22)),5,fc=GY,ec='w',alpha=.92,zorder=4)); ax.text(X(46),D(22),'C1 470uF\n-   +',ha='center',va='center',size=6,color='w',weight='bold',zorder=5); body(ax,45,19,47,19,GY,'C2',5.5)
    for t,c,q in (('H1',31,27.5),('H2',36.3,20.6),('H3',34.8,10.4),('H4',34.9,13),('H6',39.6,10.5)): ax.text(X(c),D(q),t,ha='center',va='center',size=8,weight='bold',color=DK,zorder=8,bbox=dict(fc='w',ec='none',pad=.4,alpha=.9))
    ax.text(X(47.6),D(11),'H5',size=8,weight='bold',color=DK,ha='center',va='center',bbox=dict(fc='w',ec='none',pad=.4,alpha=.9),zorder=8)
XS=-5.3
f,ax=fig(150,112,-12,138,-9,103); ax.add_patch(R((-31.7,-5),180.3,5,fc=DK)); board(ax,XS); pads(ax,range(1,COLS+1)); letters(ax,range(1,COLS+1)); fingers(ax,XR-5); grid(ax)
ax.add_patch(R((-9,13),70,74,fc=DG,ec=DG,lw=1.2,alpha=.13,zorder=3)); ax.add_patch(R((-9,13),70,74,fc='none',ec=DG,lw=1.3,ls='--',zorder=3)); ax.text(18,58,'MiniZed sits here, 6 mm up.\nWires run underneath it.',ha='center',va='center',size=10,weight='bold',color=DG,zorder=8)
parts(ax); rlegend(ax,13,79.6)
for x,d in scr[:2]+so: hole(ax,x,d,1.6)
hole(ax,XR-3.66,5,1.6); hole(ax,XR-3.66,F1-4.36,1.6)
for n,k,a,cx,h,w in leds:
    c=RD if n[0]=='J' else GO; z=5 if h>8 else 4
    if h<0: continue
    for q in (k,a): ax.plot([cx+(1.27 if (q[0]==max(k[0],a[0])) else -1.27),X(q[0])],[0,D(q[1])],color='#888',lw=.8,zorder=z)
    y0=-2.5 if h>8 else -5.6; ax.add_patch(R((cx-2.5,y0),5,3,fc=led(n)[1],ec='w',lw=.6,zorder=6)); ax.text(cx,y0+1.4,n,ha='center',va='center',size=5 if len(n)<4 else 4,color=led(n)[2],weight='bold',zorder=7)
for n,a,b,path,col,g in top:
    ax.plot([X(c) for c,r in path],[D(r) for c,r in path],color=col,lw={'20':2.4,'26':1.6,'30':.85}[g],zorder=7 if g!='30' else 6,solid_joinstyle='round',alpha=.95)
    for q in (a,b): ax.add_patch(C((X(q[0]),D(q[1])),.8,fc='w',ec=col,lw=1.1,zorder=9)); ax.add_patch(C((X(q[0]),D(q[1])),.28,fc=col,ec='none',zorder=10))
def pm(ax,q,sign,rad=.95,size=6.5):
    ax.add_patch(C((X(q[0]),D(q[1])),rad,fc='#D01818' if sign=='+' else DK,ec='w',lw=.6,zorder=11)); ax.text(X(q[0]),D(q[1])-.08*rad,sign,ha='center',va='center',size=size,color='w',weight='bold',zorder=12)
for n,k,a,*_ in leds: pm(ax,k,'\u2212'); pm(ax,a,'+')
ax.add_patch(R((91.8,-4.4),22.5,4.2,fc=BL,ec='w',lw=.6)); ax.text(103,-2.4,'OLED, 4-wire cable to H5',ha='center',va='center',size=6,color='w',weight='bold')
ax.text(XR+3,D(3),'row',size=6.5,color=GY,ha='center'); ax.text(X(3),94.6,'col',size=6.5,color=GY,ha='center',va='center')
f.savefig(os.path.join(H,'j_top.png'),dpi=330)
f.set_size_inches(279.4/25.4,197.4/25.4); f.text(.5,.985,'Slot 5 card: wires on top. A ring is where a wire goes down through the board.',ha='center',va='top',size=11,color=DK); pdf.savefig(f); plt.close(f)
# ---- 3: back, mirrored
f,ax=fig(150,112,-12,138,-9,103); ax.set_xlim(138,-12); ax.add_patch(R((-31.7,-5),180.3,5,fc=DK)); board(ax,XS); flat(ax,False)
ax.add_patch(P([(11,6.7),(84.5,6.7),(84.5,20),(84,19.7),(77.5,14.2),(11,14.2)],fc='#DCE7E3',ec=OR,lw=1.2,ls='--')); pads(ax,range(1,COLS+1)); fingers(ax,XR-5); grid(ax,True)
for x,d in scr[:2]+so: hole(ax,x,d,1.6)
hole(ax,XR-3.66,5,1.6); hole(ax,XR-3.66,F1-4.36,1.6)
netc=lambda h:{'GND':DK,'+5V':'#D01818','3V3':'#C9187A','SDA':BL,'SCL':BL}.get(next(iter(comp.get(fnd(h),{'?'}))),OR)
for a,b in back: ax.plot([X(a[0]),X(b[0])],[D(a[1]),D(b[1])],color=netc(a),lw=5 if (a,b) in PW else 3 if netc(a) in(DK,'#D01818') else 2.4,zorder=5,solid_capstyle='round')
for h in pins: ax.add_patch(C((X(h[0]),D(h[1])),.8,fc='#C8CCD0',ec=netc(h) if pins[h][2] else '#999',lw=.9,zorder=6))
for q in ends: ax.add_patch(C((X(q[0]),D(q[1])),.8,fc='w',ec=netc(q),lw=1.2,zorder=7)); ax.add_patch(C((X(q[0]),D(q[1])),.3,fc=netc(q),ec='none',zorder=8))
def tx(x,d,t,s=8,c=DK): ax.text(x,d,t,ha='center',va='center',size=s,weight='bold',color=c,zorder=9,bbox=dict(fc='w',ec='none',pad=.8,alpha=.9))
tx(30,23,'GND bus: one bare wire along row 4, columns 12 to 34'); tx(99,21.5,'bracket: no solder here',7); tx(2,18,'bracket',7); ax.text(47,-2.4,'dashed: strip to cut out of the bracket',ha='center',va='center',size=7,color='w',weight='bold',zorder=9)
tx(X(30),D(27.6),'H1'); tx(X(30),D(20.6),'H2'); tx(X(30),D(12.5),'H3'); tx(X(35.2),D(12.7),'H4'); tx(X(39.8),D(9.8),'H6'); tx(X(47.3),D(11.5),'H5'); tx(X(41),D(29),'solder\nglobs',6.5,GY); tx(X(43.2),D(22),'C1'); tx(X(43.2),D(19),'C2')
for t,c in (('P4',48.6),('P5',33)): tx(X(c),D(32.5) if t=='P5' else D(30.5),t,8,RD)
tx(18,60,'MiniZed standoffs only,\nno wires on this side',9,GY)
f.savefig(os.path.join(H,'j_back.png'),dpi=330)
f.set_size_inches(279.4/25.4,197.4/25.4); f.text(.5,.985,'Slot 5 card: solder side, board turned over left to right (column 1 is on the right).',ha='center',va='top',size=11,color=DK); pdf.savefig(f); plt.close(f)
# ---- close-up of the LED holes
f,ax=fig(94,29.5,13.5,107.5,-11.2,18.3); ax.add_patch(R((0,-12),130,12,fc=DK)); ax.add_patch(R((0,F0),130,30,fc=G,alpha=.16)); 
for q,(col,t) in {1:(GY,'row 1 = LOWER LEDs'),2:(GY,'row 2 = UPPER LEDs'),3:(GY,'row 3 = from the BOTTOM')}.items():
    ax.add_patch(R((X(11.3),D(q)-1.15),(X(16.7) if q==3 else X(35.7))-X(11.3),2.3,fc=col,alpha=.35,zorder=1)); ax.text(X(17.1) if q==3 else X(36),D(q)-.05,t,ha='left',va='center',size=7,weight='bold',color=DK)
for c in range(9,38):
    for q in range(1,6): ax.add_patch(C((X(c),D(q)),.75,fc='#B9A46A',ec='none',alpha=.7,zorder=2)); ax.add_patch(C((X(c),D(q)),.42,fc='w',ec='none',zorder=2))
    ax.text(X(c),2.4,LT(c),ha='center',va='center',size=6,color=DG); 
for a in [12,15]+K:
    for q in (a,a+1): ax.text(X(q),16.9,str(q),ha='center',va='center',size=6.5,color=GY,weight='bold')
ax.text(X(10),16.9,'column',size=6.5,color=GY,ha='center',va='center')
for n,k,a,cx,h,w in leds:
    pm(ax,k,'\u2212',1.02,9); pm(ax,a,'+',1.02,9); xm=(X(k[0])+X(a[0]))/2
    q=k[1]; col=led(n)[1]; y={2:-3.4,1:-6.6,3:-9.8}[q]
    ax.add_patch(R((xm-2.35,y),4.7,2.8,fc=col,ec='w',lw=.6,zorder=5)); ax.text(xm,y+1.35,n,ha='center',va='center',size=7.5 if len(n)<4 else 4.9,weight='bold',color=led(n)[2],zorder=6)
for t,y in (('goes in row 2',-2),('goes in row 1',-5.2),('goes in row 3',-8.4)): ax.text(X(36),y,t,ha='left',va='center',size=7,color='w')
f.savefig(os.path.join(H,'j_leds.png'),dpi=550); f.set_size_inches(279.4/25.4,108.5/25.4); pdf.savefig(f); plt.close(f)
# ---- side view: LED leads
f,ax=fig(90,40,-9,36,-9.5,14); ax.add_patch(R((-5,-11.9),5,37.3,fc=DK)); ax.add_patch(R((F0,-1.6),60,1.6,fc=G,alpha=.55)); ax.add_patch(R((13,6),40,1.6,fc=DG)); ax.text(25,6.75,'MiniZed',ha='center',va='center',size=7,color='w',weight='bold')
ax.plot([D(1),D(1)],[-1.6,-1.6]); 
for r0 in range(1,13): ax.add_patch(R((D(r0)-.5,-1.6),1,1.6,fc='w',ec='#B9A46A',lw=.6))
for h,d0,c0,bot in ((9,D(2),COL['LJ1'][1],-2.6),(1,D(1),COL['SEJ'][1],-2.6),(-5.4,D(3),'#FFFFFF',.8)):
    e='#777' if c0=='#FFFFFF' else 'none'; ax.add_patch(R((-6,h-2.5),6,5,fc=c0,ec='none',zorder=5)); ax.add_patch(C((-6,h),2.5,fc=c0,ec=e,lw=.8,zorder=4)); ax.plot([-6,1,1,-6],[h-2.5,h-2.5,h+2.5,h+2.5],color=e,lw=.8,zorder=6); ax.add_patch(R((0,h-2.9),1,5.8,fc=c0,ec='#777',lw=.5,zorder=5))
    ax.plot([1,d0-1.5,d0,d0],[h,h,h-1.5 if h>0 else h+1.5,bot],color='#555',lw=1.6,zorder=6,solid_joinstyle='round')
for x,t,y in ((D(1),'1',-3.6),(D(2),'2',-3.6),(D(3),'3',2)): ax.text(x,y,t,ha='center',va='center',size=7,weight='bold',color=DK)
ax.text(9.6,11.6,'upper LED: row 2',size=7,color=DK); ax.text(14.5,2.1,'lower LED: row 1',size=7,color=DK); ax.text(12,-6.4,'bottom LED: row 3, from below',size=7,color=DK)
f.savefig(os.path.join(H,'j_side.png'),dpi=400); plt.close(f)
# ---- 4: wire list
f=plt.figure(figsize=(11,8.5)); f.text(.5,.95,'Slot 5 card: wire list. Holes are column number + printed letter, row (1 = front), from above.',ha='center',size=13,color=DK)
rows=list(csv.reader(open(os.path.join(H,'wire_list.csv')))); ax=f.add_axes([.05,.04,.9,.88]); ax.axis('off'); t=ax.table(cellText=rows[1:],colLabels=rows[0],loc='upper center',cellLoc='left'); t.auto_set_font_size(False); t.set_fontsize(9); t.scale(1,1.3); pdf.savefig(f); pdf.close()

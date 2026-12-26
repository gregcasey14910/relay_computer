// Pencil drawing of the ETC 9000 as a Rube Goldberg machine:  node draw.js out.svg
let seed=9000; const rnd=()=>{seed=(seed*1103515245+12345)%2147483648; return seed/2147483648-0.5};
let g='',t=''; const f=n=>n.toFixed(1);
const stroke=(d,w=2,c='#3b3b3d',x='')=>{g+=`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${x}/>\n`};
function line(x1,y1,x2,y2,w=2,n=2){const L=Math.hypot(x2-x1,y2-y1),j=Math.min(4,1+L/70);
 for(let i=0;i<n;i++)stroke(`M${f(x1+rnd()*j)} ${f(y1+rnd()*j)}Q${f((x1+x2)/2+rnd()*j*2.4)} ${f((y1+y2)/2+rnd()*j*2.4)} ${f(x2+rnd()*j)} ${f(y2+rnd()*j)}`,w*(i?0.6:1))}
const poly=(p,w=2,close=1)=>{for(let i=0;i<p.length-(close?0:1);i++){const a=p[i],b=p[(i+1)%p.length];line(a[0],a[1],b[0],b[1],w)}};
const fill=(p,c='#fcfaf5')=>g+=`<polygon points="${p.map(q=>q.join()).join(' ')}" fill="${c}"/>\n`;
const box=(x,y,w,h,s=2)=>{const p=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];fill(p);poly(p,s)};
function ell(cx,cy,rx,ry=rx,w=2,a0=0,a1=6.5,bg){if(bg)g+=`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${bg}"/>\n`;
 for(let k=0;k<2;k++){let d='',ox=rnd()*2,oy=rnd()*2;for(let a=a0,i=0;a<=a1+.001;a+=(a1-a0)/18,i++)d+=(i?'L':'M')+f(cx+ox+Math.cos(a)*(rx+rnd()*1.4))+' '+f(cy+oy+Math.sin(a)*(ry+rnd()*1.4));stroke(d,w*(k?.6:1),'#3b3b3d','stroke-linejoin="round"')}}
const hatch=(x,y,w,h,gap=7)=>{for(let i=-h;i<w;i+=gap){const a=Math.max(0,i),b=Math.min(w,i+h);if(b-a>2)stroke(`M${f(x+a+rnd()*2)} ${f(y+h-(a-i)+rnd()*2)}L${f(x+b+rnd()*2)} ${f(y+h-(b-i)+rnd()*2)}`,.9,'#8a8a8c')}};
const text=(s,x,y,z=18,a='middle',o='')=>t+=`<text x="${x}" y="${y}" font-size="${z}" text-anchor="${a}" ${o}>${s.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</text>\n`;
const cap=(l,x,y,rows)=>{if(l){ell(x,y-6,15,15,1.6);text(l,x,y,18,'middle','font-weight="bold"')} rows.forEach((r,i)=>text(r,x+(l?24:0),y+i*23,17,'start'))};
const radio=(d,ex,ey,an)=>{stroke(d,2.2,'#6d6d70','stroke-dasharray="3 9"');const r=an*Math.PI/180;for(const s of[2.6,-2.6])line(ex,ey,ex+13*Math.cos(r+s),ey+13*Math.sin(r+s),2)};
const aerial=(x,y,h=34)=>{line(x,y,x+4,y-h);ell(x+4,y-h-4,4,4,1.5);for(const r of[13,21])for(const s of[-.6,2.54])ell(x+4,y-h-4,r,r,1.2,s,s+1.2)};
const bolts=(x,y,w)=>{for(let i=0;i<4;i++){const px=x+16+i*(w-32)/3;line(px,y,px,y+13,2.4)}};

text('THE ECHO TRIBUTE COMPUTER 9000',600,52,34,'middle','font-weight="bold"');
text('A self-operating machine for adding 2 and 2',600,84,20);
// A touchscreen
aerial(238,178); box(70,178,200,152); box(84,190,172,90,1.6); hatch(86,262,168,16); text('ADD?',170,240,28);
for(let i=0;i<4;i++)box(88+i*44,292,30,22,1.5); hatch(133,293,28,20,5);
line(95,330,80,372);line(245,330,260,372);
fill([[140,372],[140,316],[156,316],[158,344],[186,350],[184,372]]);poly([[140,372],[140,322],[147,314],[155,322],[157,344],[184,350],[186,372]],2,0);
cap('A',62,408,['Touchscreen has an idea','and tells everyone']);
// B memory
aerial(500,176); box(390,176,150,194); line(390,238,540,238);line(390,306,540,306);
line(452,208,478,208,3);line(452,342,478,342,3); hatch(392,308,30,60);
box(432,206,66,50,1.8); text('ADD',465,236,19); box(372,252,176,48); line(446,277,474,277,3);
cap('B',384,408,['Memory looks it up,','posts it back']);
radio('M262 128Q330 92 425 160',427,162,45);
// C boot
line(662,178,800,178,3);hatch(662,166,138,12,8);ell(716,186,8,8,2);
line(710,190,744,262,2.6);line(724,186,762,256,2.6);
{const b=[[738,262],[764,250],[776,280],[812,282],[822,300],[757,308]];fill(b);poly(b,2.2);hatch(762,284,48,18,6);line(757,312,824,304,3)}
for(const q of[[790,240,806,232],[806,256,826,250],[812,268,834,266]])line(...q,1.4,1);
box(846,250,112,58); ell(870,279,16,20,1.5);ell(903,279,16,20,1.5);ell(936,279,16,20,1.5);
text('0',870,286,20);text('4',903,286,20);text('2',936,286,20); line(866,308,858,372);line(938,308,946,372);
text('+1',836,226,24,'middle','font-weight="bold"');
cap('C',676,408,['Boot adds one to the address, so we','don\'t do this for ever']);
radio('M556 214Q610 160 652 184',655,186,35);
const row1=[g,t]; g='';t='';      // rows 2 and 3 are drawn 46 lower
// D transistors
radio('M972 262Q1090 276 1052 432',1051,436,103);
[[880,'2'],[978,'?'],[1076,'2']].forEach(([x,s],i)=>{const y=500;g+=`<path d="M${x-30} ${y+40}V${y}A30 30 0 0 1 ${x+30} ${y}V${y+40}Z" fill="#fcfaf5"/>`;
 ell(x,y,30,32,2.2,Math.PI,2*Math.PI);line(x-30,y,x-30,y+40,2.2);line(x+30,y,x+30,y+40,2.2);line(x-30,y+40,x+30,y+40,2.2);hatch(x+12,y-6,16,44,6);
 for(const d of[-18,0,18])line(x+d,y+40,x+d*1.25,y+100,2.2);
 ell(x-10,y,3,3,2);ell(x+8,y,3,3,2); i==1?ell(x-1,y+20,5,6,1.6):line(x-9,y+17,x+7,y+17+(i?-3:3),1.8);
 if(s!='?'){line(x-30,y+20,x-48,y-20);box(x-68,y-62,42,42);text(s,x-47,y-31,28)}});
line(836,602,1130,602,2.6);
cap('D',846,640,['Transistors hold up B and C.','The one in the middle is','not sure why it is here']);
// E ALU
fill([[552,424],[716,424],[660,482],[608,482]]);poly([[608,482],[552,424],[716,424],[660,482]],2.2);
ell(634,424,82,11,1.8); ell(618,452,14,14,1.8,0,6.5,'#fcfaf5');ell(652,452,14,14,1.8,0,6.5,'#fcfaf5');text('2',618,459,19);text('2',652,459,19);
for(const x of[506,644]){bolts(x,482,118);box(x,495,118,54,2.2);bolts(x,549,118);ell(x,522,9,9,1.6,-1.57,1.57);text('74LS181',x+64,528,17)}
line(762,522,790,522,3);line(790,522,790,560,3);ell(790,566,8,8,2);
poly([[634,566],[634,582],[470,618]],2.2,0);poly([[606,566],[606,574],[462,600]],2.2,0);ell(446,622,17,17,2.2,0,6.5,'#fcfaf5');text('4',446,629,21);
cap('E',516,664,['Two chips do the only','actual adding']);
radio('M828 446Q776 398 716 412',712,413,172);
// J register
line(62,606,370,606,3);line(92,606,92,634);line(340,606,340,634);
{const p=[[74,604],[84,520],[100,500],[92,484],[140,480],[134,500],[158,524],[164,604]];fill(p);poly(p,2);line(96,500,138,500,2.4);text('PARTS',119,560,19);for(const q of[[100,580],[124,588],[142,576]])ell(...q,4,4,1.5)}
ell(254,560,34,45,2.2,0,6.5,'#fcfaf5');ell(254,566,21,34,1.5);ell(254,506,22,20,2.2,0,6.5,'#fcfaf5');hatch(222,544,10,40,5);hatch(276,544,10,40,5);
ell(247,502,3,3,2);ell(262,502,3,3,2);poly([[248,511],[262,511],[255,520]],1.8);ell(240,605,12,5,2);ell(268,605,12,5,2);
g+='<path d="M286 484Q300 480 296 470" fill="none"/>';ell(336,462,56,22,1.6,0,6.5,'#fcfaf5');text('My turn?',336,468,17);line(296,478,281,492,1.6);
cap('',74,658,['J register: Linux on an FPGA.','Nobody has asked it to do','anything yet']);
// F relay
radio('M438 644Q400 726 300 756',296,757,162);
box(92,812,120,84,2.2);for(let i=0;i<9;i++)line(99+i*13,816,104+i*13,892,2);line(84,806,220,806,3);line(84,902,220,902,3);
line(152,806,152,790,5);
line(238,900,238,776,3);ell(238,772,6,6,2);line(238,772,72,784,4);line(238,776,72,788,2);
line(72,790,72,800,3);line(50,808,92,808,3);line(50,808,50,900,2);line(40,904,262,904,3);hatch(42,906,218,12,9);
{const c=[[296,790],[318,776],[326,796],[352,782],[352,804],[384,800],[368,820],[394,836],[364,842],[366,864],[340,850],[322,868],[316,844],[288,850],[304,828],[278,812]];fill(c);poly(c,2);text('CLACK!',336,829,18,'middle','font-weight="bold"')}
cap('F',58,958,['Relay lets go of the old number and','grabs the 4. Takes 0.3 seconds,','the slowest thing here by far']);
// G magnifier
line(474,904,560,904,3);line(518,904,518,850,3);line(518,850,478,812,6);ell(452,786,36,36,3,0,6.5,'#fcfaf5');ell(452,786,24,13,1.8);ell(449,786,7,7,3);
line(430,770,424,762,1.6);line(452,771,452,761,1.6);line(472,772,478,764,1.6);
cap('G',430,958,['Relay reads itself back,','trusting nobody']);
// H inventor
line(716,830,716,904,2.4);line(716,866,784,866,2.6);line(784,866,784,904,2.4);line(712,770,716,866,2.6);
ell(748,752,25,27,2.2,0,6.5,'#fcfaf5');ell(741,749,3,3,2);ell(757,749,3,3,2);ell(749,758,10,8,1.8,.3,2.8);
for(const q of[[728,736,716,720],[738,728,732,710],[750,725,750,706],[762,729,768,711]])line(...q,1.8);
line(746,780,744,862,2.6);line(744,862,802,860,2.6);line(802,860,806,904,2.6);line(806,904,824,904,2.6);
line(746,800,790,790,2.4);line(790,790,806,760,2.4);line(746,800,776,826,2.4);
box(782,706,54,50);text('4!',809,740,28,'middle','font-weight="bold"');
cap('H',686,958,['Inventor receives the 4,','having already known']);
// Claude
line(1012,756,1012,734);ell(1012,729,5,5,2); box(972,756,80,58,2.2);ell(995,782,7,8,2);ell(1030,782,7,8,2);line(1000,801,1026,799,2);
box(962,822,100,62,2.2);hatch(1040,824,20,58,6);text('CLAUDE',1002,858,16,'middle','font-weight="bold"');line(985,884,985,904,3);line(1040,884,1040,904,3);line(972,904,1054,904,3);
line(1062,838,1090,822,2.6);line(962,838,936,856,2.6);
{const c=[[1066,752],[1172,742],[1182,838],[1076,848]];fill(c);poly(c,2);line(1104,749,1134,746,5);t+='<g transform="rotate(-5 1122 798)">';text('It was',1124,784,16);text('relay K20.',1124,808,16);t+='</g>'}
cap('I',936,958,['Claude names the culprit.','(It was not relay K20.)']);
g=`${row1[0]}<g transform="translate(0 46)">${g}</g>`; t=`${row1[1]}<g transform="translate(0 46)">${t}</g>`;
text('Dotted lines are radio. There are no wires between the units, because that would have been easy.',600,1106,18,'middle','font-style="italic"');
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1130" width="1200" height="1130" role="img" aria-label="Pencil drawing of the Echo Tribute Computer 9000 as a Rube Goldberg machine that adds 2 and 2">
<defs><filter id="p" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3.2 2.55" result="a"/><feComposite in="SourceGraphic" in2="a" operator="in"/></filter></defs>
<rect width="1200" height="1130" fill="#fcfaf5"/><g filter="url(#p)">${g}</g>
<g font-family="'Segoe Print','Bradley Hand','Comic Sans MS',cursive" fill="#333335">${t}</g></svg>`;
require('fs').writeFileSync(process.argv[2],svg.replace(/<path d="[^"]*" fill="none"\/>/g,''));

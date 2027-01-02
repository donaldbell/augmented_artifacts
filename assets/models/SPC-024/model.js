// SPC-024, the plastic pedestrian barrier, measured from two photos with the Field Scale Card.
// Millimetres: x along the barrier, y up from the underside of its body, z toward someone reading the sign.
// Widths and heights are good to about 2%. How deep the sign and the slotted webs sit, and their 5 mm walls, are guesses.
// The back halves of the feet were buried in dirt, so they're assumed to match the front.
export default function build(THREE, mat) {
const M={body:mat('#f6b76c'),web:mat('#ee9c50'),sign:mat('#f8c27c',.5),tube:mat('#d9571a'),leg:mat('#e3c6b8',.8),steel:mat('#8a5a3c',.9)};
// ---- outline functions, millimetres, y up from the underside of the body
const d=y=>y<400?0:32*((y-400)/360)**1.5, W=y=>534-d(y), P=y=>310-d(y)*.375, top=x=>803-26*(x/515)**2, under=x=>top(x)-43+4*(x/515)**2;
const arc=x=>{x=Math.abs(x);return x<284?322+19*(x/284)**2:341+5*Math.min(1,(x-284)/200)};
const panel=new THREE.Group();
const add=(g,m,parent=panel)=>{const o=new THREE.Mesh(g,m);o.castShadow=o.receiveShadow=true;parent.add(o);return o};
// closed region between a left/right edge and a bottom/top edge, with rounded corners
function region(l,r,b,t,rad=6){const N=10,pts=[],L=typeof l=='function'?l:()=>l,R=typeof r=='function'?r:()=>r,B=typeof b=='function'?b:()=>b,T=typeof t=='function'?t:()=>t;
 const lb=B(L(B(0))),q=[];for(let i=0;i<=N;i++){const y0=B(R(300)),y1=T(R(700)),y=y0+(y1-y0)*i/N;q.push([R(y),y])}
 const a=R(T(R(700))),c=L(T(L(700)));for(let i=1;i<N;i++){const x=a+(c-a)*i/N;q.push([x,T(x)])}
 for(let i=N;i>=0;i--){const y0=B(L(300)),y1=T(L(700)),y=y0+(y1-y0)*i/N;q.push([L(y),y])}
 const e=L(B(L(300))),f=R(B(R(300)));for(let i=1;i<N;i++){const x=e+(f-e)*i/N;q.push([x,B(x)])}
 // round the four corners by replacing points near them with an arc
 const C=[0,N,2*N,3*N],v=q.map(p=>new THREE.Vector2(...p)),n=v.length,out=[];
 const walk=(i,s)=>{let left=rad,p=v[i],j=i;for(;;){const k=(j+s+n)%n,len=p.distanceTo(v[k]);if(len>=left)return[p.clone().lerp(v[k],left/len),k];left-=len;p=v[k];j=k}};
 const skip=new Set(),ins={};
 for(const c of C){const[a,ka]=walk(c,-1),[b2,kb]=walk(c,1);for(let j=(ka+1)%n;j!==kb;j=(j+1)%n)skip.add(j);const o=[];for(let i=0;i<=6;i++){const t=i/6;o.push(new THREE.Vector2((1-t)**2*a.x+2*t*(1-t)*v[c].x+t*t*b2.x,(1-t)**2*a.y+2*t*(1-t)*v[c].y+t*t*b2.y))}ins[c]=o}
 for(let i=0;i<n;i++){if(ins[i])out.push(...ins[i]);else if(!skip.has(i))out.push(v[i])}return out}
const slot=(x,y,w,h)=>{const r=Math.min(w,h)/2,o=[],v=h>w;for(let i=0;i<=8;i++){const a=Math.PI*i/8;o.push(v?[x+r*Math.cos(a),y+h/2-r+r*Math.sin(a)]:[x+w/2-r+r*Math.sin(a),y-r*Math.cos(a)])}
 for(let i=0;i<=8;i++){const a=Math.PI*i/8;o.push(v?[x-r*Math.cos(a),y-h/2+r-r*Math.sin(a)]:[x-w/2+r-r*Math.sin(a),y+r*Math.cos(a)])}return o.map(p=>new THREE.Vector2(...p))};
const mir=p=>p.map(v=>new THREE.Vector2(-v.x,v.y)).reverse();
const ext=(outer,holes,depth,z0=-depth/2,bev=0)=>{const s=new THREE.Shape(outer);holes.forEach(h=>s.holes.push(new THREE.Path(h)));
 const g=new THREE.ExtrudeGeometry(s,{depth:depth-2*bev,bevelEnabled:bev>0,bevelSize:bev,bevelThickness:bev,bevelOffset:-bev,bevelSegments:2,curveSegments:8});g.translate(0,0,z0+bev);return g};
const holes=[],webs=[];
const open=p=>{holes.push(p,mir(p))};
const pocket=(p,h=[],one)=>{holes.push(p);webs.push([p,h]);if(!one){holes.push(mir(p));webs.push([mir(p),h.map(mir)])}};
// through openings
open(region(y=>P(y)+26,y=>W(y)-43,437,under,26));
open(region(336,491,47,x=>arc(x)+1,18));
open(region(122.5,284,47,arc,20));
holes.push(region(-80.5,80.5,47,arc,20));
// sign
const sign=region(y=>-(P(y)-26),y=>P(y)-26,x=>arc(x)+9,under,10);holes.push(sign);
// cross window between the two side rungs
pocket(region(336,491,355,427,6),[region(337,490,367,418,4)]);
// inner posts
pocket(region(y=>P(y)-16,y=>P(y)+16,441,x=>under(x)-1,7),[692,645,597,549,502].map(y=>slot(P(y),y,17,37)));
pocket(region(294,326,354,428,6),[slot(310,381,17,37)]);
pocket(region(294,326,48,340,7),[slot(310,295,17,37),region(294.5,325.5,48.5,258,10)]);
// outer posts
pocket(region(y=>W(y)-33,y=>W(y)-6,438,x=>under(x)-1,7),[708,661,613,565,518,470].map(y=>slot(W(y)-20,y,17,37)));
pocket(region(501,528,354,427,6),[slot(514,381,17,37)]);
pocket(region(501,528,46,342,7),[298,251,204,156,109].map(y=>slot(514,y,17,37)));
// lower posts
pocket(region(88.5,114.5,47,x=>arc(x)-2,6),[278,231,183,135,88].map(y=>slot(101.5,y,17,37)));
// bottom beam
pocket(region(336,523,11,38,8),[375,422,470].map(x=>slot(x,29,37,16)));
pocket(region(294,326,11,38,8));pocket(region(122.5,284,11,38,8),[176,223].map(x=>slot(x,29,37,16)));pocket(region(88.5,114.5,11,38,7));
pocket(region(-80.5,80.5,11,38,8),[-24,24].map(x=>slot(x,29,37,16)),1);
// top beam
const bt=x=>top(x)-9,bb=x=>under(x)+8,ts=x=>{const p=slot(0,0,37,17),a=Math.atan(-52*x/515**2);return p.map(v=>v.clone().rotateAround(new THREE.Vector2(),a).add(new THREE.Vector2(x,top(x)-22+3*(x/515)**2)))};
pocket(region(111,491,bb,bt,7),[150,197,245,292,340,387,434].map(ts));pocket(region(74,101,bb,bt,6));pocket(region(-62,62,bb,bt,7),[-43,43].map(ts),1);
// outer contour
const out=[];for(let i=0;i<=8;i++){const a=-Math.PI/2+i/8*Math.PI/2;out.push([509+25*Math.cos(a),25+25*Math.sin(a)])}
for(let y=60;y<=764;y+=22)out.push([W(y),y]);out.push([W(767),767]);
for(let i=0;i<=40;i++){const x=W(767)*(1-i/20);if(i==0)continue;if(i<40)out.push([x,top(x)-4])}
out.push([-W(767),767]);for(let y=742;y>=60;y-=22)out.push([-W(y),y]);for(let i=0;i<=8;i++){const a=Math.PI+i/8*Math.PI/2;out.push([-509+25*Math.cos(a),25+25*Math.sin(a)])}
add(ext(out.map(p=>new THREE.Vector2(...p)),holes,49,-24.5,1.2),M.body);
webs.forEach(([p,h])=>add(ext(p,h,5),M.web));
add(ext(sign,[],5),M.sign);add(new THREE.SphereGeometry(11,20,10).scale(1,1,.35).translate(0,358,3),M.sign);
// top cap: overhangs the ends, rounded
{const s=new THREE.Shape(),n=40;for(let i=0;i<=n;i++){const x=-515+1030*i/n;i?s.lineTo(x,top(x)):s.moveTo(x,top(x))}for(let i=n;i>=0;i--){const x=-515+1030*i/n;s.lineTo(x,top(x)-9)}
 const g=new THREE.ExtrudeGeometry(s,{depth:44,bevelEnabled:true,bevelSize:2,bevelOffset:-2,bevelThickness:3,bevelSegments:3});g.translate(0,0,-22);add(g,M.body)}
// small tube stubs at two corners
for(const[x,y]of[[-473,744],[473,43]])add(new THREE.CylinderGeometry(7,7,54,20).rotateX(Math.PI/2).translate(x,y,0),M.body);
// legs
const cyl=(r,y0,y1,x,z=0)=>new THREE.CylinderGeometry(r,r,y1-y0,32).translate(x,(y0+y1)/2,z);
for(const x of[-310,310]){add(cyl(14,-4,247,x),M.tube);for(const[a,b]of[[48,84],[120,153],[188,219]])add(cyl(17,a,b,x),M.body);
 add(cyl(16.5,11,38,x),M.body);add(cyl(25,-232,-6,x),M.leg);
 const f=new THREE.Shape();f.moveTo(-22,-208);f.lineTo(-22,208);f.absarc(0,208,22,Math.PI,0,true);f.lineTo(22,-208);f.absarc(0,-208,22,0,-Math.PI,true);for(const z of[-212,212]){const hh=new THREE.Path();hh.absarc(0,z,5,0,7);f.holes.push(hh)}
 add(new THREE.ExtrudeGeometry(f,{depth:6,bevelEnabled:false}).rotateX(Math.PI/2).translate(x,-229,0),M.steel)}
// hinges
const box=(x0,x1,y0,y1,z0,z1)=>new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0).translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);
const plan=(pts,y0,y1,hole)=>{const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(...p)));if(hole){const h=new THREE.Path();h.absarc(hole[0],hole[1],hole[2],0,Math.PI*2);s.holes.push(h)}
 return new THREE.ExtrudeGeometry(s,{depth:y1-y0-2,bevelEnabled:true,bevelSize:1,bevelOffset:-1,bevelThickness:1,bevelSegments:2}).rotateX(-Math.PI/2).translate(0,y0+1,0)};
const PX=574;
for(const[y0,y1,x0,x1,k,pin]of[[603,668,517,604,39,1],[118,188,532,600,41,0]]){
 const oct=[[x0,-22],[x1-12,-22],[x1,-10],[x1,10],[x1-12,22],[x0,22]];
 add(plan(oct,y0,y0+10),M.body);add(plan(oct,y1-11,y1),M.body);add(box(x0,x1-1,y0+5,y1-5,-4,4),M.web);add(box(PX-1,PX+8,y0+5,y1-5,-21,21),M.body);
 const cross=(a,b)=>{add(box(PX-12.5,PX+12.5,a,b,-4,4),M.body);add(box(PX-4,PX+4,a,b,-12,12),M.body)};cross(y1,y1+k-8);
 const e=new THREE.Shape();e.absellipse(0,0,19,14,0,Math.PI*2);add(new THREE.ExtrudeGeometry(e,{depth:4,bevelEnabled:true,bevelSize:2,bevelOffset:-2,bevelThickness:2,bevelSegments:3,curveSegments:24}).rotateX(-Math.PI/2).translate(PX,y1+k-6,0),M.body);
 if(pin){cross(515,y0);const t=(a,b)=>{const s=new THREE.Shape([[-a,0],[a,0],[a*.45,-12],[-a*.45,-12]].map(p=>new THREE.Vector2(...p)));return new THREE.ExtrudeGeometry(s,{depth:8,bevelEnabled:false}).translate(0,0,-4)};add(t(12.5).translate(PX,515,0),M.body);add(t(12).rotateY(Math.PI/2).translate(PX,515,0),M.body)}}
for(const[y0,y1,x0,x1]of[[537,600,-601,-517],[48,117,-606,-531]]){const m=(y0+y1)/2,oct=[[x1,22],[x0+12,22],[x0,10],[x0,-10],[x0+12,-22],[x1,-22]];
 for(const[a,b]of[[y0,y0+8],[y1-8,y1]])add(plan(oct,a,b,[-PX,0,15]),M.body);
 add(plan([[x1,22],[-558,22],[-558,-22],[x1,-22]],m-4,m+4),M.body);add(box(-558,x1,y0+4,y1-4,-3,3),M.web);add(box(-559,-551,y0+4,y1-4,-21,21),M.body);
 for(const s of[-1,1])add(box(x0+12,-556,y0+4,m-2,s*20-2,s*20+2),M.body)}

// Each size: where it starts, where it ends, how far off the object its line is drawn, what it says, and whether it's drawn level above the top.
const sizes = {
  Overall: [[[-606,-20,0],[604,-20,0],[0,-214,260],'1215 mm'],[[-515,777,0],[515,777,0],[0,110,0],'1030 mm'],[[-534,0,25],[-534,803,25],[-150,0,0],'805 mm'],[[534,-235,25],[534,803,25],[170,0,0],'1040 mm'],[[515,800,-25],[515,800,25],[55,25,0],'50 mm']],
  Frame: [[[-310,-150,25],[310,-150,25],[0,0,20],'620 mm'],[[-284,350,25],[284,350,25],[0,50,15],'570 mm'],[[0,331,25],[0,760,25],[60,0,15],'430 mm'],[[-101.5,150,25],[101.5,150,25],[0,0,15],'203 mm'],[[-534,30,25],[534,30,25],[0,-80,15],'1070 mm'],[[285,-205,0],[335,-205,0],[0,0,45],'Ø50 mm'],[[-514,518,25],[-514,470,25],[30,0,20],'47.5 mm']],
  Hinges: [[[574,503,13],[574,603,13],[60,0,0],'100 mm'],[[604,603,22],[604,668,22],[40,0,0],'65 mm'],[[600,118,22],[600,188,22],[40,0,0],'70 mm'],[[555,707,0],[593,707,0],[0,40,0],'38 mm'],[[-601,537,22],[-601,600,22],[-40,0,0],'63 mm'],[[-606,48,22],[-606,119,22],[-40,0,0],'71 mm'],[[-574,620,0],[574,720,0],[0,0,0],'1150 mm',1]]};
return {
  object: panel, floor: -236, sizes,
  angle: [-.62, .36, 1],
  pair: { label: 'Link two', step: [2 * PX, 0, 0] },
  // The front photo, flattened. eye: where the camera stood. plane: the z it was flattened to. box: left, bottom, width, height.
  photo: { src: new URL('front.webp', import.meta.url).href, eye: [-43, 786, 1816], plane: 25, box: [-636, -230, 1290, 1070] },
};
}

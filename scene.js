// Real-time scene: a fallen god on a marble terrace. The page's sections drive the camera.
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

const $=i=>document.getElementById(i), stage=$('stage'), note=$('load');
const still=matchMedia('(prefers-reduced-motion: reduce)');
const lerp=(a,b,t)=>a+(b-a)*t, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), ease=t=>t*t*(3-2*t);
const V=(x,y,z)=>new T.Vector3(x,y,z);
let seed=7;const rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296};

main().catch(e=>{console.error(e);note.textContent='เครื่องนี้เปิดฉาก 3D ไม่ได้ จึงแสดงเป็นภาพนิ่งแทน'});

async function sculpture(){
 const r=await fetch('god.json');if(!r.ok)throw Error('model '+r.status);
 const total=2290000,rd=r.body.getReader(),parts=[];let n=0;
 for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;note.textContent=`กำลังโหลดฉาก 3D ${Math.min(99,Math.round(n/total*100))}%`}
 return JSON.parse(await new Blob(parts).text());
}

async function main(){
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
const phone=matchMedia('(pointer: coarse)').matches||innerWidth<760;
const data=await sculpture();
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.70;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
stage.append(renderer.domElement);const cv=renderer.domElement;
cv.setAttribute('role','img');cv.setAttribute('aria-label','ฉาก 3D เทพปีกดำยืนหันหลังบนลานหินอ่อน มองทะเลและวิหารกรีกยามโพล้เพล้');
const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,900);
const U={day:{value:0},time:{value:0},star:{value:V(0,.235,-1).normalize()}};

/* ---------- sky, painted once into a panorama that the sea and the marble reflect */
const skyFn=`
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
vec3 c3(float r,float g,float b){return pow(vec3(r,g,b),vec3(2.2));}
vec3 sky(vec3 d,vec3 S,float day,float time){
 float y=max(d.y,0.);
 vec3 a=mix(c3(.035,.045,.10),c3(.045,.02,.04),day),b=mix(c3(.07,.09,.19),c3(.17,.045,.07),day),c=mix(c3(.17,.15,.27),c3(.42,.10,.10),day),e=mix(c3(.46,.29,.30),c3(.84,.30,.15),day);
 vec3 k=mix(e,c,smoothstep(0.,.075,y));k=mix(k,b,smoothstep(.04,.20,y));k=mix(k,a,smoothstep(.16,.46,y));
 float g=max(dot(d,S),0.);k+=mix(c3(.86,.78,.72),c3(1.,.36,.20),day)*pow(g,6.)*.022;
 // banks of cloud near the horizon, lit from the star
 vec2 p=vec2(atan(d.x,-d.z)*2.6,d.y*7.5);p.x+=time*.004;
 float w=fbm(p*1.1+vec2(4.,0.)),n=fbm(p*vec2(1.,1.25)+w*1.1),n2=fbm((p+vec2(-sign(d.x)*.10,.16))*vec2(1.,1.25)+w*1.1);
 float cover=smoothstep(.40,.02,d.y)*smoothstep(-.01,.05,d.y),m=smoothstep(.50,.66,n+cover*.16-.04)*cover;
 float lit=clamp((n-n2)*3.4+.45,0.,1.);
 vec3 dark=mix(c3(.07,.075,.14),c3(.11,.03,.05),day),mid=mix(c3(.19,.17,.27),c3(.40,.11,.11),day),hi=mix(c3(.60,.50,.50),c3(.95,.42,.25),day);
 vec3 q=mix(dark,mid,smoothstep(.1,.55,lit));q=mix(q,hi,smoothstep(.5,.95,lit));q=mix(q,k,smoothstep(.12,0.,d.y)*.55);
 k=mix(k,q,m*.94);
 return k;}`;
const panos=[0,1].map(()=>new T.WebGLRenderTarget(phone?1536:2048,phone?768:1024,{type:T.HalfFloatType,wrapS:T.RepeatWrapping,minFilter:T.LinearFilter}));
const paint=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:U,depthTest:false,toneMapped:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`uniform float day,time;uniform vec3 star;varying vec2 u;${skyFn}
 void main(){float a=(u.x-.5)*6.2831853,e=(u.y-.5)*3.14159265;gl_FragColor=vec4(sky(vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e)),star,day,time),1.);}`}));
const paintScene=new T.Scene();paintScene.add(paint);const flat=new T.Camera();
const paintSky=i=>{const x=renderer.toneMapping;renderer.toneMapping=T.NoToneMapping;renderer.setRenderTarget(panos[i]);renderer.render(paintScene,flat);renderer.setRenderTarget(null);renderer.toneMapping=x};
const look=`uniform sampler2D pano,panoB;uniform float mood;uniform vec3 starD;vec3 see(vec3 d){float g=max(dot(normalize(d),normalize(starD)),0.);vec3 gl=mix(vec3(.86,.78,.72)*vec3(.86,.78,.72),vec3(1.,.13,.04),mood)*(pow(g,300.)*.30+pow(g,40.)*.10);vec2 u=vec2(atan(d.x,-d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5);return gl+mix(texture2D(pano,u).rgb,texture2D(panoB,u).rgb,mood);}`;
U.pano={value:panos[0].texture};U.panoB={value:panos[1].texture};U.mood={value:0};U.starD=U.star;
const dome=new T.Mesh(new T.SphereGeometry(600,48,32),new T.ShaderMaterial({uniforms:U,side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 d;uniform float day,time;${skyFn}${look}void main(){vec3 e=normalize(d),k=see(e);vec2 s=vec2(atan(e.x,-e.z)*46.,e.y*52.),id=floor(s);float r=h2(id);vec2 o=fract(s)-.5-(vec2(h2(id+7.),h2(id+13.))-.5)*.7;float b=h2(id+3.),dark=smoothstep(.12,.03,dot(k,vec3(.4,.4,.2)));k+=step(.80,r)*smoothstep(.018+.05*b*b,0.,length(o))*(.5+2.6*b*b)*(.7+.3*sin(time*2.+r*90.))*smoothstep(.06,.24,e.y)*(1.-day*.6)*dark;gl_FragColor=vec4(k,1.);}`}));
scene.add(dome);
const pm=new T.PMREMGenerator(renderer),envs=[0].map(()=>{for(const d of[1,0]){U.day.value=d;paintSky(d)}const s=new T.Scene();s.add(new T.Mesh(dome.geometry,dome.material));return pm.fromScene(s,0,.1,700).texture});
scene.environment=envs[0];

/* ---------- light */
const key=new T.DirectionalLight('#ffc48c',4.6);key.position.set(1.5,9.5,-20);key.castShadow=true;
key.shadow.mapSize.setScalar(phone?1024:2048);Object.assign(key.shadow.camera,{left:-15,right:15,top:14,bottom:-9,near:1,far:50});key.shadow.bias=-.0004;key.shadow.normalBias=.025;key.shadow.radius=4;scene.add(key,key.target);
const fill=new T.DirectionalLight('#a9a8ff',1.15);fill.position.set(3,5,9);
const warm=new T.DirectionalLight('#ff8d6a',1.5);warm.position.set(-9,2.4,1);
const keyA=new T.Color('#c9d2ff'),keyB=new T.Color('#ff7a52'),sunA=new T.Color('#f3ecff'),sunB=new T.Color('#ff9a72');
const cool=new T.DirectionalLight('#6f8dff',1.7);cool.position.set(9,4,-1);scene.add(fill,warm,cool);

/* ---------- painted textures */
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c};
const tex=(c,srgb=true,rx=1,ry=1)=>{const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=8;return t};
const veins=(g,w,h,base,vein,n)=>{g.fillStyle=base;g.fillRect(0,0,w,h);
 for(let i=0;i<240;i++){const x=rnd()*w,y=rnd()*h,r=20+rnd()*110,z=g.createRadialGradient(x,y,0,x,y,r);z.addColorStop(0,rnd()<.5?'#ffffff16':vein+'14');z.addColorStop(1,'#ffffff00');g.fillStyle=z;for(const a of[0,-w,w])for(const b of[0,-h,h]){g.setTransform(1,0,0,1,a,b);g.fillRect(x-r,y-r,2*r,2*r)}}g.setTransform(1,0,0,1,0,0);
 for(let i=0;i<n;i++){let x=rnd()*w,y=rnd()*h,a=.5+rnd()*.7;g.strokeStyle=vein;g.lineWidth=.5+rnd()*2;g.globalAlpha=.10+rnd()*.3;g.beginPath();g.moveTo(x,y);for(let k=0;k<26;k++){a+=(rnd()-.5)*.75;x+=Math.cos(a)*16;y+=Math.sin(a)*16;g.lineTo(x,y)}g.stroke()}g.globalAlpha=1};
const marbleC=canvas(1024,1024,(g,w,h)=>veins(g,w,h,'#e9e2dd','#75698a',46));
const marble=new T.MeshStandardMaterial({color:'#8f8b98',map:tex(marbleC),bumpMap:tex(marbleC,false),bumpScale:.6,roughness:.42});
const wornC=canvas(1024,1024,(g,w,h)=>{veins(g,w,h,'#cfc4c0','#4d4260',90);g.fillStyle='#2a213a';for(let i=0;i<900;i++){g.globalAlpha=rnd()*.35;g.beginPath();g.ellipse(rnd()*w,rnd()*h,rnd()*5,rnd()*3,rnd()*3,0,7);g.fill()}g.globalAlpha=1});
const worn=new T.MeshStandardMaterial({map:tex(wornC),bumpMap:tex(wornC,false),bumpScale:.9,roughness:.75});
const floorC=canvas(1024,1024,(g,w,h)=>{veins(g,w,h,'#d8cfcd','#5d5273',70);for(let j=0;j<4;j++)for(let i=0;i<4;i++){g.fillStyle=`rgba(${rnd()<.5?'255,240,225':'50,40,75'},${rnd()*.16})`;g.fillRect(i*256,j*256,256,256)}g.strokeStyle='#2b2238';g.lineWidth=5;for(let i=0;i<4;i++){g.strokeRect(i*256,-9,256,1050);g.strokeRect(-9,i*256,1050,256)}g.lineWidth=1;for(let i=0;i<3;i++){let x=rnd()*w,y=rnd()*h;g.beginPath();g.moveTo(x,y);for(let k=0;k<9;k++)g.lineTo(x+=(rnd()-.4)*36,y+=(rnd()-.4)*36);g.stroke()}});
const gold=new T.MeshStandardMaterial({color:'#ffbf5e',metalness:1,roughness:.24,envMapIntensity:1.5});
const add=(geo,mat,x=0,y=0,z=0,p=scene)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m};

/* ---------- architecture */
const box=(w,h,d)=>{const g=new T.BoxGeometry(w,h,d);const u=g.attributes.uv,s=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let i=0;i<24;i++){const q=s[i>>2];u.setXY(i,u.getX(i)*q[0]*.35,u.getY(i)*q[1]*.35)}return g};
// a fluted shaft with entasis; `snap` breaks the top off
function shaft(R,h,hi=true,snap=0){
 const N=hi?200:60,M=hi?16:3,g=new T.CylinderGeometry(1,1,h,N,M,true),p=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<p.count;i++){let y=clamp(p.getY(i)/h+.5);const a=Math.atan2(p.getZ(i),p.getX(i)),f=((a/(2*Math.PI)*20)%1+1)%1,e=(f-.5)/.44,cut=Math.abs(e)<1?Math.sqrt(1-e*e)*.075:0,end=Math.min(1,y*h/.09,(snap?9:(1-y)*h/.09)),r=R*(1-.16*y**1.7)*(1-cut*clamp(end));
  let Y=y*h;if(snap&&y>.99)Y-=snap*(.5+.5*Math.sin(a*2+1))*(.6+.4*Math.sin(a*7))+snap*.2*Math.sin(a*13);p.setXYZ(i,Math.cos(a)*r,Y,Math.sin(a)*r);uv.setXY(i,uv.getX(i)*2,y*h*.35)}
 g.computeVertexNormals();return g}
function column(x,z,R,h,{snap=0,mat=marble,parent=scene}={}){
 const g=new T.Group();g.position.set(x,0,z);parent.add(g);
 add(box(R*2.9,R*.34,R*2.9),mat,0,R*.17,0,g);
 const prof=[[1.36,.34],[1.42,.42],[1.42,.52],[1.34,.6],[1.16,.64],[1.1,.72],[1.16,.8],[1.26,.84],[1.28,.93],[1.22,1],[1.02,1.05]].map(([a,b])=>new T.Vector2(a*R,b*R));
 add(new T.LatheGeometry(prof,64),mat,0,0,0,g);add(shaft(R,h,true,snap),mat,0,R,0,g);
 if(snap){const c=add(new T.SphereGeometry(R*.84,40,12,0,7,0,1.57),worn,0,R+h-snap*1.15,0,g);c.scale.y=.3;const p=c.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+Math.sin(p.getX(i)*22)*R*.12+Math.cos(p.getZ(i)*27)*R*.12);c.geometry.computeVertexNormals();return g}
 const t=R+h,r=R*.84;
 add(new T.LatheGeometry([[r,-.1*R],[r*1.1,-.04*R],[r*1.1,.02*R],[r,.06*R],[r*1.3,.32*R]].map(q=>new T.Vector2(...q)),64),mat,0,t,0,g);
 const egg=new T.InstancedMesh(new T.SphereGeometry(R*.105,10,8),mat,24),m=new T.Matrix4();for(let i=0;i<24;i++){const a=i/24*6.283;m.makeScale(1,1.5,1).setPosition(Math.cos(a)*r*1.17,t+R*.2,Math.sin(a)*r*1.17);egg.setMatrixAt(i,m)}g.add(egg);
 for(const s of[-1,1]){const b=add(new T.CylinderGeometry(R*.44,R*.44,R*1.9,36,8),mat,s*R*1.06,t+R*.16,0,g);b.rotation.x=Math.PI/2;const p=b.geometry.attributes.position;for(let i=0;i<p.count;i++){const k=1-.3*(1-(p.getY(i)/(R*.95))**2);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}b.geometry.computeVertexNormals();
  for(const f of[-1,1]){const pts=[];for(let a=0;a<=17;a+=.35){const q=R*.47*Math.exp(-a*.155);pts.push(V(s*R*1.06-s*Math.sin(a)*q,t+R*.16+Math.cos(a)*q,f*R*.97))}add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),110,R*.055,8),mat,0,0,0,g);add(new T.SphereGeometry(R*.1,16,12),mat,s*R*1.06,t+R*.16,f*R*.97,g)}}
 add(box(R*2.15,R*.24,R*1.9),mat,0,t+R*.5,0,g);add(box(R*2.9,R*.2,R*2.25),mat,0,t+R*.72,0,g);return g}

const floorM=new T.MeshStandardMaterial({map:tex(floorC,true,9,5),bumpMap:tex(floorC,false,9,5),bumpScale:.5,roughness:.62,envMapIntensity:.7,color:'#8d8796'});
const ground=add(new T.PlaneGeometry(44,24),floorM,3,0,9.4);ground.rotation.x=-Math.PI/2;
for(let i=0;i<5;i++)add(box(44+i*.8,.24,1.2),worn,3,-.13-i*.24,-3-i*.42);
add(box(46,12,2),worn,3,-7.4,-4.6);
column(4.3,-1.5,.43,6.3);column(-5.6,-1.9,.42,1.5,{snap:.3});column(7.0,-1.5,.43,3.1,{snap:.5});
column(15.6,-1.6,.43,6.3);column(18.4,-1.6,.43,6.3);add(box(4.4,.55,1),marble,17,8.15,-1.6);add(box(4.7,.18,1.2),marble,17,8.5,-1.6);
{const d=add(shaft(.42,1.15,true),worn,-4,.41,.4);d.rotation.set(Math.PI/2,0,.9);d.rotation.order='YXZ';d.rotation.set(0,.5,Math.PI/2);for(const y of[0,1.15]){const c=new T.Mesh(new T.CircleGeometry(.4-(y?.06:0),48),worn);c.rotation.x=y?-Math.PI/2:Math.PI/2;c.position.y=y;c.receiveShadow=true;d.add(c)}}
{const g=new T.SphereGeometry(1,28,20),p=g.attributes.position;for(let i=0;i<p.count;i++){const v=V(p.getX(i),p.getY(i),p.getZ(i)),k=1+.16*Math.sin(v.x*5+v.y*3)+.12*Math.sin(v.z*7-v.y*4);p.setXYZ(i,Math.sign(v.x)*Math.abs(v.x)**.7*k,Math.sign(v.y)*Math.abs(v.y)**.7*k,Math.sign(v.z)*Math.abs(v.z)**.7*k)}g.computeVertexNormals();
 const N=60,m=new T.InstancedMesh(g,worn,N),o=new T.Object3D();for(let i=0;i<N;i++){const s=.03+rnd()**3*.26,side=i%3;o.position.set(side==0?-5.4+rnd()*3.2:side==1?3.2+rnd()*5:-9+rnd()*30,s*.45,side==2?-2+rnd()*.7:-1.8+rnd()*2.6);if(Math.abs(o.position.x)<1.5)o.position.x+=3.2;o.rotation.set(rnd()*6,rnd()*6,rnd()*6);o.scale.set(s,s*(.5+rnd()*.5),s*(.7+rnd()*.6));o.updateMatrix();m.setMatrixAt(i,o.matrix)}m.castShadow=m.receiveShadow=true;scene.add(m)}

/* ---------- headland, temple and cypresses */
const hill=new T.Group();hill.position.set(-47,-9.5,-108);scene.add(hill);
const far=marble.clone();far.bumpScale=.2;
{const g=new T.PlaneGeometry(120,80,150,100);g.rotateX(-Math.PI/2);const p=g.attributes.position,n=(x,z)=>Math.sin(x*.21+1)*Math.cos(z*.24)+.55*Math.sin(x*.5+z*.43)+.3*Math.sin(x*1.1-z*.9)+.16*Math.sin(x*2.3+z*2.1);
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x/38,z/25),top=clamp((1.02-r)*2.6),in_=clamp(1.7-Math.hypot(x/15,z/10));p.setY(i,ease(top)*8.6+n(x,z)*(1-ease(in_))*1.0*top+(top<=0?-3:0)-.4+ease(in_)*.6)}g.computeVertexNormals();
 const c=canvas(512,512,(g,w,h)=>{veins(g,w,h,'#6d5a66','#20182c',160);for(let i=0;i<700;i++){g.fillStyle=rnd()<.6?'#3d4a4355':'#a88a7a44';g.beginPath();g.arc(rnd()*w,rnd()*h,rnd()*9,0,7);g.fill()}});
 add(g,new T.MeshStandardMaterial({map:tex(c,true,9,6),bumpMap:tex(c,false,9,6),bumpScale:1.6,roughness:.95}),0,0,0,hill)}
{const t=new T.Group();t.position.set(0,8.6,0);t.rotation.y=-.62;hill.add(t);const L=23,B=11,H=6.4;
 for(let i=0;i<3;i++)add(box(L+1.8-i*.6,.36,B+1.8-i*.6),far,0,.18+i*.36,0,t);
 const sg=shaft(.62,H,false),spots=[];for(let i=0;i<11;i++)for(const z of[-B/2,B/2])spots.push([-L/2+i*L/10,z]);for(let i=1;i<5;i++)for(const x of[-L/2,L/2])spots.push([x,-B/2+i*B/5]);
 const keep=spots.filter(([x,z])=>!(x<-8&&z>0&&x>-11)),m=new T.InstancedMesh(sg,far,keep.length),c=new T.InstancedMesh(box(1.55,.5,1.55),far,keep.length),k=new T.Matrix4();
 keep.forEach(([x,z],i)=>{const s=x<-11&&z>0?.45:1;k.makeScale(1,s,1).setPosition(x,1.08,z);m.setMatrixAt(i,k);k.makeScale(1,1,1).setPosition(x,s<1?-3:1.08+H+.2,z);c.setMatrixAt(i,k)});t.add(m,c);
 const y=1.08+H+.45;add(box(L*.83,.9,1.3),far,L*.085,y+.45,B/2,t);add(box(L+1,.9,1.3),far,0,y+.45,-B/2,t);for(const x of[L/2])add(box(1.3,.9,B),far,x,y+.45,0,t);
 add(box(L*.8,.8,1.1),far,L*.1,y+1.3,B/2,t);add(box(L+1,.8,1.1),far,0,y+1.3,-B/2,t);add(box(1.1,.8,B),far,L/2,y+1.3,0,t);
 const tg=new T.InstancedMesh(box(.55,.8,.2),far,19);for(let i=0;i<19;i++){k.makeTranslation(-L*.29+i*L*.8/19.2,y+1.3,B/2+.6);tg.setMatrixAt(i,k)}t.add(tg);
 add(box(L*.84,.25,1.9),far,L*.09,y+1.82,B/2,t);
 const roof=new T.Shape();roof.moveTo(-B/2-.7,0);roof.lineTo(B/2+.7,0);roof.lineTo(0,3.1);const rg=new T.ExtrudeGeometry(roof,{depth:1,bevelEnabled:false});const pe=add(rg,far,L/2-.4,y+1.95,0,t);pe.rotation.y=Math.PI/2;
 for(const s of[-1,1]){const q=add(box(L*.56,.22,6.6),far,L*.22,y+3.45,s*3.05,t);q.rotation.x=s*.475}
 add(box(L*.72,H*.92,B*.5),far,.6,1.08+H*.46,0,t);
 const cy=new T.LatheGeometry([[0,0],[.5,.5],[.78,1.6],[.7,3.2],[.4,5],[0,6.6]].map(q=>new T.Vector2(...q)),14),cp=cy.attributes.position;for(let i=0;i<cp.count;i++){const j=1+.22*Math.sin(cp.getY(i)*7+cp.getX(i)*9);cp.setX(i,cp.getX(i)*j);cp.setZ(i,cp.getZ(i)*j)}cy.computeVertexNormals();
 const cs=new T.InstancedMesh(cy,new T.MeshStandardMaterial({color:'#26383a',roughness:1}),46);for(let i=0;i<46;i++){const a=rnd()*6.28,r=.62+rnd()*.42,s=.55+rnd()*.75;k.makeScale(s,s,s).setPosition(Math.cos(a)*r*24,6.4-(r-.62)*9,Math.sin(a)*r*15);cs.setMatrixAt(i,k)}hill.add(cs)}
// distant isles
for(const[x,z,w,h]of[[95,-300,120,22],[10,-380,170,15],[-190,-330,150,30],[210,-260,110,16]]){const g=new T.ConeGeometry(1,1,40,14),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),y=clamp(p.getY(i)+.5),f=1+.22*Math.sin(a*3+x)+.12*Math.sin(a*8);p.setXYZ(i,p.getX(i)*f,(y**1.4)+.05*Math.sin(a*5+y*9)*y,p.getZ(i)*f)}g.computeVertexNormals();
 const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{...U,far:{value:clamp(-z/480)}},vertexShader:'varying vec3 n;varying vec3 w;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',fragmentShader:`uniform float far,day;uniform vec3 star;varying vec3 n,w;${look}void main(){vec3 h=see(normalize(vec3(w.x,8.,w.z)));vec3 c=mix(vec3(.008,.009,.02),vec3(.03,.006,.01),day)*(1.+.4*max(dot(normalize(n),star),0.));gl_FragColor=vec4(mix(c,h,.35+far*.35),1.);}`}));m.position.set(x,-9.5,z);m.scale.set(w*.5,h,w*.28);scene.add(m)}

/* ---------- sea */
{const g=new T.PlaneGeometry(1400,900);g.rotateX(-Math.PI/2);const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:U,vertexShader:'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',fragmentShader:`uniform float day,time;uniform vec3 star;varying vec3 w;${skyFn}${look}
 float wave(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*(1.-abs(ns(p)*2.-1.));p=mat2(1.55,1.1,-1.1,1.55)*p+vec2(time*.22,time*.17);a*=.47;}return s;}
 void main(){float d=length(w-cameraPosition),e=.05+d*.004;vec2 p=w.xz*.17+vec2(time*.05,time*.12);float h=wave(p),hx=wave(p+vec2(e,0.)),hz=wave(p+vec2(0.,e));float k=1.15/(1.+d*.012);
 vec3 n=normalize(vec3((h-hx)/e*.2*k,1.,(h-hz)/e*.2*k)),v=normalize(cameraPosition-w),r=reflect(-v,n);r.y=abs(r.y)+.015;
 float f=.03+.97*pow(1.-max(dot(n,v),0.),4.);vec3 deep=mix(vec3(.004,.006,.016),vec3(.014,.003,.006),day);deep+=mix(vec3(.02,.03,.06),vec3(.08,.012,.012),day)*pow(h,3.)*.5;
 vec3 c=mix(deep,see(r),clamp(f,0.,.92));float s=pow(max(dot(r,star),0.),240.);c+=mix(vec3(.75,.74,.85),vec3(1.,.28,.12),day)*s*1.0;c+=smoothstep(.80,.94,h)*.16*k*mix(vec3(.30,.32,.45),vec3(.6,.15,.1),day);
 c=mix(c,see(normalize(vec3(-v.x,.012,-v.z))),smoothstep(160.,560.,d)*.8);gl_FragColor=vec4(c,1.);}`}));m.position.set(0,-9.5,-300);scene.add(m)}

/* ---------- the morning star */
const flare=tex(canvas(1024,1024,(g,w)=>{const c=w/2,R=w*.115;g.translate(c,c);let z=g.createRadialGradient(0,0,R*.9,0,0,c);z.addColorStop(0,'#ffffffd0');z.addColorStop(.05,'#fff2e066');z.addColorStop(.2,'#e8dcff24');z.addColorStop(.5,'#c9c4ff0a');z.addColorStop(1,'#c9c4ff00');g.fillStyle=z;g.fillRect(-c,-c,w,w);
 g.globalCompositeOperation='lighter';for(let i=0;i<260;i++){const a=rnd()*6.283,l=R*(1.35+rnd()**3*2.6*(.6+.4*Math.abs(Math.cos(a*2)))),b=.010+rnd()*.030;const q=g.createLinearGradient(Math.cos(a)*R,Math.sin(a)*R,Math.cos(a)*l,Math.sin(a)*l);q.addColorStop(0,'rgba(255,246,236,.22)');q.addColorStop(1,'rgba(220,214,255,0)');g.fillStyle=q;g.beginPath();g.moveTo(Math.cos(a-b)*R*.98,Math.sin(a-b)*R*.98);g.lineTo(Math.cos(a+rnd()*.05)*l,Math.sin(a+rnd()*.05)*l);g.lineTo(Math.cos(a+b)*R*.98,Math.sin(a+b)*R*.98);g.fill()}
 g.lineWidth=3.5;g.strokeStyle='#fff';g.beginPath();g.arc(0,0,R,0,7);g.stroke();
 z=g.createRadialGradient(R*.72,-R*.72,0,R*.72,-R*.72,R*.62);z.addColorStop(0,'#fff');z.addColorStop(.16,'#fff6e8cc');z.addColorStop(1,'#fff0');g.fillStyle=z;g.fillRect(-c,-c,w,w);
 g.globalCompositeOperation='source-over';g.fillStyle='#050509';g.beginPath();g.arc(0,0,R*.985,0,7);g.fill()}));
const star=new T.Sprite(new T.SpriteMaterial({map:flare,transparent:true,depthWrite:false,fog:false}));star.position.copy(U.star.value).multiplyScalar(300);star.scale.setScalar(168);scene.add(star);
// shafts of light falling behind him
const rays=new T.Mesh(new T.PlaneGeometry(15,14),new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform float time,day;varying vec2 u;${skyFn}void main(){vec2 p=vec2(u.x-.5,1.06-u.y);float a=atan(p.x,p.y),s=smoothstep(.42,.72,ns(vec2(a*13.+time*.05,time*.07))*.6+ns(vec2(a*31.-time*.04,2.))*.4);float f=smoothstep(.62,.06,abs(a))*smoothstep(0.,.3,p.y)*smoothstep(1.05,.45,p.y);gl_FragColor=vec4(mix(vec3(.62,.66,.9),vec3(1.,.3,.15),day)*s*f*.085*(1.-day),1.);}`}));rays.position.set(0,5.6,-2.2);scene.add(rays);

/* ---------- the figure */
const god=new T.Group();god.rotation.y=Math.PI;scene.add(god);const meta=data.meta,wind={value:0};
const bytes=(s,C)=>new C(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
function geo(m,paintIt){
 const q=bytes(m.p,Uint16Array),P=new Float32Array(q.length);for(let i=0;i<q.length;i++)P[i]=m.lo[i%3]+q[i]/65535*(m.hi[i%3]-m.lo[i%3]);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));
 if(m.i)g.setIndex(new T.BufferAttribute(bytes(m.i,m.w==2?Uint16Array:Uint32Array),1));
 else{const I=[],R=m.r,C=m.c,w=m.wrap;for(let i=0;i<R-1;i++)for(let k=0;k<(w?C:C-1);k++){const a=i*C+k,b=i*C+(k+1)%C,d=a+C,e=b+C;m.flip?I.push(b,d,a,e,d,b):I.push(a,d,b,b,d,e)}g.setIndex(I)}
 g.computeVertexNormals();const a=bytes(m.ao,Uint8Array),x=m.x?bytes(m.x,Uint8Array):a,C=new Float32Array(a.length*3),F=new Float32Array(a.length),c=new T.Color();
 for(let i=0;i<a.length;i++){paintIt(c,a[i]/255,x[i]/255,i,m);c.toArray(C,i*3);F[i]=x[i]/255}g.setAttribute('color',new T.BufferAttribute(C,3));g.setAttribute('loose',new T.BufferAttribute(F,1));return g}
data.skirt.wrap=true;const geos={};
const blow=(mat,amp,pow='2.')=>{mat.onBeforeCompile=s=>{s.uniforms.time=U.time;s.vertexShader='attribute float loose;uniform float time;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 float L=pow(loose,${pow})*${amp};transformed+=vec3(sin(time*1.7+position.y*5.+position.x*4.),.45*sin(time*2.1+position.z*6.+position.x*5.)*step(.05,position.y),sin(time*1.3+position.x*7.+position.y*3.))*L;`)};return mat};
const skin=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.5,sheen:.5,sheenColor:new T.Color('#ff9a7a'),sheenRoughness:.5,clearcoat:.25,clearcoatRoughness:.42});
skin.onBeforeCompile=s=>{s.uniforms.time=U.time;s.vertexShader='varying vec3 vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;');s.fragmentShader=`uniform float time;varying vec3 vP;
 vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
 float crack(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z);vec3 q=g+h3(i+g)-f;float d=dot(q,q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
`+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 vec3 q=vP+.012*sin(vP.yzx*70.);float back=smoothstep(-.06,-.14,vP.z);float wound=min(length((vec3(abs(vP.x),vP.yz)-vec3(.098,1.575,-.235))*vec3(1.,.62,1.)),length((vP-vec3(-.36,1.42,-.10))*vec3(1.,.6,1.)));
 float near=smoothstep(.17,.02,wound);float e=9.;if(near>.004)e=crack(q*12.5);float w=.004+.062*near*near;float line=smoothstep(w,w*.25,e)*near;float glow=smoothstep(w*5.,0.,e)*near;
 diffuseColor.rgb*=1.-.55*glow;totalEmissiveRadiance+=(vec3(1.,.50,.12)*line*3.4+vec3(1.,.20,.03)*glow*.22)*(.85+.15*sin(time*1.6+vP.y*9.));
 float rim=pow(1.-clamp(abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),3.);totalEmissiveRadiance+=vec3(.25,.33,.62)*rim*.55;`)};
const flesh=new T.Color('#e9c3ae'),blush=new T.Color('#8d4a40');
const body=add(geos.body=geo(data.body,(c,a)=>c.copy(blush).lerp(flesh,clamp(a*1.45-.18)).multiplyScalar(.5+.62*a)),skin,0,0,0,god);
const wine=new T.Color('#7c1230'),shade=new T.Color('#1a030c'),trim=new T.Color('#f0ad4e');
const cloth=band=>(c,a,x,i,m)=>{c.copy(shade).lerp(wine,clamp(a*1.35-.15));if(band(x,i,m))c.copy(trim).multiplyScalar(.35+.75*a)};
const silk=()=>new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,roughness:.62,sheen:1,sheenColor:new T.Color('#ff6f8e'),sheenRoughness:.42});
const hem=x=>x>.972||(x>.945&&x<.955)||(x>.915&&x<.922);
add(geos.skirt=geo(data.skirt,cloth(hem)),blow(silk(),.022),0,0,0,god);
add(geo(data.cloak,cloth((x,i,m)=>hem(x)||(i%m.c<2)||(i%m.c>m.c-3))),blow(silk(),.10,'1.5'),0,0,0,god);
geos.sash=geo(data.sash,cloth(x=>x<.05||x>.95));
const root=new T.Color('#070b26'),tip=new T.Color('#2f5be6'),shine=new T.Color('#9db8ff');
const hair=add(geos.hair=geo(data.hair,(c,a,x)=>c.copy(root).lerp(tip,clamp(x*.85+a*.30-.16)).lerp(shine,.55*Math.exp(-(((x-.21)/.055)**2))*clamp(a*1.6-.55)).multiplyScalar(.22+1.0*a)),blow(new T.MeshPhysicalMaterial({vertexColors:true,roughness:.33,metalness:.12,sheen:.8,sheenColor:new T.Color('#8fb2ff'),sheenRoughness:.35,side:T.DoubleSide}),.045,'1.6'),0,0,0,god);
geos.mane=geo(data.mane,()=>{});{hair.castShadow=false;const cast=add(geos.mane,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),0,0,0,god);cast.castShadow=true;// light the hair as one mass rather than strand by strand
 const g=geos.hair.attributes,n=g.normal,p=g.position,h=meta.head,a=V(),b=V();for(let i=0;i<p.count;i++){a.fromBufferAttribute(n,i);b.set(p.getX(i)-h[0],Math.max(0,p.getY(i)-h[1]),p.getZ(i)-h[2]-.03).normalize();a.multiplyScalar(.45).addScaledVector(b,.75).normalize();n.setXYZ(i,a.x,a.y,a.z)}}
// jewellery
{const ring=pts=>new T.CatmullRomCurve3(pts,true),b=meta.belt.map(p=>V(...p));
 for(const[dy,r]of[[.012,.011],[-.012,.011],[0,.006]])add(new T.TubeGeometry(ring(b.map(p=>p.clone().setY(p.y+dy))),160,r,10,true),gold,0,0,0,god);
 for(const[x,y,z,a,c,d,r]of meta.cuffs){const g=new T.Group();g.position.set(x,y,z);g.quaternion.setFromUnitVectors(V(0,1,0),V(a,c,d));god.add(g);const h=r*.62;add(new T.LatheGeometry([[r+.004,-h],[r+.009,-h*.8],[r+.005,-h*.6],[r+.006,0],[r+.005,h*.6],[r+.009,h*.8],[r+.004,h]].map(q=>new T.Vector2(...q)),48),gold,0,0,0,g)}
}
// plate armour with gilded rims, chains across the back
const steel=new T.MeshPhysicalMaterial({vertexColors:true,metalness:1,roughness:.30,clearcoat:.5,clearcoatRoughness:.25,envMapIntensity:2.2,side:T.DoubleSide}),iron=new T.Color('#4a4e68'),gilt=new T.Color('#f2b458');
add(geo(data.armour,(c,a)=>c.copy(iron).lerp(gilt,a>.5?1:0)),steel,0,0,0,god);
{const lk=new T.TorusGeometry(.0085,.0024,5,9);lk.scale(1,1.45,1);const at=[];for(const c of meta.chains){const q=new T.CatmullRomCurve3(c.map(p=>V(...p))),n=Math.round(q.getLength()/.0175);for(let i=0;i<=n;i++)at.push([q.getPointAt(i/n),q.getTangentAt(i/n),i])}
 const m=new T.InstancedMesh(lk,gold,at.length),b=new T.Matrix4();at.forEach(([p,t,i],k)=>{const o=V(0,0,-1).addScaledVector(t,t.z).normalize(),z=i%2?o:new T.Vector3().crossVectors(o,t);b.makeBasis(new T.Vector3().crossVectors(t,z),t,z).setPosition(p);m.setMatrixAt(k,b)});m.castShadow=true;god.add(m);
 const g=new T.Group();g.position.set(...meta.ring);g.position.z-=.004;god.add(g);add(new T.TorusGeometry(.034,.0055,12,48),gold,0,0,0,g);add(new T.TorusGeometry(.022,.0025,8,40),gold,0,0,0,g);for(let i=0;i<12;i++){const a=i/12*6.283,q=add(new T.ConeGeometry(.0045,.022,6),gold,Math.cos(a)*.048,Math.sin(a)*.048,0,g);q.rotation.z=a-Math.PI/2}
 const e=add(new T.SphereGeometry(.013,20,14),new T.MeshPhysicalMaterial({color:'#ff5a1e',roughness:.05,clearcoat:1,emissive:'#ff4a10',emissiveIntensity:1.6}),0,0,-.004,g);e.scale.z=.6}
// the sword, tip resting on the marble
{const g=new T.Group();g.position.set(...meta.grip);const d=V(...meta.sword),side=V(1,0,0).addScaledVector(d,-d.x).normalize();g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,d,new T.Vector3().crossVectors(side,d)));god.add(g);const L=(meta.grip[1]-.012)/-d.y,b=.115;
 const N=60,P=[],C=[],I=[],G=[],edge=new T.Color('#aeb6d6'),core=new T.Color('#0d0e18');for(let i=0;i<=N;i++){const u=i/N,y=b+(L-b)*u,w=(.030+.012*Math.exp(-u*9)-.006*u)*(u>.86?Math.sqrt(Math.max(0,1-((u-.86)/.14)**1.6)):1)+.0006,t=.0065*(1-u*.4)*(w>.004?1:.3);[[-w,0],[-w*.72,t*.7],[-w*.16,t],[0,t*.45],[w*.16,t],[w*.72,t*.7],[w,0],[w*.72,-t*.7],[w*.16,-t],[0,-t*.45],[-w*.16,-t],[-w*.72,-t*.7]].forEach(([x,z],k)=>{P.push(x,y,z);const c=k%6==0?edge:core;C.push(c.r,c.g,c.b);G.push(k==3||k==9?1:0)});if(i<N)for(let k=0;k<12;k++){const a=i*12+k,q=i*12+(k+1)%12;I.push(a,a+12,q,q,a+12,q+12)}}
 const B=new T.BufferGeometry();B.setAttribute('position',new T.Float32BufferAttribute(P,3));B.setAttribute('color',new T.Float32BufferAttribute(C,3));B.setAttribute('groove',new T.Float32BufferAttribute(G,1));B.setIndex(I);B.computeVertexNormals();
 const bm=new T.MeshStandardMaterial({vertexColors:true,metalness:1,roughness:.24,envMapIntensity:2.4,side:T.DoubleSide});bm.onBeforeCompile=s=>{s.uniforms.time=U.time;s.vertexShader='attribute float groove;varying float gv;varying float gy;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngv=groove;gy=position.y;');s.fragmentShader='uniform float time;varying float gv;varying float gy;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`float seg=step(.22,fract(gy*19.+.3*sin(gy*61.)))*smoothstep(.98,.70,gy);totalEmissiveRadiance+=vec3(1.,.34,.06)*smoothstep(.45,.95,gv)*seg*(2.4+.7*sin(time*2.-gy*7.));`)};add(B,bm,0,0,0,g);
 // guard shaped as a pair of small wings, wrapped grip, sun pommel
 for(const s of[-1,1])for(let i=0;i<6;i++){const q=new T.ConeGeometry(.0085-.0007*i,.115-.013*i,4);q.scale(1,1,.55);const m=add(q,gold,s*(.050-.004*i),b-.004-.010*i,0,g);m.rotation.z=-s*(1.72-.13*i)}
 const c=add(new T.SphereGeometry(.018,24,16),gold,0,b-.014,0,g);c.scale.z=.8;const leather=new T.MeshStandardMaterial({color:'#241016',roughness:.7});add(new T.CylinderGeometry(.0125,.0140,.205,16),leather,0,-.012,0,g);for(let i=0;i<9;i++){const q=add(new T.TorusGeometry(.0138,.0018,6,24),gold,0,-.105+i*.022,0,g);q.rotation.set(Math.PI/2+.22,0,0)}
 const p=add(new T.TorusGeometry(.019,.0055,10,32),gold,0,-.134,0,g);add(new T.SphereGeometry(.0125,16,12),new T.MeshStandardMaterial({color:'#ff5a1e',emissive:'#ff4a10',emissiveIntensity:1.5}),0,0,0,p)}
const head=new T.Group();head.position.set(...meta.head);{const m=meta.headR.flat();head.quaternion.setFromRotationMatrix(new T.Matrix4().set(m[0],m[1],m[2],0,m[3],m[4],m[5],0,m[6],m[7],m[8],0,0,0,0,1))}god.add(head);
{// laurel wreath
 const at=a=>V(Math.sin(a)*.139,.034+.022*Math.cos(a),Math.cos(a)*.158-.012),pts=[];for(let a=.5;a<=5.79;a+=.12)pts.push(at(a));add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),90,.0032,6),gold,0,0,0,head);
 const lf=new T.PlaneGeometry(1,1,8,4),p=lf.attributes.position;for(let i=0;i<p.count;i++){const u=clamp(p.getX(i)+.5),v=p.getY(i)*2;p.setXYZ(i,u,v*.17*Math.sin(Math.PI*u**.8),-Math.abs(v)*-.06+.10*Math.sin(u*2.6))}lf.computeVertexNormals();
 const N=78,m=new T.InstancedMesh(lf,Object.assign(gold.clone(),{side:T.DoubleSide}),N),o=new T.Object3D();o.rotation.order='YXZ';let i=0;
 for(let k=0;k<13;k++)for(const s of[-1,1])for(const e of[-1,0,1]){const a=Math.PI+s*(.08+k*.195),q=at(a),t=at(a-s*.05).sub(q).normalize().multiplyScalar(-1),out=V(q.x,0,q.z).normalize(),up=new T.Vector3().crossVectors(out,t);const d=t.clone().addScaledVector(V(0,1,0),e*.62).addScaledVector(out,e?.22:.5).normalize(),n=out.clone().addScaledVector(d,-out.dot(d)).normalize(),y=new T.Vector3().crossVectors(n,d);m.setMatrixAt(i++,new T.Matrix4().makeBasis(d.multiplyScalar(.064),y.multiplyScalar(.064),n.multiplyScalar(.064)).setPosition(q))}
 m.castShadow=true;head.add(m)}
const up=new T.Group();up.position.y=meta.lift;god.add(up);const halo=new T.Group();halo.position.set(.02,2.045,-.06);up.add(halo);
{const m=new T.MeshStandardMaterial({color:'#ffce7a',metalness:.9,roughness:.25,emissive:'#ff9d2e',emissiveIntensity:.9});for(const[a,l,x,y,z,t]of[[-1.2,2.5,0,0,0,0],[1.55,1.25,.02,.022,.03,.14],[3.05,1.65,-.03,-.012,-.02,-.10]]){const q=new T.Mesh(new T.TorusGeometry(.215,.0085,14,70,l),m);q.rotation.set(Math.PI/2+t,t,a);q.position.set(x,y,z);halo.add(q);const q2=new T.Mesh(new T.TorusGeometry(.245,.0032,8,70,l*.94),m);q2.rotation.copy(q.rotation);q2.position.copy(q.position);halo.add(q2)}
 // rays around the ring, snapped off where it broke
 {const ray=new T.ConeGeometry(.0062,1,4),rays=new T.InstancedMesh(ray,m,40);let k=0;ray.translate(0,.5,0);for(let i=0;i<40;i++){const a=i/40*6.283;if(a>1.35&&a<2.75)continue;const q=new T.Object3D(),l=i%5==0?.135:i%2?.045:.075;q.scale.set(1,l,.5);q.position.set(Math.cos(a)*.252,0,-Math.sin(a)*.252);q.quaternion.setFromUnitVectors(V(0,1,0),V(Math.cos(a),.10,-Math.sin(a)).normalize());q.updateMatrix();rays.setMatrixAt(k++,q.matrix)}rays.count=k;halo.add(rays)}
 for(let i=0;i<13;i++){const a=1.3+rnd()*1.9,s=new T.Mesh(new T.TetrahedronGeometry(.006+rnd()*.012),m);s.position.set(Math.cos(a)*(.2+rnd()*.12),-.05+rnd()*.13,-Math.sin(a)*(.2+rnd()*.12));s.rotation.set(rnd()*6,rnd()*6,0);halo.add(s)}}

/* ---------- wings: every feather is its own instance */
const vane=canvas(512,128,(g,w,h)=>{let z=g.createLinearGradient(0,0,w,0);z.addColorStop(0,'#5d6070');z.addColorStop(.55,'#a5a9ba');z.addColorStop(1,'#f4f5ff');g.fillStyle=z;g.fillRect(0,0,w,h);g.lineWidth=1;for(let i=-90;i<w+20;i+=2){g.strokeStyle=`rgba(${rnd()<.55?'18,20,44':'190,200,240'},${.05+rnd()*.20})`;for(const s of[-1,1]){g.beginPath();g.moveTo(i,h/2);g.quadraticCurveTo(i+40,h/2+s*18,i+78,h/2+s*h/2);g.stroke()}}
 for(const s of[0,1]){z=g.createLinearGradient(0,s?h:0,0,s?h-20:20);z.addColorStop(0,'#ffffffd0');z.addColorStop(.25,'#dfe4ff60');z.addColorStop(1,'#dfe4ff00');g.fillStyle=z;g.fillRect(0,0,w,h)}
 z=g.createLinearGradient(0,h/2-5,0,h/2+5);z.addColorStop(0,'#fff0');z.addColorStop(.5,'#e6eaff');z.addColorStop(1,'#fff0');g.fillStyle=z;g.fillRect(0,h/2-5,w,10)});
const quill=new T.PlaneGeometry(1,1,18,4);{const p=quill.attributes.position;for(let i=0;i<p.count;i++){const u=1-(1-clamp(p.getX(i)+.5))**1.7,v=p.getY(i)*2,s=v>0?.42:.58;p.setX(i,u);quill.attributes.uv.setX(i,u);let w=Math.min(1,u*6+.12)**.6*Math.max(0,1-Math.max(0,(u-.50)/.50)**2.1)**.72;if(Math.abs(v)>.9)w*=1-.13*Math.max(0,Math.sin(u*41+v*2))**9-.10*Math.max(0,Math.sin(u*27+v*5))**14;p.setXYZ(i,u,v*w*s,-.20*v*v*w*s*.5-.10*u*u)}quill.computeVertexNormals()}
const plumeM=new T.MeshStandardMaterial({map:tex(vane),bumpMap:tex(vane,false),bumpScale:.9,side:T.DoubleSide,roughness:.34,metalness:.45,envMapIntensity:1.7});
const heat=tex(canvas(256,64,(g,w,h)=>{const z=g.createLinearGradient(0,0,w,0);z.addColorStop(0,'#000');z.addColorStop(.5,'#000');z.addColorStop(.74,'#5a0c06');z.addColorStop(.9,'#ff5a14');z.addColorStop(1,'#ffd27a');g.fillStyle=z;g.fillRect(0,0,w,h);g.globalCompositeOperation='multiply';for(let i=0;i<260;i++){g.fillStyle=`rgba(0,0,0,${rnd()*.6})`;g.fillRect(rnd()*w,rnd()*h,rnd()*12,rnd()*4)}}));
const emberM=plumeM.clone();emberM.emissive=new T.Color('#fff');emberM.emissiveMap=heat;emberM.emissiveIntensity=2;
const tones=['#23284c','#2a3160','#323c7a','#3d4a96','#4d5db4'].map(c=>new T.Color(c));
const feathers=[];
for(let i=0;i<11;i++)feathers.push({row:0,u:i/10});for(let i=0;i<17;i++)feathers.push({row:1,u:i/16});
for(const f of[1,-1]){for(let i=0;i<20;i++)feathers.push({row:2,u:i/19,f});for(let i=0;i<26;i++)feathers.push({row:3,u:i/25,f});for(let i=0;i<32;i++)feathers.push({row:4,u:i/31,f});for(let k=0;k<2;k++)for(let i=0;i<38;i++)feathers.push({row:5,u:(i+k*.5)/38,f,k})}
const wings=[1,-1].map(s=>{const burnt=s>0,hot=burnt?feathers.filter(f=>f.row==0&&f.u<.75&&f.u!=.3):[],cold=feathers.filter(f=>!hot.includes(f)&&!(burnt&&f.row==0&&f.u==.3));
 return{s,sets:[[cold,plumeM],[hot,emberM]].filter(q=>q[0].length).map(([list,mat])=>{const m=new T.InstancedMesh(quill,mat,list.length),c=new T.Color();list.forEach((f,i)=>{f['j'+s]=rnd();m.setColorAt(i,c.copy(tones[[0,1,2,3,4,4][f.row]]).multiplyScalar(.8+f['j'+s]*.5))});m.castShadow=m.receiveShadow=true;m.frustumCulled=false;up.add(m);return{list,m}}),bone:null}});
const boneM=new T.MeshStandardMaterial({color:'#1a2048',roughness:.8});
for(const w of wings){w.bone=new T.Mesh(new T.TubeGeometry(new T.LineCurve3(V(0,0,0),V(0,1,0)),24,1,10),boneM);w.bone.castShadow=true;w.bone.frustumCulled=false;up.add(w.bone)}
const M=new T.Matrix4(),X=V(),Y=V(),Z=V(),PP=V(),A=V(),E=V(),K=V(),TIP=V();
function poseWing(w,a,t){
 const s=w.s,L=(p,q)=>lerp(p,q,a),back=L(.62,.30);
 A.set(.085,1.455,-.235);E.set(.085+L(.20,.36),1.455+L(.52,.50),-.235-L(.26,.24));K.set(.085+L(.78,1.20),1.455+L(.84,1.0),-.235-L(.38,.34));TIP.copy(K);
 const c1=V().copy(E).lerp(A,.45),c2=V().copy(E).lerp(K,.45),arm=u=>{const k=1-u;return PP.set(0,0,0).addScaledVector(A,k**3).addScaledVector(c1,3*k*k*u).addScaledVector(c2,3*k*u*u).addScaledVector(K,u**3)};
 for(const{list,m}of w.sets){list.forEach((f,i)=>{const u=f.u,j=f['j'+s]-.5;let q,deg,len,wid,lay=0;const flex=Math.sin(t*1.25-u*2.4-f.row*.4)*(f.row<2?2.2:1);
   if(f.row==0){q=1-u*.42;deg=L(52,-40)+(L(86,72)-L(52,-40))*u**.85;len=L(1.50,1.66)-u*L(.30,.46);wid=.155;lay=-.014*u;}
   else if(f.row==1){q=.60-u*.40;deg=L(86,74)-u*L(16,2)+4*Math.sin(u*3);len=L(1.12,1.14)*(1-.86*u**.9);wid=.15*(1-.45*u);lay=.012}
   else{const r=f.row-2;q=.985-u*(.80-r*.025);const o=1-u;deg=lerp(L(78,66),L(52,-26),o**2.1)+Math.sin(u*3.1)*L(10,16)+(u>.7?(u-.7)*75:0);len=[.62,.42,.27,.16][r]*(1-.74*u)*(.9+.24*f['j'+s]);wid=[.112,.084,.064,.050][r]*(1-.35*u);lay=f.f*(.022+.014*r)+(f.k?.004:0);if(f.row==5)deg-=8*f.k}
   deg+=flex+j*(f.row<2?5:11);const r=deg*Math.PI/180,p=arm(q),bk=back+j*.05+(f.row==0?L(.05,-.05)*(1-u):0);
   X.set(Math.cos(r)*Math.cos(bk),-Math.sin(r),-Math.cos(r)*Math.sin(bk)-.10*Math.abs(Math.sin(r))).normalize();Z.set(-Math.sin(bk),0,-Math.cos(bk));Z.addScaledVector(X,-Z.dot(X)).normalize();
   PP.addScaledVector(Z,lay);PP.y+=f.row==5?.012-f.k*.022:0;X.x*=s;Z.x*=s;if(f.f<0)Z.multiplyScalar(-1);Y.crossVectors(Z,X);
   M.makeBasis(X.multiplyScalar(len),Y.multiplyScalar(wid),Z.multiplyScalar(len)).setPosition(PP.x*s,PP.y,PP.z);m.setMatrixAt(i,M)});m.instanceMatrix.needsUpdate=true}
 // arm of the wing, updated in place
 const q=w.bone.geometry.attributes.position,nn=w.bone.geometry.attributes.normal;for(let i=0;i<=24;i++){const c=arm(i/24),cx=c.x*s,cy=c.y,cz=c.z,d=arm(Math.min(1,i/24+.02)),e=arm(Math.max(0,i/24-.02));void e;const r=.052*(1-i/24*.55)*(i==24?.3:1);X.set(d.x*s-cx,d.y-cy,d.z-cz);if(i==24)X.copy(Y);X.normalize();Y.copy(X);Z.set(0,0,1).addScaledVector(X,-X.z).normalize();TIP.crossVectors(X,Z);for(let k=0;k<=10;k++){const a=k/10*6.28318,u=Math.cos(a),v=Math.sin(a),nx=Z.x*u+TIP.x*v,ny=Z.y*u+TIP.y*v,nz=Z.z*u+TIP.z*v,n=i*11+k;q.setXYZ(n,cx+nx*r,cy+ny*r,cz+nz*r);nn.setXYZ(n,nx,ny,nz)}}q.needsUpdate=nn.needsUpdate=true}

const colossi=[];
/* ---------- colossi of forgotten gods, standing in the sea */
{const stoneC=canvas(1024,1024,(g,w,h)=>{veins(g,w,h,'#77737f','#15121d',150);for(let i=0;i<500;i++){const x=rnd()*w,y=rnd()*h,l=60+rnd()*260,q=g.createLinearGradient(0,y,0,y+l);q.addColorStop(0,'#0b0a1266');q.addColorStop(1,'#0b0a1200');g.fillStyle=q;g.fillRect(x,y,2+rnd()*9,l)}});
 const stone=new T.MeshStandardMaterial({color:'#8c8a99',roughness:.85,side:T.DoubleSide});stone.onBeforeCompile=q=>{q.uniforms.rock={value:tex(stoneC)};q.vertexShader='varying vec3 vL;varying vec3 vNL;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvL=position;vNL=normal;');q.fragmentShader='uniform sampler2D rock;varying vec3 vL;varying vec3 vNL;\n'+q.fragmentShader.replace('#include <map_fragment>','vec3 bl=abs(normalize(vNL));bl/=bl.x+bl.y+bl.z;diffuseColor.rgb*=(texture2D(rock,vL.zy*1.7).rgb*bl.x+texture2D(rock,vL.xz*1.7).rgb*bl.y+texture2D(rock,vL.xy*1.7).rgb*bl.z)*1.5*smoothstep(-.1,1.1,vL.y);')};
 // seen from far away, so weld the sculpture onto a coarse grid and join it into one mesh
 const id=new Map(),P=[],N=[],I=[];['body','skirt','sash','mane'].forEach(k=>{const cell=k=='mane'?1/200:1/55,g=geos[k],p=g.attributes.position,ix=g.index,at=i=>{const x=p.getX(i),y=p.getY(i),z=p.getZ(i),key=k+Math.round(x/cell)+','+Math.round(y/cell)+','+Math.round(z/cell);let v=id.get(key);if(v===undefined){id.set(key,v=N.length);P.push(x,y,z);N.push(1)}else{const m=N[v]++;P[v*3]+=(x-P[v*3])/(m+1);P[v*3+1]+=(y-P[v*3+1])/(m+1);P[v*3+2]+=(z-P[v*3+2])/(m+1)}return v},seen=new Set();
  for(let i=0,c=ix?ix.count:p.count;i<c;i+=3){const t=[0,1,2].map(q=>at(ix?ix.getX(i+q):i+q));if(t[0]==t[1]||t[1]==t[2]||t[0]==t[2])continue;const h=[...t].sort((a,b)=>a-b).join();if(seen.has(h))continue;seen.add(h);I.push(...t)}});
 const god2=new T.BufferGeometry();god2.setAttribute('position',new T.Float32BufferAttribute(P,3));god2.setIndex(I);god2.computeVertexNormals();
 for(const[x,z,h,ry,m,on]of[[15.5,-36,10.4,-.42,1,[0,2]],[-9.5,-62,12.5,.22,-1,[0,2]],[34,-74,14.5,-.5,-1,[0,2]],[37,-52,13,Math.PI-.55,1,[1]],[-15.5,-50,13.5,Math.PI+.30,1,[3]],[15.5,-50,13.5,Math.PI-.30,-1,[3]]]){const g=add(god2,stone,x,-10.5,z);g.castShadow=g.receiveShadow=false;g.scale.set(h*m,h,h);g.rotation.y=Math.PI+ry;colossi.push({g,h,on})}}
/* ---------- braziers */
const fires=[];
{const bowl=new T.LatheGeometry([[0,.80],[.10,.81],[.22,.86],[.29,.95],[.31,1.0],[.29,1.0],[.2,.9],[0,.86]].map(q=>new T.Vector2(...q)),48),bronze=new T.MeshStandardMaterial({color:'#6b4a2c',metalness:.95,roughness:.38,side:T.DoubleSide,envMapIntensity:1.6}),coal=new T.MeshBasicMaterial({color:'#ff6a1e'});
 const flame=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:'varying vec2 u;varying float id;void main(){u=uv;vec4 c=modelMatrix*vec4(0.,0.,0.,1.);id=c.x;vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 w=c.xyz+r*position.x+vec3(0.,position.y,0.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:`uniform float time;varying vec2 u;varying float id;${skyFn}void main(){vec2 p=vec2(u.x*2.-1.,u.y);float n=ns(vec2(p.x*2.6+id,p.y*3.-time*2.6))*.6+ns(vec2(p.x*6.,p.y*7.-time*4.6+id))*.4;p.x+=(n-.5)*p.y*1.1;float w=(1.-p.y)*.62*smoothstep(-.02,.16,p.y);float d=smoothstep(w,w*.15,abs(p.x))*smoothstep(1.,.25,p.y+(n-.35)*.75);vec3 c=mix(vec3(1.,.13,.02),vec3(1.,.62,.18),d)*d*1.7;gl_FragColor=vec4(c,1.);}`});
 for(const[x,z,k]of[[-2.75,-1.75,10],[2.75,-1.75,10],[15.1,-1.7,0]]){const g=new T.Group();g.position.set(x,0,z);scene.add(g);add(bowl,bronze,0,0,0,g);for(let i=0;i<3;i++){const a=i*2.094+.5,l=add(new T.TubeGeometry(new T.CatmullRomCurve3([V(Math.cos(a)*.27,.95,Math.sin(a)*.27),V(Math.cos(a)*.14,.5,Math.sin(a)*.14),V(Math.cos(a)*.27,.03,Math.sin(a)*.27)]),20,.016,8),bronze,0,0,0,g);add(new T.SphereGeometry(.035,12,10),bronze,Math.cos(a)*.27,.03,Math.sin(a)*.27,g)}add(new T.TorusGeometry(.17,.010,8,40),bronze,0,.38,0,g).rotation.x=Math.PI/2;const c=new T.Mesh(new T.CircleGeometry(.22,24),coal);c.rotation.x=-Math.PI/2;c.position.y=.93;g.add(c);
  const f=new T.Mesh(new T.PlaneGeometry(.95,1.25),flame);f.position.set(0,1.50,0);f.frustumCulled=false;g.add(f);if(k){const l=new T.PointLight('#ff7a2e',k,9,1.7);l.position.set(0,1.45,0);g.add(l);fires.push({l,k})}}}
/* ---------- drifting mist */
{const nz=new Uint8Array(65536);for(let i=0;i<65536;i++)nz[i]=rnd()*255;const noi=new T.DataTexture(nz,256,256,T.RedFormat);noi.wrapS=noi.wrapT=T.RepeatWrapping;noi.minFilter=noi.magFilter=T.LinearFilter;noi.needsUpdate=true;
 const m=(o,k)=>new T.ShaderMaterial({uniforms:{...U,noi:{value:noi},o:{value:o},k:{value:k}},transparent:true,depthWrite:false,vertexShader:'varying vec2 u;varying vec3 w;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:`uniform sampler2D noi;uniform float time,o,k,day;varying vec2 u;varying vec3 w;float ns(vec2 p){vec2 i=floor(p),f=fract(p);return texture2D(noi,(i+f*f*(3.-2.*f)+.5)/256.).r;}void main(){vec2 p=vec2(w.x*k-time*.045,w.y*k*2.2+w.z);float n=ns(p)*.55+ns(p*2.1+vec2(-time*.05,3.))*.3+ns(p*4.3)*.15;float a=smoothstep(.30,.82,n)*smoothstep(1.,.25,u.y)*smoothstep(0.,.10,u.y)*smoothstep(0.,.14,u.x)*smoothstep(1.,.86,u.x)*smoothstep(1.2,4.,length(cameraPosition-w));gl_FragColor=vec4(mix(vec3(.21,.23,.35),vec3(.42,.10,.075),day),a*o);}`});
 for(const[x,y,z,w,h,o,k]of[[4,.72,-2.7,46,1.7,.50,.42],[4,.42,1.3,40,.95,.30,.62],[4,-4.4,-22,110,10.5,.85,.07],[0,-3.6,-48,190,13,.85,.045],[0,-1.5,-95,340,18,.80,.022]]){const q=new T.Mesh(new T.PlaneGeometry(w,h),m(o,k));q.position.set(x,y,z);q.renderOrder=2;scene.add(q)}}

/* ---------- loose feathers and embers */
const fallN=phone?46:80,drift=new T.InstancedMesh(quill,plumeM,fallN),flakes=Array.from({length:fallN},(_,i)=>({p:V((rnd()-.5)*13,rnd()*6,(rnd()-.6)*8),v:V(0,0,0),a:rnd()*6.3,k:.10+rnd()*.13,w:.6+rnd()}));
{const c=new T.Color();flakes.forEach((f,i)=>drift.setColorAt(i,i%6?c.copy(tones[2]):c.set('#ffbf62')));drift.frustumCulled=false;drift.castShadow=true;scene.add(drift)}
const eN=150,eP=new Float32Array(eN*3),eS=new Float32Array(eN),eD=Array.from({length:eN},()=>[rnd(),rnd(),rnd(),rnd()]);eD.forEach((d,i)=>eS[i]=d[3]);
const eG=new T.BufferGeometry();eG.setAttribute('position',new T.BufferAttribute(eP,3));eG.setAttribute('s',new T.BufferAttribute(eS,1));
const embers=new T.Points(eG,new T.ShaderMaterial({uniforms:{...U,px:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:'attribute float s;uniform float px,time;varying float a;void main(){vec4 q=modelViewMatrix*vec4(position,1.);a=.5+.5*sin(time*5.*(.5+s)+s*40.);gl_PointSize=px*(8.+s*18.)/-q.z;gl_Position=projectionMatrix*q;}',fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.42,.12)*3.*pow(max(0.,1.-d),2.)*a,1.);}'}));embers.frustumCulled=false;scene.add(embers);

/* ---------- amphorae */
const INK='#160c10',CLAY='#efb65c';
const art=[
`<path fill="none" stroke="#160c10" stroke-width="11" d="M400 70v300M220 104h360"/><path fill="none" stroke="#160c10" stroke-width="4" d="M400 72L150 330M400 72l262 250"/><path fill="#160c10" d="M232 110h336q34 90-14 186-156 34-308 0-48-96-14-186z"/><path fill="none" stroke="#d9713a" stroke-width="4" d="M316 112q-18 92 4 196M484 112q18 92-4 196M222 204q178 26 356 0"/><circle cx="400" cy="206" r="50" fill="#d9713a"/><path fill="#160c10" d="M400 162l9 30 28-14-14 28 30 9-30 9 14 28-28-14-9 30-9-30-28 14 14-28-30-9 30-9-14-28 28 14z"/><path fill="#160c10" d="M96 336q34 34 88 34h420q54 0 78-62 10-40 46-52-18 26-10 60 10 54-34 92-34 34-86 34H214q-88 0-118-46L52 380q30-10 44-44z"/><path fill="none" stroke="#d9713a" stroke-width="5" d="M150 388h500M168 404h466"/><path fill="#fbf1ea" d="M618 348q22-22 46 0-22 22-46 0z"/><circle cx="641" cy="348" r="8" fill="#160c10"/><path stroke="#160c10" stroke-width="7" stroke-linecap="round" d="M220 420l-34 74M280 424l-34 74M340 426l-34 74M400 426l-34 74M460 426l-34 74M520 426l-34 74M580 422l-34 74"/><path fill="#160c10" d="M-20 480q25-34 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0v70H-20z"/>`,
`<g transform="translate(-80 20) scale(1.5)"><path fill="#160c10" d="M262 70q58 28 116 0 26 40 12 84 34 60-4 128-24 34-66 38-42-4-66-38-38-68-4-128-14-44 12-84z"/><circle cx="291" cy="124" r="30" fill="#d9713a"/><circle cx="349" cy="124" r="30" fill="#d9713a"/><circle cx="291" cy="124" r="20" fill="#fbf1ea"/><circle cx="349" cy="124" r="20" fill="#fbf1ea"/><circle cx="291" cy="124" r="11" fill="#160c10"/><circle cx="349" cy="124" r="11" fill="#160c10"/><path fill="#d9713a" d="M320 134l11 22-11 18-11-18z"/><path fill="none" stroke="#d9713a" stroke-width="5" d="M250 176q-16 60 22 116M390 176q16 60-22 116M290 200q10 12 20 0 10 12 20 0 10 12 20 0M286 228q11 12 22 0 12 12 24 0 11 12 22 0M292 256q9 12 18 0 10 12 20 0 9 12 18 0"/><path fill="none" stroke="#160c10" stroke-width="6" d="M302 318v12M338 318v12M110 310q30-120 90-170M530 310q-30-120-90-170"/><g fill="#160c10"><path id="l" d="M130 250q-50-6-62-44 48-2 62 44zM138 240q42-22 40-62-42 16-40 62zM160 204q-48-12-54-50 46 4 54 50zM168 194q44-12 48-52-44 8-48 52z"/><use href="#l" transform="matrix(-1 0 0 1 640 0)"/></g></g>`,
`<path fill="#160c10" d="M262 226C268 66 452 8 590 84c98 58 122 190 88 330l-44-22c18-112 4-208-70-254-88-50-222-36-246 92z"/><path stroke="#d9713a" stroke-width="5" d="M290 190l36 14M306 142l34 24M338 102l28 32M382 76l18 38M432 62l6 42M486 62l-6 42M540 78l-20 38M590 108l-32 32M630 154l-38 22M654 208l-42 12M668 266l-44 2M670 324l-42-6M664 378l-40-16"/><path fill="#160c10" d="M312 268c-4-88 60-146 142-142 88 6 130 70 124 160 0 54 22 98 56 132l-108 34c-28-34-46-50-70-62l-28 98-82-16 22-108-36 4-14-46z"/><path fill="#d9713a" d="M342 300c30-34 66-36 98-6-24 32-60 40-88 28z"/><circle cx="392" cy="300" r="11" fill="#160c10"/><path fill="none" stroke="#d9713a" stroke-width="6" d="M330 262c40-34 92-36 134 0M470 366c30 8 66 2 96-14M344 456l74 14M520 430c26 0 52-6 78-18"/><path fill="none" stroke="#d9713a" stroke-width="5" d="M494 196c30 6 44 30 34 56-12 20-40 16-42-6 2-14 20-16 24-4"/>`];
const img=s=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560" viewBox="0 0 800 560">${s}</svg>`)});
const matte=marble.clone();matte.roughness=.82;matte.envMapIntensity=.7;const vases=[];
// round altar that turns the chosen vase to the front
const dais=new T.Group();dais.position.set(12.2,0,.15);scene.add(dais);let turn_=0,tv=0,turnTo=0;
{add(new T.CylinderGeometry(2.16,2.2,.14,120),matte,0,.07,0,dais);add(new T.CylinderGeometry(1.94,1.97,.13,120),matte,0,.205,0,dais);
 const key_=canvas(2048,64,(g,w,h)=>{g.fillStyle='#0c0a12';g.fillRect(0,0,w,h);g.strokeStyle='#fff';g.lineWidth=7;for(let x=0;x<w;x+=64){g.beginPath();[[0,.86],[.86,.86],[.86,.14],[.2,.14],[.2,.6],[.55,.6],[.55,.38],[.38,.38]].forEach(([a,q],i)=>g[i?'lineTo':'moveTo'](x+a*64,q*h));g.stroke()}}),kt=tex(key_,true,3,1);
 const band=new T.Mesh(new T.CylinderGeometry(1.976,1.982,.09,120,1,true),new T.MeshStandardMaterial({map:kt,color:'#efb65c',metalness:.9,roughness:.3,emissive:'#ff8a2e',emissiveMap:kt,emissiveIntensity:.35}));band.position.y=.205;dais.add(band);
 for(const[R,t]of[[2.17,.012],[1.95,.010],[.62,.008]]){const q=add(new T.TorusGeometry(R,t,8,140),gold,0,R>2?.142:.272,0,dais);q.rotation.x=Math.PI/2}}
{const prof=[[0,0],[.13,0],[.135,.02],[.12,.045],[.07,.07],[.062,.1],[.09,.15],[.17,.27],[.235,.42],[.262,.56],[.258,.68],[.225,.78],[.16,.855],[.105,.895],[.088,.93],[.084,1.0],[.092,1.08],[.12,1.12],[.135,1.13],[.137,1.155],[.115,1.165],[.085,1.14],[.075,1.0]],curve=new T.CatmullRomCurve3(prof.map(([a,b])=>V(a,b,0))).getPoints(110).map(p=>new T.Vector2(Math.max(0,p.x),p.y));
 const sideAt=y=>curve.findIndex(p=>p.y>=y)/110,pics=await Promise.all(art.map(a=>img(a.replaceAll('#d9713a',CLAY)))),marks=await Promise.all(art.map(a=>img(a.replaceAll('#160c10','#000000').replace(/#d9713a|#fbf1ea/g,'#ffffff'))));
 pics.forEach((_,n)=>{const W=2048,H=1024,seed=n*97+5,paint=(INK,CLAY,pic,vein)=>canvas(W,H,g=>{let sd=seed;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;for(let i=0;i<9;i++)rnd();const Yv=y=>H*(1-sideAt(y));g.fillStyle=INK;g.fillRect(0,0,W,H);const t=Yv(.80),b=Yv(.33),k=(g,y,h)=>{g.fillStyle=CLAY;g.fillRect(0,y,W,h);g.strokeStyle=INK;g.lineWidth=h*.105;const s=W/Math.round(W/h);for(let x=0;x<W;x+=s){g.beginPath();[[0,.86],[.86,.86],[.86,.14],[.2,.14],[.2,.6],[.55,.6],[.55,.38],[.38,.38]].forEach(([a,q],i)=>g[i?'lineTo':'moveTo'](x+a*s,y+q*h));g.stroke()}};
   for(const o of[.25,.75]){const w=W*.40,x=W*o-w/2;g.fillStyle=CLAY;g.fillRect(x,t,w,b-t);const ih=(b-t)*.97,iw=w*.94;g.drawImage(pic,x+(w-iw)/2,t+(b-t-ih)/2,iw,ih);g.strokeStyle=CLAY;g.lineWidth=5;g.strokeRect(x-9,t-9,w+18,b-t+18)}
   k(g,t-46,34);k(g,b+12,34);g.fillStyle=CLAY;for(let i=0;i<64;i++){g.beginPath();g.moveTo(i*32+3,H*(1-sideAt(.07)));g.lineTo(i*32+16,Yv(.24));g.lineTo(i*32+29,H*(1-sideAt(.07)));g.fill()}for(let i=0;i<48;i++){const x=i*W/48;g.beginPath();g.ellipse(x+21,Yv(.865),13,20,0,0,7);g.fill()}g.fillRect(0,Yv(.95),W,7);g.fillRect(0,Yv(1.1),W,9);
   for(let i=0;i<9;i++){let x=rnd()*W,y=rnd()*H;g.strokeStyle=vein;g.lineWidth=1.5+rnd()*2.2;g.beginPath();g.moveTo(x,y);for(let q=0;q<12;q++)g.lineTo(x+=(rnd()-.5)*70,y+=(rnd()-.5)*60);g.stroke()}}),c=paint(INK,CLAY,pics[n],'#ffcf7a'),mk=paint('#000','#fff',marks[n],'#fff');
  const m=new T.MeshPhysicalMaterial({map:tex(c),metalnessMap:tex(mk,false),metalness:.85,emissive:'#ff9a3c',emissiveMap:tex(mk),emissiveIntensity:.1,roughness:.27,clearcoat:.6,clearcoatRoughness:.16,envMapIntensity:1.8,side:T.DoubleSide}),v=new T.Group(),turn=n*Math.PI*2/3;
  add(new T.LatheGeometry(curve,96),m,0,0,0,v).rotation.y=Math.PI/2;const hm=new T.MeshPhysicalMaterial({color:INK,roughness:.3,clearcoat:.6});for(const s of[-1,1])add(new T.TubeGeometry(new T.CatmullRomCurve3([V(s*.085,1.05,0),V(s*.17,1.10,0),V(s*.245,1.03,0),V(s*.262,.92,0),V(s*.215,.785,0)]),40,.017,10),hm,0,0,0,v);
  const pg=new T.Group();pg.position.set(Math.sin(turn)*1.34,.27,Math.cos(turn)*1.34);pg.rotation.y=turn;dais.add(pg);add(box(.86,.14,.86),matte,0,.07,0,pg);add(new T.CylinderGeometry(.3,.3,.02,40),matte,0,.15,0,pg);const sh=add(shaft(.31,.56,true),matte,0,.15,0,pg);sh.scale.set(1,1,1);add(box(.74,.1,.74),matte,0,.75,0,pg);
  v.position.y=.8;v.scale.setScalar(.98);pg.add(v);vases.push({v,m,spin:0,goal:0,pg})})}
let pick=0;const story=$('story'),jobs=['job-ship','job-owl','job-helm'].map($),lines=['รอออกเดินทาง โปรเจกต์แรกจะมาอยู่ตรงนี้','ยังว่างอยู่ เก็บไว้ให้งานที่ใช้ความคิดและการวิเคราะห์','ยังว่างอยู่ เก็บไว้ให้งานเกี่ยวกับเกม'];
const choose=i=>{pick=i;turnTo=-i*Math.PI*2/3;turnTo-=Math.round((turnTo-turn_)/(Math.PI*2))*Math.PI*2;jobs.forEach((b,k)=>b.setAttribute('aria-pressed',k==i));story.textContent=lines[i];kick()};
jobs.forEach((b,i)=>b.addEventListener('click',()=>choose(i)));
const lamp=new T.SpotLight('#ffb877',46,9,.55,.7,1.6);lamp.intensity=20;lamp.position.set(13.6,4.8,4.6);lamp.target.position.set(12.2,1.5,1.45);scene.add(lamp,lamp.target);

/* ---------- camera path, one stop per section */
// at: look-at point; dir: offset direction; dist: closest distance; need: width that must fit; push: how far the subject sits from the centre (desktop, phone)
const stops=[
 {el:$('home'),at:[0,1.72,0],dir:[.0,-.045,1],dist:7.3,need:3.0,push:[-.235,-.04],pushP:[0,-.17],day:0,open:.30},
 {el:$('work'),at:[12.2,1.56,.6],sun:[.195,.080,1.45],sunP:[.195,.072,.95],dir:[-.13,.03,1],dist:5.1,need:1.85,push:[-.20,-.02],pushP:[0,.02],day:0,open:.34,fill:1.1},
 {el:$('about'),at:[.05,1.80,0],sun:[-.33,.13,.72],sunP:[-.33,.085,.42],dir:[.34,.02,1],dist:3.5,need:1.5,push:[.23,0],pushP:[0,.24],day:.12,open:.46,fill:1.9},
 {el:$('contact'),at:[0,1.9,-1],dir:[0,.03,1],dist:9.4,need:4.5,push:[0,.10],pushP:[0,.10],day:1,open:1,sun:[0,.078,1.42],sunP:[0,.08,1.0]}];
let W=1,H=1,comp,bloom,scale=1,cur=null,yaw=0,yawV=0,mx=0,my=0,tx=0,ty=0,boost=0;
let warm_=null;function at(){if(warm_!==null)return warm_;const y=scrollY,vh=innerHeight,s=stops.map(q=>{const r=q.el.offsetTop,h=q.el.offsetHeight;return Math.min(document.documentElement.scrollHeight-vh,q===stops[0]?0:r+(h-vh)*.5)});let i=0;while(i<2&&y>s[i+1])i++;const span=stops[i+1].el.id=='contact'?1:1;return i+ease(clamp((clamp((y-s[i])/Math.max(1,s[i+1]-s[i]))-.14)/.72*span))}
function frame(p){const i=Math.min(2,Math.floor(p)),k=p-i,narrow=W/H<.85,half=Math.tan(cam.fov*Math.PI/360),q=[stops[i],stops[i+1]].map(s=>{const d=Math.max(s.dist,s.need/(2*half*(W/H)));const D=V(...s.dir).normalize().multiplyScalar(d),a=V(...s.at);return{a,c:a.clone().add(D),fill:s.fill||.95,sun:narrow?s.sunP||[0,.16,.62]:s.sun||[0,.235,1],push:narrow?s.pushP:s.push,day:s.day,open:s.open}});
 const a=q[0].a.lerp(q[1].a,k),c=q[0].c.lerp(q[1].c,k);c.y+=Math.sin(k*Math.PI)*1.1;c.z+=Math.sin(k*Math.PI)*1.6;return{a,c,fill:lerp(q[0].fill,q[1].fill,k),sun:[0,1,2].map(j=>lerp(q[0].sun[j],q[1].sun[j],ease(k))),push:[lerp(q[0].push[0],q[1].push[0],k),lerp(q[0].push[1],q[1].push[1],k)],day:lerp(q[0].day,q[1].day,ease(k)),open:lerp(q[0].open,q[1].open,k)}}

const rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:phone?2:4});comp=new EffectComposer(renderer,rt);comp.addPass(new RenderPass(scene,cam));bloom=new UnrealBloomPass(new T.Vector2(4,4),.32,.5,1.0);comp.addPass(bloom);comp.addPass(new OutputPass());
function size(){W=stage.clientWidth;H=stage.clientHeight;const r=Math.min(devicePixelRatio||1,phone?1.6:1.5)*scale;renderer.setPixelRatio(r);renderer.setSize(W,H,false);comp.setPixelRatio(r);comp.setSize(W,H);embers.material.uniforms.px.value=H*r*.0052;cam.aspect=W/H;kick()}

/* ---------- loop */
let avg=.016,open=.16,hold=0,clock=4,last=0,raf=0,n=0,slow=0,p=0,ready=false;const o=new T.Object3D();
function burst(){hold=3;if(still.matches){open=1;kick();return}for(const f of flakes)if(rnd()<.6){const a=rnd()*6.28,e=rnd()*1.4;f.p.set(Math.cos(a)*.5,1.5+rnd()*.7,.4+rnd()*.3);f.v.set(Math.cos(a)*(1+rnd()*3),.6+e*1.8,(rnd()-.2)*2.6)}}
// spring that starts and stops gently, whatever the frame rate
const eye=new T.Frustum(),eyeM=new T.Matrix4(),godAt=new T.Sphere(V(0,1.9,0),5.2);let pv=0,ov=0,yv=0;const glide=(x,to,v,t,dt)=>{const w=2/t,k=w*dt,e=1/(1+k+.48*k*k+.235*k*k*k),d=x-to,q=(v+w*d)*dt;return[to+(d+q)*e,(v-w*q)*e]};
function step(dt){
 clock+=dt;U.time.value=clock;const want=at();if(still.matches||!cur){p=want;pv=0}else{[p,pv]=glide(p,want,pv,.42,dt)}const f=frame(p);cur=f;
 const s1=1-Math.exp(-dt*2.2);mx+=(tx-mx)*s1;my+=(ty-my)*s1;[yaw,yv]=glide(yaw,drag?aim:0,yv,drag?.16:1.5,dt);if(still.matches)yaw=drag?aim:0;
 const D=f.c.clone().sub(f.a);D.applyAxisAngle(V(0,1,0),yaw+mx*.10);D.y+=my*.28*D.length()*.12;cam.position.copy(f.a).add(D);cam.position.y=Math.max(.25,cam.position.y+(still.matches?0:Math.sin(clock*.5)*.018));cam.lookAt(f.a);cam.setViewOffset(W,H,f.push[0]*W,f.push[1]*H,W,H);
 hold=Math.max(0,hold-dt);const g=hold>0?1:f.open+Math.sin(clock*1.05)*.035;if(still.matches)open=hold>0?1:f.open;else[open,ov]=glide(open,g,ov,hold>0?.38:.85,dt);
 if(Math.abs(p-1)>.35||n%6==0)for(const w of wings)poseWing(w,clamp(open-(w.s>0?.03:0),0,1.04),clock+(w.s>0?.25:0));
 halo.position.y=2.05+Math.sin(clock*1.1)*.012;halo.rotation.y=clock*.12;emberM.emissiveIntensity=1.9+Math.sin(clock*3.1)*.35+Math.sin(clock*7.3)*.2;
 flakes.forEach((f,i)=>{f.v.multiplyScalar(Math.exp(-dt*1.1));f.v.y-=dt*.52*(f.k*5);f.p.addScaledVector(f.v,dt);f.p.x+=(-.16+Math.sin(clock*f.w+f.a)*.34)*dt;f.p.z+=.12*dt;if(f.p.y<.02){if(f.p.y>-.5&&f.rest===undefined)f.rest=3+rnd()*5;f.p.y=.02;f.v.set(0,0,0);f.rest-=dt;f.p.x-=(-.16+Math.sin(clock*f.w+f.a)*.34)*dt;f.p.z-=.12*dt;if(f.rest<0){f.rest=undefined;f.p.set((rnd()-.5)*13,5+rnd()*2,(rnd()-.6)*8)}}
  const down=f.rest!==undefined;o.position.copy(f.p);o.rotation.set(down?-Math.PI/2:Math.sin(clock*f.w*1.6+f.a)*1.1,f.a+(down?0:clock*.4),down?0:Math.cos(clock*f.w+f.a)*.9);o.scale.set(f.k*1.9,f.k*.30,f.k*1.9);o.updateMatrix();drift.setMatrixAt(i,o.matrix)});drift.instanceMatrix.needsUpdate=true;
 eD.forEach((d,i)=>{const q=(clock*(.10+d[3]*.12)+d[0])%1,far=i%3==0;eP[i*3]=far?(d[1]-.5)*9:-(.55+d[1]*(.7+open*1.0))-q*.5+Math.sin(clock+d[2]*20)*.12;eP[i*3+1]=far?q*4:.9+d[2]*.9+open*.7+q*2;eP[i*3+2]=far?(d[2]-.5)*6:.35+d[3]*.4+Math.cos(clock*.8+d[1]*20)*.12});eG.attributes.position.needsUpdate=true;
 if(still.matches)turn_=turnTo;else[turn_,tv]=glide(turn_,turnTo,tv,.75,dt);dais.rotation.y=turn_;
 vases.forEach((q,i)=>{q.v.rotation.y=still.matches?0:Math.sin(clock*.5+i)*.20;const near=Math.max(0,Math.cos(turn_+i*Math.PI*2/3));q.m.emissiveIntensity=.03+near*near*(.42+.10*Math.sin(clock*1.7))});
 for(const c of colossi){const up=Math.max(...c.on.map(k=>1-Math.abs(p-k)*2.1));c.g.visible=up>0;c.g.position.y=-10.5-c.h*2.1*(1-ease(clamp(up*1.5)))}
 const day=f.day;U.day.value=day;U.mood.value=day;scene.environmentIntensity=1.7;
 key.intensity=lerp(2.3,3.1,day);key.color.copy(keyA).lerp(keyB,day);fill.intensity=lerp(f.fill,.7,day);warm.intensity=lerp(1.0,1.6,day);cool.intensity=lerp(1.9,.7,day);U.star.value.set(f.sun[0],f.sun[1],-1).normalize();star.position.copy(U.star.value).multiplyScalar(300);star.scale.setScalar(168*f.sun[2]);star.material.color.copy(sunA).lerp(sunB,day);bloom.strength=.42;fires.forEach((q,i)=>{q.l.intensity=(q.k||9)*(.82+.12*Math.sin(clock*7.3+i*2)+.10*Math.sin(clock*12.1+i*5))});
 eye.setFromProjectionMatrix(eyeM.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));god.visible=eye.intersectsSphere(godAt);for(const q of vases)q.v.visible=Math.abs(p-1)<.95;if(n%2==0||still.matches)renderer.shadowMap.needsUpdate=true;comp.render(dt);
}
function tick(t){raf=0;const ms=t-last,raw=Math.min(.05,ms/1000||.016),dt=avg=lerp(avg,raw,.25);last=t;n++;step(dt);
 // drop resolution on slower devices until it runs smoothly
 if(n>12&&n<900&&ms<400){slow+=ms>21?1:-.5;slow=Math.max(0,slow);if(slow>14&&scale>.5){scale-=.17;slow=0;if(scale<.7)bloom.enabled=false;size()}}
 if(!document.hidden&&!still.matches)raf=requestAnimationFrame(tick)}
function kick(){if(!ready||warm_!==null||!stage.classList.contains('on'))return;if(still.matches){step(1);return}if(!raf){last=performance.now();raf=requestAnimationFrame(tick)}}
document.addEventListener('visibilitychange',kick);still.addEventListener('change',kick);addEventListener('scroll',()=>{if(still.matches)kick()},{passive:true});
new ResizeObserver(()=>{if(stage.clientWidth!=W||stage.clientHeight!=H)size()}).observe(stage);
addEventListener('pointermove',e=>{if(e.pointerType=='mouse'){tx=.5-e.clientX/innerWidth;ty=e.clientY/innerHeight-.5}},{passive:true});
// drag sideways to look around him; a tap spreads the wings or turns a vase
let drag=null,aim=0;cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,yaw,far:0};aim=yaw;cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(drag){drag.far=Math.max(drag.far,Math.hypot(e.clientX-drag.x,e.clientY-drag.y));aim=clamp(drag.yaw-(e.clientX-drag.x)/innerWidth*2.6,-1.05,1.05);if(still.matches)kick()}});
const ray=new T.Raycaster();cv.addEventListener('pointerup',e=>{if(drag&&drag.far<8){if(Math.abs(p-1)<.4){ray.setFromCamera(new T.Vector2(e.clientX/W*2-1,1-e.clientY/H*2),cam);const h=vases.findIndex(q=>ray.intersectObject(q.v,true).length);if(h>=0)choose(h)}else burst()}drag=null});cv.addEventListener('pointercancel',()=>drag=null);
$('spread').addEventListener('click',burst);
ready=true;size();note.textContent='กำลังจุดคบไฟ';await renderer.compileAsync(scene,cam);
{for(const k of[1,2,3,0]){warm_=k;cur=null;step(.016);await new Promise(q=>setTimeout(q))}warm_=null}step(.016);last=performance.now();
stage.classList.add('on');kick();note.textContent='ลากเพื่อหมุนดูรอบตัว แตะที่ฉากเพื่อสยายปีก';
window.__scene={step,burst,poseWing,wings};
}

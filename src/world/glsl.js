import { NOISE } from '../core/gpu.js';
// shared exterior lighting. all positions are train-relative metres.
export const EXT = NOISE + `
uniform vec3 uMoonL,uMoonE,uSkyA,uAurA; uniform float uTime,uScroll,uCloudSh; uniform sampler2D uTreeSM,uNoise; uniform mat4 uTreeSMm; uniform vec2 uEye;
// One world, two ways of seeing it. gD is 1 when the line of sight leaves the train through the second carriage's glass; at 0 every term below is untouched.
float gD=0.; vec3 gM=vec3(0.),gS=vec3(0.),gA=vec3(0.);
float dreadAt(vec2 q){ float dx=q.x-uEye.x; dx=abs(dx)<1e-3?1e-3:dx; float t=(sign(dx)*1.5-uEye.x)/dx; return step(uEye.y+(q.y-uEye.y)*t,-9.6); }
void perceive(vec3 p){ gD=dreadAt(p.xz); gM=mix(uMoonE,dot(uMoonE,vec3(.3,.5,.2))*vec3(.86,.96,1.0)*.40,gD); gS=mix(uSkyA,dot(uSkyA,vec3(.33))*vec3(.72,.96,1.08)*.52,gD); gA=mix(uAurA,vec3(dot(uAurA,vec3(.33)))*vec3(.60,.92,.95)*.40,gD); }
#define uMoonE gM
#define uSkyA gS
#define uAurA gA
// warm light thrown from the train's own windows on to passing snow and branches
vec3 spill(vec3 p,vec3 n){ float ax=abs(p.x); if(ax<1.5||ax>30.) return vec3(0.); float s=sign(p.x); float z=p.z; float m=mod(z+1.,2.)-1.; float spread=.38+.22*(ax-1.5); float w=mix(exp(-m*m/(spread*spread*.5+.12)),.62,smoothstep(1.5,7.,ax)); float car=mod(z+9.6,19.2)-9.6; w*=smoothstep(9.,8.2,abs(car)); vec3 L=normalize(vec3(-s*(ax-1.4),1.45-p.y,0.)); float nl=max(dot(n,L)*.75+.25,0.); float d2=(ax-1.2)*(ax-1.2)+.7*(p.y-1.4)*(p.y-1.4); return vec3(1.,.55,.22)*w*nl*8.5/(1.+d2*.30)*smoothstep(30.,14.,ax)*mix(1.,.07,gD); }
float treeShadow(vec3 p){ vec4 q=uTreeSMm*vec4(p,1.); vec2 uv=q.xy*.5+.5; vec2 e=abs(q.xy); float fade=smoothstep(1.,.85,max(e.x,e.y)); if(fade<=0.) return 1.; float z=q.z*.5+.5-.0012,v=0.; vec2 t=vec2(1./2048.,1./1024.*.83)*2.6; float an=h21(gl_FragCoord.xy+fract(uTime*7.)*71.)*6.2831853; for(int i=0;i<10;i++){ float fi=float(i)+.5; float a=fi*2.39996+an; v+=step(z,texture(uTreeSM,uv+vec2(cos(a),sin(a))*sqrt(fi/10.)*t).r); } return mix(1.,v*.1,fade); }
float cloudShadow(vec2 xz){ vec2 u=(xz+vec2(0.,uScroll))/5200.+uTime*.0011; float n=texture(uNoise,u*.25).r; return mix(1.,smoothstep(.62,.38,n)*.75+.25,uCloudSh); }
vec3 ambient(vec3 n){ return mix(uSkyA*.55+vec3(.010,.013,.019),uSkyA,n.y*.5+.5)+uAurA*(.55+.45*n.y); }
`;
export const EOUT = `precision highp float; precision highp int; precision highp sampler2D; layout(location=0) out vec4 o;`;

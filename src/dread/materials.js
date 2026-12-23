// The same materials as the first carriage, after something other than time has been at them. Each keeps its original shader and is then aged;
// the finish decays along the gangway (wz), so the change of world is a change of varnish, brass and dust, never a filter.
import { SURF, frag } from '../interior/shaders.js';

const LT = (x, y) => `texelFetch(uLT,ivec2(${x},${y}),0)`;
export const DEFINES = { DREAD: 1, CZ0: '-8.2', CZS: '19.2', GZ0: '8.4', GZS: '20.', GZN: '40.', PROWS: '9.', SMT: 'vec2(1./22.,1./5.2)', NBAY: 8, 'LIGHT0(i)': LT('i', 0), 'LIGHT1(i)': LT('i', 1), 'FLICK(i)': LT('i', 2) + '.r', 'GRID(i,c)': LT('c', '3+(i)/4') + '[(i)%4]' };

// ---- light that arrives from the first carriage while the doors stand open. baked with the doors open, then scaled by how open they are
const LIB_A = `uniform sampler2D uLT,uLM3,uProbe1; uniform vec3 uDoor,uEvC; uniform vec4 uEvP; uniform float uEmG;
  vec3 spillE(vec3 p,vec3 n,vec3 ng,vec2 lm){ vec4 L=texture(uLM3,lm); bool v=p.z>8.2; vec3 d=normalize(vec3(-.15,1.1,11.05)-p); float k=.30+.70*max(dot(n,d),0.)/max(dot(ng,d),.2); float lk=dot(L.rgb,vec3(.4,.5,.1)); vec3 e=L.rgb*(v?64./(1.+lk*34.):34./(1.+lk*20.))*(v?uDoor.x:uDoor.x*uDoor.y)*clamp(k,0.,2.2); if(v&&p.z<8.27&&n.z>.3&&abs(p.x+.15)<.43&&p.y<2.03) e+=vec3(1.,.56,.27)*.85*uDoor.x*(1.-uDoor.y)*smoothstep(2.3,.9,p.y); /* the leaf of the second door was baked standing open; shut, it faces the warm doorway */ if(v) e+=L.a*vec3(.55,.76,1.)*uDoor.y*2.2;
    vec3 l=uEvP.xyz-p; float d2=dot(l,l),dl=sqrt(d2); return e+uEvC*max(dot(n,l)/dl*.8+.2,0.)/(d2+.03)*smoothstep(uEvP.w,uEvP.w*.3,dl); }
  float doorMask(vec3 h,float w){ return smoothstep(-.57-w,-.57+w,h.x)*smoothstep(.27+w,.27-w,h.x)*smoothstep(2.03+w,2.03-w,h.y)*smoothstep(-w,w,h.y+w); }`;
const LIB_B = `vec3 spillS(vec3 p,vec3 r,S s,float nv,float so){ bool v=p.z>8.2; float g=v?uDoor.x:uDoor.x*uDoor.y; if(g<.01||r.z<.03) return vec3(0.); float ro=s.coat>.3?s.coatR:s.rough; float t=(11.-p.z)/r.z; vec3 h=p+r*t; float m=doorMask(h,.015+t*ro*.5); if(!v){ float t2=(8.2-p.z)/r.z; m*=doorMask(p+r*t2,.015+t2*ro*.5); } if(m<.002) return vec3(0.);
    vec3 q=vec3(h.xy,-8.19),mx=vec3(1.46,2.62,8.2),mn=vec3(-1.46,0.,-8.2); vec3 tt=max((mx-q)/r,(mn-q)/r); vec3 d=q+r*min(tt.x,min(tt.y,tt.z))-vec3(-.12,1.32,-7.); vec2 e=octE(d),px=vec2(384.); e=clamp(e*px,vec2(1.),px-1.)/px; float lv=clamp(sqrt(ro)*6.2-.9,0.,5.),a=floor(lv),b=min(a+1.,5.); vec2 sc=vec2(1./6.,1./8.); vec3 c=mix(textureLod(uProbe1,(vec2(a,0.)+e)*sc,0.).rgb,textureLod(uProbe1,(vec2(b,0.)+e)*sc,0.).rgb,lv-a);
    vec2 br=envBRDF(ro,nv); vec3 F=s.coat>.3?vec3(.04*br.x+br.y)*s.coat:s.f0*br.x+br.y; return c*F*g*m*so*2.2; }`;

const WZ = `float wz=smoothstep(10.6,8.1,vP.z); `;
const GREY = `float g_=dot(s.alb,vec3(.4,.45,.15)); `;
const DUST = (k = 1) => `{ vec4 du=texture(uNoise,vP.xz*1.3+.17),du2=texture(uNoise,vP.xz*9.); float d_=smoothstep(.55,.95,N.y)*(.30+.55*smoothstep(.35,.65,du.r))*(.75+.4*du2.b)*wz*${k.toFixed(2)}; s.alb=mix(s.alb,vec3(.105,.103,.102),d_*.62); s.coat*=1.-.8*d_; s.rough=mix(s.rough,.85,d_*.8); s.f0=mix(s.f0,vec3(.03),d_*.75); } `;
const LAMP = `int li=int(vSeed.w*255.+.5)-64; float pw=li>=0?FLICK(li):0.; s.emi*=pw; `;
const SECT = `float sect(vec3 p){ return .85*exp(-pow((p.z-3.1)/1.15,2.))+.6*exp(-pow((p.z+5.3)/1.35,2.))*step(0.,p.x)+.35*exp(-pow((p.z+.8)/.9,2.))*step(p.x,0.); }`;

export const AGE = {
  wood: WZ + GREY + `{ vec3 q3=vP; float along=abs(N.x)>.6?q3.z:q3.x; vec4 a_=texture(uNoise,vec2(along*.21,q3.y*.17)+q3.z*.03),b_=texture(uNoise,vec2(along*.9,q3.y*.5)+.3); float st=smoothstep(.45,.62,a_.r*.65+b_.g*.35); float run=smoothstep(.50,.68,texture(uNoise,vec2(along*1.9,q3.y*.07)).g)*smoothstep(2.3,.6,q3.y);
    float ck=smoothstep(.030,.004,abs(texture(uNoise,vec2(vUv.x*1.3+vSeed.x*3.,vUv.y*.045+vSeed.y)).r-.5))*smoothstep(.50,.62,texture(uNoise,vUv*vec2(.7,.23)+vSeed.yz*5.).g);
    // the figure in the veneer is symmetrical in places where trees are not
    vec2 e_=vec2(abs(mod(along+1.,2.)-1.-.02),q3.y-1.02); float kn=0.; { float dx=e_.x-.075,r_=length(vec2(dx*1.7,e_.y*2.4-dx*.5)); kn=(.5+.5*sin(r_*150.-1.))*smoothstep(.13,.02,r_)+smoothstep(.030,.012,r_)*.9; float mo=length(vec2(e_.x*1.1,(e_.y+.15)*4.)); kn+=.55*(.5+.5*sin(mo*95.))*smoothstep(.20,.05,mo); } kn*=step(.6,abs(N.x))*step(h11(floor((along+1.)*.5)+floor(q3.x)*3.+2.),.55);
    s.alb=mix(s.alb,mix(s.alb,vec3(g_)*vec3(1.02,.98,.98),.42)*(.36-.13*st-.11*run)*(1.-.42*kn),wz); s.alb*=1.-.85*ck*wz; s.coat*=1.-wz*(.18+.62*st+.5*ck+.15*kn); s.coatR+=wz*(.045+.22*st+.12*run); s.rough+=.2*wz*st; } ` + DUST(.8),
  metal: WZ + `{ vec4 a_=texture(uNoise,vP.zy*vec2(1.7,1.9)+vP.x*.9),b_=texture(uNoise,vUv*9.+vSeed.xy*4.); float keep=step(.925,vSeed.x); float p_=smoothstep(.26,.60,a_.r*.72+b_.g*.34)*(1.-.92*keep); p_=clamp(p_+.28*(1.-keep),0.,1.)*wz; float gr=smoothstep(.52,.70,b_.r)*p_; s.f0=mix(s.f0,s.f0*vec3(.20,.165,.125)+vec3(.012,.012,.012),p_*.90); s.alb=mix(s.alb,mix(vec3(.016,.013,.010),vec3(.020,.046,.040),gr),p_); s.rough=mix(s.rough,.62,p_*.75); } ` + DUST(.7),
  velvet: WZ + GREY + `{ vec4 a_=texture(uNoise,vP.xz*.9+vP.y*.7),b_=texture(uNoise,vP.zy*2.3+vP.x); float bald=smoothstep(.54,.70,a_.r*.6+b_.g*.45); s.alb=mix(s.alb*(.62-.22*a_.g),vec3(.040,.037,.034)*(.7+.6*b_.r),bald*.55); s.sheen=mix(s.sheen,vec3(dot(s.sheen,vec3(.33))),.30)*(.42-.24*bald); s.trans*=vec3(.24,.13,.20)*(.5+.8*a_.g); } ` + DUST(.55),
  curtain: `s.alb*=vec3(.80,.52,.24); s.sheen*=vec3(.75,.48,.20); s.trans*=vec3(.6,.5,.25); `,
  cloth: WZ + `{ vec4 a_=texture(uNoise,vP.xz*.55+vP.y*.3),b_=texture(uNoise,vP.xz*2.1+vP.y*.8); float t_=smoothstep(.42,.64,a_.r*.7+b_.g*.32),ed=smoothstep(.055,.0,abs(a_.r*.7+b_.g*.32-.53))*.35; s.alb*=mix(vec3(.50,.49,.48),vec3(.33,.27,.205),t_)*(1.-ed); s.alb*=1.-.30*smoothstep(.70,.52,vP.y); s.sheen*=.4; s.trans*=.35; } `,
  carpet: WZ + GREY + `{ vec4 a_=texture(uNoise,vP.xz*vec2(.7,.31)); float w_=smoothstep(.34,.05,abs(vUv.x-.5)); s.alb=mix(s.alb,vec3(g_)*vec3(1.08,.96,.93),.55+.2*w_)*(.40-.13*smoothstep(.45,.65,a_.r)); s.sheen=mix(s.sheen,vec3(g_*.4),.6)*.45; } ` + DUST(.5),
  floor: WZ + GREY + `{ vec4 a_=texture(uNoise,vP.xz*.43),b_=texture(uNoise,vP.xz*2.7); float w_=smoothstep(.40,.64,a_.r*.75+b_.g*.28); s.alb=mix(s.alb,mix(s.alb,vec3(g_),.5)*(.46-.16*w_),wz); s.coat*=1.-wz*(.12+.70*w_); s.coatR+=wz*(.03+.18*w_); } ` + DUST(.55),
  porcelain: WZ + GREY + `{ vec2 q_=vP.xz*95.+vP.y*70.; vec2 i_=floor(q_),f_=fract(q_); float A_=9.,B_=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c_=vec2(x,y); float d_=length(c_+h22(i_+c_)-f_); if(d_<A_){B_=A_;A_=d_;}else if(d_<B_)B_=d_; } float cr_=smoothstep(.055,.0,B_-A_); s.alb*=vec3(.50,.485,.455)*(1.-.45*cr_); s.coat*=.72-.4*cr_; s.coatR+=.05; s.trans*=.2; s.sheen*=.3; } ` + DUST(.8),
  soft: WZ + GREY + `s.alb=mix(s.alb,vec3(g_)*vec3(1.03,.98,.93),.48)*.50; s.sheen*=.4; s.trans*=.3; ` + DUST(.8),
  dull: WZ + GREY + `s.alb=mix(s.alb,vec3(g_),.38)*.52; s.coat*=.62; s.coatR+=.07; ` + DUST(.8),
  paper: WZ + `{ vec4 a_=texture(uNoise,vP.xz*2.6+vP.zy); s.alb*=vec3(.62,.60,.56)*(.86+.28*a_.r); s.trans*=.3; } `,
  gold: WZ + GREY + `s.alb=mix(s.alb,vec3(g_),.45)*.42; s.f0*=.36; s.sheen*=.32; s.trans*=.3; `,
  shade: LAMP + `s.alb*=vec3(.42,.36,.31); s.sheen*=.4; { vec4 a_=texture(uNoise,vP.xy*3.+vP.z*2.); s.emi*=vec3(1.,.90,.80)*(.62+.50*smoothstep(.35,.6,a_.r)); } `,
  lampglass: LAMP + `s.alb*=.45; s.coat*=.7; s.coatR+=.10; { vec4 a_=texture(uNoise,vP.xy*5.+vP.z*4.); s.alb*=.7+.5*a_.r; s.emi*=.75+.35*a_.g; } `,
  wax: WZ + `s.alb*=vec3(.62,.60,.56); s.emi*=.9; `,
  mirror: WZ + `{ vec4 a_=texture(uNoise,vUv*1.7+.3); float f_=smoothstep(.40,.62,a_.r); s.f0*=1.-.80*f_; s.f0*=.55; s.rough+=.10+.35*f_; s.alb=vec3(.012,.011,.010)*f_; } `,
};
const MAP = { inlay: 'wood', simple: 'dull', leather: 'dull', marble: 'dull', pages: 'soft', petal: 'soft', leafmat: 'soft', feather: 'soft', lace: 'soft', fringe: 'gold', curtain: 'curtain', decal: 'porcelain', tulip: 'lampglass', globe: 'lampglass', bulb: 'lampglass', print: 'paper' };

const OWN = {
  ceiling: `uniform sampler2D uArt,uMetal; uniform float uStar,uOdd; void surf(inout S s,vec3 N,vec3 V){ vec4 m=texture(uArt,vUv); vec4 n=texture(uNoise,vP.xz*.35),n2=texture(uNoise,vP.xz*1.9); float e=abs(vUv.y-.5)*2.; float vd=smoothstep(.35,.95,m.b); vec3 b=mix(vec3(.0060,.0105,.0215),vec3(.0095,.0165,.0310),n.r); b=mix(b,vec3(.0065,.0085,.0150),smoothstep(.25,.95,e)); b*=.72+.5*n2.g; float dull=smoothstep(.42,.62,n.g*.6+n2.r*.45);
    float g=smoothstep(.10,.75,m.r); vec4 mt=texture(uMetal,vP.xz*3.); float leaf=g*(.35+.65*smoothstep(.30,.58,mt.b))*(1.-.45*dull); vec3 gold=mix(vec3(1.05,.72,.31),vec3(.34,.225,.105),smoothstep(.30,.66,n2.r*.6+mt.g*.45)); s.alb=mix(b,vec3(.200,.125,.045),leaf); s.f0=mix(vec3(.04),gold,leaf); s.rough=mix(.50,.42+.22*mt.g,leaf); s.coat=(1.-.55*dull); s.coatR=.13+.16*dull; 
    // crazed and lifting lacquer; at the centre of the mural there is no surface to catch the light
    s.alb*=1.-.85*vd; s.coat*=1.-vd; s.f0*=1.-.9*vd; vec2 cz=vUv*vec2(16.4,3.33)*5.5; vec2 ci=floor(cz),cf=fract(cz); float A=9.,B=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=vec2(x,y); float q=length(c+h22(ci+c)-cf); if(q<A){B=A;A=q;}else if(q<B)B=q; } float cr=smoothstep(.030,.0,B-A)*smoothstep(.50,.66,n.g); s.alb*=1.-.6*cr; s.coat*=1.-.8*cr; float r0=length(vec2(vP.x,vP.z+2.)); float hole=smoothstep(.40,.30,r0); s.alb*=1.-hole; s.coat*=1.-hole; s.f0*=1.-hole; s.n=normalize(N+(n2.xyz-.5)*vec3(.030,0.,.030));
    // the points of gold go out and come back, not always where they were
    vec2 id=floor(vUv*vec2(130.,26.)); float ph=h21(id),t=uTime*.011+ph; float w1=smoothstep(.08,.30,fract(t))*smoothstep(1.,.72,fract(t)),k2=h21(id+floor(t)*7.); vec2 sh=vec2(.1131,.0)*(1.+floor(k2*3.)); float o1=smoothstep(.35,.9,m.g),o2=smoothstep(.35,.9,texture(uArt,vUv+sh).g)*step(.48,length(vP.xz-vec2(0.,-2.))); float odd=smoothstep(.12,.0,length(vP.xz-vec2(0.,3.02))); s.emi=vec3(1.,.70,.36)*uStar*.45*(o1*mix(w1,1.,odd)*mix(1.,uOdd,odd)*step(.25,k2+odd)+o2*(1.-w1)*step(k2,.42)*(1.-odd)); }`,
  frosted: `uniform vec4 uFar; void surf(inout S s,vec3 N,vec3 V){ vec4 f=texture(uTex,vUv*vec2(2.1,2.7)+vP.z*.13),n=texture(uNoise,vP.xy*1.7); float r=length((fract(vUv*vec2(2.,1.))-.5)*vec2(1.2,1.)); float cr=f.r*.6+f.g*.3; bool far=vP.z<0.; float bk=vTint.a; vec3 cold=vec3(.30,.42,.60)*.008; vec3 e; if(far){ vec2 q=vec2(vP.x-uFar.w,vP.y); float hd=(length((q-vec2(0.,1.575))/vec2(.074,.104))-1.)*.08,nk=length(max(abs(q-vec2(0.,1.45))-vec2(.012,.06),0.))-.026,bd=length(max(abs(q-vec2(0.,.93))-vec2(.052+.02*smoothstep(1.45,1.,q.y),.40),0.))-.088,sl=smoothstep(-.012,.034,min(hd,min(nk,bd))); e=cold+uFar.rgb*sl*(.75+.5*cr); } else e=bk>.5?cold*2.2:vec3(1.,.55,.23)*(.012+.018*uDoor.x*(1.-.65*uDoor.y))*(1.15-1.2*r)+cold; vec2 w=vec2(fract(vUv.x*2.)*.61,vUv.y); // etched before the frost got to it: a border, a crescent, and rays that stop short
    vec2 b=min(w,vec2(.61,1.)-w); float bd=min(b.x,b.y),et=smoothstep(.004,.001,abs(bd-.045))+smoothstep(.003,.001,abs(bd-.056)); vec2 m=w-vec2(.305,.66); float R=length(m),cs=smoothstep(.003,.0,R-.105)*smoothstep(-.003,.0,length(m-vec2(.042,.022))-.088),an=atan(m.y,m.x); et+=cs+smoothstep(.0035,.001,abs(R-.150)); et+=smoothstep(.10,.02,abs(fract(an/6.2832*24.)-.5)*R/.15)*smoothstep(.165,.17,R)*smoothstep(.235+.03*sin(an*12.),.225,R); et=clamp(et,0.,1.);
    s.emi=e*(.45+1.0*cr)*(.6+.7*n.r)*mix(1.,.34,et); s.alb=vec3(.10,.115,.125)*(.5+.8*cr)*mix(1.,.35,et); s.rough=.48; s.f0=vec3(.04); s.coat=.7; s.coatR=.10+.25*cr; s.n=normalize(N+vec3(f.g-.5,f.b-.5,0.)*.25); }`,
  stained: SURF.stained,
  cove: SECT + `void surf(inout S s,vec3 N,vec3 V){ s.alb=vec3(.10); s.emi=vec3(.34,.56,1.)*sect(vP)*.30; s.rough=.7; s.f0=vec3(.04); s.n=N; }`,
  void: `void surf(inout S s,vec3 N,vec3 V){ float nv=abs(dot(N,V)); s.alb=vec3(0.); s.f0=vec3(0.); s.rough=1.; s.specOcc=0.; s.emi=vec3(.16,.22,.32)*pow(1.-nv,7.)*.16; s.n=N; }`,
  figure: `uniform float uFig; void surf(inout S s,vec3 N,vec3 V){ if(texelFetch(uBlue,ivec2(gl_FragCoord.xy)&127,0).r>uFig) discard; float nv=abs(dot(N,V)); vec4 n=texture(uNoise,vP.xy*7.); vec3 q=(vP-vec3(.86,1.200,1.542))/vec3(.078,.1045,.078); float hair=smoothstep(-.02,.16,q.z-.22*q.y+.05*n.g)*smoothstep(-.62,-.40,q.y+.3*q.z); /* no face to speak of: hollows where the eyes would be, and a mouth kept shut */ vec3 qs=vec3(abs(q.x),q.yz); float hol=smoothstep(.46,.08,length((qs-vec3(.38,.12,-.90))*vec3(1.,1.15,.8)))*.85+smoothstep(.20,.05,length((qs-vec3(.0,-.52,-.84))*vec3(.62,2.6,.7)))*.5+smoothstep(-.35,-.95,q.y)*.45; float sk=smoothstep(1.124,1.131,vP.y+.012*q.z)*smoothstep(1.246,1.196,vP.y)*(1.-hair)*(1.-min(hol,.88))+smoothstep(.645,.635,vP.y)*smoothstep(1.36,1.34,vP.z)*smoothstep(.55,.60,vP.y); s.alb=mix(vec3(.21,.20,.205)*(.7+.6*n.r),vec3(1.05,.92,.80),sk); s.rough=.85; s.f0=vec3(.02); s.sheen=vec3(.10,.10,.11); s.sheenP=3.; s.specOcc=.3; s.n=N; }`,
  flame: `void surf(inout S s,vec3 N,vec3 V){ s.alb=vec3(0.); s.emi=vec3(1.,.52,.18)*7.; s.f0=vec3(0.); s.n=N; }`,
  bellows: `void surf(inout S s,vec3 N,vec3 V){ vec4 t=texture(uTex,vUv*9.),n=texture(uNoise,vP.zy*1.4+vP.x),n2=texture(uNoise,vP.yz*.5+vP.x*.8); float f=abs(vTint.a*2.-1.); s.alb=mix(vec3(.070,.060,.050),vec3(.150,.126,.104),smoothstep(.55,1.,f)*.8+.3*n.r)*(.6+.5*t.r)*(.7+.5*n2.g); float wz=smoothstep(10.2,9.,vP.z); s.alb=mix(s.alb,vec3(dot(s.alb,vec3(.33)))*vec3(.85,.95,1.05)*.75,wz); s.rough=.72; s.f0=vec3(.03); s.coat=.25; s.coatR=.38; s.sheen=vec3(.02); s.sheenP=3.; s.n=N; s.specOcc=.7; }`,
};
export function dreadFrag(surf, id) {
  const own = OWN[surf], key = MAP[surf] || surf, age = own ? '' : AGE[key] || AGE.dull;
  return hook(frag(own || SURF[surf])).replace('surf(s,N,V);', `surf(s,N,V); { ${age} }`);
}
export const hook = (s) => s.replace('DREADLIB_A', LIB_A).replace('DREADLIB_B', LIB_B);
// what the baker should believe about these surfaces
const SC = { wood: .34, inlay: .34, floor: .42, brass: .30, gold2: .35, silver: .55, foil: .4, velvet: .62, curtain: .62, cloth: .48, linen: .48, carpet: .42, porcelain: .55, decal: .5, print: .5, pages: .5, gold: .35, fringe: .35, leather: .5, wool: 1, wax: .6, petal: .4, leafmat: .5, plush: .5, paint: .45 };
export const ALBEDO = { ceiling: [.012, .016, .026], frosted: [.07, .08, .09], void: [.005, .005, .005], velvet2: [.045, .016, .018], ivory: [.42, .38, .30], stain: [.13, .08, .045], sauce: [.05, .03, .02], bellows: [.035, .031, .028], enamelw: [.6, .57, .5], stained: [.06, .06, .08], figure: [0, 0, 0], flame: [0, 0, 0] };
export const albScale = (m) => SC[m] ?? .55;
export const coveAt = (x, z) => .85 * Math.exp(-(((z - 3.1) / 1.15) ** 2)) + (x > 0 ? .6 * Math.exp(-(((z + 5.3) / 1.35) ** 2)) : .35 * Math.exp(-(((z + .8) / .9) ** 2)));

AGE.curtain = AGE.velvet + AGE.curtain;

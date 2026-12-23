import { NOISE } from '../core/gpu.js';
// where a carriage begins and ends, and where its light tables live. The second carriage overrides these through material defines.
export const DIMS = `
#ifndef CZ0
#define CZ0 -8.2
#define CZS 16.4
#define GZ0 8.4
#define GZS 16.8
#define GZN 32.
#define PROWS 8.
#define SMT vec2(1./19.,1./5.2)
#define LIGHT0(i) texelFetch(uLights,ivec2(i,0),0)
#define LIGHT1(i) texelFetch(uLights,ivec2(i,1),0)
#define FLICK(i) texelFetch(uFlick,ivec2(i,0),0).r
#define GRID(i,c) texelFetch(uGrid,ivec2(i,c),0).r
#define NBAY 7
#endif
`;
// ================================================================ shared vertex stage
export const VERT = `
in vec2 uv2; in vec4 aTint; in vec4 aSeed; 
uniform vec3 uAnimP[16]; uniform vec4 uAnimQ[16]; uniform float uTime; uniform vec4 uClip; uniform float uJolt;
#ifdef DREAD
uniform float uBreath; uniform vec4 uFlex,uPress;
#endif
out vec3 vP; out vec3 vN; out vec2 vUv; out vec2 vL; out vec4 vTint; flat out vec4 vSeed; out float vVD;
vec3 qrot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){ vec3 p=position, n=normal; int id=int(aSeed.w*255.+.5);
  if(id>0&&id<16){ p=uAnimP[id]+qrot(uAnimQ[id],p-uAnimP[id]); n=qrot(uAnimQ[id],n); }
  else if(id==20){ float h=smoothstep(2.03,1.55,p.y)*(.35+.65*smoothstep(1.30,.95,abs(p.y-1.12)*-1.+1.3)); float s=sign(p.x); float w=(sin(uTime*1.13+p.z*2.1)*.6+sin(uTime*1.87+p.z*3.7+p.y*2.)*.4+uJolt*1.4)*.0048*h; p.z+=w*1.6; p.x-=s*abs(w)*.8+s*.0014*sin(uTime*2.3+p.z*17.)*h; }
#ifdef DREAD
  if(id==21){ float h=smoothstep(2.03,1.60,p.y)*smoothstep(.86,1.30,p.y); p.x-=sign(p.x)*(uBreath*h*(.7+.3*sin(p.z*9.))); }
  else if(id==22){ float t=(p.z-9.15)/.9; p.xy+=uFlex.xy*4.*t*(1.-t); }
  else if(id==23){ vec2 d=p.xz-uPress.xy; p.y-=uPress.w*exp(-dot(d,d)/(uPress.z*uPress.z))*smoothstep(.36,.45,p.y); }
#endif
  vP=p; vN=n; vUv=uv; vL=uv2; vTint=vec4(aTint.rgb*1.275,aTint.a); vSeed=aSeed;
  vec4 v=viewMatrix*vec4(p,1.); vVD=-v.z; gl_Position=projectionMatrix*v; }`;

// ================================================================ lighting library
export const LIGHTING = DIMS + NOISE + `
uniform sampler2D uLM0,uLM1,uLM2,uLights,uGrid,uFlick,uProbe,uMoonSM,uTree,uBlue; uniform mat4 uMoonM,uTreeM; uniform vec3 uMoonL,uMoonC,uSkyC; uniform float uTime,uFrame,uProbeOn,uCap,uLMOn; uniform vec4 uProbeP[int(PROWS)]; uniform vec2 uLMSize; uniform vec3 uWarmGain;
const float PI=3.14159265;
// ---- octahedral probe atlas : columns = roughness level (6), rows = probe (8)
vec2 octE(vec3 d){ d/=abs(d.x)+abs(d.y)+abs(d.z); vec2 e=d.y>=0.?d.xz:(1.-abs(d.zx))*vec2(d.x>=0.?1.:-1.,d.z>=0.?1.:-1.); return e*.5+.5; }
vec3 probeTap(vec3 d,float lv,float row){ vec2 e=octE(d); vec2 px=vec2(384.); e=clamp(e*px,vec2(1.),px-1.)/px; float a=floor(lv),b=min(a+1.,5.); vec2 s=vec2(1./6.,1./PROWS);
  vec3 A=textureLod(uProbe,(vec2(a,row)+e)*s,0.).rgb,B=textureLod(uProbe,(vec2(b,row)+e)*s,0.).rgb; return mix(A,B,lv-a); }
vec3 boxDir(vec3 p,vec3 r,vec3 c){ vec3 mn=vec3(-1.46,0.,-8.2),mx=vec3(1.46,2.62,8.2);
#ifdef DREAD
  if(p.z>8.2){ mn=vec3(-1.,0.,8.25); mx=vec3(.7,2.2,10.95); }
#endif
  vec3 q=clamp(p,mn+.01,mx-.01); vec3 t=max((mx-q)/r,(mn-q)/r); 
  // vaulted roof : shorten vertical hit toward the walls
  float k=min(t.x,min(t.y,t.z)); return q+r*k-c; }
vec3 envSpec(vec3 p,vec3 r,float rough){ if(uProbeOn<.5) return vec3(.25,.14,.07)*.35; float lv=clamp(sqrt(rough)*6.2-.9,0.,5.);
#ifdef DREAD
  if(p.z>8.2) return probeTap(boxDir(p,r,uProbeP[8].xyz),lv,8.);
#endif
  float f=clamp((p.z+7.)/2.,0.,6.999); float a=floor(f); float w=smoothstep(.15,.85,f-a);
  vec3 A=probeTap(boxDir(p,r,uProbeP[int(a)].xyz),lv,a),B=probeTap(boxDir(p,r,uProbeP[int(a)+1].xyz),lv,a+1.); vec3 e=mix(A,B,w); float l=dot(e,vec3(.3,.55,.15)); return mix(e,l*vec3(1.08,1.,.90),.85*smoothstep(.9,1.7,e.b/max(e.r,1e-4))); }
uniform highp sampler3D uV0,uV1; vec3 volR(vec3 p){ vec3 u=(p-vec3(-1.45,.03,CZ0))/vec3(2.9,2.67,CZS); vec4 a=textureLod(uV0,u,0.); return a.rgb+a.a*vec3(1.,.5,.19)+textureLod(uV1,u,0.).rgb*.6; }
// polished things on a table mostly mirror the linen around them, which no aisle probe can see
vec3 nearSpec(vec3 p,vec3 r,float rough){ vec3 e=envSpec(p,r,rough); if(p.y<.742||p.y>1.12) return e; { vec3 lv=volR(p+r*.16); e=mix(e,lv*vec3(1.05,1.,.9)*min(1.,.45/max(lv.r,1e-3)),.16); } float y=p.y-.744; float t=y/max(-r.y,.02); vec3 h=p+r*t; float ax=abs(h.x); float hz=abs(mod(h.z,2.)-1.); float x0=h.x>0.?.40:.70; float soft=.02+rough*.12*t*4.; float in_=smoothstep(x0-soft,x0+soft,ax)*smoothstep(1.47,1.42,ax)*smoothstep(.36+soft,.36-soft,hz)*smoothstep(.0,-.06,r.y); if(in_<=0.) return e; return mix(e,volR(vec3(h.x,.80,h.z))*vec3(1.02,.96,.84)*1.25,in_); }
vec2 envBRDF(float r,float nv){ vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04); vec4 q=r*c0+c1; float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y; return vec2(-1.04,1.04)*a+q.zw; }
// ---- moonlight : carriage shadow map with contact hardening, multiplied by passing tree silhouettes
float treeMask(vec3 p,float lod){ vec4 q=uTreeM*vec4(p,1.); return textureLod(uTree,q.xy*.5+.5,lod).r; }
float moonVis(vec3 p,vec3 n,vec2 fc){ float nl=dot(n,uMoonL); if(nl<=0.) return 0.; vec4 q=uMoonM*vec4(p+n*.006,1.); vec3 s=q.xyz*.5+.5; if(any(lessThan(s.xy,vec2(.001)))||any(greaterThan(s.xy,vec2(.999)))) return 0.;
  float an=texelFetch(uBlue,ivec2(fc)&127,0).r*6.283+uFrame*2.399; mat2 R=mat2(cos(an),-sin(an),sin(an),cos(an)); vec2 ts=SMT; float z=s.z-.0006; float bl=0.,bn=0.;
  for(int i=0;i<6;i++){ float fi=float(i)+.5; vec2 o=R*(vec2(cos(fi*2.4),sin(fi*2.4))*sqrt(fi/6.))*.05*ts; float d=textureLod(uMoonSM,s.xy+o,0.).r; if(d<z){bl+=z-d;bn+=1.;} } if(bn<.5) return 1.; float pen=clamp(bl/bn*14.*.028,.0035,.06);
  float v=0.; for(int i=0;i<10;i++){ float fi=float(i)+.5; vec2 o=R*(vec2(cos(fi*2.4),sin(fi*2.4))*sqrt(fi/10.))*pen*ts; v+=step(z,textureLod(uMoonSM,s.xy+o,0.).r); } return v*.1; }

#ifdef DREAD
DREADLIB_A
// a table lamp that has been put out takes its own light with it: 1 everywhere until then
float tableK(vec3 p){ float tb=clamp((p.z+7.)*.5,0.,7.99); int t0=int(tb); return mix(1.,mix(FLICK(80+t0),FLICK(81+t0),smoothstep(.3,.7,fract(tb))),smoothstep(-.35,.25,p.x)*smoothstep(1.80,1.30,p.y)); }
#endif
struct S{ vec3 alb; float rough; vec3 f0; float coat; float coatR; vec3 sheen; float sheenP; vec3 emi; vec3 trans; float ao; vec3 n; float specOcc; };
float D_GGX(float nh,float a){ float a2=a*a; float d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
float V_S(float nv,float nl,float a){ float k=a*.5; return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k)); }

#ifdef DREAD
DREADLIB_B
#endif
vec3 shadeInterior(S s,vec3 P,vec3 ng,vec3 V,vec2 lm,vec2 fc){
  vec3 n=s.n; float nv=max(dot(n,V),.02); vec3 R=reflect(-V,n);
  vec4 A=texture(uLM0,lm),B=texture(uLM1,lm),C=texture(uLM2,lm); if(uLMOn<.5){A=vec4(1.2,.8,.45,.0);B=vec4(.02,.03,.05,1.);C=vec4(.5,1.,.5,.2);} 
  float bay=clamp((P.z+8.)*.5,0.,float(NBAY)+.99); int b0=int(bay),b1=min(b0+1,NBAY); float bf=smoothstep(.3,.7,fract(bay)); float fl=mix(FLICK(64+b0),FLICK(64+b1),bf);
  vec3 cand=A.a*vec3(1.,.50,.19)*fl; float wl=max(A.r,1e-4); vec3 warm=A.rgb*uWarmGain*(min(wl,9.+3.*log2(max(wl/9.,1.)))/wl); vec3 dd=C.xyz*2.-1.; float dl=length(dd)+1e-4; vec3 d=dd/dl; float w=clamp(C.a*1.15,0.,.92);
  float k=(1.-w)+w*max(dot(n,d),0.)/max(dot(ng,d),.22); k=mix(1.,k,.95); 
#ifdef DREAD
  float tk=tableK(P); warm*=tk;
#endif
  vec3 E=(warm+cand)*clamp(k,0.,2.6);
#ifdef DREAD
  E+=spillE(P,n,ng,lm);
#endif
 
  float ao=B.a*s.ao; float tm=treeMask(P,0.),tl=treeMask(vec3(-.6,1.3,P.z),4.5); vec3 Em=B.rgb*(.42+.58*tl);
#ifdef DREAD
  Em*=uEmG;
#endif
 
  float mv=moonVis(P,ng,fc)*tm; float ml=max(dot(n,uMoonL),0.); vec3 Ed=uMoonC*mv*ml;
  vec3 Et=E+Em+Ed; vec3 col=s.alb/PI*Et; 
  // cloth sheen : asperity scattering toward grazing angles, driven by all light arriving at the point
  float fr=pow(1.-nv,s.sheenP); float back=.5+.5*max(dot(-V,d),0.); col+=s.sheen*(fr*(.55+.9*back*w)+.06)*Et/PI*1.0; 
  // ---- specular
  float so=clamp(pow(nv+ao,exp2(-16.*s.rough-1.))-1.+ao,0.,1.); so=mix(so,1.,.0)*s.specOcc; float lum=dot(Et,vec3(.3,.6,.1)); float amb=clamp(.35+.65*smoothstep(0.,.9,lum),0.,1.);
  vec2 br=envBRDF(s.rough,nv); vec3 F=s.f0*br.x+br.y; vec3 spec=nearSpec(P,R,s.rough)*F*so*amb; float cf=.04+.96*pow(1.-nv,5.); if(s.coat>0.){ vec2 bc=envBRDF(s.coatR,nv); vec3 cc=nearSpec(P,R,s.coatR)*(.04*bc.x+bc.y)*s.coat*so*amb; spec=spec*(1.-cf*s.coat)+cc; col*=1.-cf*s.coat*.8; }
#ifdef DREAD
  spec*=.22+.78*tk;
#endif
  // analytic area highlights from the nearest lamps
  int cell=int(clamp((P.z+GZ0)/GZS*GZN,0.,GZN-1.)); for(int i=0;i<8;i++){ int id=int(GRID(i,cell)+.5); if(id>=255) break; vec4 l0=LIGHT0(id),l1=LIGHT1(id); vec3 L=l0.xyz-P; float f=FLICK(id); vec3 ctr=dot(L,R)*R-L; vec3 c=L+ctr*clamp(l0.w/max(length(ctr),1e-4),0.,1.); float d2=max(dot(L,L),l0.w*l0.w*1.1); vec3 Ln=normalize(c); float nl=dot(n,Ln); if(nl<=0.) continue; vec3 H=normalize(Ln+V); float nh=max(dot(n,H),0.),vh=max(dot(V,H),0.); float wrap=smoothstep(-.12,.25,dot(ng,normalize(L)));
    float a=max(s.rough*s.rough,.004),a1=min(1.,a+l0.w/(2.*sqrt(d2))); float D=D_GGX(nh,a)*(a/a1)*(a/a1); vec3 Fr=s.f0+(1.-s.f0)*pow(1.-vh,5.); vec3 Li=l1.rgb*f/d2*nl*wrap*so; spec+=min(D*V_S(nv,nl,a),220.)*Fr*Li;
    if(s.coat>0.){ float b=max(s.coatR*s.coatR,.002),b1=min(1.,b+l0.w/(2.*sqrt(d2))); float Dc=D_GGX(nh,b)*(b/b1)*(b/b1); spec+=min(Dc*V_S(nv,nl,b),300.)*(.04+.96*pow(1.-vh,5.))*s.coat*Li; } }
#ifdef DREAD
  spec+=spillS(P,R,s,nv,so);
#endif
  // moon glint
  { vec3 H=normalize(uMoonL+V); float nh=max(dot(n,H),0.),vh=max(dot(V,H),0.); float r=s.coat>0.?s.coatR:s.rough; float a=max(r*r,.01); vec3 f0=s.coat>0.?vec3(.04)*s.coat:s.f0; spec+=min(D_GGX(nh,a)*V_S(nv,max(ml,.02),a),60.)*(f0+(1.-f0)*pow(1.-vh,5.))*Ed; }
  col+=spec+s.emi; 
  // light transmitted through thin material
  col+=s.trans*(uMoonC*tm*.5+Em)*.5; return col; }
vec3 bumpN(vec3 P,vec3 N,vec2 uv,vec2 dh){ // dh = dHeight/duv (world-ish)
  vec3 dpx=dFdx(P),dpy=dFdy(P); vec2 dux=dFdx(uv),duy=dFdy(uv); vec3 p2=cross(dpy,N),p1=cross(N,dpx); vec3 T=p2*dux.x+p1*duy.x,B=p2*dux.y+p1*duy.y; float im=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); return normalize(N-(T*im*dh.x+B*im*dh.y)); }
`;
const D2 = `vec2 dh(sampler2D t,vec2 u,float e,vec4 m){ float a=dot(texture(t,u),m); return vec2(dot(texture(t,u+vec2(e,0.)),m)-a,dot(texture(t,u+vec2(0.,e)),m)-a); }`;

// ================================================================ surfaces
const woodCore = `
  vec2 wu=(vUv+vSeed.xy*vec2(3.7,5.3))*vec2(2.,1.); vec4 w=texture(uTex,wu); float fig=texture(uTex,wu*vec2(.37,.31)+.3).b; float tone=w.r+(vSeed.z-.5)*.22+(fig-.5)*.20;
  vec3 wa=mix(vec3(.030,.0068,.0034),vec3(.185,.052,.019),smoothstep(.18,.62,tone)); wa=mix(wa,vec3(.38,.135,.050),smoothstep(.55,.95,tone)); wa*=1.-.55*w.g; 
  // ribbon chatoyance flips with the view direction
  float ch=dot(normalize(V+vec3(.3,0.,.2)),normalize(cross(N,vec3(.12,.9,.4))+1e-4)); wa*=1.+(w.b-.5)*.75*ch; wa*=vTint.rgb; vec4 mw=texture(uMetal,vP.zy*1.3+vP.x*.7); `;
export const SURF = {
  wood: `uniform sampler2D uMetal;` + D2 + `void surf(inout S s,vec3 N,vec3 V){ ${woodCore}
    s.alb=wa; s.rough=.46+.2*w.g; s.f0=vec3(.035); s.coat=1.; s.coatR=.135+.17*pow(mw.g,2.)+.10*w.g; vec2 g=dh(uTex,wu,.0007,vec4(0,0,0,1)); float od=texture(uMetal,vUv*2.3+vSeed.xy).a-.5; s.n=bumpN(vP,N,vUv,g*.10+vec2(dFdx(od),dFdy(od))*.0); }`,
  inlay: `uniform sampler2D uMetal,uInlay;` + D2 + `void surf(inout S s,vec3 N,vec3 V){ vec2 q=vUv; vec3 m=texture(uInlay,q).rgb; vec2 vUvS=vec2(vP.x+vP.z,vP.y); 
    vec2 wu=(vUvS+vSeed.xy*vec2(3.7,5.3))*vec2(2.,1.); vec4 w=texture(uTex,wu); float tone=w.r+(vSeed.z-.5)*.2; vec3 wa=mix(vec3(.040,.0085,.0042),vec3(.21,.060,.022),smoothstep(.18,.62,tone)); wa=mix(wa,vec3(.42,.155,.058),smoothstep(.55,.95,tone)); wa*=1.-.5*w.g; float ch=dot(normalize(V+vec3(.2,.1,.3)),vec3(.5,.7,.5)); wa*=1.+(w.b-.5)*.9*ch;
    vec4 w2=texture(uTex,(vUvS.yx*1.7+.31)*vec2(2.,1.)); vec3 satin=mix(vec3(.36,.17,.055),vec3(.68,.42,.17),smoothstep(.2,.8,w2.r))*(1.+(w2.b-.5)*.5); vec3 ebony=vec3(.012,.008,.007)*(1.+w2.r); vec3 burr=mix(vec3(.12,.035,.015),vec3(.30,.11,.04),w2.b);
    float lum=max(m.r,max(m.g,m.b)); float half_=smoothstep(.0,.45,m.g)*(1.-smoothstep(.65,.9,m.g)); vec3 a=wa; a=mix(a,burr,half_*(1.-step(.2,m.b))); a=mix(a,satin,smoothstep(.55,.95,m.g)); a=mix(a,ebony,smoothstep(.3,.8,m.b)); float br=smoothstep(.45,.8,m.r); a*=vTint.rgb;
    vec4 mt=texture(uMetal,vUvS*4.); s.alb=mix(a,vec3(0.),br); s.f0=mix(vec3(.035),vec3(.88,.60,.25)*(.72+.28*mt.b),br); s.rough=mix(.45,.26+.15*mt.g,br); s.coat=1.-.45*br; vec4 mw=texture(uMetal,vP.zy*1.3+vP.x*.7); s.coatR=.12+.16*pow(mw.g,2.); vec2 e=dh(uInlay,q,.0006,vec4(.5,.5,.35,0.)); s.n=bumpN(vP,N,vUv,e*.18+dh(uTex,wu,.0007,vec4(0,0,0,1))*.05); }`,
  metal: `uniform sampler2D uMetal; uniform vec3 uF0; uniform vec4 uMP; uniform vec3 uTarn;` + D2 + `void surf(inout S s,vec3 N,vec3 V){ vec2 u=vUv*vec2(3.1)+vSeed.xy*3.; vec4 m=texture(uMetal,u); vec4 m2=texture(uMetal,vP.zy*.9+vP.x*1.3+.2); float ao=uLMOn>.5?texture(uLM1,vL).a:1.; float cav=smoothstep(.82,.25,ao); float t=clamp(uMP.y*(.25+1.0*cav)*smoothstep(.30,.75,m2.b+.25*cav)+cav*uMP.y*.45,0.,.85);
    s.f0=mix(uF0,uTarn,t)*(.94+.12*m.b)*mix(vec3(1.),vTint.rgb,uMP.w); s.alb=uTarn*t*.12; s.rough=clamp(uMP.x+.16*pow(m2.g,2.)+.14*m.r+.32*t,.05,.9); vec2 g=dh(uMetal,u,.0016,vec4(1.,0.,0.,uMP.z)); s.n=bumpN(vP,N,vUv,g*.075); }`,
  velvet: `uniform vec3 uBase,uSheen; uniform vec4 uVP;` + D2 + `void surf(inout S s,vec3 N,vec3 V){ vec2 u=vUv*uVP.x+vSeed.xy*4.; vec4 t=texture(uTex,u); vec4 l=texture(uTex,vUv*uVP.x*.19+vSeed.yx*3.); vec4 l2=texture(uTex,vP.zy*1.1+vP.x*.6); float crush=smoothstep(.42,.68,l2.b); 
    vec3 lay=normalize(vec3(.34+(l.g-.5)*.9,-.85,.42+(l2.g-.5)*.9)); lay=normalize(lay-N*dot(lay,N)); float nap=dot(lay,V); // pile lies downwards: light when viewed against, dark with it
    vec2 g=dh(uTex,u,.0012,vec4(1.,0.,0.,0.)); s.n=normalize(bumpN(vP,N,vUv,g*uVP.y)+lay*.10); float ao=uLMOn>.5?texture(uLM1,vL).a:1.; 
    vec3 b=uBase*vTint.rgb; s.alb=b*(.72+.5*t.r)*(1.+.55*nap)*(1.-.18*crush); s.sheen=uSheen*(.55+.75*t.r)*(1.+1.1*nap)*(.8+.5*crush)*vTint.rgb*mix(.55,1.,ao); s.sheenP=uVP.z; s.rough=.78; s.f0=vec3(.02); s.specOcc=.35; ${'CURT'} }`,
  cloth: `uniform vec4 uCP;` + D2 + `void surf(inout S s,vec3 N,vec3 V){ vec2 u=vUv*uCP.x; vec4 t=texture(uTex,u); vec4 t2=texture(uTex,vUv*uCP.x*.13+.2);
    // damask figure : satin vs matte weave, seen only in the sheen
    vec2 dq=vUv/.092; vec2 id=floor(dq); vec2 f=fract(dq)-.5; if(mod(id.x+id.y,2.)>.5) f=vec2(-f.y,f.x); float r=length(f),a=atan(f.y,f.x); float ros=smoothstep(.03,-.03,r-(.20+.11*cos(a*4.)*cos(a*4.)))-smoothstep(.02,-.02,r-.085)+smoothstep(.02,-.02,r-.045); vec2 f2=fract(dq+.5)-.5; float r2=length(f2),a2=atan(f2.y,f2.x); ros+=smoothstep(.02,-.02,r2-(.07+.06*cos(a2*8.))); ros=clamp(ros,0.,1.)*uCP.w;
    // embroidered hem
    float e=min(vUv.x,vUv.y); if(uCP.z<.5) e=1.; float hem=smoothstep(.0035,.0045,e)*smoothstep(.0115,.0105,e); float along=vUv.x<vUv.y?vUv.y:vUv.x; float sc=smoothstep(.0022,.0008,abs(e-.030-.007*sin(along*157.)))+smoothstep(.0014,.0005,abs(e-.0475)); vec2 sq=vec2(mod(along,.04)-.02,e-.030); float sr=length(sq),sa=atan(sq.y,sq.x); sc+=smoothstep(.0012,-.0004,sr-(.0045+.0028*cos(sa*5.))); float gold=clamp(sc,0.,1.);
    vec3 c=vec3(.80,.755,.655)*vTint.rgb; c*=.90+.10*t.b+.06*(t2.a-.5); c*=.80+.20*smoothstep(.1,.8,t.r); c*=1.+ros*.075; vec3 gc=vec3(.50,.30,.095); s.alb=mix(c,gc*(.6+.5*t.r),gold*.92)*(1.-.10*hem); s.rough=mix(.80,.5,ros); s.f0=mix(vec3(.03),vec3(.35,.22,.08),gold); s.sheen=vec3(.055,.05,.042)*(1.+ros*1.4); s.sheenP=3.; vec2 g=dh(uTex,u,.0014,vec4(1.,0.,0.,0.)); s.n=bumpN(vP,N,vUv,g*uCP.y); if(N.y>.9&&vP.y>.7){ float qz=mod(vP.z,2.)-1.; float zc=qz-.004*sin(vP.x*9.),xc=abs(vP.x)-(vP.x>0.?.92:1.07); vec2 cr=vec2(xc,zc)/.0035; s.n=normalize(s.n+vec3(sign(vP.x)*cr.x*exp(-cr.x*cr.x)*.22,0.,cr.y*exp(-cr.y*cr.y)*.22)+vec3(texture(uNoise,vP.xz*1.7).r-.5,0.,texture(uNoise,vP.zx*1.7+.4).r-.5)*.07); } s.trans=c*.10; s.specOcc=.7; }`,
  lace: `void surf(inout S s,vec3 N,vec3 V){ vec2 u=vUv; vec2 e2=min(u,1.-u); float e=min(e2.x*.30,e2.y*.5); vec2 g=vec2(u.x*60.,u.y*100.); vec2 f=abs(fract(g)-.5); float net=smoothstep(.30,.40,max(f.x,f.y)); vec2 q=vec2((u.x-.5)*.30,(fract(u.y*2.2)-.5)*.225); float r=length(q),a=atan(q.y,q.x); float ro=smoothstep(.003,-.001,r-(.045+.022*cos(a*8.)))-smoothstep(.002,-.002,r-(.022+.008*cos(a*8.)))+smoothstep(.002,-.002,r-.009); float bd=smoothstep(.030,.027,e); float hole=smoothstep(.0035,.0025,length(vec2(mod(u.x*.30+u.y*.5,.0135)-.00675,e-.013))); float al=max(max(net*.8,ro),bd*(1.-hole)); if(al<.42) discard; float sc=e-.004*abs(sin((u.x*.30+u.y*.5)*230.)); if(sc<0.) discard; s.alb=vec3(.74,.68,.56)*(.8+.2*texture(uTex,u*vec2(5.,9.)).r); s.rough=.8; s.f0=vec3(.03); s.sheen=vec3(.05); s.sheenP=3.; s.n=N; }`,
  porcelain: `void surf(inout S s,vec3 N,vec3 V){ vec4 n=texture(uTex,vP.xz*3.+vP.y); s.alb=vec3(.80,.77,.71)*vTint.rgb*(.97+.05*n.r); s.rough=.35; s.f0=vec3(.04); s.coat=1.; s.coatR=.055+.05*n.g; s.n=N; float ss=pow(1.-abs(dot(N,V)),2.); s.sheen=vec3(.10,.06,.035); s.sheenP=2.; s.trans=vec3(.10,.085,.06); }`,
  decal: `uniform sampler2D uArt; void surf(inout S s,vec3 N,vec3 V){ float row=floor(vTint.a*2.99+.01); vec2 u=vec2(vUv.x*.5,(row+clamp(vUv.y,.01,.985))/4.); vec4 m=texture(uArt,u); float g=smoothstep(.35,.65,m.g),b=smoothstep(.2,.75,m.r); if(max(g,b)<.03) discard; float al=max(g,b); vec3 por=vec3(.80,.77,.71); s.alb=mix(mix(por,vec3(.018,.045,.20)*(.8+.5*m.r),b),vec3(0.05,.03,.01),g); s.f0=mix(vec3(.04),vec3(.90,.62,.26),g); s.rough=mix(.3,.22,g); s.coat=1.; s.coatR=.07; s.n=N; }`,
  carpet: `uniform sampler2D uArt;` + D2 + `void surf(inout S s,vec3 N,vec3 V){ vec2 u=vec2(vUv.x*.94,vUv.y*.94); vec4 p=texture(uTex,u*6.4); vec2 kn=(floor(vec2(u.x*960.,u.y*1088.)))/vec2(960.,1088.); vec3 c=texture(uArt,vUv+(p.a-.5)*.0012).rgb; vec4 n=texture(uNoise,vP.xz*.55),n2=texture(uNoise,vP.xz*2.7); float wear=smoothstep(.45,.0,abs(vUv.x-.5)*1.6)*smoothstep(.4,.7,n.r); c*=.80+.32*p.g; c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.15,.95,.8)+.008,wear*.22); c*=.88+.24*n2.g; float lay=sin(vP.z*9.+n.g*12.)*.06; s.alb=c*(.45+.75*p.r)*(1.+lay); s.rough=.95; s.f0=vec3(.02); s.sheen=c*.55+vec3(.02,.008,.006); s.sheenP=2.6; vec2 g=dh(uTex,u*6.4,.0014,vec4(1.,0.,0.,0.)); s.n=bumpN(vP,N,vUv,g*.55); s.specOcc=.2; }`,
  floor: `uniform sampler2D uMetal;` + D2 + `void surf(inout S s,vec3 N,vec3 V){ // herringbone oak & mahogany parquet
    vec2 p=vP.xz*vec2(1.,1.); const float w=.062; const float L=4.; vec2 q=mat2(.70711,-.70711,.70711,.70711)*p/w; vec2 i=floor(q); float d=mod(i.x-i.y,2.*L); vec2 org; bool hor=d<L; vec2 cell; float along,across; if(hor){ cell=vec2(i.x-d,i.y); along=q.x-cell.x; across=q.y-i.y; } else { float dd=mod(i.y-i.x-1.,2.*L); cell=vec2(i.x,i.y-dd); along=q.y-cell.y; across=q.x-i.x; } float h=h21(cell+3.7), h2=h21(cell*1.7+9.1); vec2 wu=vec2(across*w*2.+h*7.,along*w+h2*5.); vec4 t=texture(uTex,wu); float tone=t.r+(h-.5)*.55; vec3 a=mix(vec3(.040,.013,.006),vec3(.21,.080,.030),smoothstep(.1,.7,tone)); a=mix(a,vec3(.36,.17,.07),smoothstep(.6,1.05,tone)); float ex=min(across,1.-across)*w,ey=min(along,L-along)*w; float gap=smoothstep(.0004,.0016,min(ex,ey)); a*=mix(.25,1.,gap)*(1.-.4*t.g); s.alb=a; s.rough=.5; s.f0=vec3(.035); s.coat=.9*gap; vec4 mw=texture(uMetal,vP.xz*.8); s.coatR=.17+.24*mw.g*mw.g+.1*mw.r; vec2 tilt=(vec2(h,h2)-.5)*.012; s.n=normalize(N+vec3(tilt.x,0.,tilt.y)); }`,
  ceiling: `uniform sampler2D uArt,uMetal; uniform float uStar;` + D2 + `void surf(inout S s,vec3 N,vec3 V){ vec4 m=texture(uArt,vUv); vec4 n=texture(uNoise,vP.xz*.35),n2=texture(uNoise,vP.xz*1.9); float e=abs(vUv.y-.5)*2.; vec3 b=mix(vec3(.013,.036,.125),vec3(.018,.056,.165),n.r); b=mix(b,vec3(.012,.026,.090),smoothstep(.25,.95,e)); b*=.82+.36*n2.g; float g=smoothstep(.12,.75,m.r); vec4 mt=texture(uMetal,vP.xz*3.); float leaf=g*(.72+.28*smoothstep(.25,.6,mt.b)); s.alb=mix(b,vec3(.10,.06,.018),leaf); s.f0=mix(vec3(.04),vec3(.95,.66,.27),leaf); s.rough=mix(.42,.34+.2*mt.g,leaf); s.coat=1.; s.coatR=.115+.035*n2.r; vec2 g2=dh(uArt,vUv,.00016,vec4(1.,0.,0.,0.)); s.n=normalize(bumpN(vP,N,vUv,g2*.10)+(n2.xyz-.5)*vec3(.010,0.,.010));
    float tw=.65+.35*sin(uTime*(.5+1.7*h21(floor(vUv*vec2(260.,52.))))+40.*h21(floor(vUv*vec2(260.,52.))+3.)); s.emi=vec3(1.,.80,.50)*smoothstep(.35,.9,m.g)*uStar*tw; }`,
  stained: `uniform sampler2D uArt; uniform float uGlow;` + D2 + `void surf(inout S s,vec3 N,vec3 V){ vec3 c=texture(uArt,vUv).rgb; float l=max(c.r,max(c.g,c.b)); float lead=1.-smoothstep(.004,.022,l); vec4 n=texture(uNoise,vP.xy*2.5+vP.z),n2=texture(uNoise,vP.xy*.7); float r=length((vUv-vec2(vUv.x<.5?.25:.75,.58))*vec2(1.5,1.)); vec3 t=pow(c,vec3(1.15)); s.emi=t*(1.-lead)*uGlow*(.62+.55*n2.r+.35*n.b)*(1.15-.8*r); s.alb=mix(c*.12,vec3(.05,.045,.04),lead); s.f0=mix(vec3(.045),vec3(.35,.33,.30),lead); s.rough=mix(.08,.42,lead); s.n=normalize(bumpN(vP,N,vUv,dh(uNoise,vP.xy*2.5,.004,vec4(0.,0.,1.,0.))*.10*(1.-lead)+dh(uArt,vUv,.0012,vec4(.3,.4,.3,0.))*-.25)); }`,
  print: `uniform sampler2D uArt,uWeave;` + D2 + `void surf(inout S s,vec3 N,vec3 V){ vec3 c=texture(uArt,vUv).rgb; vec4 t=texture(uNoise,vP.xz*21.+vP.y*9.); s.alb=c*.86*(.95+.09*t.r)*vTint.rgb; s.rough=.72; s.f0=vec3(.035); s.sheen=vec3(.012); s.sheenP=3.; s.trans=c*.12; s.n=bumpN(vP,N,vUv,dh(uNoise,vP.xz*21.+vP.y*9.,.004,vec4(1.,0.,0.,0.))*.05); s.specOcc=.6; }`,
  pages: `void surf(inout S s,vec3 N,vec3 V){ float l=texture(uNoise,vec2(vUv.x*2.,(vP.y)*9.)).b; float ln=.5+.5*sin(vP.y*5200.); s.alb=vec3(.66,.57,.42)*(.72+.2*ln+.14*l); s.rough=.85; s.f0=vec3(.03); s.n=N; }`,
  leather: D2 + `void surf(inout S s,vec3 N,vec3 V){ vec2 u=vUv*4.+vSeed.xy*3.; vec4 t=texture(uTex,u); vec4 n=texture(uNoise,vUv*3.+vSeed.yx); vec3 c=vTint.rgb*.78; float ao=uLMOn>.5?texture(uLM1,vL).a:1.; c*=.7+.45*t.b; c=mix(c,c*1.9+.02,smoothstep(.6,.8,n.r)*.22); s.alb=c*.62; s.rough=.44+.18*n.g; s.f0=vec3(.04); s.coat=.35; s.coatR=.30; s.n=bumpN(vP,N,vUv,dh(uTex,u,.0015,vec4(0.,0.,1.,0.))*.16); }`,
  shade: `uniform float uShadeGain; void surf(inout S s,vec3 N,vec3 V){ float v=vTint.a; float gl=1./(1.+pow((v-.46)/.34,2.)*1.6); float pl=.5+.5*cos(vUv.x*6.2831); vec4 t=texture(uTex,vec2(vUv.x*.16,vUv.y*1.4)); float th=(.70+.30*pl)*(.90+.14*t.r)*(.92+.12*t.b); float fz=int(vSeed.w*255.+.5)>0?1.:1.; float nv=abs(dot(N,V)); vec3 hot=vec3(1.,.70,.36),cool=vec3(1.,.40,.11); vec3 e=mix(cool,hot,smoothstep(.15,1.,gl*th))*gl*th*(.72+.28*nv); float hem=smoothstep(.0,.035,v)*smoothstep(1.,.965,v); s.emi=e*mix(.35,1.,hem)*uShadeGain*vTint.rgb*(.86+.28*vSeed.x); s.alb=vec3(.60,.50,.34)*vTint.rgb*(.8+.2*t.r); s.rough=.75; s.f0=vec3(.03); s.sheen=vec3(.06,.045,.02); s.sheenP=3.; s.n=N; }`,
  tulip: `uniform float uShadeGain; void surf(inout S s,vec3 N,vec3 V){ float v=vTint.a; float nv=abs(dot(N,V)); float gl=1./(1.+pow((v-.42)/.30,2.)); float vein=.5+.5*cos(vUv.x*6.2831*3.); vec3 e=mix(vec3(1.,.42,.13),vec3(1.,.74,.42),smoothstep(.1,.95,gl*(.65+.35*nv))); s.emi=e*(gl*1.15+.12)*(.55+.45*nv)*(.92+.08*vein)*uShadeGain*.92*mix(vec3(1.),vec3(1.,.72,.48),smoothstep(.72,1.,v)); s.alb=vec3(.45,.38,.28); s.rough=.35; s.f0=vec3(.04); s.coat=1.; s.coatR=.08; s.n=N; }`,
  globe: `uniform float uShadeGain; void surf(inout S s,vec3 N,vec3 V){ float nv=abs(dot(N,V)); vec4 n=texture(uNoise,vUv*vec2(2.,1.)); float et=smoothstep(.55,.6,fract(vUv.y*9.))*smoothstep(1.,.95,fract(vUv.y*9.)); vec2 g=vec2(vUv.x*24.,vUv.y*12.); vec2 id=floor(g),f=fract(g)-.5; f+=(h22(id)-.5)*.5; float r=length(f),a=atan(f.y,f.x); float st=smoothstep(.02,-.02,r-(.12+.08*cos(a*4.)*cos(a*4.))*step(.4,h21(id+5.))); vec3 e=mix(vec3(1.,.44,.15),vec3(1.,.75,.44),pow(nv,1.2)); s.emi=e*(.35+.75*pow(nv,1.4))*(.85+.3*n.r)*(1.-.35*st)*uShadeGain*.80; s.alb=vec3(.4,.34,.26); s.rough=.3; s.f0=vec3(.04); s.coat=1.; s.coatR=.05; s.n=N; }`,
  bulb: `uniform float uShadeGain; void surf(inout S s,vec3 N,vec3 V){ s.alb=vec3(0.); s.emi=vec3(1.,.74,.42)*uShadeGain*5.; s.rough=.2; s.f0=vec3(.04); s.n=N; }`,
  cove: `uniform float uShadeGain; void surf(inout S s,vec3 N,vec3 V){ s.alb=vec3(.3); s.emi=vec3(1.,.58,.24)*uShadeGain*.8; s.rough=.6; s.f0=vec3(.04); s.n=N; }`,
  mirror: `uniform sampler2D uMetal; void surf(inout S s,vec3 N,vec3 V){ vec4 m=texture(uMetal,vUv*3.); vec4 n=texture(uNoise,vUv*2.); float fox=smoothstep(.62,.8,n.r); s.alb=vec3(.02,.015,.01)*fox; s.f0=vec3(.82,.80,.75)*(1.-.6*fox); s.rough=.05+.12*fox+.04*m.g; s.n=N; }`,
  wax: `void surf(inout S s,vec3 N,vec3 V){ float v=vTint.a; s.alb=vec3(.74,.66,.50)*vTint.rgb; float nv=abs(dot(N,V)); s.emi=v>.01?vec3(1.,.42,.12)*pow(v,5.)*1.15*(.6+.4*nv):vec3(0.); s.rough=.42; s.f0=vec3(.04); s.coat=.5; s.coatR=.25; s.sheen=vec3(.12,.06,.03); s.sheenP=2.; s.n=N; }`,
  petal: `void surf(inout S s,vec3 N,vec3 V){ float v=vTint.a; vec4 n=texture(uNoise,vUv*9.+vSeed.xy); vec3 c=vTint.rgb*.80; s.alb=c*(.55+.45*v)*(.92+.14*n.r); s.rough=.62; s.f0=vec3(.03); s.sheen=c*.30+.02; s.sheenP=2.4; s.trans=c*.25; s.n=N; }`,
  leafmat: `void surf(inout S s,vec3 N,vec3 V){ vec4 n=texture(uNoise,vUv*14.+vSeed.xy); s.alb=mix(vec3(.022,.060,.028),vec3(.06,.12,.055),n.r)*vTint.rgb; s.rough=.42; s.f0=vec3(.04); s.coat=.5; s.coatR=.28; s.trans=vec3(.02,.05,.01); s.n=N; }`,
  simple: `uniform vec4 uPar; uniform vec3 uCol; void surf(inout S s,vec3 N,vec3 V){ vec4 n=texture(uNoise,vUv*7.+vSeed.xy); s.alb=uCol*vTint.rgb*(.88+.22*n.r); s.rough=uPar.x*(.85+.3*n.g); s.f0=vec3(uPar.y); s.coat=uPar.z; s.coatR=uPar.w*(.8+.5*n.g); s.sheen=s.alb*.10; s.sheenP=3.; s.n=N; }`,
  marble: `void surf(inout S s,vec3 N,vec3 V){ vec2 p=vP.zx*2.2+vP.y; vec4 n=texture(uNoise,p*.4),m=texture(uNoise,p*.9+n.rg*.5); float v=pow(1.-abs(m.r*2.-1.),9.),v2=pow(1.-abs(texture(uNoise,p*.35+n.gr*.7).g*2.-1.),14.); vec3 c=mix(vec3(.035,.060,.050),vec3(.075,.12,.095),n.g); c=mix(c,vec3(.55,.55,.46),clamp(v*.6+v2*.9,0.,1.)); s.alb=c; s.rough=.3; s.f0=vec3(.045); s.coat=1.; s.coatR=.06+.08*n.r; s.n=N; }`,
  gold: `uniform sampler2D uMetal; void surf(inout S s,vec3 N,vec3 V){ vec4 n=texture(uNoise,vUv*vec2(60.,60.)); float ao=uLMOn>.5?texture(uLM1,vL).a:1.; float th=.6+.4*n.r; s.alb=vec3(.30,.165,.045)*th*mix(.6,1.,ao); s.f0=vec3(.42,.27,.10)*th; s.rough=.48; s.sheen=vec3(.22,.13,.045); s.sheenP=2.2; s.n=normalize(N+(n.rgb-.5)*.25); s.specOcc=.75; }`,
  fringe: `void surf(inout S s,vec3 N,vec3 V){ float x=vUv.x/.0026; float id=floor(x),f=fract(x)-.5; float h=h11(id*1.37); f+=(h11(id*3.1+floor(vUv.y*3.))-.5)*.25*vUv.y; float w=vUv.y<.16?1.:mix(.40,.30,vUv.y); if(abs(f)>w||vUv.y>.90+.10*h) discard; float tw=.5+.5*sin(vUv.y*95.+f*7.+h*6.); s.alb=mix(vec3(.17,.085,.020),vec3(.44,.25,.075),tw*(1.-1.4*abs(f))); s.f0=vec3(.30,.18,.06); s.rough=.5; s.sheen=vec3(.18,.10,.03); s.sheenP=2.; s.n=normalize(N+vec3(0.,0.,f*1.3)); s.trans=vec3(.05,.03,.01); }`,
  feather: `void surf(inout S s,vec3 N,vec3 V){ float x=abs(vUv.x*2.-1.); float b=.5+.5*sin((vUv.y*2.-x*.35)*160.); s.alb=mix(vec3(.62,.58,.50),vec3(.16,.13,.11),smoothstep(.55,.9,vUv.y))*(.75+.25*b); s.rough=.7; s.f0=vec3(.03); s.sheen=vec3(.08); s.sheenP=3.; s.trans=vec3(.1); s.n=N; }`,
};
SURF.curtain = SURF.velvet.replace('CURT', `float sel=vP.y; vec2 bq=vec2(vUv.x*9.,vUv.y*6.5); vec2 bi=floor(bq); bq.x+=mod(bi.y,2.)*.5; vec2 bf=fract(bq)-.5; float br=length(bf),ba=atan(bf.y,bf.x); float mot=smoothstep(.02,-.01,br-(.09+.09*pow(abs(cos(ba*4.)),6.)))*.85; s.alb=mix(s.alb,vec3(.20,.115,.03),mot*.75); s.f0=mix(s.f0,vec3(.4,.26,.09),mot); s.rough=mix(s.rough,.45,mot); s.trans=vec3(.010,.045,.03);`);
SURF.velvet = SURF.velvet.replace('CURT', '');

export const frag = (surf) => `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
in vec3 vP; in vec3 vN; in vec2 vUv; in vec2 vL; in vec4 vTint; flat in vec4 vSeed; in float vVD; layout(location=0) out vec4 o;
uniform sampler2D uTex,uNoise; ${LIGHTING}
${surf}
uniform float uDbg;
void main(){ vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vP); if(!gl_FrontFacing) N=-N; S s; s.alb=vec3(.5); s.rough=.5; s.f0=vec3(.04); s.coat=0.; s.coatR=.1; s.sheen=vec3(0.); s.sheenP=4.; s.emi=vec3(0.); s.trans=vec3(0.); s.ao=1.; s.n=N; s.specOcc=1.;
  surf(s,N,V); if(dot(s.n,V)<.0) s.n=normalize(s.n-V*dot(s.n,V)*1.02); if(uCap>.5) s.emi*=.55;
  vec3 c=shadeInterior(s,vP,N,V,vL,gl_FragCoord.xy); 
  if(uDbg>.5){ if(uDbg<1.5) c=gl_FrontFacing?N*.5+.5:vec3(1.,0.,0.); else if(uDbg<2.5) c=texture(uLM0,vL).rgb*.3; else if(uDbg<3.5) c=texture(uLM1,vL).rgb*3.; else if(uDbg<4.5) c=vec3(texture(uLM1,vL).a); else if(uDbg<5.5) c=s.alb; else c=vec3(texture(uLM0,vL).a);
#ifdef DREAD
    if(uDbg>6.5) c=texture(uLM3,vL).rgb*8.; if(uDbg>7.5) c=vec3(texture(uLM3,vL).a*8.);
#endif
  }
  c=max(c,0.); float pk=max(c.r,max(c.g,c.b)); c*=min(1.,24./max(pk,1e-4)); o=vec4(c,1.); }`;

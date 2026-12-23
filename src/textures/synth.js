// Procedurally synthesised tiling material maps, rendered once on the GPU with full mip chains.
import * as THREE from 'three';
import { Pass, RT, NOISE, canvasTex } from '../core/gpu.js';
import * as art from './art.js';

const make = (r, w, h, frag) => { const t = RT(w, h, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrap: THREE.RepeatWrapping, aniso: 12 }); new Pass(NOISE + frag).render(r, t); return t.texture; };

export function synthTextures(r) {
  const T = {};
  // ---- mahogany. tile = 0.5m across (u) x 1.0m along the grain (v).  r tone, g pores, b ribbon figure, a height
  T.wood = make(r, 2048, 2048, `void main(){ vec2 p=vUv; 
    float w1=vfbm(vec2(p.x*4.,p.y*3.),vec2(4.,3.),3)-.5, w2=vfbm(vec2(p.x*12.,p.y*6.)+7.,vec2(12.,6.),2)-.5;
    float x=p.x+w1*.075+w2*.010; 
    float rings=vfbm(vec2(x*26.,p.y*2.),vec2(26.,2.),3); float fine=vfbm(vec2(x*170.,p.y*7.),vec2(170.,7.),3); float fib=vfbm(vec2(x*520.,p.y*22.),vec2(520.,22.),2);
    float cath=.5+.5*sin((x*15.+vfbm(vec2(p.x*3.,p.y*2.)+3.,vec2(3.,2.),2)*3.2)*6.2831);
    float tone=.42*rings+.24*fine+.14*fib+.20*cath;
    // elongated pores
    float po=0.; for(int i=0;i<3;i++){ float s=float(i); vec2 g=vec2(x*(300.+s*90.),p.y*(34.+s*13.)); vec2 id=floor(g); vec2 pr=vec2(300.+s*90.,34.+s*13.); float h=h21(mod(id,pr)+s*31.); vec2 f=fract(g)-.5; f.x+= (h-.5)*.5; float len=.25+.24*h; float d=smoothstep(.16,.05,abs(f.x))*smoothstep(len,len-.12,abs(f.y))*step(.62,h); po=max(po,d*(.5+.5*h)); }
    float fig=vfbm(vec2(p.x*5.+w1*2.,p.y*16.),vec2(5.,16.),2); fig=smoothstep(.32,.68,fig)*.65+.35*vfbm(vec2(p.x*9.,p.y*3.),vec2(9.,3.),2);
    o=vec4(tone,po,fig,.62-.5*po+.16*(fib-.5)+.08*(fine-.5)); }`);
  // ---- woven linen. 128 threads across tile (~58mm). r height, g fibre, b thread id tone, a slub
  T.weave = make(r, 1024, 1024, `void main(){ const float N=96.; vec2 w=vec2(vfbm(vUv*vec2(6.,18.),vec2(6.,18.),2),vfbm(vUv*vec2(18.,6.)+5.,vec2(18.,6.),2))-.5; vec2 p=vUv*N+w*.9; vec2 id=floor(p), f=fract(p)-.5; float over=mod(id.x+id.y,2.);
    float tx=1.-pow(abs(f.x)*2.,2.2), ty=1.-pow(abs(f.y)*2.,2.2); float hx=tx*(.55+.45*cos(f.y*3.1416)*(over>.5?1.:-1.)), hy=ty*(.55+.45*cos(f.x*3.1416)*(over>.5?-1.:1.)); float h=max(hx,hy);
    float tone=hx>hy?h11(mod(id.x,N)*1.7):h11(mod(id.y,N)*2.3+9.); float fib=hx>hy?vn(vec2(p.x*7.,p.y*1.5),vec2(N*7.,N*1.5)):vn(vec2(p.x*1.5,p.y*7.),vec2(N*1.5,N*7.)); float slub=vfbm(vUv*vec2(24.,4.),vec2(24.,4.),2);
    o=vec4(h*.8+fib*.2,fib,tone,slub); }`);
  // ---- velvet pile (~90 mm tile). r fibre height, g lay direction, b wear/crush, a sparkle
  T.velvet = make(r, 1024, 1024, `void main(){ float n=0.,a=.5; vec2 p=vUv*180.; float f1=vn(vUv*vec2(330.,190.),vec2(330.,190.)),f2=vn(vUv*vec2(500.,410.)+3.,vec2(500.,410.)); float lay=vfbm(vUv*vec2(7.,9.),vec2(7.,9.),4); float crush=vfbm(vUv*4.+11.,vec2(4.),4);
    o=vec4(f1*.55+f2*.45,lay,crush,pow(f2,6.)); }`);
  // ---- metal wear. r directional micro-scratch, g smudge/roughness, b tarnish blotch, a pits/hammer
  T.metal = make(r, 1024, 1024, `float scr(vec2 uv,float s){ float r=0.; for(int i=0;i<34;i++){ float fi=float(i)+s*57.; vec2 c=h22(vec2(fi,s*3.1)); float an=h11(fi*1.31)*6.283; vec2 d=vec2(cos(an),sin(an)); vec2 q=fract(uv-c+.5)-.5; float L=.05+.22*h11(fi*2.7); float t=clamp(dot(q,d),-L,L); float bend=(h11(fi*9.)-.5)*.6; vec2 e=q-d*t-vec2(-d.y,d.x)*bend*(t*t-L*L*.33); r=max(r,(.35+.65*h11(fi*5.))*smoothstep(.0011,.0002,length(e))*smoothstep(L,L*.6,abs(t))); } return r; }
    void main(){ float s=max(scr(vUv,1.),scr(fract(vUv*2.),2.)*.7); s=max(s,scr(fract(vUv*3.),3.)*.45); float sm=vfbm(vUv*6.,vec2(6.),5); float ta=vfbm(vUv*vec2(9.)+21.,vec2(9.),6); float pit=vfbm(vUv*70.,vec2(70.),3); o=vec4(s,sm,ta,pit); }`);
  // ---- generic multi-octave noise
  T.noise = make(r, 512, 512, `void main(){ o=vec4(vfbm(vUv*8.,vec2(8.),6),vfbm(vUv*8.+31.,vec2(8.),6),vfbm(vUv*32.+7.,vec2(32.),4),h21(gl_FragCoord.xy)); }`);
  // ---- carpet pile & leather grain
  T.pile = make(r, 1024, 1024, `void main(){ vec2 g=vUv*vec2(150.,170.); vec2 id=floor(g); g.x+=mod(id.y,2.)*.5; id=floor(g); vec2 f=fract(g)-.5; vec2 pr=vec2(150.,170.); float h=h21(mod(id,pr)); vec2 jit=(h22(mod(id,pr)+3.)-.5)*.35; float d=length((f-jit)*vec2(1.,1.15)); float kn=smoothstep(.62,.05,d); float fib=vn(vUv*vec2(700.,620.),vec2(700.,620.));
    // leather: worley cells
    vec2 q=vUv*46.; vec2 iq=floor(q),fq=fract(q); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=vec2(x,y); vec2 o2=h22(mod(iq+c,46.)); float e=length(c+o2-fq); if(e<a){b=a;a=e;}else if(e<b)b=e; }
    o=vec4(kn*(.7+.3*fib),h,smoothstep(0.,.22,b-a),fib); }`);
  // ---- frost : feathery dendrites grown from hierarchical branching noise. r density field, g crystal detail, b large flow, a sparkle
  T.frost = make(r, 2048, 2048, `mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c);} 
    float fern(vec2 p,float sd,vec2 per){ vec2 i=floor(p),f=fract(p); float r=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=vec2(x,y); vec2 h=h22(mod(i+c,per)+sd); vec2 q=f-c-h; q=rot(h.x*6.283+sd)*q; q.y+=.55; q.x+= .28*(q.y*q.y)*(h.y-.5); float L=1.15; float t=q.y/L; if(t<0.||t>1.) continue; float stem=smoothstep(.018,.0,abs(q.x))*(1.-t); 
        float side=0.; float k=fract(q.y*15.- abs(q.x)*13.); float w=.30*(1.-t)*smoothstep(0.,.1,t); float ax=abs(q.x),wx=clamp(ax/max(w,1e-3),0.,1.); float hw=mix(.34,.05,wx); side=smoothstep(hw+.10,hw*.25,abs(k-.5))*smoothstep(1.,.55,wx); float k2=fract(q.y*47.+ax*41.); side=max(side,smoothstep(.40,.05,abs(k2-.5))*smoothstep(.5,.12,abs(k-.5))*smoothstep(1.,.4,wx)*.50); side*=.80+.20*h.x; r=max(r,max(stem,side*(1.-.5*t))*(.55+.45*h.y)); } return r; }
    void main(){ float a=fern(vUv*5.,1.,vec2(5.)), b=fern(vUv*9.,2.,vec2(9.)), c=fern(vUv*17.,3.,vec2(17.)); float n=vfbm(vUv*6.,vec2(6.),6); float gr=vfbm(vUv*160.,vec2(160.),3); float d=max(a,max(b*.8,c*.6)); o=vec4(d,gr,n,pow(h21(floor(vUv*1024.)),18.)); }`);
  // ---- hand drawn sets
  T.inlay = canvasTex(art.inlayAtlas(), { clampS: true, clampT: true, aniso: 12 });
  T.ceiling = canvasTex(art.ceilingMap(), { clampT: true, aniso: 12 });
  T.stained = canvasTex(art.stainedGlass(), { srgb: true, clampS: true, clampT: true });
  T.print = canvasTex(art.printAtlas(), { srgb: true, clampS: true, clampT: true, aniso: 12 });
  T.carpet = canvasTex(art.carpetArt(), { srgb: true, aniso: 12 });
  T.decal = canvasTex(art.decalArt(), { clampT: true });
  r.setRenderTarget(null);
  return T;
}

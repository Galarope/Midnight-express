import * as THREE from 'three';
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export const FSV = `out vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.,1.); }`;
export class Pass {
  constructor(frag, uniforms = {}, opt = {}) {
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FSV, fragmentShader: 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; in vec2 vUv;\n' + (opt.outs || 'layout(location=0) out vec4 o;') + '\n' + frag, uniforms, depthTest: false, depthWrite: false, ...(opt.mat || {}), defines: opt.defines || {} });
    this.u = uniforms; this.mesh = new THREE.Mesh(tri, this.mat); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh);
  }
  render(r, target = null, clear = false) { const a = r.autoClear; r.autoClear = clear; r.setRenderTarget(target); r.render(this.scene, cam); r.autoClear = a; }
}
export const RT = (w, h, o = {}) => {
  const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o });
  if (o.wrap) for (const x of t.textures) { x.wrapS = x.wrapT = o.wrap; } if (o.aniso) for (const x of t.textures) x.anisotropy = o.aniso; return t;
};
export const canvasTex = (c, o = {}) => { const t = new THREE.CanvasTexture(c); t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = o.clampS ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.wrapT = o.clampT ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = o.aniso || 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
export const NOISE = `
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p);}
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy);}
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z);}
float vn(vec2 p, vec2 per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,per),b=mod(i+1.,per);
  return mix(mix(h21(a),h21(vec2(b.x,a.y)),f.x),mix(h21(vec2(a.x,b.y)),h21(b),f.x),f.y);}
float vfbm(vec2 p, vec2 per, int n){ float a=.5,s=0.,w=0.; for(int i=0;i<n;i++){ s+=a*vn(p+float(i)*17.,per); w+=a; a*=.5; p*=2.; per*=2.; } return s/w; }
`;

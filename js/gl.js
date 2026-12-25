/* 全頁只有一條線：黑與白的交界。
   每個場景是一個隱函數 f(p)，f>0 是白（陽），f<0 是黑（陰）。
   場景之間不切換畫面，只把一個 f 慢慢變成另一個 f，所以那條線從頭到尾沒有斷過。 */
(() => {
const VS = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;

const FIELD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uRes, uH; uniform float uPx, uT, uM;
uniform int uTA, uTB, uSS;
uniform vec4 uA[3], uB[3];
uniform vec4 uCalm[4]; uniform float uPol[4];
uniform sampler2D uCur, uNoi, uSim;
out vec4 o;
const float TAU=6.28318530718;
float gTail=0.;

vec4 N(vec2 p){ return texture(uNoi,p); }
float C(int r,float x){ float f=clamp(x,0.,1.)*1023.; int i=int(f); return mix(texelFetch(uCur,ivec2(i,r),0).r,texelFetch(uCur,ivec2(min(i+1,1023),r),0).r,f-float(i)); }
float CN(int r,float x){ return texelFetch(uCur,ivec2(int(fract(x)*1024.),r),0).r; }
vec2 dirOf(vec2 v,float r){ return r>1e-5?v/r:vec2(0.,1.); }

// 1 一口氣：a=(cx,cy,R,抖動)
float fBreath(vec2 p,vec4 a){
  vec2 v=p-a.xy; float r=length(v); vec2 d=dirOf(v,r);
  float n=N(d*.09+vec2(uT*.007,uT*.004)).r-.5;
  return a.z*(1.+n*a.w)-r;
}
// 2 一條線：a=(曲線列,墨緣粗細,垂直位移)
float fLine(vec2 p,vec4 a){
  int row=int(a.x); float u=p.x/(2.*uH.x)+.5, e=1.5*uPx/(2.*uH.x);
  float h=C(row,u), s=(C(row,u+e)-C(row,u-e))*uH.y/(e*2.*uH.x);
  float y=(h-.5)*2.*uH.y+a.z, dy=y-p.y, near=abs(dy)/sqrt(1.+s*s), far=1e3;
  // 墨緣要用真正的最近距離，否則陡坡底下會出現直條紋
  const int K=7; const float st=.0085;
  vec2 q0=vec2(-float(K)*st,(C(row,u-float(K)*st/(2.*uH.x))-.5)*2.*uH.y+a.z-p.y);
  for(int i=1-K;i<=K;i++){
    vec2 q1=vec2(float(i)*st,(C(row,u+float(i)*st/(2.*uH.x))-.5)*2.*uH.y+a.z-p.y), e1=q1-q0;
    far=min(far,length(q0+e1*clamp(-dot(q0,e1)/dot(e1,e1),0.,1.)));
    q0=q1;
  }
  return sign(dy)*mix(near,far,smoothstep(.003,.010,min(near,far)))+(N(p*2.6).r-.5)*a.y;
}
// 3 水面：上面蓋樓，下面是倒影。a=(水位,彎曲,樓高,漣漪) b=(cx,cy,終半徑,城的縮放)
float fWater(vec2 p,vec4 a,vec4 b){
  float s,d,sc=b.w;
  if(a.y<=0.){ s=p.x; d=p.y-a.x; }
  else{
    float R=b.z*pow(400.,1.-a.y), k=smoothstep(0.,1.,a.y);
    vec2 top=mix(vec2(0.,a.x),vec2(b.x,b.y+b.z),k), v=p-(top-vec2(0.,R));
    s=R*atan(v.x,v.y); d=length(v)-R;
  }
  float L=2.*uH.x*sc, u=s/L+.5;
  if(d>=0.){
    float h=CN(4,u)*a.z*sc, f=h-d;
    if(sc>.7&&f>.006&&d>.004){               // 窗
      vec2 g=vec2(s,d)/vec2(.0092,.0128), id=floor(g), q=fract(g);
      float on=step(.52,fract(sin(dot(id,vec2(12.99,78.23)))*43758.5));
      if(q.x>.3&&q.x<.78&&q.y>.25&&q.y<.72&&on>.5) f=-.0016;
    }
    return clamp(f,-.6,.6);
  }
  float dep=-d, w=(N(vec2(uT*.02,dep*1.7/sc)).r-.5)*a.w*(.004+dep*.10)+(N(vec2(.4,dep*9./sc-uT*.11)).g-.5)*a.w*.012;
  float h=CN(5,u+w/L)*a.z*sc;
  return clamp(dep-h,-.6,.6);
}
// 4 碗：a=(cx,cy,內緣,外緣) b=(枯筆,裂開,種子)
float fRing(vec2 p,vec4 a,vec4 b){
  vec2 v=p-a.xy; float r=length(v); vec2 d=dirOf(v,r);
  float n=N(d*.13+b.z).r-.5, m=N(d*.31+b.z+.4).g-.5;
  float Ri=a.z*(1.+n*.035*b.w), Ro=a.w*(1.+(n*.03+m*.05)*b.w);
  float f=max(Ri-r,r-Ro);
  float th=(r-Ri)/max(Ro-Ri,.001);
  float st=N(vec2(r*2.7,0.)+d*.035+b.z).r, fly=N(d*.045+b.z*3.).g;
  f=max(f,(st-.63+fly*.2*b.x)*.09-.05*(1.-smoothstep(.18,.8,th)));   // 飛白只在外緣
  if(b.y>.02){
    float ang=atan(v.y,v.x);
    for(int i=0;i<5;i++){
      float h=fract(sin(float(i)*37.7+b.z*91.)*4375.5), c=h*TAU-3.14159;
      float dl=abs(mod(ang-c+3.14159,TAU)-3.14159)*r;
      f=max(f,b.y*(.03+.17*fract(h*7.7))-dl+(N(p*3.1).r-.5)*.09*b.y);
    }
  }
  return f;
}
// 5 四層：a=(cx,cy,粗糙,-) b=(R1..R4)
float fNest(vec2 p,vec4 a,vec4 b){
  vec2 v=p-a.xy; float r=length(v); vec2 d=dirOf(v,r);
  r+=(N(d*.1+uT*.004).r-.5)*.012+(N(d*.7+uT*.02).g-.5)*a.z;
  if(r<(b.x+b.y)*.5) return b.x-r;
  if(r<(b.y+b.z)*.5) return r-b.y;
  if(r<(b.z+b.w)*.5) return b.z-r;
  return r-b.w;
}
// 6 念頭：a=(縮放)
float fSim(vec2 p){
  vec2 uv=p/(2.*uH)+.5, ts=vec2(textureSize(uSim,0)), x=uv*ts-.5, i=floor(x), t=x-i;
  vec2 w0=(1.-t)*(1.-t)*(1.-t)/6., w1=(4.-6.*t*t+3.*t*t*t)/6., w2=(1.+3.*t+3.*t*t-3.*t*t*t)/6., w3=t*t*t/6.;
  vec2 g0=w0+w1, g1=w2+w3, h0=(i-1.+w1/g0+.5)/ts, h1=(i+1.+w3/g1+.5)/ts;
  vec4 c=(texture(uSim,h0)*g0.x+texture(uSim,vec2(h1.x,h0.y))*g1.x)*g0.y
        +(texture(uSim,vec2(h0.x,h1.y))*g0.x+texture(uSim,h1)*g1.x)*g1.y;
  gTail=c.g*(1.-c.r);
  return (c.r-.5)*.07;
}
// 7 太極：兩條魚各用一列曲線。a=(cx,cy,高,捲) b=(頂點位置,攤平寬,旋轉,魚眼)
float fTaiji(vec2 p,vec4 a,vec4 b){
  float k=max(a.w,.0015), L=mix(b.y,TAU*a.z,a.w), R=L/(TAU*k), H=a.z;
  vec2 base=a.xy-vec2(0.,mix(.5*H,H,a.w)), v=p-base-vec2(0.,R);
  float ang=atan(v.x,-v.y), s=R*ang, d=R-length(v), closed=smoothstep(.97,1.,a.w);
  float u=s/L+.5;
  if(closed>.5) u=fract(u+b.z);
  float f=u<b.x?H*C(6,u/b.x)-d:d-H*C(7,(u-b.x)/(1.-b.x));
  float ends=L*.5-abs(s)+closed*9.;
  vec2 c=a.xy;
  if(b.w>.03){
    float e0=(b.x-.5-b.z)*TAU, e1=(-.5-b.z)*TAU, re=.078*H*b.w;
    f=min(f,length(p-c-.52*H*vec2(sin(e0),-cos(e0)))-re);
    f=max(f,re-length(p-c-.52*H*vec2(sin(e1),-cos(e1))));
  }
  float sd=min(min(d,mix(H-d,1.,closed)),ends);
  float rim=uPx*1.1-abs(sd);
  return max(min(f,sd),rim);
}
// 8 守中：一圈一圈的水紋。a=(cx,cy,吵,線寬) b=(間距)
float fHub(vec2 p,vec4 a,vec4 b){
  vec2 v=p-a.xy; float r=length(v); vec2 d=dirOf(v,r);
  vec2 q=d*.22+vec2(uT*.021,r*.55-uT*.034);
  float n=(N(q).r-.5)*.30+(N(q*2.7+.3).g-.5)*.13+(N(q*6.+.6).r-.5)*.05;
  float rr=r+n*a.z*smoothstep(0.,.16,r);
  float w=b.x, tri=abs(fract(rr/w)-.5)*w;
  return a.w*uPx-tri/max(1.,length(vec2(dFdx(rr),dFdy(rr)))/uPx*.8);
}

float field(int t,vec4 a,vec4 b,vec2 p){
  if(t==0) return a.x;
  if(t==1) return fBreath(p,a);
  if(t==2) return fLine(p,a);
  if(t==3) return fWater(p,a,b);
  if(t==4) return fRing(p,a,b);
  if(t==5) return fNest(p,a,b);
  if(t==6) return fSim(p);
  if(t==7) return fTaiji(p,a,b);
  return fHub(p,a,b);
}
float scene(vec2 p){
  float f; gTail=0.;
  if(uM<=.001) f=field(uTA,uA[0],uA[1],p);
  else if(uM>=.999) f=field(uTB,uB[0],uB[1],p);
  else{
    float x=clamp(field(uTA,uA[0],uA[1],p),-.5,.5), g=gTail; gTail=0.;
    float y=clamp(field(uTB,uB[0],uB[1],p),-.5,.5);
    float m=clamp(uM*1.8-.8*smoothstep(.25,.75,N(p*.42+.7).r),0.,1.);   // 交接像墨暈開，不是整面一起變
    f=mix(x,y,m); gTail=mix(g,gTail,m);
  }
  for(int i=0;i<4;i++) if(uPol[i]!=0.){       // 字底下的一灘墨
    vec2 q=abs(p-uCalm[i].xy)-uCalm[i].zw+.05;
    float s=length(max(q,0.))+min(max(q.x,q.y),0.)-.05+(N(p*.55+float(i)*.3).r-.5)*.075;
    f=uPol[i]<0.?min(f,s):max(f,-s);
    gTail*=smoothstep(-.02,.05,s);
  }
  return f;
}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*uRes)*uPx;
  float f=scene(p), v;
  if(uSS>0){
    v=0.;
    for(int i=0;i<4;i++){ vec2 j=vec2(i&1,i>>1)*.5-.25; v+=smoothstep(-.6,.6,scene(p+j*uPx)/uPx)*.25; }
  } else v=smoothstep(-.8,.8,f/uPx);
  vec2 pr=mat2(.8,.6,-.6,.8)*p;
  vec4 n1=(N(pr*.37+vec2(uT*.0011,0.))+N(pr.yx*mat2(.6,.8,-.8,.6)*.61+.3))*.5, n2=N(pr*1.7);
  float grain=N(gl_FragCoord.xy/512.).b-.5;
  // 紙
  vec3 paper=vec3(.937,.937,.926)*(1.-.045*(n2.a-.5)-.05*(n1.r-.5));
  paper*=1.-.26*exp(-max(f,0.)/(.003+.016*n1.g))*(.2+.8*n2.r);
  // 玄：黑而有赤色
  vec3 ink=mix(vec3(.026,.021,.024),vec3(.086,.066,.074),smoothstep(.40,.74,n1.r*.65+n1.g*.35));
  ink*=1.-.5*exp(min(f,0.)/.010);
  ink+=vec3(.30,.285,.285)*gTail*(.75+.5*n2.r);
  o=vec4(mix(ink,paper,v)+grain*.014,1.);
}`;

const DOTV = `#version 300 es
precision highp float;
layout(location=0) in vec2 a; layout(location=1) in vec4 i;
uniform vec2 uH; uniform float uPx;
out vec2 q; out float al, rr;
void main(){ float R=i.z+uPx*1.5; q=a*R; rr=i.z; al=i.w; gl_Position=vec4((i.xy+q)/uH,0.,1.); }`;
const DOTF = `#version 300 es
precision highp float;
in vec2 q; in float al, rr; uniform float uPx; uniform vec4 uCol; out vec4 o;
void main(){ float c=smoothstep(uPx*.7,-uPx*.7,length(q)-rr)*al*min(1.,rr/uPx);
  o=uCol.a>0.?vec4(uCol.rgb*c,c):vec4(vec3(c),c); }`;

/* 可激發介質（Barkley 模型）。u 是「信」，v 是「倦」。 */
const SIMF = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uU; uniform vec2 uD; uniform float uDel, uAsp;
uniform vec4 uStim[3];  // x,y,半徑,種類（1 整塊都信；2+角度 只有一半信，另一半已經倦了，所以浪會捲起來）
out vec4 o;
void main(){
  vec2 c=gl_FragCoord.xy*uD; vec2 s=texture(uU,c).rg;
  #define T(x,y) texture(uU,c+vec2(x,y)*uD).r
  float lap=(4.*(T(1.,0.)+T(-1.,0.)+T(0.,1.)+T(0.,-1.))+T(1.,1.)+T(-1.,1.)+T(1.,-1.)+T(-1.,-1.)-20.*s.r)/6.;
  const float dt=.02, eps=.02, A=.62, BB=.02, hh=.16;
  float u=s.r, v=s.g, th=(v+BB)/A, k=dt/eps, un;
  if(u<th) un=u/(1.-k*(1.-u)*(u-th)); else{ float t=k*u*(u-th); un=(t+u)/(1.+t); }
  un+=dt*lap/hh;
  float vn=v+dt*(u>v?u-v:uDel*(u-v));
  for(int i=0;i<3;i++) if(uStim[i].w!=0.){
    vec2 q=(c-uStim[i].xy)*vec2(uAsp,1.); float g=uStim[i].w-2.;
    if(length(q)<uStim[i].z){ if(g<0.) un=max(un,.95); else if(q.x*cos(g)+q.y*sin(g)>0.) un=.95; else { un=0.; vn=.5; } }
  }
  o=vec4(clamp(un,0.,1.),clamp(vn,0.,1.),0.,1.);
}`;

let gl, field, dots, sim, quad, inst, ibuf, tCur, tNoi, tex = [], fbo = [], cur = 0, simW = 0, simH = 0;
const canvas = document.getElementById('ink');
const R = XI.gl = { ok: false, scale: 1, sim: false };

function prog(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
    gl.attachShader(p, h);
  }
  gl.bindAttribLocation(p, 0, 'a');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}
function texture(w, h, ifmt, fmt, type, data, filter, wrap) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return t;
}

/* 可無縫拼接的雜訊：R、G 是雲，B 是砂，A 是紙纖維 */
function noise() {
  const n = 512, out = new Uint8Array(n * n * 4), r = XI.u.rng(40);
  const lay = (fx, fy) => {
    const g = new Float32Array(fx * fy).map(() => r());
    const ax = [], ay = [];
    for (let i = 0; i < n; i++) for (const [f, t] of [[fx, ax], [fy, ay]]) {
      const x = i / n * f, j = x | 0, q = x - j;
      t.push([j, (j + 1) % f, q * q * q * (q * (q * 6 - 15) + 10)]);
    }
    return (x, y) => {
      const [a, b, s] = ax[x], [c, d, t] = ay[y];
      const p = g[c * fx + a] + (g[c * fx + b] - g[c * fx + a]) * s, q = g[d * fx + a] + (g[d * fx + b] - g[d * fx + a]) * s;
      return p + (q - p) * t;
    };
  };
  const cloud = () => { const o = [4, 8, 16, 32, 64].map(f => lay(f, f)); return (x, y) => (o[0](x, y) * .5 + o[1](x, y) * .26 + o[2](x, y) * .13 + o[3](x, y) * .07 + o[4](x, y) * .04); };
  const c1 = cloud(), c2 = cloud(), f1 = lay(18, 170), f2 = lay(150, 22);
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) {
    out[k] = c1(x, y) * 255; out[k + 1] = c2(x, y) * 255; out[k + 2] = r() * 255;
    out[k + 3] = (f1(x, y) * .55 + f2(x, y) * .45) * 255;
  }
  return texture(n, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, out, gl.LINEAR, gl.REPEAT);
}

R.init = () => {
  gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return;
  field = prog(VS, FIELD); dots = prog(DOTV, DOTF);
  quad = gl.createVertexArray(); gl.bindVertexArray(quad);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  inst = gl.createVertexArray(); gl.bindVertexArray(inst);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  ibuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ibuf);
  gl.bufferData(gl.ARRAY_BUFFER, XI.points.buf.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
  tNoi = noise();
  tCur = texture(1024, 8, gl.R32F, gl.RED, gl.FLOAT, new Float32Array(8192), gl.NEAREST, gl.CLAMP_TO_EDGE);
  if (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')) sim = prog(VS, SIMF);
  R.sim = !!sim; R.ok = true;
};

R.curve = (row, data) => {
  if (!R.ok) return;
  gl.bindTexture(gl.TEXTURE_2D, tCur);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, 1024, 1, gl.RED, gl.FLOAT, data);
};

R.resize = () => {
  if (!R.ok) return;
  const d = Math.min(devicePixelRatio || 1, 2) * R.scale, w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
};

R.simReset = () => {
  if (!sim) return;
  const { hx, hy } = XI.view, m = 360 / Math.max(hx, hy);
  simW = Math.round(m * hx); simH = Math.round(m * hy);
  for (const t of tex) gl.deleteTexture(t);
  for (const f of fbo) gl.deleteFramebuffer(f);
  tex = []; fbo = [];
  for (let i = 0; i < 2; i++) {
    tex.push(texture(simW, simH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR, gl.CLAMP_TO_EDGE));
    fbo.push(gl.createFramebuffer()); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[i]);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[i], 0);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
};
R.simStep = (n, del, stim) => {
  if (!sim || !tex.length) return;
  gl.disable(gl.BLEND);
  gl.useProgram(sim.p); gl.bindVertexArray(quad); gl.viewport(0, 0, simW, simH);
  gl.uniform1i(sim.u.uU, 0); gl.uniform2f(sim.u.uD, 1 / simW, 1 / simH);
  gl.uniform1f(sim.u.uDel, del); gl.uniform1f(sim.u.uAsp, simW / simH);
  gl.uniform4fv(sim.u.uStim, stim);
  gl.activeTexture(gl.TEXTURE0);
  for (let i = 0; i < n; i++) {
    gl.bindTexture(gl.TEXTURE_2D, tex[cur]); cur ^= 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[cur]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
};

/* s = {ta,a, tb,b, m, t, calm, pol, you, ss} */
R.draw = s => {
  if (!R.ok) return;
  const { hx, hy } = XI.view, w = canvas.width, h = canvas.height, px = 2 * hx / w;
  gl.viewport(0, 0, w, h); gl.disable(gl.BLEND);
  let { p, u } = field;
  gl.useProgram(p); gl.bindVertexArray(quad);
  gl.uniform2f(u.uRes, w, h); gl.uniform2f(u.uH, hx, hy); gl.uniform1f(u.uPx, px); gl.uniform1f(u.uT, s.t); gl.uniform1f(u.uM, s.m);
  gl.uniform1i(u.uTA, s.ta); gl.uniform1i(u.uTB, s.tb); gl.uniform1i(u.uSS, s.ss ? 1 : 0);
  gl.uniform4fv(u.uA, s.a); gl.uniform4fv(u.uB, s.b);
  gl.uniform4fv(u.uCalm, s.calm); gl.uniform1fv(u.uPol, s.pol);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tCur); gl.uniform1i(u.uCur, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tNoi); gl.uniform1i(u.uNoi, 1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex[cur] || tNoi); gl.uniform1i(u.uSim, 2);
  gl.activeTexture(gl.TEXTURE0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  ({ p, u } = dots);
  const P = XI.points;
  gl.useProgram(p); gl.bindVertexArray(inst); gl.enable(gl.BLEND);
  gl.uniform2f(u.uH, hx, hy); gl.uniform1f(u.uPx, px);
  gl.bindBuffer(gl.ARRAY_BUFFER, ibuf);
  if (P.n) {                                  // 人：在黑裡是白的，在白裡是黑的
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, P.buf, 0, P.n * 4);
    gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE_MINUS_SRC_COLOR);
    gl.uniform4f(u.uCol, 0, 0, 0, 0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, P.n);
  }
  if (s.you[3] > .01) {                       // 你
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.you);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform4f(u.uCol, 1, .275, .122, 1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
  }
};
})();

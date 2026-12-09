import { PI, clamp, dot, normalize, project } from './geometry.js';
import { MAX_SOURCES, PROFILE_SIZE } from './model.js';

/** Orthographic projection shared by GPU, CPU fallback, ball layer and input. */
// Slight margin around the sphere keeps elevated drops within the frame.
export const SPHERE_FRACTION=.38;
export const LIGHT=normalize([-.5,.64,.65]);
export const MODES={water:0,map:1,rings:2};

// Full-screen triangle; no mesh, indices or vertex buffers are needed.
export const VERTEX_SHADER=`#version 300 es
void main(){
  vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(p*2.0-1.0,0.0,1.0);
}`;

/** Each fragment independently evaluates the superposed radial profiles. */
export const FRAGMENT_SHADER=`#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uRadius;
uniform int uCount;
uniform int uMode;
uniform vec3 uLight;
uniform vec3 uSources[${MAX_SOURCES}];
uniform highp sampler2D uProfiles;
out vec4 color;
const float PI=3.141592653589793;
void main(){
  vec2 xy=(gl_FragCoord.xy-uResolution*.5)/uRadius;
  float r2=dot(xy,xy);
  if(r2>=1.0){color=vec4(0.0);return;}
  vec3 p=vec3(xy,sqrt(1.0-r2));
  float h=0.0, slope=0.0, rings=0.0;
  float dl=dot(p,uLight);
  for(int i=0;i<${MAX_SOURCES};i++){
    if(i>=uCount)break;
    vec3 s=uSources[i];
    float a=clamp(dot(p,s),-1.0,1.0);
    float d=acos(a);
    // Address texel centers; the texture interpolates angular samples.
    vec2 uv=vec2((d/PI*${PROFILE_SIZE-1}.0+.5)/${PROFILE_SIZE}.0,(float(i)+.5)/${MAX_SOURCES}.0);
    vec3 wave=texture(uProfiles,uv).rgb;
    h+=wave.r;
    if(uMode==0){
      // Directional derivative along the tangent projection of the light.
      slope-=wave.g*(dot(s,uLight)-a*dl)/max(.035,sqrt(max(0.0,1.0-a*a)));
    }
    if(uMode==2)rings=1.0-(1.0-rings)*(1.0-wave.b);
  }
  vec3 rgb;
  if(uMode==1){
    float u=clamp(h/.045,-1.0,1.0);
    vec3 neutral=vec3(230,238,243)/255.0;
    vec3 end=u<0.0?vec3(38,138,228)/255.0:vec3(255,128,50)/255.0;
    rgb=mix(neutral,end,abs(u))*(.8+.2*p.z);
  }else{
    if(uMode==2){h=0.0;slope=0.0;}
    float diffuse=clamp(.50+.50*dl-.72*slope,0.0,1.35);
    float rim=pow(1.0-p.z,3.0);
    float spec=pow(clamp(.76*p.z+.27*dl-.42*slope,0.0,1.0),18.0);
    rgb=(vec3(10,40,68)+vec3(45,102,130)*diffuse+vec3(145,110,70)*spec+vec3(30,48,49)*rim+vec3(280,410,350)*h)/255.0;
    if(uMode==2)rgb=mix(rgb,vec3(194,239,255)/255.0,clamp(rings,0.0,1.0));
  }
  color=vec4(clamp(rgb,0.0,1.0),clamp((1.0-sqrt(r2))*uRadius,0.0,1.0));
}`;

function compile(gl,type,source){
  const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw Error(msg);}
  return shader;
}

/** GPU renderer consumes only profiles and a camera frame, not the UI or simulation. */
export class WebGLRenderer {
  constructor(canvas){
    this.canvas=canvas;
    const gl=this.gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:false});
    if(!gl)throw Error('WebGL 2 is unavailable');
    const vs=compile(gl,gl.VERTEX_SHADER,VERTEX_SHADER),fs=compile(gl,gl.FRAGMENT_SHADER,FRAGMENT_SHADER);
    const program=this.program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    this.uniforms={};for(const name of ['uResolution','uRadius','uCount','uMode','uLight','uSources[0]','uProfiles'])this.uniforms[name]=gl.getUniformLocation(program,name);
    this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);
    this.texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
    // RGBA16F is filterable in WebGL 2. CPU data is Float32 and converted on upload.
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,PROFILE_SIZE,MAX_SOURCES);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.uniform1i(this.uniforms.uProfiles,0);gl.uniform3fv(this.uniforms.uLight,LIGHT);
    this.viewDirections=new Float32Array(MAX_SOURCES*3);
    this.name='WebGL 2';
  }
  draw(profiles,basis,mode){
    const gl=this.gl,u=this.uniforms,w=this.canvas.width,h=this.canvas.height;
    gl.viewport(0,0,w,h);gl.useProgram(this.program);gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
    if(profiles.count){
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,PROFILE_SIZE,profiles.count,gl.RGBA,gl.FLOAT,profiles.data.subarray(0,PROFILE_SIZE*profiles.count*4));
      for(let i=0;i<profiles.count;i++)this.viewDirections.set(project(profiles.directions.subarray(3*i,3*i+3),basis),3*i);
    }
    gl.uniform2f(u.uResolution,w,h);gl.uniform1f(u.uRadius,Math.min(w,h)*SPHERE_FRACTION);
    gl.uniform1i(u.uCount,profiles.count);gl.uniform1i(u.uMode,MODES[mode]);gl.uniform3fv(u['uSources[0]'],this.viewDirections);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  dispose(){const gl=this.gl;gl.deleteTexture(this.texture);gl.deleteVertexArray(this.vao);gl.deleteProgram(this.program);}
}

/** Small CPU fallback for browsers with WebGL disabled. Same profiles and colors. */
export class CanvasRenderer {
  constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.name='Canvas fallback';}
  draw(profiles,basis,mode){
    const w=this.canvas.width,h=this.canvas.height,R=Math.min(w,h)*SPHERE_FRACTION;
    if(!this.image||this.image.width!==w||this.image.height!==h)this.image=this.ctx.createImageData(w,h);
    const a=this.image.data,dirs=[];
    for(let i=0;i<profiles.count;i++)dirs.push(project(profiles.directions.subarray(3*i,3*i+3),basis));
    const size=profiles.size,table=profiles.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const px=(x+.5-w/2)/R,py=(h/2-y-.5)/R,r2=px*px+py*py,k=(y*w+x)*4;
      if(r2>=1){a[k+3]=0;continue;}
      const z=Math.sqrt(1-r2),dl=px*LIGHT[0]+py*LIGHT[1]+z*LIGHT[2];let v=0,g=0,rings=0;
      for(let i=0;i<dirs.length;i++){
        const s=dirs[i],d=clamp(px*s[0]+py*s[1]+z*s[2],-1,1),f=Math.acos(d)/PI*(size-1),j=Math.min(size-2,Math.floor(f)),t=f-j,idx=(i*size+j)*4;
        const sample=c=>table[idx+c]*(1-t)+table[idx+4+c]*t;
        v+=sample(0);if(mode==='water')g-=sample(1)*(dot(s,LIGHT)-d*dl)/Math.max(.035,Math.sqrt(Math.max(0,1-d*d)));
        if(mode==='rings')rings=1-(1-rings)*(1-sample(2));
      }
      if(mode==='map'){
        const u=clamp(v/.045,-1,1),m=Math.abs(u),sh=.8+.2*z;
        a[k]=(230+(u<0?-192:25)*m)*sh;a[k+1]=(238+(u<0?-100:-110)*m)*sh;a[k+2]=(243+(u<0?-15:-193)*m)*sh;
      }else{
        if(mode==='rings')v=g=0;
        const d=clamp(.5+.5*dl-.72*g,0,1.35),rim=(1-z)**3,spec=clamp(.76*z+.27*dl-.42*g,0,1)**18;
        const r=10+45*d+145*spec+30*rim+280*v,b=40+102*d+110*spec+48*rim+410*v,c=68+130*d+70*spec+49*rim+350*v;
        a[k]=r*(1-rings)+194*rings;a[k+1]=b*(1-rings)+239*rings;a[k+2]=c*(1-rings)+255*rings;
      }
      a[k+3]=255*clamp((1-Math.sqrt(r2))*R,0,1);
    }
    this.ctx.putImageData(this.image,0,0);
  }
}

/** Draw black spherical drops in a separate transparent 2D layer.
 *  Height is compressed visually to keep drops in view; impact time uses real h.
 *  Rear drops are correctly occluded by the projected sphere.
 */
export function drawDrops(canvas,balls,basis){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,cx=w/2,cy=h/2,R=Math.min(w,h)*SPHERE_FRACTION,r=R*.0367;
  ctx.clearRect(0,0,w,h);
  const positions=balls.map(b=>{const p=project(b.direction,basis),scale=1+r/R+.18*b.height/(1+.35*b.height);return {x:cx+R*p[0]*scale,y:cy-R*p[1]*scale,z:p[2]*scale};}).sort((a,b)=>a.z-b.z);
  for(const p of positions){
    ctx.save();if(p.z<0){ctx.beginPath();ctx.rect(0,0,w,h);ctx.arc(cx,cy,R,0,2*PI);ctx.clip('evenodd');}
    const grad=ctx.createRadialGradient(p.x-.36*r,p.y-.39*r,.05*r,p.x,p.y,r);
    for(const [s,c] of [[0,'#8d8d8d'],[.19,'#515151'],[.48,'#252525'],[.83,'#080808'],[1,'#020202']])grad.addColorStop(s,c);
    ctx.beginPath();ctx.arc(p.x,p.y,r,0,2*PI);ctx.fillStyle=grad;ctx.fill();ctx.restore();
  }
}

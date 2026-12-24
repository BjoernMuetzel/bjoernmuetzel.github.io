/* Chladni laboratory: geometry, interpolation, contour extraction and rendering.
 * The eigenvectors are generated separately by generate_modes.py.
 * No network access, external libraries or browser storage are required.
 */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const data = window.CHladniModes;
  const N = data.grid, h = 2 / N, L = 2.16;
  const map = $('map'), lineCanvas=$('map-lines');
  let wave = $('wave');
  const ctx=map.getContext('2d'), lineCtx=lineCanvas.getContext('2d');
  const EXPORT_SIZE=1200;
  // Prefer depth-tested GPU rendering; a projected Canvas renderer is
  // available when WebGL is disabled or initialization fails.
  let renderer=null, wc=null;
  try { renderer=createWebGLRenderer(wave); }
  catch(error) {
    console.warn('WebGL initialization failed; using Canvas rendering.',error);
    const replacement=wave.cloneNode(false);wave.replaceWith(replacement);wave=replacement;
  }
  if(!renderer)wc=wave.getContext('2d');
  // The animated raster is deliberately smaller than the sharp,
  // stationary contour layer. Sample the mode once and recolor using
  // packed RGBA lookup tables rather than rebuilding the contours.
  const image=ctx.createImageData(map.width,map.height);
  const LEVELS=4096, MID=LEVELS/2;
  const indices=new Uint16Array(map.width*map.height);
  const paletteBytes=new Uint8ClampedArray((LEVELS+1)*4);
  const paletteRGBA=new Uint32Array(paletteBytes.buffer);
  const phaseRGBA=new Uint32Array(LEVELS+1);
  const surfaceColors=new Array(LEVELS+1);
  const paletteStops={
    spectrum:[[0,[36,85,173]],[.25,[38,154,220]],[.36875,[40,205,222]],[.5,[61,181,91]],[.63125,[250,225,50]],[.76,[243,151,40]],[1,[197,48,48]]],
    diverging:[[0,[36,85,173]],[.5,[250,250,250]],[1,[197,48,48]]]
  };
  let colors=paletteStops.spectrum;
  const phaseFactor = () => Math.cos(settings.phase*Math.PI/180);
  const colorFactor = () => +$('amp').value === 0 ? 0 : phaseFactor();
  const settings = {phase:0, playing:false, frame:0, last:null};
  let geometry, solution, field, surface = [], contours = [];
  let contourPath=null;
  const INITIAL_VIEW={azimuth:Math.PI/4,elevation:Math.PI/5};
  const view={...INITIAL_VIEW};
  let drag=null,viewDirty=false;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

  // 1. Exact display boundaries. The numerical operator uses rasterized cells.
  function makeGeometry(key) {
    let p = null;
    if (key === 'square') p = [[-.9,-.9],[.9,-.9],[.9,.9],[-.9,.9]];
    else if (key === 'L') p = [[-.9,-.9],[0,-.9],[0,0],[.9,0],[.9,.9],[-.9,.9]];
    else if (key !== 'circle' && key !== 'annulus') {
      p = Array.from({length:+key},(_,i) => {
        const a = -Math.PI/2 + 2*Math.PI*i/(+key);
        return [.96*Math.cos(a),.96*Math.sin(a)];
      });
    }
    function inside(x,y) {
      if (!p) {
        const r=x*x+y*y;
        return r<=.94**2 && (key!=='annulus'||r>=.36**2);
      }
      let yes=false;
      for(let i=0,j=p.length-1;i<p.length;j=i++) {
        const a=p[i],b=p[j];
        if((a[1]>y)!==(b[1]>y) && x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) yes=!yes;
      }
      return yes;
    }
    const loops=p?[p]:(key==='annulus'?[.94,.36]:[.94]).map(r=>
      Array.from({length:360},(_,i)=>[r*Math.cos(i*Math.PI/180),r*Math.sin(i*Math.PI/180)]));
    return {inside,loops,key};
  }

  // 2. Bilinear interpolation of cell-center eigenvector values.
  // Missing neighbors at the boundary are omitted and weights renormalized.
  function sample(x,y) {
    const a=(x+1)/h-.5,b=(y+1)/h-.5,i=Math.floor(a),j=Math.floor(b);
    let sum=0,total=0;
    for(let dy=0;dy<2;dy++) for(let dx=0;dx<2;dx++) {
      const X=i+dx,Y=j+dy;
      if(X<0||Y<0||X>=N||Y>=N)continue;
      const id=solution.ids[Y*N+X]; if(id<0)continue;
      const w=(dx?a-i:1-a+i)*(dy?b-j:1-b+j);
      sum+=w*field[id];total+=w;
    }
    if(total>1e-9)return sum/total;
    // Nearest available value outside the interpolation stencil (edge display only).
    let best=Infinity,value=0;
    for(let Y=Math.max(0,j-2);Y<=Math.min(N-1,j+3);Y++)for(let X=Math.max(0,i-2);X<=Math.min(N-1,i+3);X++) {
      const id=solution.ids[Y*N+X],d=(X-a)**2+(Y-b)**2;
      if(id>=0&&d<best){best=d;value=field[id];}
    }
    return value;
  }
  // Piecewise-linear continuous color palette, with the same mapping
  // in both the top view and the three-dimensional surface.
  function rgb(v) {
    const t=(Math.max(-1,Math.min(1,v))+1)/2;
    let k=1;
    while(k<colors.length-1 && t>colors[k][0])k++;
    const [a,c]=colors[k-1],[b,d]=colors[k],u=(t-a)/(b-a);
    return c.map((x,i)=>Math.round(x+(d[i]-x)*u));
  }
  const color=v=>'rgb('+rgb(v).join(',')+')';
  function updatePalette(){
    colors=paletteStops[$('palette').value];
    for(let i=0;i<=LEVELS;i++){
      const [r,g,b]=rgb(2*i/LEVELS-1);
      paletteBytes.set([r,g,b,255],4*i);
      surfaceColors[i]='rgb('+r+','+g+','+b+')';
    }
    $('gradient').style.background='linear-gradient(90deg,'+colors.map(([t,c])=>'rgb('+c.join(',')+') '+(100*t)+'%').join(',')+')';
    if(renderer)renderer.setPalette(rgb);
    $('legend-text').textContent=$('palette').value==='spectrum'
      ?'Blue: negative extreme · Green: zero displacement · Red: positive extreme · Black: nodal lines'
      :'Blue: negative displacement · White: zero displacement · Red: positive displacement · Black: nodal lines';
  }
  const xy=(x,y)=>[(x/L+.5)*lineCanvas.width,(y/L+.5)*lineCanvas.height];
  function appendBoundary(context) {
    for(const loop of geometry.loops){
      loop.forEach(([x,y],i)=>{const p=xy(x,y);i?context.lineTo(...p):context.moveTo(...p);});
      context.closePath();
    }
  }
  function boundary(context){context.beginPath();appendBoundary(context);}
  function valueIndex(x,y){
    return Math.round((Math.max(-1,Math.min(1,sample(x,y)))+1)*MID);
  }
  function makeBackground(){
    const w=map.width,H=map.height;
    // The high-resolution overlay masks the exact outline, so sampling
    // just outside the boundary avoids a pale halo from raster smoothing.
    for(let j=0;j<H;j++)for(let i=0;i<w;i++)
      indices[j*w+i]=valueIndex(((i+.5)/w-.5)*L,((j+.5)/H-.5)*L);
  }
  function preparePhaseColors(factor){
    for(let i=0;i<=LEVELS;i++)
      phaseRGBA[i]=paletteRGBA[Math.round(MID+(i-MID)*factor)];
  }
  function recolorBackground(factor){
    preparePhaseColors(factor);
    const dst=new Uint32Array(image.data.buffer);
    for(let i=0;i<indices.length;i++)dst[i]=phaseRGBA[indices[i]];
    ctx.putImageData(image,0,0);
  }


  // 3. Marching squares. Interpolate the crossings of the zero contour on
  // each edge. Use the asymptotic decider for ambiguous saddle cells.
  function extractContours() {
    const R=640,d=L/R,V=new Float64Array((R+1)**2);
    for(let j=0;j<=R;j++)for(let i=0;i<=R;i++)V[j*(R+1)+i]=sample(-L/2+i*d,-L/2+j*d);
    contours=[];
    for(let j=0;j<R;j++)for(let i=0;i<R;i++) {
      const x=-L/2+i*d,y=-L/2+j*d;
      if(!geometry.inside(x,y)&&!geometry.inside(x+d,y)&&!geometry.inside(x+d,y+d)&&!geometry.inside(x,y+d)&&!geometry.inside(x+d/2,y+d/2))continue;
      const k=j*(R+1)+i,p=[[x,y],[x+d,y],[x+d,y+d],[x,y+d]],v=[V[k],V[k+1],V[k+R+2],V[k+R+1]],a=[];
      for(let e=0;e<4;e++) {
        const f=(e+1)%4;
        if((v[e]>=0)!==(v[f]>=0)) {
          const t=v[e]/(v[e]-v[f]);
          a.push([p[e][0]+t*(p[f][0]-p[e][0]),p[e][1]+t*(p[f][1]-p[e][1])]);
        }
      }
      if(a.length===2)contours.push([a[0],a[1]]);
      else if(a.length===4) {
        const D=v[0]*v[2]-v[1]*v[3];
        if(Math.abs(D)<1e-15) {
          const b=v[1]-v[0],c=v[3]-v[0],f=v[0]-v[1]+v[2]-v[3],u=f?-c/f:.5,w=f?-b/f:.5;
          const P=[x+d*Math.max(0,Math.min(1,u)),y+d*Math.max(0,Math.min(1,w))];
          for(const pt of a)contours.push([pt,P]);
        }else if(D>0)contours.push([a[0],a[1]],[a[2],a[3]]);
        else contours.push([a[3],a[0]],[a[1],a[2]]);
      }
    }
  }
  // Connect marching-squares segments to continuous polylines. Shared
  // crossings have the same coordinates up to floating-point roundoff.
  function connectContours(){
    const nodes=new Map(), edges=[];
    function node(p){
      const key=p.map(v=>Math.round(v*1e10)).join(':');
      if(!nodes.has(key))nodes.set(key,{p,edges:[]});
      return nodes.get(key);
    }
    for(const [a,b] of contours){
      const u=node(a),v=node(b);
      if(u===v)continue;
      const e={u,v,used:false};u.edges.push(e);v.edges.push(e);edges.push(e);
    }
    const paths=[];
    function trace(start,first){
      let current=start,e=first;const points=[current.p];
      while(e&&!e.used){
        e.used=true;current=e.u===current?e.v:e.u;points.push(current.p);
        if(current===start||current.edges.length!==2)break;
        e=current.edges.find(x=>!x.used);
      }
      paths.push(points);
    }
    for(const n of nodes.values())if(n.edges.length!==2)
      for(const e of n.edges)if(!e.used)trace(n,e);
    for(const e of edges)if(!e.used)trace(e.u,e);
    contours=paths;
    // Cache the canvas-space stroke, so animation only recolors the field.
    contourPath=typeof Path2D!=='undefined'?new Path2D():null;
    if(contourPath)for(const points of paths){
      contourPath.moveTo(...xy(...points[0]));
      for(let i=1;i<points.length;i++)contourPath.lineTo(...xy(...points[i]));
      if(points.length>2&&points[0]===points[points.length-1])contourPath.closePath();
    }
  }

  // Draw the fine contours only when the mode, shape, line thickness,
  // or sand-display option changes. The transparent interior leaves
  // the moving color canvas beneath it visible.
  function refreshOverlay(){
    const sand=$('sand').checked,w=lineCanvas.width,H=lineCanvas.height;
    lineCtx.clearRect(0,0,w,H);
    lineCtx.beginPath();lineCtx.rect(0,0,w,H);appendBoundary(lineCtx);
    lineCtx.fillStyle='#f3f4f6';lineCtx.fill('evenodd');
    lineCtx.save();boundary(lineCtx);lineCtx.clip('evenodd');
    if(sand){lineCtx.fillStyle='#292d34';lineCtx.fillRect(0,0,w,H);}
    lineCtx.strokeStyle=sand?'#e5d5a9':'#101216';
    lineCtx.lineWidth=2*(+$('width').value)*w/640;
    lineCtx.lineCap='butt';lineCtx.lineJoin='round';
    if(contourPath)lineCtx.stroke(contourPath);
    else {
      lineCtx.beginPath();
      for(const points of contours){
        lineCtx.moveTo(...xy(...points[0]));for(let i=1;i<points.length;i++)lineCtx.lineTo(...xy(...points[i]));
      }
      lineCtx.stroke();
    }
    lineCtx.restore();boundary(lineCtx);lineCtx.strokeStyle=sand?'#555d69':'#404650';lineCtx.lineWidth=2.2;lineCtx.stroke();
  }
  function drawMap(){
    const sand=$('sand').checked,animateColors=$('animate-colors').checked;
    const title=sand?'Chladni sand pattern':animateColors?'Displacement and nodal lines':'Eigenfunction and nodal lines';
    if($('left-title').textContent!==title)$('left-title').textContent=title;
    if(!sand)recolorBackground(animateColors?colorFactor():1);
  }


  // 4. Mesh approximation of the graph z = amplitude * phi * cos(phase).
  // Small boundary cells are clipped by finding edge/outline crossings.
  function cross(a,b) {
    let A=a.slice(),B=b.slice();const s=geometry.inside(...A);
    for(let i=0;i<14;i++){
      const M=[(A[0]+B[0])/2,(A[1]+B[1])/2];
      if(geometry.inside(...M)===s)A=M;else B=M;
    }
    return [(A[0]+B[0])/2,(A[1]+B[1])/2];
  }
  function prepareSurface() {
    surface=[];const R=renderer?72:48,d=2/R;
    for(let j=0;j<R;j++)for(let i=0;i<R;i++){
      const x=-1+i*d,y=-1+j*d,P=[[x,y],[x+d,y],[x+d,y+d],[x,y+d]],A=[];
      for(let k=0;k<4;k++){
        const a=P[k],b=P[(k+1)%4],ia=geometry.inside(...a),ib=geometry.inside(...b);
        if(ia)A.push(a);if(ia!==ib)A.push(cross(a,b));
      }
      if(A.length>=3){
        const points=A.map(([x,y])=>[x,y,sample(x,y)]);
        surface.push({points,value:points.reduce((s,p)=>s+p[2],0)/points.length});
      }
    }
    if(renderer)renderer.upload(surface,geometry.loops);
  }

  // Orbit camera: azimuth rotates about the vertical axis, elevation tilts
  // the observer above the plate. Projection is orthographic.
  // The fixed scale fits every domain even at the maximum amplitude.
  function camera(){
    return {ca:Math.cos(view.azimuth),sa:Math.sin(view.azimuth),
      ce:Math.cos(view.elevation),se:Math.sin(view.elevation)};
  }
  const VIEW_SCALE=.62, HEIGHT_SCALE=.515;
  function drawWave(){
    const factor=phaseFactor(),amp=+$('amp').value,mesh=$('mesh').checked,shade=colorFactor();
    if(renderer){renderer.draw(camera(),factor*amp,shade,mesh);return;}
    // Canvas fallback: depth-sort the small surface facets for the current
    // camera and phase. The WebGL path uses a true per-pixel depth buffer.
    const {ca,sa,ce,se}=camera();
    const project=(x,y,z)=>{
      const horizontal=ca*x-sa*y,depth=sa*x+ca*y,H=HEIGHT_SCALE*z;
      return [wave.width*(.5+.5*VIEW_SCALE*horizontal),
        wave.height*(.5+.5*VIEW_SCALE*(se*depth-ce*H)),
        ce*depth+se*H];
    };
    function path(points){
      wc.beginPath();points.forEach((p,i)=>i?wc.lineTo(p[0],p[1]):wc.moveTo(p[0],p[1]));wc.closePath();
    }
    wc.fillStyle='#f3f4f6';wc.fillRect(0,0,wave.width,wave.height);
    wc.strokeStyle='#9ca3af';wc.lineWidth=2;wc.setLineDash([7,7]);
    for(const loop of geometry.loops){path(loop.map(([x,y])=>project(x,y,0)));wc.stroke();}
    wc.setLineDash([]);
    const cells=surface.map(cell=>{
      const points=cell.points.map(([x,y,z])=>project(x,y,z*factor*amp));
      return {points,value:cell.value,depth:points.reduce((s,p)=>s+p[2],0)/points.length};
    }).sort((a,b)=>a.depth-b.depth);
    for(const cell of cells){
      path(cell.points);wc.fillStyle=surfaceColors[Math.round(MID+MID*Math.max(-1,Math.min(1,cell.value*shade)))];wc.fill();
      wc.strokeStyle=mesh?'rgba(35,43,56,.19)':wc.fillStyle;wc.lineWidth=mesh?.95:1;wc.stroke();
    }
  }

  // GPU renderer: static geometry buffers, a 1-D palette texture, and
  // phase/camera uniforms. Depth testing handles occlusion at any angle.
  function createWebGLRenderer(canvas){
    const gl=canvas.getContext('webgl',{antialias:true,alpha:false,depth:true,preserveDrawingBuffer:false});
    if(!gl||typeof gl.createShader!=='function')return null;
    const vert=`
      attribute vec3 aPoint;
      uniform vec4 uCamera;
      uniform float uHeight,uShade,uBias;
      varying float vValue;
      void main(){
        float x=aPoint.x,y=aPoint.y,z=aPoint.z*uHeight*0.515;
        float h=uCamera.x*x-uCamera.y*y;
        float d=uCamera.y*x+uCamera.x*y;
        float v=-uCamera.w*d+uCamera.z*z;
        float depth=uCamera.z*d+uCamera.w*z;
        gl_Position=vec4(0.62*h,0.62*v,-0.4*depth+uBias,1.0);
        vValue=aPoint.z*uShade;
      }`;
    const frag=`
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform sampler2D uPalette;
      uniform vec4 uLine;
      uniform int uSolid;
      varying float vValue;
      void main(){
        float t=(clamp(vValue,-1.0,1.0)+1.0)*0.5;
        float texCoord=(t*1023.0+0.5)/1024.0;
        gl_FragColor=uSolid==1?uLine:texture2D(uPalette,vec2(texCoord,0.5));
      }`;
    function compile(type,source){
      const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    const program=gl.createProgram(),vs=compile(gl.VERTEX_SHADER,vert),fs=compile(gl.FRAGMENT_SHADER,frag);
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.deleteShader(vs);gl.deleteShader(fs);gl.useProgram(program);
    const loc=gl.getAttribLocation(program,'aPoint');
    const uniforms=Object.fromEntries(['uCamera','uHeight','uShade','uBias','uPalette','uLine','uSolid'].map(k=>[k,gl.getUniformLocation(program,k)]));
    const triangles=gl.createBuffer(),lines=gl.createBuffer(),rest=gl.createBuffer();
    let nTri=0,nLine=0,nRest=0;
    const texture=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.uniform1i(uniforms.uPalette,0);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(243/255,244/255,246/255,1);
    function put(buffer,values){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);return values.length/3;}
    function upload(cells,loops){
      const t=[],l=[],r=[],seen=new Set();
      for(const cell of cells){
        const pts=cell.points;
        for(let i=1;i+1<pts.length;i++)t.push(...pts[0],...pts[i],...pts[i+1]);
        for(let i=0;i<pts.length;i++){
          const a=pts[i],b=pts[(i+1)%pts.length],ka=a.slice(0,2).map(x=>x.toFixed(8)).join(','),kb=b.slice(0,2).map(x=>x.toFixed(8)).join(',');
          const key=ka<kb?ka+';'+kb:kb+';'+ka;
          if(!seen.has(key)){seen.add(key);l.push(...a,...b);}
        }
      }
      // Dash pattern parameterized by cumulative boundary length, not by
      // individual edges, so it works on both curved and polygonal plates.
      for(const loop of loops){
        let offset=0;
        for(let i=0;i<loop.length;i++){
          const a=loop[i],b=loop[(i+1)%loop.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
          if(!len)continue;
          const period=.052,on=.027;
          let s=0;
          while(s<len-1e-10){
            const phase=(offset+s)%period,step=Math.min(len-s,phase<on?on-phase:period-phase);
            if(step<1e-10){s+=1e-9;continue;}
            if(phase<on)for(const q of [s,s+step])r.push(a[0]+(b[0]-a[0])*q/len,a[1]+(b[1]-a[1])*q/len,0);
            s+=step;
          }
          offset+=len;
        }
      }
      nTri=put(triangles,t);nLine=put(lines,l);nRest=put(rest,r);
    }
    function setPalette(rgb){
      const pixels=new Uint8Array(1024*4);
      for(let i=0;i<1024;i++)pixels.set([...rgb(2*i/1023-1),255],4*i);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1024,1,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    }
    function drawBuffer(buffer,mode,count){
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0);gl.drawArrays(mode,0,count);
    }
    function draw(c,height,shade,mesh){
      gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program);gl.uniform4f(uniforms.uCamera,c.ca,c.sa,c.ce,c.se);
      gl.uniform1f(uniforms.uHeight,height);gl.uniform1f(uniforms.uShade,shade);gl.uniform1f(uniforms.uBias,0);
      gl.uniform1i(uniforms.uSolid,0);gl.depthMask(true);
      drawBuffer(triangles,gl.TRIANGLES,nTri);
      gl.depthMask(false);gl.uniform1i(uniforms.uSolid,1);
      if(mesh){
        gl.uniform1f(uniforms.uBias,-.00045);gl.uniform4f(uniforms.uLine,.12,.16,.22,.19);
        drawBuffer(lines,gl.LINES,nLine);
      }
      gl.uniform1f(uniforms.uBias,-.0003);gl.uniform1f(uniforms.uHeight,0);
      gl.uniform4f(uniforms.uLine,.48,.52,.58,.78);drawBuffer(rest,gl.LINES,nRest);
      gl.depthMask(true);
    }
    return {upload,setPalette,draw};
  }

  // Mouse, touch and keyboard control. Rotating the camera never changes
  // the vibration phase, selected mode, or left-hand nodal contour.
  function resetView(redraw=true){
    Object.assign(view,INITIAL_VIEW);
    if(redraw)requestWave();
  }
  function orbit(dx,dy){
    view.azimuth=(view.azimuth+dx*.009)%(2*Math.PI);
    view.elevation=clamp(view.elevation+dy*.009,Math.PI/18,Math.PI/2-.015);
    requestWave();
  }
  wave.addEventListener('pointerdown',e=>{
    if(drag||!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};wave.setPointerCapture(e.pointerId);
    wave.classList.add('dragging');wave.focus({preventScroll:true});e.preventDefault();
  });
  wave.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
    orbit(dx,dy);
  });
  function finishDrag(e){
    if(!drag||e.pointerId!==drag.id)return;
    drag=null;wave.classList.remove('dragging');
    if(wave.hasPointerCapture(e.pointerId))wave.releasePointerCapture(e.pointerId);
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])wave.addEventListener(event,finishDrag);
  wave.addEventListener('dblclick',()=>resetView());
  wave.addEventListener('keydown',e=>{
    const moves={ArrowLeft:[-18,0],ArrowRight:[18,0],ArrowUp:[0,18],ArrowDown:[0,-18]};
    if(e.key==='Home'){e.preventDefault();resetView();}
    else if(moves[e.key]){e.preventDefault();orbit(...moves[e.key]);}
  });
  $('reset-view').addEventListener('click',()=>resetView());

  // 5. UI state. Both panels share one phase; the nodal contours stay fixed.
  function updateMode() {
    const i=+$('mode').value-1,m=solution.modes[i];field=m.u;
    $('mode-value').textContent=(i+1)+' / '+solution.modes.length;
    $('eigenvalue').textContent=m.lambda.toFixed(3);
    $('frequency').textContent=(m.lambda/solution.modes[0].lambda).toFixed(2)+'×';
    makeBackground();extractContours();connectContours();refreshOverlay();prepareSurface();drawMap();drawWave();
    $('status').textContent='49 × 49 numerical Neumann grid · 640 × 640 contour grid · 10 nonconstant modes · approximate nodal sets';
  }
  // One animation-frame callback handles both vibration and coalesced
  // orbit updates. Never skip alternate display frames with a timer test.
  // On a slow device cap phase advance rather than jumping visibly.
  function scheduleFrame(){
    if(!settings.frame)settings.frame=requestAnimationFrame(tick);
  }
  function requestWave(){viewDirty=true;scheduleFrame();}
  function stop(){
    settings.playing=false;settings.last=null;
    if(!viewDirty&&settings.frame){cancelAnimationFrame(settings.frame);settings.frame=0;}
    $('play').textContent='▶ Animate';
  }
  function setPhase(p){
    settings.phase=p;
    const shown=Math.round(p);
    if(+$('phase').value!==shown)$('phase').value=shown;
    const label=shown+'°';
    if($('phase-value').textContent!==label)$('phase-value').textContent=label;
    if($('animate-colors').checked&&!$('sand').checked)drawMap();
    drawWave();viewDirty=false;
  }
  function tick(t){
    settings.frame=0;
    if(settings.playing){
      const dt=settings.last===null?0:Math.max(0,t-settings.last);
      settings.last=t;
      const speed=+$('speed').value;
      if(speed>0&&dt>0){
        // At speed 1 the normal period is four seconds. A delayed frame
        // advances by at most 3.6 degrees, preventing an abrupt jump.
        setPhase((settings.phase+Math.min(40,dt)*.09*speed)%360);
      }else if(viewDirty){drawWave();viewDirty=false;}
    }else if(viewDirty){drawWave();viewDirty=false;}
    if(settings.playing)scheduleFrame();
  }

  function load() {
    stop();const key=$('shape').value;geometry=makeGeometry(key);solution=data.shapes[key];
    $('mode').max=solution.modes.length;$('mode').value=Math.min(+$('mode').value,solution.modes.length);
    settings.phase=0;$('phase').value=0;$('phase-value').textContent='0°';updateMode();
  }
  function reset() {
    stop();$('shape').value='square';$('mode').value=5;$('amp').value=1;$('speed').value=1;$('width').value=.9;
    $('amp-value').textContent='1.00';$('speed-value').textContent='1.00×';$('width-value').textContent='0.9';
    resetView(false);$('palette').value='spectrum';updatePalette();$('sand').checked=false;$('animate-colors').checked=true;$('mesh').checked=true;load();
  }
  function exportPNG(canvas,kind){
    const name='chladni-'+geometry.key+'-mode-'+$('mode').value+'-'+kind+'.png';
    canvas.toBlob(blob=>{
      if(!blob)return;
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    },'image/png');
  }
  function exportMap(){
    const sand=$('sand').checked,animate=$('animate-colors').checked;
    const out=document.createElement('canvas');out.width=out.height=EXPORT_SIZE;
    const c=out.getContext('2d');
    if(!sand){
      // Resample the field at full export resolution on demand.
      const im=c.createImageData(EXPORT_SIZE,EXPORT_SIZE),dst=new Uint32Array(im.data.buffer);
      preparePhaseColors(animate?colorFactor():1);
      for(let j=0;j<EXPORT_SIZE;j++)for(let i=0;i<EXPORT_SIZE;i++)
        dst[j*EXPORT_SIZE+i]=phaseRGBA[valueIndex(((i+.5)/EXPORT_SIZE-.5)*L,((j+.5)/EXPORT_SIZE-.5)*L)];
      c.putImageData(im,0,0);
    }
    c.drawImage(lineCanvas,0,0,EXPORT_SIZE,EXPORT_SIZE);
    exportPNG(out,sand?'sand':animate?'displacement':'eigenfunction');
    settings.last=null;
  }
  function exportWave(){
    // Render the current camera and phase at full export resolution,
    // snapshot it immediately, then restore the lightweight display.
    const out=document.createElement('canvas');out.width=out.height=EXPORT_SIZE;
    const w=wave.width,H=wave.height;
    try {
      wave.width=wave.height=EXPORT_SIZE;drawWave();
      out.getContext('2d').drawImage(wave,0,0);
    } finally {
      wave.width=w;wave.height=H;drawWave();settings.last=null;
    }
    exportPNG(out,'wave');
  }
  $('palette').addEventListener('change',()=>{updatePalette();drawMap();drawWave();});
  $('shape').addEventListener('change',load);
  $('mode').addEventListener('input',updateMode);
  $('sand').addEventListener('change',()=>{refreshOverlay();drawMap();});$('animate-colors').addEventListener('change',drawMap);$('mesh').addEventListener('change',drawWave);
  $('width').addEventListener('input',()=>{$('width-value').textContent=(+$('width').value).toFixed(1);refreshOverlay();});
  $('amp').addEventListener('input',()=>{$('amp-value').textContent=(+$('amp').value).toFixed(2);if($('animate-colors').checked&&!$('sand').checked)drawMap();drawWave();});
  $('speed').addEventListener('input',()=>{$('speed-value').textContent=(+$('speed').value).toFixed(2)+'×';});
  $('phase').addEventListener('input',()=>{stop();setPhase(+$('phase').value);});
  $('play').addEventListener('click',()=>{
    if(settings.playing){stop();return;}settings.playing=true;settings.last=null;$('play').textContent='Ⅱ Pause';scheduleFrame();
  });
  $('reset').addEventListener('click',reset);
  $('export-map').addEventListener('click',exportMap);
  $('export-wave').addEventListener('click',exportWave);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  updatePalette();
  load();
})();

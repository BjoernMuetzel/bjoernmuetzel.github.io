import { clamp, cameraBasis, toLatLon, unproject, wrapLongitude, configurationName } from './geometry.js';
import { WaveModel, ProfileBuilder, DEFAULTS } from './model.js';
import { WebGLRenderer, CanvasRenderer, drawDrops, SPHERE_FRACTION } from './renderer.js';

/** UI controller. The model and renderers can be reused without this file. */
export function startApp(doc=document){
  const $=id=>doc.getElementById(id), on=(id,event,fn)=>$(id).addEventListener(event,fn);
  const model=new WaveModel(), profiles=new ProfileBuilder();
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer,selected=0,yaw=18,pitch=14,paused=reduce,dirty=true,quality='auto',resolution=0,autoSize=600;
  let fps=0,lastDraw=0,lastStats=0,frames=0,windowStart=performance.now(),slowWindows=0,fastWindows=0;
  const gpu=$('gpu'),cpu=$('cpu'),overlay=$('drops');
  function fallback(reason){
    if(renderer instanceof CanvasRenderer)return;
    gpu.hidden=true;cpu.hidden=false;renderer=new CanvasRenderer(cpu);autoSize=300;resolution=0;dirty=true;
    $('performance').textContent='WebGL 2 unavailable or lost. Using a lower-resolution Canvas fallback. '+reason;
    resize();
  }
  try{renderer=new WebGLRenderer(gpu);}catch(error){console.warn('WebGL fallback:',error);fallback('');}
  gpu.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('Graphics context lost.');});
  function resize(){
    const sizes={low:320,medium:480,high:720,ultra:960};
    const chosen=quality==='auto'?autoSize:sizes[quality];
    const size=renderer instanceof CanvasRenderer?Math.min(480,chosen):chosen;
    if(size===resolution)return;
    resolution=size;
    // Quality denotes the long edge. Preserve the same aspect ratio in both layers.
    renderer.canvas.width=size;
    renderer.canvas.height=Math.round(size*550/760);
    // Keep ball edges crisp even if the surface resolution is reduced.
    const os=Math.max(760,size);
    overlay.width=os;overlay.height=Math.round(os*550/760);dirty=true;
  }
  function sync(rebuild=false){
    const s=model.sources[selected];
    if(rebuild){$('source').replaceChildren();model.sources.forEach((_,i)=>{const o=doc.createElement('option');o.value=i;o.textContent='Drop '+(i+1);$('source').append(o);});}
    $('source').value=selected;$('count').value=model.sources.length;$('count-v').textContent=model.sources.length;
    $('config').textContent=model.sources.length+' '+(model.sources.length===1?'drop':'drops')+' · '+(model.custom?'Custom positions':configurationName(model.sources.length));
    for(const [id,v,suffix,digits] of [['lat',s.lat,'°',1],['lon',s.lon,'°',1],['height',s.height,' m',1],['speed',model.speed,' m/s',2],['damp',model.damping,'',2],['period',model.period,' s',1],['yaw',yaw,'°',0],['pitch',pitch,'°',0]]){
      $(id).value=v;$(id+'-v').textContent=v.toFixed(digits)+suffix;
    }
    const same=model.sources.every(q=>Math.abs(q.height-model.sources[0].height)<1e-8);
    $('allheight-v').textContent=same?model.sources[0].height.toFixed(1)+' m':'Mixed';if(same)$('allheight').value=model.sources[0].height;
    $('pause').textContent=paused?'Resume':'Pause';$('release').textContent=model.releaseMode==='all'?'Release all':'Release selected';
    const mode=$('mode').value;
    $('note').textContent=mode==='map'?'Orange: crests · Blue: troughs · Pale: near-zero displacement.':mode==='rings'?'Individual circular crests are shown in light blue.':'Drag to rotate; click to position the selected drop. Balls vanish at impact.';
    dirty=true;
  }
  function reset(){model.reset();selected=0;yaw=18;pitch=14;paused=reduce;$('mode').value='water';$('auto').checked=true;$('release-mode').value='all';$('quality').value=quality='auto';autoSize=renderer instanceof CanvasRenderer?300:600;resize();sync(true);}
  function camera(a,b){yaw=wrapLongitude(a);pitch=clamp(b,-89,89);sync();}
  function draw(){const basis=cameraBasis(yaw,pitch);profiles.build(model);renderer.draw(profiles,basis,$('mode').value);drawDrops(overlay,model.balls(),basis);dirty=false;}
  function stats(now){
    if(now-lastStats<400)return;lastStats=now;
    $('stats').textContent=renderer.name+' · '+resolution+' px · '+(paused?'Paused':Math.round(fps)+' fps')+' · '+model.time.toFixed(1)+' s';
  }
  on('count','input',()=>{model.setCount(Number($('count').value));selected=0;sync(true);});
  on('source','change',()=>{selected=Number($('source').value);sync();});
  on('lat','input',()=>{model.move(selected,Number($('lat').value),model.sources[selected].lon);sync();});
  on('lon','input',()=>{model.move(selected,model.sources[selected].lat,Number($('lon').value));sync();});
  on('height','input',()=>{model.setHeight(selected,Number($('height').value));sync();});
  on('allheight','input',()=>{model.setAllHeights(Number($('allheight').value));sync();});
  on('equal','click',()=>{model.setAllHeights(1);sync();});
  on('uniform','click',()=>{model.restorePositions(selected);sync();});
  on('speed','input',()=>{model.speed=Number($('speed').value);sync();});
  on('damp','input',()=>{model.damping=Number($('damp').value);sync();});
  on('period','input',()=>{model.period=Number($('period').value);model.nextRelease=model.time+model.period;sync();});
  on('release-mode','change',()=>{model.releaseMode=$('release-mode').value;model.nextRelease=model.time+model.period;sync();});
  on('auto','change',()=>{model.auto=$('auto').checked;if(model.auto)model.nextRelease=model.time;sync();});
  on('mode','change',()=>sync());on('release','click',()=>{model.release(selected);paused=false;sync();});
  on('pause','click',()=>{paused=!paused;sync();});on('clear','click',()=>{model.clear();sync();});on('reset','click',reset);
  on('yaw','input',()=>camera(Number($('yaw').value),pitch));on('pitch','input',()=>camera(yaw,Number($('pitch').value)));on('camera','click',()=>camera(18,14));
  on('quality','change',()=>{quality=$('quality').value;resize();sync();});
  let pointer=null;
  overlay.addEventListener('pointerdown',e=>{if(e.button!==0)return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,moved:false};overlay.setPointerCapture(e.pointerId);});
  overlay.addEventListener('pointermove',e=>{if(!pointer||e.pointerId!==pointer.id)return;const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;if(Math.hypot(dx,dy)>5)pointer.moved=true;if(pointer.moved)camera(pointer.yaw-dx*.55,pointer.pitch+dy*.55);});
  overlay.addEventListener('pointerup',e=>{if(!pointer||e.pointerId!==pointer.id)return;const moved=pointer.moved;pointer=null;if(moved)return;const r=overlay.getBoundingClientRect();
    // Orthographic projection uses the shorter canvas edge for both axes.
    const radius=Math.min(r.width,r.height)*SPHERE_FRACTION;
    const x=(e.clientX-r.left-r.width/2)/radius,y=(r.height/2-(e.clientY-r.top))/radius;if(x*x+y*y>1)return;const p=toLatLon(unproject(x,y,cameraBasis(yaw,pitch)));model.move(selected,p.lat,p.lon);sync();});
  overlay.addEventListener('pointercancel',()=>{pointer=null;});
  reset();draw();
  let last=performance.now();
  function frame(now){
    const dt=Math.min(.15,Math.max(0,(now-last)/1000));last=now;
    if(!paused&&!doc.hidden){model.advance(dt,selected);dirty=true;}
    const interval=renderer instanceof CanvasRenderer?1000/25:0;
    if(dirty&&now-lastDraw>=interval){draw();lastDraw=now;frames++;}
    if(now-windowStart>=1500){
      fps=frames*1000/(now-windowStart);frames=0;windowStart=now;
      if(!paused&&!doc.hidden&&quality==='auto'){
        slowWindows=fps< (renderer instanceof CanvasRenderer?17:42)?slowWindows+1:0;
        fastWindows=fps>55?fastWindows+1:0;
        if(slowWindows>=1){autoSize=Math.max(260,Math.round(autoSize*.8));slowWindows=0;resize();}
        if(fastWindows>=3&&renderer instanceof WebGLRenderer){autoSize=Math.min(720,Math.round(autoSize*1.15));fastWindows=0;resize();}
      }
    }
    stats(now);requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return {model,profiles,get renderer(){return renderer;}};
}
startApp();

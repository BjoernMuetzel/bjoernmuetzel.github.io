import { PI, TAU, clamp, distribute, fromLatLon, toLatLon, wrapLongitude } from './geometry.js';

/** All distances in meters on a unit sphere, times in seconds. No DOM or GPU dependencies. */
export const MAX_SOURCES = 20;
export const PROFILE_SIZE = 1024;
export const PACKET_WIDTH = .92;
export const WAVE_NUMBER = 32;
export const DEFAULTS = Object.freeze({ count:4, speed:.45, damping:.25, period:3.5, height:1, auto:true, releaseMode:'all' });
export const impactDelay = height => Math.sqrt(2*height/9.81);

/** The model retains a bounded history of wave packets at each source. */
export class WaveModel {
  constructor() { this.reset(); }
  reset() {
    Object.assign(this, DEFAULTS);
    this.setCount(DEFAULTS.count);
  }
  setCount(n) {
    this.time=0; this.nextRelease=this.period; this.custom=false;
    this.sources=distribute(n).map(v=>({ ...toLatLon(v), height:DEFAULTS.height, preview:true, packets:[] }));
    if(this.auto) this.release(0);
  }
  emit(index) {
    const s=this.sources[index]; if(!s) return;
    s.preview=false;
    s.packets.push({ released:this.time, height:s.height, impact:this.time+impactDelay(s.height), distance:0 });
    // At the slowest speed and fastest auto-release, fewer than 84 packets coexist.
    // This cap also bounds rapid manual clicks.
    if(s.packets.length>100) s.packets.shift();
  }
  release(selected=0) {
    if(this.releaseMode==='all') this.sources.forEach((_,i)=>this.emit(i));
    else this.emit(selected);
    this.nextRelease=this.time+this.period;
  }
  advance(dt, selected=0) {
    const old=this.time; this.time+=Math.max(0,dt);
    for(const s of this.sources) {
      for(const e of s.packets) e.distance+=this.speed*Math.max(0,this.time-Math.max(old,e.impact));
      s.packets=s.packets.filter(e=>e.distance<PI+PACKET_WIDTH);
    }
    if(this.auto && this.time>=this.nextRelease) this.release(selected);
  }
  move(index,lat,lon) {
    const s=this.sources[index]; if(!s) return;
    s.lat=clamp(lat,-90,90); s.lon=wrapLongitude(lon); s.packets=[]; s.preview=true; this.custom=true;
  }
  setHeight(index,h) {
    const s=this.sources[index]; if(!s) return;
    s.height=clamp(h,.1,3); s.preview=!s.packets.some(e=>this.time<e.impact);
  }
  setAllHeights(h) { this.sources.forEach((_,i)=>this.setHeight(i,h)); }
  restorePositions(selected=0) {
    distribute(this.sources.length).forEach((v,i)=>{
      Object.assign(this.sources[i],toLatLon(v),{packets:[],preview:true});
    });
    this.custom=false; if(this.auto) this.release(selected);
  }
  clear() {
    this.sources.forEach(s=>{s.packets=[];s.preview=false;}); this.nextRelease=this.time+this.period;
  }
  /** Returns only falling or explicitly previewed balls; impacted balls are absent. */
  balls() {
    const list=[];
    for(const s of this.sources) {
      const direction=fromLatLon(s.lat,s.lon);
      if(s.preview) list.push({direction,height:s.height});
      for(const e of s.packets) if(this.time>=e.released && this.time<e.impact) {
        const age=this.time-e.released;
        list.push({direction,height:Math.max(0,e.height-4.905*age*age)});
      }
    }
    return list;
  }
}

/**
 * Compute one radial wave profile in O(samples × packets), independent of image size.
 * Packed RGBA channels: displacement, angular derivative, crest visibility, unused.
 * Profiles are sampled in geodesic distance d ∈ [0,π].
 * The same table drives the WebGL renderer and its Canvas fallback.
 */
export class ProfileBuilder {
  constructor(size=PROFILE_SIZE) {
    this.size=size; this.data=new Float32Array(size*MAX_SOURCES*4);
    this.directions=new Float32Array(MAX_SOURCES*3); this.count=0;
    this.crestLocations=[];
    this.ds=PI/(size-1);
    this.distances=Float64Array.from({length:size},(_,j)=>j*this.ds);
    this.taper=Float64Array.from(this.distances,d=>Math.max(0,Math.min(1,d/.13,(PI-d)/.13)));
  }
  build(model) {
    this.count=0; this.crestLocations.length=0;
    const size=this.size, ds=this.ds, data=this.data;
    for(const s of model.sources) {
      const packets=s.packets.filter(e=>model.time>=e.impact && e.distance>0 && e.distance<PI+PACKET_WIDTH);
      if(!packets.length) continue;
      const row=this.count++, offset=row*size*4;
      this.directions.set(fromLatLon(s.lat,s.lon),row*3);
      data.fill(0,offset,offset+size*4);
      const crests=[];
      for(const e of packets) {
        const f=e.distance, amplitude=.027*Math.sqrt(e.height);
        const lo=Math.max(0,Math.floor((f-PACKET_WIDTH)/ds));
        const hi=Math.min(size-1,Math.ceil(f/ds));
        for(let j=lo;j<=hi;j++) {
          const d=this.distances[j],q=f-d;
          if(q<0 || q>PACKET_WIDTH) continue;
          const env=Math.sin(PI*q/PACKET_WIDTH);
          data[offset+4*j]+=amplitude*env*env*Math.sin(WAVE_NUMBER*q)*Math.exp(-model.damping*d)*this.taper[j];
        }
        for(let q=PI/(2*WAVE_NUMBER);q<PACKET_WIDTH;q+=TAU/WAVE_NUMBER) {
          const d=f-q; if(d<=0 || d>=PI) continue;
          const a=Math.sin(PI*q/PACKET_WIDTH);
          crests.push({distance:d, opacity:.22+.73*a*a});
          // Narrow Gaussian around the exact angular crest, with antialiasing in the texture.
          const j0=Math.max(0,Math.floor((d-.015)/ds)),j1=Math.min(size-1,Math.ceil((d+.015)/ds));
          for(let j=j0;j<=j1;j++) {
            const z=(this.distances[j]-d)/.005;
            const k=offset+4*j+2;
            data[k]=Math.max(data[k],(.22+.73*a*a)*Math.exp(-.5*z*z));
          }
        }
      }
      for(let j=0;j<size;j++) {
        const lo=Math.max(0,j-1),hi=Math.min(size-1,j+1);
        data[offset+4*j+1]=(data[offset+4*hi]-data[offset+4*lo])/((hi-lo)*ds);
      }
      this.crestLocations.push(crests);
    }
    return this;
  }
}

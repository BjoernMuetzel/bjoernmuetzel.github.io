/** Pure spherical geometry. Coordinates are [x,y,z]; y is north, z is longitude 0. */
export const PI = Math.PI;
export const TAU = 2 * PI;
export const DEG = PI / 180;
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
export const normalize = v => { const n = Math.hypot(...v); return v.map(x => x/n); };
export const wrapLongitude = x => ((x + 180) % 360 + 360) % 360 - 180;
export function fromLatLon(lat, lon) {
  const a = lat * DEG, b = lon * DEG;
  return [Math.cos(a)*Math.sin(b), Math.sin(a), Math.cos(a)*Math.cos(b)];
}
export function toLatLon(v) {
  return { lat: Math.asin(clamp(v[1], -1, 1))/DEG, lon: Math.atan2(v[0],v[2])/DEG };
}
/** Exact Platonic vertices where available; Fibonacci lattice otherwise. */
export function distribute(n) {
  n = clamp(Math.round(n), 1, 20);
  const p = (1+Math.sqrt(5))/2, signs = [-1,1];
  let v = [];
  if (n===1) v = [[0,0,1]];
  else if (n===2) v = [[1,0,0],[-1,0,0]];
  else if (n===3) v = Array.from({length:3}, (_,i)=>[Math.cos(TAU*i/3),0,Math.sin(TAU*i/3)]);
  else if (n===4) v = [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]];
  else if (n===6) v = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  else if (n===8 || n===20) {
    for (const a of signs) for (const b of signs) for (const c of signs) v.push([a,b,c]);
    if(n===20) for(const a of signs) for(const b of signs) v.push([0,a/p,b*p],[a/p,b*p,0],[a*p,0,b/p]);
  } else if(n===12) {
    for(const a of signs) for(const b of signs) v.push([0,a,b*p],[a,b*p,0],[a*p,0,b]);
  } else {
    const golden = PI*(3-Math.sqrt(5));
    for(let i=0;i<n;i++) {
      const y=1-2*(i+.5)/n, r=Math.sqrt(1-y*y), a=golden*i;
      v.push([r*Math.cos(a),y,r*Math.sin(a)]);
    }
  }
  return v.map(normalize);
}
export const configurationName = n => ({1:'Single point',2:'Antipodal pair',3:'Equilateral triangle',4:'Regular tetrahedron',6:'Regular octahedron',8:'Cube',12:'Regular icosahedron',20:'Regular dodecahedron'}[n] || 'Fibonacci sphere');
/** Orthonormal camera frame; vectors are right, up and toward the viewer. */
export function cameraBasis(yaw,pitch) {
  const a=yaw*DEG,b=pitch*DEG;
  return [[Math.cos(a),0,-Math.sin(a)],[-Math.sin(a)*Math.sin(b),Math.cos(b),-Math.cos(a)*Math.sin(b)],[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)]];
}
export const project = (v,basis) => basis.map(axis=>dot(v,axis));
export function unproject(x,y,basis) {
  const z=Math.sqrt(Math.max(0,1-x*x-y*y));
  return [0,1,2].map(i=>basis[0][i]*x+basis[1][i]*y+basis[2][i]*z);
}

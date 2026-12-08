'use strict';
// Radius in logical canvas units, and tolerance for positive ray intersections.
const R = 250;
const EPS = 1e-7;
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const norm = a => mul(a, 1 / Math.hypot(a.x, a.y));
const rot = (a, t) => ({ x: a.x * Math.cos(t) - a.y * Math.sin(t), y: a.x * Math.sin(t) + a.y * Math.cos(t) });
/** Construct polygon vertices around the canvas origin; f=0 starts at a side midpoint. */
function makeGeometry(sideCount, circle) {
    let n = Math.max(3, Math.min(100, Math.round(sideCount || 5)));
    let v = Array.from({ length: n }, (_, i) => ({ x: R * Math.cos(-Math.PI / 2 - Math.PI / n + 2 * Math.PI * i / n), y: R * Math.sin(-Math.PI / 2 - Math.PI / n + 2 * Math.PI * i / n) }));
    return { n, circle, v };
}
/** Map a normalized perimeter coordinate to an entry point and inward unit normal. */
function start(g, f) {
    if (g.circle) {
        let a = -Math.PI / 2 + 2 * Math.PI * f;
        let p = { x: R * Math.cos(a), y: R * Math.sin(a) };
        return { p, inward: mul(norm(p), -1) };
    }
    let s = (f * g.n + .5) % g.n;
    let i = Math.floor(s);
    let u = s - i;
    let a = g.v[i];
    let b = g.v[(i + 1) % g.n];
    let p = add(a, mul(sub(b, a), u));
    let t = norm(sub(b, a));
    return { p, inward: { x: -t.y, y: t.x }, vertex: u < 1e-9 || 1 - u < 1e-9 };
}
/** Trace up to k specular reflections; stop at a polygon vertex or grazing ray.
 * Returns the hit points, initial direction and a diagnostic string.
 */
function tracePath(g, k, position, angleDegrees) {
    let { p, inward, vertex } = start(g, position);
    let d = rot(inward, angleDegrees * Math.PI / 180);
    let pts = [p];
    let stop = '';
    if (vertex && !g.circle)
        return { pts, d, stop: 'Laser is at a vertex; move it slightly along the boundary.' };
    let initial = d;
    for (let j = 0; j < k; j++) {
        let q;
        let normal;
        if (g.circle) {
            let t = -2 * dot(p, d);
            if (t < EPS) {
                stop = 'Grazing ray.';
                break;
            }
            q = add(p, mul(d, t));
            q = mul(norm(q), R);
            normal = norm(q);
        }
        else {
            let best = Infinity;
            let edge = -1;
            let corner = false;
            for (let i = 0; i < g.n; i++) {
                let a = g.v[i];
                let e = sub(g.v[(i + 1) % g.n], a);
                let den = cross(d, e);
                if (Math.abs(den) < 1e-10)
                    continue;
                let t = cross(sub(a, p), e) / den;
                let u = cross(sub(a, p), d) / den;
                if (t > EPS && u >= -1e-9 && u <= 1 + 1e-9 && t < best) {
                    best = t;
                    edge = i;
                    corner = u < 1e-8 || u > 1 - 1e-8;
                }
            }
            if (edge < 0) {
                stop = 'No further intersection.';
                break;
            }
            q = add(p, mul(d, best));
            pts.push(q);
            if (corner) {
                stop = 'Ray reached a vertex; reflection is undefined.';
                break;
            }
            let e = norm(sub(g.v[(edge + 1) % g.n], g.v[edge]));
            normal = { x: e.y, y: -e.x };
            d = norm(sub(d, mul(normal, 2 * dot(d, normal))));
            p = q;
            continue;
        }
        pts.push(q);
        d = norm(sub(d, mul(normal, 2 * dot(d, normal))));
        p = q;
    }
    return { pts, d: initial, stop };
}

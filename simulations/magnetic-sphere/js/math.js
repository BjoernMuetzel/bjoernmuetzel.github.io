'use strict';
// Vector operations in R^3; sites lie on the unit sphere. Random site generation is separate from the physics.
// All positions and velocities are expressed in normalized sphere units.
const PI = Math.PI;
const TAU = 2 * PI;
const EPS = 1e-8;
const PHI = (1 + Math.sqrt(5)) / 2;
const SQ = Math.sqrt(2);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const zero = () => [0, 0, 0];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => Math.hypot(...a);
const unit = a => mul(a, 1 / Math.max(1e-14, norm(a)));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const perp = a => unit(cross(a, Math.abs(a[1]) > .9 ? [1, 0, 0] : [0, 1, 0]));
const tangent = (a, v) => sub(v, mul(a, dot(a, v)));
const circlePoint = (u, v, t) => add(mul(u, Math.cos(t)), mul(v, Math.sin(t)));
function rand() {
    const z = 2 * Math.random() - 1;
    const t = TAU * Math.random();
    const r = Math.sqrt(1 - z * z);
    return [r * Math.cos(t), z, r * Math.sin(t)];
}
function newPoint(a) {
    let best = rand();
    let dist = -1;
    for (let k = 0; k < 100; k++) {
        const n = rand();
        const d = a.length ? Math.min(...a.map(v => norm(sub(n, v)))) : 2;
        if (d > dist) {
            best = n;
            dist = d;
        }
        if (d > .25)
            return n;
    }
    return best;
}

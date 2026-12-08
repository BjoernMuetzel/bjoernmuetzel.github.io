'use strict';
// Pure spherical geometry: returns {edges, verts}. Each edge stores two site indices and great-circle arc intervals; no DOM or physics dependencies besides math.js.
// A pair of cells shares an edge precisely where its bisecting great circle
// satisfies all the remaining nearest-site inequalities. Intersect angular
// intervals on that circle; zero-length intervals do not create dual edges.
function intersect(A, B) {
    const out = [];
    for (const a of A)
        for (const b of B) {
            const l = Math.max(a[0], b[0]);
            const r = Math.min(a[1], b[1]);
            if (r - l > EPS)
                out.push([l, r]);
        }
    return out;
}
function buildGeometry(p) {
    const edges = [];
    const verts = [];
    function vertex(q) {
        if (!verts.some(v => dot(q, v) > 1 - 1e-11))
            verts.push(q);
    }
    for (let i = 0; i < p.length; i++)
        for (let j = i + 1; j < p.length; j++) {
            const diff = sub(p[i], p[j]);
            if (norm(diff) < EPS)
                continue;
            const n = unit(diff);
            const u = perp(n);
            const v = cross(n, u);
            let intervals = [[0, TAU]];
            for (let k = 0; k < p.length && intervals.length; k++) {
                if (k === i || k === j)
                    continue;
                const d = sub(p[i], p[k]);
                const a = dot(u, d);
                const b = dot(v, d);
                if (Math.hypot(a, b) < 1e-11)
                    continue;
                const l = ((Math.atan2(b, a) - PI / 2) % TAU + TAU) % TAU;
                const r = l + PI;
                intervals = intersect(intervals, r <= TAU ? [[l, r]] : [[0, r - TAU], [l, TAU]]);
            }
            if (!intervals.length)
                continue;
            intervals.sort((a, b) => a[0] - b[0]);
            if (intervals.length > 1 && intervals[0][0] < EPS && intervals[intervals.length - 1][1] > TAU - EPS) {
                const first = intervals.shift();
                const last = intervals.pop();
                intervals.push([last[0], first[1] + TAU]);
            }
            const arcs = [];
            for (const ab of intervals) {
                const len = ab[1] - ab[0];
                if (len < 1e-6)
                    continue;
                arcs.push({ u, v, a: ab[0], b: ab[1] });
                if (len < TAU - 1e-6) {
                    vertex(circlePoint(u, v, ab[0]));
                    vertex(circlePoint(u, v, ab[1]));
                }
            }
            if (arcs.length)
                edges.push({ i, j, arcs });
        }
    return { edges, verts };
}
function great(a, b) {
    const d = clamp(dot(a, b), -1, 1);
    const theta = Math.acos(d);
    const v = sub(b, mul(a, d));
    return { u: a, v: norm(v) < EPS ? perp(a) : unit(v), a: 0, b: theta };
}

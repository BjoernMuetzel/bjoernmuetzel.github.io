'use strict';
/** Convert the position controls into a boundary point and local orthonormal frame. */
function getEntry() {
    if (shape === 'sphere') {
        const a = val('U') * D;
        const b = val('V') * D;
        const n = [Math.sin(a) * Math.cos(b), -Math.cos(a) * Math.cos(b), Math.sin(b)];
        const x = [Math.cos(a), Math.sin(a), 0];
        const y = mul(n, -1);
        const z = cross(x, y);
        entry = n;
        localAxes = [x, y, z];
        $('Outline').setAttribute('d', 'M18 25 H132 V125 H18 Z');
        $('Dot').setAttribute('cx', 75 + 57 * val('U') / 180);
        $('Dot').setAttribute('cy', 75 - 50 * val('V') / 89);
        return;
    }
    localAxes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const f = faces[0];
    const center = mul(f.n, h);
    const local = f.ids.map(j => [vertices[j][0], vertices[j][2]]);
    const m = Math.max(...local.flat().map(Math.abs));
    const dx = val('U') * m / 100;
    const dz = val('V') * m / 100;
    const delta = [dx, 0, dz];
    let factor = 1;
    for (const n of normals) {
        const d = dot(n, delta);
        if (d > 1e-10)
            factor = Math.min(factor, .98 * (h - dot(n, center)) / d);
    }
    factor = clamp(factor, 0, 1);
    entry = add(center, mul(delta, factor));
    $('Outline').setAttribute('d', 'M' + local.map(p => [75 + 57 * p[0] / m, 75 - 57 * p[1] / m].join(' ')).join(' L') + ' Z');
    $('Dot').setAttribute('cx', 75 + 57 * dx * factor / m);
    $('Dot').setAttribute('cy', 75 - 57 * dz * factor / m);
}
/** Find the next positive intersection and reflect d -> d - 2(d·n)n.
 * Keep cumulative lengths for distance-based animation; ties stop at edges/vertices.
 */
function trace() {
    getEntry();
    const a = Math.tan(val('A') * D);
    const b = Math.tan(val('B') * D);
    let dir = norm(add(add(mul(localAxes[0], a), localAxes[1]), mul(localAxes[2], b)));
    source = sub(entry, mul(dir, val('Source')));
    points = [entry];
    hits = [];
    lengths = [];
    total = [0];
    reason = '';
    let p = entry;
    for (let k = 0; k < val('Count'); k++) {
        let t = Infinity;
        let i = -1;
        let nr = null;
        let tie = false;
        if (shape === 'sphere') {
            t = -2 * dot(p, dir);
            if (t > 1e-9)
                nr = norm(add(p, mul(dir, t)));
        }
        else {
            for (let j = 0; j < normals.length; j++) {
                const d = dot(normals[j], dir);
                if (d <= 1e-10)
                    continue;
                const q = (h - dot(normals[j], p)) / d;
                if (q <= 1e-9)
                    continue;
                if (q < t - 1e-8) {
                    t = q;
                    i = j;
                    tie = false;
                }
                else if (Math.abs(q - t) < 1e-8)
                    tie = true;
            }
            if (i >= 0)
                nr = normals[i];
        }
        if (tie || !nr || !Number.isFinite(t) || t <= 1e-9) {
            reason = tie ? 'The ray reaches an edge or vertex. No unique reflection normal exists; change an angle slightly.' : 'The ray cannot continue unambiguously.';
            break;
        }
        p = shape === 'sphere' ? nr : add(p, mul(dir, t));
        points.push(p);
        hits.push(i);
        lengths.push(t);
        total.push(total.at(-1) + t);
        dir = norm(sub(dir, mul(nr, 2 * dot(dir, nr))));
    }
    finish();
}

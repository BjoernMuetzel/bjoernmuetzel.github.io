'use strict';
function basis(n) {
    const u = norm(cross(Math.abs(n[2]) < .95 ? [0, 0, 1] : [0, 1, 0], n));
    return [u, cross(n, u)];
}
/** Build the intersection of half-spaces n·x <= h, then normalize the circumradius to 1. */
function build() {
    shape = $('Shape').value;
    let n = [];
    vertices = [];
    faces = [];
    h = 1;
    if (shape === 'cube')
        n = [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
    if (shape === 'tetra')
        n = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
    if (shape === 'octa' || shape === 'icosa')
        for (const a of signs)
            for (const b of signs)
                for (const d of signs)
                    n.push([a, b, d]);
    if (shape === 'dodeca')
        for (const a of signs)
            for (const b of signs)
                n.push([0, a, b * G], [a, b * G, 0], [b * G, 0, a]);
    // The face normals of an icosahedron are the vertices of its dual dodecahedron.
    if (shape === 'icosa')
        for (const a of signs)
            for (const b of signs)
                n.push([0, a / G, b * G], [a / G, b * G, 0], [b * G, 0, a / G]);
    normals = n.map(norm);
    if (normals.length && shape !== 'cube') {
        const n0 = normals[0];
        const [u, v] = basis(n0);
        normals = normals.map(p => [dot(p, u), -dot(p, n0), dot(p, v)]);
    }
    // Enumerate triple-plane intersections and retain only vertices inside all half-spaces.
    const m = normals.length;
    for (let i = 0; i < m; i++)
        for (let j = i + 1; j < m; j++)
            for (let k = j + 1; k < m; k++) {
                const a = normals[i];
                const b = normals[j];
                const d = normals[k];
                const det = dot(a, cross(b, d));
                if (Math.abs(det) < 1e-9)
                    continue;
                const p = mul(add(add(cross(b, d), cross(d, a)), cross(a, b)), 1 / det);
                if (normals.every(q => dot(q, p) <= 1 + 1e-8) && !vertices.some(q => mag(sub(p, q)) < 1e-7))
                    vertices.push(p);
            }
    if (vertices.length) {
        h = 1 / Math.max(...vertices.map(mag));
        vertices = vertices.map(p => mul(p, h));
    }
    // Order each face cyclically in its own tangent plane.
    faces = normals.map((n, i) => {
        const [u, v] = basis(n);
        const ids = vertices.map((p, j) => j).filter(j => Math.abs(dot(n, vertices[j]) - h) < 1e-7);
        ids.sort((a, b) => Math.atan2(dot(vertices[a], v), dot(vertices[a], u)) - Math.atan2(dot(vertices[b], v), dot(vertices[b], u)));
        return { n, ids, i };
    });
    if (shape === 'sphere') {
        $('U').min = -180;
        $('U').max = 180;
        $('V').min = -89;
        $('V').max = 89;
        $('ULabel').textContent = 'Entry longitude';
        $('VLabel').textContent = 'Entry latitude';
    }
    else {
        for (const s of ['U', 'V']) {
            $(s).min = -95;
            $(s).max = 95;
        }
        $('ULabel').textContent = 'Horizontal position x';
        $('VLabel').textContent = 'Vertical position z';
    }
    $('U').value = 0;
    $('V').value = 0;
}

'use strict';
// Construct solid vertices by signed permutations and edge truncation. The caller normalizes vertices to the unit sphere. The presets table stores label, vertex figure and constructor.
function unique(a) {
    const seen = new Set();
    return a.filter(v => {
        const k = v.map(x => Math.round(x * 1e10)).join(',');
        if (seen.has(k))
            return false;
        seen.add(k);
        return true;
    });
}
function signed(a, all = true) {
    const perms = all ? [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]] : [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
    const out = [];
    for (const k of perms)
        for (const x of [-1, 1])
            for (const y of [-1, 1])
                for (const z of [-1, 1])
                    out.push([x * a[k[0]], y * a[k[1]], z * a[k[2]]]);
    return unique(out);
}
const T = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
const C = signed([1, 1, 1]);
const O = signed([1, 0, 0]);
const I = signed([0, 1, PHI], false);
const D = unique(C.concat(signed([0, 1 / PHI, PHI], false).map(a => [a[1], a[0], a[2]])));
function truncate(a, t) {
    let min = Infinity;
    for (let i = 0; i < a.length; i++)
        for (let j = i + 1; j < a.length; j++)
            min = Math.min(min, norm(sub(a[i], a[j])));
    const out = [];
    for (let i = 0; i < a.length; i++)
        for (let j = i + 1; j < a.length; j++)
            if (Math.abs(norm(sub(a[i], a[j])) - min) < 1e-7) {
                out.push(add(mul(a[i], 1 - t), mul(a[j], t)));
                out.push(add(mul(a[j], 1 - t), mul(a[i], t)));
            }
    return unique(out);
}
const presets = {
    cubocta: ['Cuboctahedron', '8 triangles · 6 squares · vertex figure 3.4.3.4', () => truncate(C, .5)],
    truncT: ['Truncated tetrahedron', '4 triangles · 4 hexagons · vertex figure 3.6.6', () => truncate(T, 1 / 3)],
    truncC: ['Truncated cube', '8 triangles · 6 octagons · vertex figure 3.8.8', () => truncate(C, 1 / (2 + SQ))],
    truncO: ['Truncated octahedron', '6 squares · 8 hexagons · vertex figure 4.6.6', () => truncate(O, 1 / 3)],
    rhombi: ['Rhombicuboctahedron', '8 triangles · 18 squares · vertex figure 3.4.4.4', () => signed([1, 1, 1 + SQ])],
    icosidodeca: ['Icosidodecahedron', '20 triangles · 12 pentagons · vertex figure 3.5.3.5', () => truncate(I, .5)],
    truncCO: ['Truncated cuboctahedron', '12 squares · 8 hexagons · 6 octagons · vertex figure 4.6.8', () => signed([1, 1 + SQ, 1 + 2 * SQ])],
    truncI: ['Truncated icosahedron', '12 pentagons · 20 hexagons · vertex figure 5.6.6', () => truncate(I, 1 / 3)],
    tetra: ['Tetrahedron', '4 triangles · vertex figure 3.3.3', () => T],
    cube: ['Cube', '6 squares · vertex figure 4.4.4', () => C],
    octa: ['Octahedron', '8 triangles · vertex figure 3.3.3.3', () => O],
    dodeca: ['Dodecahedron', '12 pentagons · vertex figure 5.5.5', () => D],
    icosa: ['Icosahedron', '20 triangles · vertex figure 3.3.3.3.3', () => I]
};

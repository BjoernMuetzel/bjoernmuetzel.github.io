// Run with `node --test tests/geometry.test.cjs` from the site root.
// Load classic browser scripts into isolated contexts; no browser or npm dependency.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
function load(dir, files) {
    const context = vm.createContext({});
    for (const file of files) {
        const filename = path.join(root, dir, file);
        vm.runInContext(fs.readFileSync(filename, 'utf8'), context, { filename });
    }
    return code => vm.runInContext(code, context);
}
const billiards = load('simulations/polygonal-billiards', ['geometry.js']);
const sphere = load('simulations/magnetic-sphere/js', ['math.js', 'polyhedra.js', 'geometry.js', 'physics.js']);

test('circular billiard: fixed chord lengths and boundary hits', () => {
    assert.ok(billiards(`(() => {
        const path = tracePath(makeGeometry(5, true), 30, .2, 23);
        const length = 2 * R * Math.cos(23 * Math.PI / 180);
        return path.pts.length === 31 && !path.stop && path.pts.every((p,i) =>
            Math.abs(Math.hypot(p.x,p.y)-R)<1e-8 &&
            (!i || Math.abs(Math.hypot(p.x-path.pts[i-1].x,p.y-path.pts[i-1].y)-length)<1e-8));
    })()`));
});
test('polygon billiard: hits lie on an edge and incidence equals reflection', () => {
    assert.ok(billiards(`(() => {
        const g = makeGeometry(5, false), result = tracePath(g, 30, .09, 23);
        if (result.pts.length !== 31 || result.stop) return false;
        return result.pts.slice(1,-1).every((p,i) => {
            const a = g.v.find((v,j) => {
                const edge = sub(g.v[(j+1)%g.n],v), q = sub(p,v);
                return Math.abs(cross(edge,q))<1e-6 && dot(edge,q)>=-1e-6 && dot(edge,q)<=dot(edge,edge)+1e-6;
            });
            if(!a) return false;
            const e = norm(sub(g.v[(g.v.indexOf(a)+1)%g.n],a)), n = {x:e.y,y:-e.x};
            const d = norm(sub(p,result.pts[i])), next = norm(sub(result.pts[i+2],p));
            return Math.hypot(...Object.values(sub(next,sub(d,mul(n,2*dot(d,n))))))<1e-8;
        });
    })()`));
});
test('polygon billiard: initial vertex is ambiguous', () => {
    assert.ok(billiards(`tracePath(makeGeometry(5,false),4,.1,23).stop.includes('vertex')`));
});
test('spherical presets: expected vertex/edge/face counts and unit sites', () => {
    const expected = { cubocta:[12,24,14], truncT:[12,18,8], truncC:[24,36,14], truncO:[24,36,14], rhombi:[24,48,26], icosidodeca:[30,60,32], truncCO:[48,72,26], truncI:[60,90,32], tetra:[4,6,4], cube:[8,12,6], octa:[6,12,8], dodeca:[20,30,12], icosa:[12,30,20] };
    for (const [name, counts] of Object.entries(expected)) {
        const actual = sphere(`JSON.stringify((() => {const p=presets[${JSON.stringify(name)}][2]().map(unit), g=buildGeometry(p);return [p.length,g.edges.length,g.verts.length,p.every(v=>Math.abs(norm(v)-1)<1e-10)];})())`);
        assert.deepEqual(JSON.parse(actual), [...counts,true], name);
    }
});
test('magnetic forces tangent to the sphere', () => {
    assert.ok(sphere(`(() => {const p=presets.cubocta[2]().map(unit);return forces(p).f.every((v,i)=>Math.abs(dot(v,p[i]))<1e-8);})()`));
});

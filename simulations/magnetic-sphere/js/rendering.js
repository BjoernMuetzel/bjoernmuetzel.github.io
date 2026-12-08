'use strict';
// Canvas visualization: camera rotation, procedural surface shading, spherical arcs and disks. Uses state and the geometry module; does not integrate motion.
const $ = id => document.getElementById(id);
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const R = 224;
const CX = W / 2;
const CY = H / 2;
function view(a, s) {
    const cy = Math.cos(s.yaw);
    const sy = Math.sin(s.yaw);
    const cp = Math.cos(s.pitch);
    const sp = Math.sin(s.pitch);
    const x = cy * a[0] + sy * a[2];
    const z = -sy * a[0] + cy * a[2];
    return [x, cp * a[1] - sp * z, sp * a[1] + cp * z];
}
function unview(a, s) {
    const cy = Math.cos(s.yaw);
    const sy = Math.sin(s.yaw);
    const cp = Math.cos(s.pitch);
    const sp = Math.sin(s.pitch);
    const y = cp * a[1] + sp * a[2];
    const z = -sp * a[1] + cp * a[2];
    return [cy * a[0] - sy * z, y, sy * a[0] + cy * z];
}
function screen(a, s) {
    const q = view(a, s);
    return [CX + R * q[0], CY - R * q[1], q[2]];
}
const radius = s => s.p.length > 36 ? .045 : s.p.length > 20 ? .056 : .072;
const transparency = () => Number($('trans').value) / 100;
const bg = document.createElement('canvas');
bg.width = W;
bg.height = H;
const bc = bg.getContext('2d');
const bgGradient = bc.createRadialGradient(CX - 70, CY - 100, 30, CX, CY, 490);
bgGradient.addColorStop(0, '#f5f6f7');
bgGradient.addColorStop(.45, '#eceef0');
bgGradient.addColorStop(1, '#d9dde0');
bc.fillStyle = bgGradient;
bc.fillRect(0, 0, W, H);
const tex = document.createElement('canvas');
const N = 280;
tex.width = tex.height = N;
const tc = tex.getContext('2d');
const im = tc.createImageData(N, N);
const pix = im.data;
const coords = [];
for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
        const x = (i + .5 - N / 2) / (N / 2);
        const y = -(j + .5 - N / 2) / (N / 2);
        const r = x * x + y * y;
        if (r < 1)
            coords.push([4 * (j * N + i), x, y, Math.sqrt(1 - r), clamp((1 - Math.sqrt(r)) * N / 2, 0, 1)]);
    }
// Procedural water/ice shading, not a fluid or optical refraction solver.
function surface(s) {
    const ice = s.mode === 'ice';
    const t = ice ? 0 : s.clock * .75;
    const cy = Math.cos(s.yaw);
    const sy = Math.sin(s.yaw);
    const sp = Math.sin(s.pitch);
    const pc = Math.cos(s.pitch);
    for (const [idx, x, y, z, alpha] of coords) {
        const wy = pc * y + sp * z;
        const vz = -sp * y + pc * z;
        const wx = cy * x - sy * vz;
        const wz = sy * x + cy * vz;
        const w1 = Math.sin(19 * wx + 12 * wy + 8 * wz + 1.5 * t);
        const w2 = Math.sin(-28 * wx + 21 * wy + 15 * wz - 1.1 * t);
        const w3 = Math.sin(47 * wy - 14 * wz + 16 * wx + .9 * t);
        const w4 = Math.sin(67 * wx + 48 * wz - 31 * wy + 2 * t);
        const w5 = Math.sin(109 * wy + 62 * wx - 41 * wz - t);
        const amp = ice ? .13 : 1;
        const nx = x + amp * (.039 * w1 + .020 * w3 + .009 * w5);
        const ny = y + amp * (.041 * w2 + .018 * w4 + .009 * w5);
        const nz = z + amp * .017 * w3;
        const l = Math.hypot(nx, ny, nz);
        const X = nx / l;
        const Y = ny / l;
        const Z = nz / l;
        const light = .5 + .5 * clamp(-.43 * X + .65 * Y + .63 * Z, -1, 1);
        const fres = Math.pow(1 - Math.max(0, Z), 3);
        const spec = Math.pow(Math.max(0, -.3 * X + .46 * Y + .835 * Z), ice ? 22 : 13);
        const sky = Math.pow(Math.max(0, -.3 * X + .48 * Y + .82 * Z), 3);
        const bands = Math.pow(.5 + .5 * Math.sin(19 * wy + 9 * wx + 3 * w1 + 1.7 * w2 + .5 * w3 - t), 12);
        const glint = spec * (ice ? 50 : 43 + 11 * w4 + 7 * w5);
        const caustic = bands * (5 + 13 * light);
        const detail = (w2 + w3 + w4) * 2;
        if (ice) {
            const frost = 4 * w3 + 2 * w5 + 2 * w4;
            const veins = 9 * Math.pow(.5 + .5 * Math.sin(25 * wx + 15 * wy + 5 * wz + 2 * w1), 18);
            pix[idx] = clamp(130 + 65 * light + 22 * sky + glint + 49 * fres + frost + veins, 0, 255);
            pix[idx + 1] = clamp(170 + 49 * light + 19 * sky + glint + 35 * fres + frost + veins, 0, 255);
            pix[idx + 2] = clamp(192 + 42 * light + 15 * sky + glint + 24 * fres + frost + veins, 0, 255);
        }
        else {
            pix[idx] = clamp(77 + 70 * light + 24 * sky + glint + caustic + detail + 70 * fres, 0, 255);
            pix[idx + 1] = clamp(124 + 65 * light + 26 * sky + glint + caustic + detail + 55 * fres, 0, 255);
            pix[idx + 2] = clamp(145 + 58 * light + 24 * sky + glint + caustic + detail + 44 * fres, 0, 255);
        }
        pix[idx + 3] = Math.round(255 * alpha);
    }
    tc.putImageData(im, 0, 0);
    s.texDirty = false;
}
function clip() {
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, TAU);
    ctx.clip();
}
function ring(n, r, h, s) {
    const u = perp(n);
    const v = cross(n, u);
    ctx.beginPath();
    for (let k = 0; k <= 40; k++) {
        const q = screen(add(mul(n, h), mul(circlePoint(u, v, k / 40 * TAU), r)), s);
        if (k === 0)
            ctx.moveTo(q[0], q[1]);
        else
            ctx.lineTo(q[0], q[1]);
    }
    ctx.closePath();
}
function arc(ar, front, s) {
    const len = ar.b - ar.a;
    const steps = Math.max(12, Math.ceil(len * 30));
    ctx.beginPath();
    let prev = null;
    let pen = false;
    for (let k = 0; k <= steps; k++) {
        const q = screen(circlePoint(ar.u, ar.v, ar.a + len * k / steps), s);
        if (prev) {
            const v1 = front ? prev[2] >= 0 : prev[2] < 0;
            const v2 = front ? q[2] >= 0 : q[2] < 0;
            if (v1 && v2) {
                if (!pen)
                    ctx.moveTo(prev[0], prev[1]);
                ctx.lineTo(q[0], q[1]);
                pen = true;
            }
            else if (v1 !== v2) {
                const t = prev[2] / (prev[2] - q[2]);
                const x = prev[0] + t * (q[0] - prev[0]);
                const y = prev[1] + t * (q[1] - prev[1]);
                if (v1) {
                    if (!pen)
                        ctx.moveTo(prev[0], prev[1]);
                    ctx.lineTo(x, y);
                    pen = false;
                }
                else {
                    ctx.moveTo(x, y);
                    ctx.lineTo(q[0], q[1]);
                    pen = true;
                }
            }
            else
                pen = false;
        }
        prev = q;
    }
    ctx.stroke();
}
function graph(front, s) {
    ctx.save();
    clip();
    const a = Number($('alpha').value) / 100;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    if ($('del').checked) {
        ctx.strokeStyle = 'rgba(20,55,121,' + a + ')';
        ctx.setLineDash([5, 5]);
        for (const e of s.geom.edges)
            arc(great(s.p[e.i], s.p[e.j]), front, s);
    }
    if ($('vor').checked) {
        ctx.strokeStyle = 'rgba(162,31,33,' + a + ')';
        ctx.setLineDash([4, 4]);
        for (const e of s.geom.edges)
            for (const ar of e.arcs)
                arc(ar, front, s);
    }
    if ($('vertices').checked) {
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(166,35,39,' + Math.min(1, a * 1.7) + ')';
        for (const v of s.geom.verts) {
            const q = screen(v, s);
            if ((q[2] >= 0) !== front)
                continue;
            ctx.beginPath();
            ctx.arc(q[0], q[1], 2.6, 0, TAU);
            ctx.fill();
        }
    }
    ctx.restore();
}
function ripple(n, i, s) {
    if (s.mode === 'ice' || transparency() >= 1)
        return;
    const z = view(n, s)[2];
    const rr = radius(s);
    if (z < .05)
        return;
    ctx.save();
    clip();
    ctx.globalAlpha = 1 - transparency();
    for (let j = 0; j < 2; j++) {
        const f = (s.clock * .28 + j / 2 + i * .13) % 1;
        const a = rr + .01 + f * .065;
        ring(n, Math.sin(a), Math.cos(a), s);
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(255,255,255,' + (.36 * (1 - f) * z) + ')';
        ctx.stroke();
    }
    ctx.restore();
}
function disk(n, i, back, s) {
    const rr = radius(s);
    const h1 = 1.003;
    const h2 = 1.022;
    const q = screen(mul(n, back ? h1 : h2), s);
    const d = rr * R;
    ctx.save();
    const lower = back ? h2 : h1;
    const upper = back ? h1 : h2;
    ring(n, rr, lower, s);
    ctx.fillStyle = '#090b0c';
    ctx.fill();
    ctx.strokeStyle = '#080a0b';
    ctx.lineWidth = 3;
    ctx.stroke();
    const u = perp(n);
    const v = cross(n, u);
    for (let k = 0; k < 36; k++) {
        const a = k / 36 * TAU;
        const b = (k + 1) / 36 * TAU;
        const pts = [screen(add(mul(n, h1), mul(circlePoint(u, v, a), rr)), s), screen(add(mul(n, h1), mul(circlePoint(u, v, b), rr)), s), screen(add(mul(n, h2), mul(circlePoint(u, v, b), rr)), s), screen(add(mul(n, h2), mul(circlePoint(u, v, a), rr)), s)];
        const side = view(circlePoint(u, v, (a + b) / 2), s)[2];
        if (side <= 0)
            continue;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let j = 1; j < 4; j++)
            ctx.lineTo(pts[j][0], pts[j][1]);
        ctx.closePath();
        const shade = Math.round(12 + 24 * side);
        ctx.fillStyle = 'rgb(' + shade + ',' + shade + ',' + (shade + 2) + ')';
        ctx.fill();
    }
    ring(n, rr, upper, s);
    const g = ctx.createLinearGradient(q[0] - d, q[1] - d, q[0] + d, q[1] + d);
    g.addColorStop(0, back ? '#2f3437' : '#4b5054');
    g.addColorStop(.28, '#25292c');
    g.addColorStop(.6, '#101214');
    g.addColorStop(1, '#020304');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#40464a';
    ctx.lineWidth = .9;
    ctx.stroke();
    if (i === s.selected) {
        ring(n, rr * 1.25, upper, s);
        ctx.strokeStyle = s.held === i ? '#cc9c38' : '#f1fcff';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
    ctx.restore();
}
function draw(s) {
    if (s.dirty) {
        s.geom = buildGeometry(s.p);
        s.dirty = false;
    }
    ctx.drawImage(bg, 0, 0);
    const tr = transparency();
    ctx.save();
    ctx.translate(CX + 12, CY + R + 10);
    ctx.scale(1, .105);
    const sh = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.12);
    sh.addColorStop(0, 'rgba(66,83,94,.18)');
    sh.addColorStop(.5, 'rgba(66,83,94,.07)');
    sh.addColorStop(1, 'rgba(66,83,94,0)');
    ctx.globalAlpha = 1 - .8 * tr;
    ctx.fillStyle = sh;
    ctx.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * 2.4);
    ctx.restore();
    const order = s.p.map((n, i) => ({ n, i, z: view(n, s)[2] })).sort((a, b) => a.z - b.z);
    // Render rear disks and graph first, then the material, then the front.
    if (tr > 0) {
        ctx.save();
        ctx.globalAlpha = .9 + .1 * tr;
        graph(false, s);
        for (const d of order)
            if (d.z < 0)
                disk(d.n, d.i, true, s);
        ctx.restore();
    }
    if (tr < 1) {
        if (s.texDirty || (s.mode === 'water' && $('waves').checked && s.frameNo % 3 === 0))
            surface(s);
        ctx.save();
        ctx.globalAlpha = 1 - tr;
        ctx.drawImage(tex, CX - R, CY - R, R * 2, R * 2);
        ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, TAU);
    ctx.strokeStyle = 'rgba(109,150,169,' + (.34 * (1 - tr) + .11 * tr) + ')';
    ctx.lineWidth = 1;
    ctx.stroke();
    for (const d of order)
        if (d.z >= 0)
            ripple(d.n, d.i, s);
    graph(true, s);
    for (const d of order)
        if (d.z >= 0)
            disk(d.n, d.i, false, s);
    s.frameNo++;
}

'use strict';
// Camera coordinate system and near-plane clipping.
function camera() {
    const a = val('Yaw') * D;
    const b = val('Pitch') * D;
    const n = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
    forward = mul(n, -1);
    right = norm(cross(forward, [0, 0, 1]));
    up = cross(right, forward);
    cam = view === 'out' ? mul(n, 4.5) : [0, 0, 0];
    focal = H * (view === 'out' ? 1.48 : .65) * val('Zoom') / 100;
}
function tc(p) {
    const q = sub(p, cam);
    return [dot(q, right), dot(q, up), dot(q, forward)];
}
function project(p) {
    return [CX + focal * p[0] / p[2], CY - focal * p[1] / p[2]];
}
function visible(p) {
    const q = tc(p);
    return q[2] > .04 ? project(q) : null;
}
function segment(a, b) {
    let p = tc(a);
    let q = tc(b);
    if (p[2] < .04 && q[2] < .04)
        return null;
    if (p[2] < .04)
        p = mix(p, q, (.04 - p[2]) / (q[2] - p[2]));
    if (q[2] < .04)
        q = mix(q, p, (.04 - q[2]) / (p[2] - q[2]));
    return [project(p), project(q)];
}
function stroke(s) {
    ctx.beginPath();
    ctx.moveTo(...s[0]);
    ctx.lineTo(...s[1]);
    ctx.stroke();
}
function polygon(f) {
    const a = f.ids.map(i => tc(vertices[i]));
    const p = [];
    for (let i = 0; i < a.length; i++) {
        const x = a[i];
        const y = a[(i + 1) % a.length];
        const b = x[2] >= .04;
        const d = y[2] >= .04;
        if (b)
            p.push(x);
        if (b !== d)
            p.push(mix(x, y, (.04 - x[2]) / (y[2] - x[2])));
    }
    return p.map(project);
}
// Wall rendering and illustrative lighting (not a full optical renderer).
function faceDraw(f, front, ambient, tr) {
    const a = polygon(f);
    if (a.length < 3)
        return;
    ctx.beginPath();
    ctx.moveTo(...a[0]);
    a.slice(1).forEach(p => ctx.lineTo(...p));
    ctx.closePath();
    const l = .5 + .5 * dot(f.n, norm([.5, -.6, .8]));
    const s = Math.round(25 + ambient * 80 + l * 35);
    const alpha = view === 'in' ? 1 : Math.min(1, (1 - tr) * (front ? .98 : .48) + ambient * .025);
    const selected = $('Highlight').checked && f.i === 0;
    ctx.fillStyle = selected && view === 'out' ? `rgba(174,133,65,${alpha * .7})` : `rgba(${s},${s + 12},${s + 24},${alpha})`;
    ctx.fill();
    ctx.strokeStyle = selected ? 'rgba(244,190,92,.85)' : `rgba(181,207,230,${view === 'in' ? .3 : front ? .38 + (1 - tr) * .3 : .19})`;
    ctx.lineWidth = selected ? 2.3 : 1.2;
    ctx.stroke();
}
const grids = [];
for (let k = 0; k < 10; k++) {
    const a = k * Math.PI / 5;
    const g = [];
    for (let i = 0; i <= 60; i++) {
        const b = -Math.PI / 2 + i * Math.PI / 60;
        g.push([Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)]);
    }
    grids.push(g);
}
for (let k = -3; k <= 3; k++) {
    const b = k * Math.PI / 8;
    const g = [];
    for (let i = 0; i <= 80; i++) {
        const a = i * 2 * Math.PI / 80;
        g.push([Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)]);
    }
    grids.push(g);
}
function sphereDraw(front, ambient, tr) {
    if (view === 'out') {
        const r = focal / Math.sqrt(4.5 * 4.5 - 1);
        const g = ctx.createRadialGradient(CX - r * .35, CY - r * .35, 0, CX, CY, r);
        g.addColorStop(0, `rgba(185,215,237,${(1 - tr) * (front ? .94 : .35) + ambient * .04})`);
        g.addColorStop(.75, `rgba(60,88,118,${(1 - tr) * (front ? .95 : .45)})`);
        g.addColorStop(1, `rgba(162,196,226,${Math.min(1, 1 - tr + ambient * .09)})`);
        ctx.beginPath();
        ctx.arc(CX, CY, r, 0, 2 * Math.PI);
        ctx.fillStyle = g;
        ctx.fill();
        if (front) {
            ctx.strokeStyle = '#7894ad';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }
    }
    ctx.strokeStyle = `rgba(181,208,230,${view === 'in' ? .12 + ambient * .15 : front ? .08 + ambient * .2 : .06 + ambient * .08})`;
    ctx.lineWidth = .8;
    ctx.beginPath();
    for (const g of grids)
        for (let i = 1; i < g.length; i++) {
            const p = mix(g[i - 1], g[i], .5);
            if (view === 'out' && (dot(p, sub(cam, p)) > 0) !== front)
                continue;
            const s = segment(g[i - 1], g[i]);
            if (s) {
                ctx.moveTo(...s[0]);
                ctx.lineTo(...s[1]);
            }
        }
    ctx.stroke();
}
// Draw multiple additive passes to simulate the laser glow.
function beam(lines, rgb, glow) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const pass of [{ w: 13 + glow * 22, a: .02 + glow * .04, c: rgb }, { w: 6 + glow * 7, a: .06 + glow * .1, c: rgb }, { w: 3.8, a: .57, c: rgb }, { w: 1.5, a: .9, c: '239,249,255' }]) {
        ctx.lineWidth = pass.w;
        for (const l of lines) {
            ctx.strokeStyle = `rgba(${pass.c},${pass.a * l.p})`;
            stroke(l.s);
        }
    }
    ctx.globalCompositeOperation = 'source-over';
}
function mark(p, r, rgb, a = 1) {
    const q = visible(p);
    if (!q)
        return;
    ctx.fillStyle = `rgba(${rgb},${.3 * a})`;
    ctx.beginPath();
    ctx.arc(...q, r * 2.2, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = `rgba(240,250,255,${.9 * a})`;
    ctx.beginPath();
    ctx.arc(...q, r, 0, 2 * Math.PI);
    ctx.fill();
}
function drawAxes() {
    if (!$('Axes').checked)
        return;
    const ox = W - 85;
    const oy = H - 75;
    ctx.font = '16px system-ui';
    const colors = ['#ef8e83', '#8fdfa2', '#82b6ff'];
    localAxes.forEach((p, i) => {
        const x = ox + 46 * dot(p, right);
        const y = oy - 46 * dot(p, up);
        ctx.strokeStyle = colors[i];
        ctx.fillStyle = colors[i];
        ctx.lineWidth = 2;
        stroke([[ox, oy], [x, y]]);
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillText('xyz'[i], x + 5, y - 5);
    });
    ctx.fillStyle = '#c8d4de';
    ctx.beginPath();
    ctx.arc(ox, oy, 2.5, 0, 2 * Math.PI);
    ctx.fill();
}
/** Paint back walls, traced segments, front walls and overlays in that order. */
function render() {
    camera();
    const ambient = val('Light') / 100;
    const tr = val('Trans') / 100;
    const glow = val('Glow') / 100;
    const ref = val('Ref') / 100;
    const rgb = $('Color').value;
    ctx.globalCompositeOperation = 'source-over';
    const bg = ctx.createRadialGradient(CX * .8, CY * .7, 0, CX, CY, W * .75);
    bg.addColorStop(0, `rgb(${Math.round(14 + ambient * 40)},${Math.round(20 + ambient * 45)},${Math.round(28 + ambient * 50)})`);
    bg.addColorStop(1, '#090d15');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const ordered = faces.slice().sort((a, b) => dot(b.n, forward) - dot(a.n, forward));
    const front = f => dot(f.n, cam) > h;
    if (shape === 'sphere')
        sphereDraw(false, ambient, tr);
    else
        for (const f of ordered)
            if (view === 'in' || !front(f))
                faceDraw(f, false, ambient, tr);
    let k = 0;
    while (k < hits.length && total[k + 1] <= travel + 1e-9)
        k++;
    const lines = [];
    for (let i = 0; i < hits.length; i++) {
        const t = clamp((travel - total[i]) / lengths[i], 0, 1);
        if (t <= 0)
            break;
        const s = segment(points[i], mix(points[i], points[i + 1], t));
        if (s)
            lines.push({ s, p: Math.pow(ref, i) });
    }
    beam(lines, rgb, glow);
    if ($('Dots').checked)
        for (let i = 1; i <= k; i++)
            mark(points[i], 2.6, rgb, Math.pow(ref, i));
    if (view === 'out') {
        if (shape === 'sphere')
            sphereDraw(true, ambient, tr);
        else
            for (const f of ordered)
                if (front(f))
                    faceDraw(f, true, ambient, tr);
    }
    if ($('Vector').checked) {
        if (view === 'out') {
            const s = segment(source, entry);
            if (s) {
                beam([{ s, p: 1 }], rgb, glow);
                const a = s[0];
                const b = s[1];
                const dx = b[0] - a[0];
                const dy = b[1] - a[1];
                const l = Math.hypot(dx, dy);
                if (l > 12) {
                    const ux = dx / l;
                    const uy = dy / l;
                    const p = [a[0] + dx * .58, a[1] + dy * .58];
                    ctx.fillStyle = `rgb(${rgb})`;
                    ctx.beginPath();
                    ctx.moveTo(...p);
                    ctx.lineTo(p[0] - 13 * ux + 6 * uy, p[1] - 13 * uy - 6 * ux);
                    ctx.lineTo(p[0] - 13 * ux - 6 * uy, p[1] - 13 * uy + 6 * ux);
                    ctx.closePath();
                    ctx.fill();
                }
            }
            mark(source, 3.4, rgb);
        }
        mark(entry, 3.4, rgb);
    }
    ctx.font = '16px system-ui';
    ctx.fillStyle = '#d9e4ef';
    ctx.fillText((view === 'out' ? 'EXTERIOR' : 'CENTER CAMERA') + '  /  ' + $('Shape').selectedOptions[0].textContent.split(' · ')[0].toUpperCase(), 22, 32);
    ctx.font = '14px system-ui';
    ctx.fillStyle = '#a8bdcf';
    ctx.fillText(playing ? 'LASER PROPAGATING' : travel >= total.at(-1) ? 'TRACE COMPLETE' : 'TRACE PAUSED', 22, H - 23);
    drawAxes();
    $('Hits').textContent = k + ' / ' + val('Count');
    $('Faces').textContent = shape === 'sphere' ? 'Smooth wall' : new Set(hits.slice(0, k)).size + ' / ' + normals.length;
    $('Dist').textContent = travel.toFixed(2) + ' R';
    $('Power').textContent = (100 * Math.pow(ref, k)).toFixed(1) + '%';
    $('status').textContent = reason;
}

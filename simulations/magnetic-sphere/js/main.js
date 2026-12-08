'use strict';
// Application controller: owns mutable state, DOM event handlers, preset selection, drag/keyboard controls, statistics and animation scheduling.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// State contract: p = unit sites, vel = tangent velocities; held = dragged site index or -1.
// dirty invalidates the geometry; texDirty invalidates the surface texture.
const state = { p: [], vel: [], preset: 'cubocta', mode: 'water', exact: true, running: false, held: -1, selected: -1, pointer: null, yaw: .34, pitch: .25, clock: 0, geom: { edges: [], verts: [] }, dirty: true, texDirty: true, frameNo: 0 };
const s = state;
const power = () => Number($('power').value);
const drag = () => Number($('drag').value);
const gamma = () => $('zero').checked ? 0 : .055 * drag();
if (reduce)
    $('waves').checked = false;
const select = $('preset');
const groupA = document.createElement('optgroup');
const groupP = document.createElement('optgroup');
groupA.label = 'Archimedean solids';
groupP.label = 'Platonic solids';
for (const [key, [name, desc, make]] of Object.entries(presets)) {
    const o = new Option(name + ' · ' + make().length, key);
    (groupA.children.length < 8 ? groupA : groupP).append(o);
}
select.append(groupA, groupP, new Option('Custom configuration', 'custom'));
function fmt(x) {
    return x < 10000 ? x.toFixed(3) : x.toExponential(2);
}
function stats() {
    const m = measurements(s.p, s.vel, power(), s.held);
    $('n').textContent = s.p.length;
    $('edges').textContent = s.geom.edges.length;
    $('v').textContent = s.geom.verts.length;
    $('angle').textContent = m.angle === null ? '—' : m.angle.toFixed(2) + '°';
    $('energy').textContent = fmt(m.energy);
    $('kinetic').textContent = s.mode === 'ice' ? fmt(m.kinetic) : '—';
    $('speed').textContent = m.rms.toFixed(3) + ' R/s';
    $('force').textContent = fmt(m.force);
    $('status').textContent = s.held >= 0 ? 'Magnet ' + (s.held + 1) + ' held' : !s.running ? (s.exact ? 'Preset · paused' : 'Paused') : m.force < .015 && m.rms < .005 ? 'Equilibrium' : s.mode === 'ice' ? 'Sliding' : 'Relaxing';
}
function options() {
    s.selected = -1;
    $('count').value = s.p.length;
    $('countVal').textContent = s.p.length;
}
function scene() {
    $('sceneLabel').textContent = s.mode.toUpperCase() + ' · ' + (select.value === 'custom' ? 'CUSTOM' : presets[s.preset][0].toUpperCase());
}
function play(v) {
    s.running = v;
    $('play').textContent = v ? 'Pause physics' : s.exact ? 'Release magnets' : 'Resume physics';
    stats();
}
function load(key) {
    if (!presets[key])
        return;
    s.preset = key;
    select.value = key;
    s.p = presets[key][2]().map(unit);
    s.vel = s.p.map(zero);
    s.held = -1;
    s.pointer = null;
    s.exact = true;
    s.dirty = true;
    options();
    $('description').textContent = presets[key][1];
    scene();
    draw(s);
    play(false);
}
function custom() {
    select.value = 'custom';
    $('description').textContent = 'Free configuration · restore the last solid to recover its vertices.';
    s.exact = false;
    scene();
}
function labels() {
    $('transVal').textContent = $('trans').value + '%';
    $('alphaVal').textContent = $('alpha').value + '%';
    $('powerVal').textContent = power().toFixed(1) + '×';
    $('dragVal').textContent = s.mode === 'ice' && $('zero').checked ? '0 · frictionless' : drag().toFixed(1) + '×';
    $('drag').disabled = s.mode === 'ice' && $('zero').checked;
}
function setMode(m) {
    if (s.mode === m)
        return;
    s.mode = m;
    s.vel = s.p.map(zero);
    s.texDirty = true;
    $('water').setAttribute('aria-pressed', String(m === 'water'));
    $('ice').setAttribute('aria-pressed', String(m === 'ice'));
    $('dragTitle').textContent = m === 'ice' ? 'Ice friction' : 'Water drag';
    $('zeroLabel').hidden = m !== 'ice';
    $('waves').disabled = m === 'ice';
    labels();
    scene();
    draw(s);
    stats();
}
// Pointer interaction: project a screen point onto the chosen hemisphere.
function moveTo(i, x, y, side) {
    const r = Math.hypot(x, y);
    if (r > .999) {
        x *= .999 / r;
        y *= .999 / r;
    }
    const q = unit(unview([x, y, side * Math.sqrt(Math.max(0, 1 - x * x - y * y))], s));
    if (s.p.some((v, j) => i !== j && norm(sub(v, q)) < radius(s) * 1.85))
        return false;
    s.p[i] = q;
    s.vel[i] = zero();
    s.exact = false;
    s.dirty = true;
    return true;
}
function xy(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
}
function hit(x, y) {
    const rr = radius(s);
    for (const front of [true, false]) {
        if (!front && transparency() < .08)
            continue;
        let best = -1;
        let d = Infinity;
        for (let i = 0; i < s.p.length; i++) {
            const z = view(s.p[i], s)[2];
            if ((z >= 0) !== front)
                continue;
            const q = screen(mul(s.p[i], front ? 1.022 : 1.003), s);
            const l = Math.hypot(x - q[0], y - q[1]);
            if (l < R * rr + 7 && l < d) {
                d = l;
                best = i;
            }
        }
        if (best >= 0)
            return best;
    }
    return -1;
}
canvas.addEventListener('pointerdown', e => {
    if (s.pointer)
        return;
    const [x, y] = xy(e);
    const i = hit(x, y);
    $('spin').checked = false;
    s.pointer = { x, y, id: e.pointerId, side: 1, ox: 0, oy: 0, t: performance.now(), v: zero() };
    if (i >= 0) {
        s.selected = s.held = i;
        s.vel[i] = zero();
        const q = screen(s.p[i], s);
        s.pointer.side = q[2] >= 0 ? 1 : -1;
        s.pointer.ox = q[0] - x;
        s.pointer.oy = q[1] - y;
    }
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    stats();
});
canvas.addEventListener('pointermove', e => {
    const ptr = s.pointer;
    if (!ptr || ptr.id !== e.pointerId)
        return;
    const [x, y] = xy(e);
    const now = performance.now();
    if (s.held >= 0) {
        const old = s.p[s.held].slice();
        if (moveTo(s.held, (x + ptr.ox - CX) / R, (CY - y - ptr.oy) / R, ptr.side)) {
            let v = mul(tangent(s.p[s.held], sub(s.p[s.held], old)), 1 / Math.max(.012, (now - ptr.t) / 1000));
            const speed = norm(v);
            if (speed > 3)
                v = mul(v, 3 / speed);
            ptr.v = add(mul(ptr.v, .35), mul(v, .65));
        }
        else
            ptr.v = zero();
    }
    else {
        s.yaw += (x - ptr.x) * .009;
        s.pitch = clamp(s.pitch + (y - ptr.y) * .009, -1.56, 1.56);
        s.texDirty = true;
    }
    ptr.x = x;
    ptr.y = y;
    ptr.t = now;
});
function release(e) {
    const ptr = s.pointer;
    if (!ptr || e.pointerId !== ptr.id)
        return;
    if (s.held >= 0)
        s.vel[s.held] = s.mode === 'ice' && s.running && e.type === 'pointerup' && performance.now() - ptr.t < 140 ? tangent(s.p[s.held], ptr.v) : zero();
    s.held = -1;
    s.pointer = null;
    canvas.style.cursor = 'grab';
    draw(s);
    stats();
}
for (const e of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(e, release);
canvas.addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        s.selected = (s.selected + 1) % s.p.length;
        draw(s);
        return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key))
        return;
    e.preventDefault();
    $('spin').checked = false;
    const dx = e.key === 'ArrowLeft' ? -.1 : e.key === 'ArrowRight' ? .1 : 0;
    const dy = e.key === 'ArrowUp' ? .1 : e.key === 'ArrowDown' ? -.1 : 0;
    if (e.shiftKey) {
        if (s.selected < 0)
            s.selected = 0;
        const q = view(s.p[s.selected], s);
        moveTo(s.selected, q[0] + dx, q[1] + dy, q[2] >= 0 ? 1 : -1);
    }
    else {
        s.yaw += dx * 3;
        s.pitch = clamp(s.pitch + dy * 3, -1.56, 1.56);
        s.texDirty = true;
    }
    draw(s);
    stats();
});
select.addEventListener('change', () => {
    const k = select.value;
    if (k === 'custom')
        custom();
    else
        load(k);
});
$('restore').addEventListener('click', () => load(s.preset));
$('play').addEventListener('click', () => play(!s.running));
$('stop').addEventListener('click', () => {
    s.vel = s.p.map(zero);
    if (s.pointer)
        s.pointer.v = zero();
    play(false);
});
$('random').addEventListener('click', () => {
    const n = s.p.length;
    s.p = [];
    for (let i = 0; i < n; i++)
        s.p.push(newPoint(s.p));
    s.vel = s.p.map(zero);
    s.held = -1;
    s.pointer = null;
    custom();
    s.dirty = true;
    options();
    draw(s);
    play(false);
});
$('count').addEventListener('input', () => {
    const n = Number($('count').value);
    while (s.p.length < n) {
        s.p.push(newPoint(s.p));
        s.vel.push(zero());
    }
    s.p = s.p.slice(0, n);
    s.vel = s.vel.slice(0, n);
    s.held = -1;
    s.pointer = null;
    custom();
    s.dirty = true;
    options();
    draw(s);
    stats();
});
$('water').addEventListener('click', () => setMode('water'));
$('ice').addEventListener('click', () => setMode('ice'));
for (const id of ['trans', 'alpha', 'power', 'drag'])
    $(id).addEventListener('input', () => {
        labels();
        draw(s);
        stats();
    });
$('zero').addEventListener('change', labels);
for (const id of ['vor', 'del', 'vertices', 'waves', 'spin'])
    $(id).addEventListener('change', () => {
        draw(s);
        stats();
    });
// Animation loop: cap elapsed time and substep overdamped water motion.
let last = performance.now();
function tick(now) {
    requestAnimationFrame(tick);
    if (now - last < 40)
        return;
    const dt = Math.min(.06, (now - last) / 1000);
    last = now;
    if (s.mode === 'water' && $('waves').checked)
        s.clock += dt;
    if (s.running) {
        if (s.mode === 'water') {
            for (let k = 0; k < 6; k++)
                waterStep(s, dt / 6, power(), drag());
        }
        else
            iceStep(s, dt, power(), gamma());
    }
    if ($('spin').checked && !s.pointer) {
        s.yaw += dt * .23;
        s.texDirty = true;
    }
    draw(s);
    if (s.frameNo % 4 === 0)
        stats();
}
labels();
load('cubocta');
requestAnimationFrame(tick);

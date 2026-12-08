'use strict';
// DOM adapters and application state. Load after geometry.js and rendering.js.
const $ = id => document.getElementById(id);
const c = $('view');
const ctx = c.getContext('2d');
let frame = 0;
let playing = false;
let visible = 4;
let last = 0;
function geom() {
    return makeGeometry(+$('n').value, $('shape').value === 'circle');
}
function trace(g, k) {
    return tracePath(g, k, +$('pos').value, +$('angle').value);
}
function currentScene() {
    let g = geom();
    let k = +$('count').value;
    let a = trace(g, k);
    let limit = playing ? Math.min(visible, a.pts.length - 1) : a.pts.length - 1;
    return { g, k, a, limit };
}
function draw() {
    let { g, k, a, limit } = currentScene();
    $('n').disabled = g.circle;
    $('pv').textContent = (+$('pos').value * 100).toFixed(1) + '%';
    $('av').textContent = (+$('angle').value).toFixed(1) + '°';
    $('cv').textContent = k;
    $('tv').textContent = Number($('thickness').value).toFixed(2).replace(/\.?0+$/, '') + ' px';
    render(ctx, g, k, a, limit, false, +$('thickness').value);
    $('status').textContent = `${limit} / ${k} ray segments` + (a.stop ? ' · ' + a.stop : '');
}
// Export at three times logical canvas resolution. No source or entry marker.
$('export').onclick = () => {
    const { g, k, a, limit } = currentScene();
    const scale = 3;
    const out = document.createElement('canvas');
    out.width = c.width * scale;
    out.height = c.height * scale;
    const ox = out.getContext('2d');
    ox.scale(scale, scale);
    render(ox, g, k, a, limit, true, +$('thickness').value);
    out.toBlob(blob => {
        if (!blob) {
            $('status').textContent = 'PNG export failed.';
            return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `laser-${g.circle ? 'circle' : g.n + '-gon'}-${limit}-rays.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
};
// Animation lifecycle and UI event wiring.
function stop() {
    playing = false;
    cancelAnimationFrame(frame);
    $('play').textContent = 'Animate';
}
function update() {
    stop();
    draw();
}
function tick(t) {
    if (!playing)
        return;
    if (t - last > 85) {
        last = t;
        visible++;
        let total = trace(geom(), +$('count').value).pts.length - 1;
        if (visible >= total) {
            stop();
            draw();
            return;
        }
        draw();
    }
    frame = requestAnimationFrame(tick);
}
$('play').onclick = () => {
    if (playing) {
        stop();
        draw();
        return;
    }
    playing = true;
    visible = 0;
    last = 0;
    $('play').textContent = 'Stop';
    draw();
    frame = requestAnimationFrame(tick);
};
['pos', 'angle', 'count', 'shape', 'n'].forEach(id => $(id).addEventListener('input', update));
$('thickness').addEventListener('input', draw);
$('n').addEventListener('change', () => {
    $('n').value = geom().n;
    update();
});
$('reset').onclick = () => {
    $('pos').value = 0;
    $('angle').value = 23;
    $('count').value = 4;
    update();
};
$('all').onclick = () => {
    $('count').value = 100;
    update();
};
// Convert browser pointer coordinates to the nearest point on the boundary.
function drag(e) {
    let rect = c.getBoundingClientRect();
    let p = { x: (e.clientX - rect.left) * c.width / rect.width - C.x, y: (e.clientY - rect.top) * c.height / rect.height - C.y };
    let g = geom();
    let f;
    if (g.circle)
        f = (Math.atan2(p.y, p.x) + Math.PI / 2) / (2 * Math.PI);
    else {
        let best = Infinity;
        for (let i = 0; i < g.n; i++) {
            let a = g.v[i];
            let v = sub(g.v[(i + 1) % g.n], a);
            let u = Math.max(0, Math.min(1, dot(sub(p, a), v) / dot(v, v)));
            let q = add(a, mul(v, u));
            let err = dot(sub(p, q), sub(p, q));
            if (err < best) {
                best = err;
                f = (i + u - .5) / g.n;
            }
        }
    }
    $('pos').value = (f + 1) % 1;
    update();
}
c.addEventListener('pointerdown', e => {
    c.setPointerCapture(e.pointerId);
    drag(e);
});
c.addEventListener('pointermove', e => {
    if (c.hasPointerCapture(e.pointerId))
        drag(e);
});
draw();

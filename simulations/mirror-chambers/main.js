'use strict';
// Playback and UI. Initialization must run after all other scripts.
function finish() {
    travel = total.at(-1);
    playing = false;
    dirty = true;
    pauseLabel();
}
function pauseLabel() {
    $('Pause').textContent = playing ? 'Pause' : travel >= total.at(-1) ? 'Replay' : 'Resume';
}
// Synchronize control values and install interaction handlers.
function labels() {
    for (const [id, u] of [['Count', ''], ['U', shape === 'sphere' ? '°' : '%'], ['V', shape === 'sphere' ? '°' : '%'], ['A', '°'], ['B', '°'], ...ranges.map(r => [r[0], r[6]])])
        $(id + 'O').textContent = val(id) + u;
}
function fire() {
    travel = 0;
    playing = hits.length > 0;
    dirty = true;
    pauseLabel();
}
for (const el of document.querySelectorAll('input,select'))
    el.addEventListener('input', () => {
        if (el.id === 'Shape') {
            build();
            trace();
        }
        else if (['U', 'V', 'A', 'B', 'Source', 'Count'].includes(el.id))
            trace();
        labels();
        dirty = true;
    });
$('Center').addEventListener('click', () => {
    $('U').value = 0;
    $('V').value = 0;
    trace();
    labels();
});
$('Straight').addEventListener('click', () => {
    $('A').value = 0;
    $('B').value = 0;
    trace();
    labels();
});
$('Map').addEventListener('click', e => {
    const r = $('Map').getBoundingClientRect();
    const x = (e.clientX - r.left) * 150 / r.width;
    const y = (e.clientY - r.top) * 150 / r.height;
    if (shape === 'sphere') {
        $('U').value = Math.round(clamp((x - 75) * 180 / 57, -180, 180));
        $('V').value = Math.round(clamp((75 - y) * 89 / 50, -89, 89));
    }
    else {
        $('U').value = Math.round(clamp((x - 75) * 100 / 57, -95, 95));
        $('V').value = Math.round(clamp((75 - y) * 100 / 57, -95, 95));
    }
    trace();
    labels();
});
for (const b of document.querySelectorAll('[data-n]'))
    b.addEventListener('click', () => {
        $('Count').value = b.dataset.n;
        labels();
        trace();
    });
for (const b of document.querySelectorAll('[data-view]'))
    b.addEventListener('click', () => {
        view = b.dataset.view;
        for (const x of document.querySelectorAll('[data-view]')) {
            x.classList.toggle('active', x === b);
            x.setAttribute('aria-pressed', String(x === b));
        }
        dirty = true;
    });
$('Fire').addEventListener('click', fire);
$('All').addEventListener('click', finish);
$('Pause').addEventListener('click', () => {
    if (travel >= total.at(-1))
        fire();
    else {
        playing = !playing;
        pauseLabel();
        dirty = true;
    }
});
$('Random').addEventListener('click', () => {
    $('U').value = Math.round((Math.random() * 2 - 1) * (shape === 'sphere' ? 180 : 80));
    $('V').value = Math.round((Math.random() * 2 - 1) * (shape === 'sphere' ? 89 : 80));
    $('A').value = (Math.random() * 140 - 70).toFixed(1);
    $('B').value = (Math.random() * 140 - 70).toFixed(1);
    labels();
    trace();
});
// Camera pointer controls.
let drag = null;
let autoYaw = val('Yaw');
c.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, y: e.clientY, a: val('Yaw'), b: val('Pitch') };
    $('Rotate').checked = false;
    c.setPointerCapture(e.pointerId);
});
c.addEventListener('pointermove', e => {
    if (!drag)
        return;
    let a = drag.a - (e.clientX - drag.x) * .5;
    while (a > 180)
        a -= 360;
    while (a < -180)
        a += 360;
    $('Yaw').value = Math.round(a);
    autoYaw = a;
    if (e.pointerType !== 'touch')
        $('Pitch').value = Math.round(clamp(drag.b + (e.clientY - drag.y) * .5, -89, 89));
    labels();
    dirty = true;
});
for (const e of ['pointerup', 'pointercancel', 'lostpointercapture'])
    c.addEventListener(e, () => drag = null);
$('Yaw').addEventListener('input', () => autoYaw = val('Yaw'));
$('Rotate').addEventListener('change', () => autoYaw = val('Yaw'));
// Advance the laser by elapsed physical distance, not by frame count.
function frame(t) {
    const dt = last ? Math.min(.06, (t - last) / 1000) : 0;
    last = t;
    if (playing) {
        travel = Math.min(total.at(-1), travel + dt * val('Speed'));
        dirty = true;
        if (travel >= total.at(-1)) {
            playing = false;
            pauseLabel();
        }
    }
    if ($('Rotate').checked) {
        autoYaw += dt * 13;
        if (autoYaw > 180)
            autoYaw -= 360;
        $('Yaw').value = Math.round(autoYaw);
        labels();
        dirty = true;
    }
    if (dirty) {
        render();
        dirty = false;
    }
    requestAnimationFrame(frame);
}
build();
trace();
labels();
render();
requestAnimationFrame(frame);

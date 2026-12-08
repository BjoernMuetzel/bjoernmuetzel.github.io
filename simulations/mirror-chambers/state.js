'use strict';
const $ = id => document.getElementById(id);
const c = $('scene');
const ctx = c.getContext('2d');
// Dynamic sliders: [id, label, min, max, step, default, unit].
const ranges = [
    ['Trans', 'Wall transparency', 0, 100, 1, 84, '%'],
    ['Light', 'Diffuse light', 0, 100, 1, 48, '%'],
    ['Glow', 'Laser glow', 0, 100, 1, 75, '%'],
    ['Ref', 'Wall reflectivity', 90, 100, .1, 100, '%'],
    ['Source', 'Source distance', .1, 1, .01, .45, ' R'],
    ['Speed', 'Propagation speed', .5, 40, .5, 12, ' R/s'],
    ['Yaw', 'Camera rotation', -180, 180, 1, -55, '°'],
    ['Pitch', 'Camera elevation', -89, 89, 1, 22, '°'],
    ['Zoom', 'Camera zoom', 65, 145, 1, 100, '%']
];
for (const [id, name, min, max, step, value, unit] of ranges) {
    const l = document.createElement('label');
    l.innerHTML = `${name} <output id="${id}O">${value}${unit}</output><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}">`;
    $('settings').append(l);
}
for (const [id, name, checked] of [['Rotate', 'Slowly rotate camera', false], ['Dots', 'Show reflection points', true], ['Vector', 'Show starting vector', true], ['Highlight', 'Highlight starting face', true], ['Axes', 'Show coordinate axes', true]]) {
    const l = document.createElement('label');
    l.innerHTML = `<input type="checkbox" id="${id}" ${checked ? 'checked' : ''}> ${name}`;
    $('settings').append(l);
}
const W = c.width;
const H = c.height;
const CX = W / 2;
const CY = H / 2;
const D = Math.PI / 180;
const G = (1 + Math.sqrt(5)) / 2;
const signs = [-1, 1];
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const add = (a, b) => a.map((x, i) => x + b[i]);
const mul = (a, k) => a.map(x => x * k);
const sub = (a, b) => add(a, mul(b, -1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mag = a => Math.hypot(...a);
const norm = a => mul(a, 1 / mag(a));
const mix = (a, b, t) => add(a, mul(sub(b, a), t));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const val = id => Number($(id).value);
// Shared chamber, ray, playback and camera state; see README.md.
let shape = 'cube';
let normals = [];
let vertices = [];
let faces = [];
let h = 1;
let entry = [0, -1, 0];
let source = [0, -1.4, 0];
let localAxes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
let points = [];
let hits = [];
let lengths = [];
let total = [0];
let travel = 0;
let playing = false;
let view = 'out';
let dirty = true;
let last = 0;
let reason = '';
let cam;
let forward;
let right;
let up;
let focal;

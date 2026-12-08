'use strict';
// Magnetic forces and numerical integrators. State.p contains unit positions; state.vel contains tangent velocities. All integrators mutate the state object.
const mass = 1 / .12;
// The same pair potential as the inline simulation. Below the cutoff use
// a quadratic continuation whose derivative matches the regularized force.
const cutoff = .055;
function pairPotential(r) {
    if (r >= cutoff)
        return 1 / r ** 3 + .25 / r;
    const a = 3 / cutoff ** 5 + .25 / cutoff ** 3;
    return 1 / cutoff ** 3 + .25 / cutoff + .5 * a * (cutoff ** 2 - r ** 2);
}
function forces(p, held = -1) {
    const F = p.map(zero);
    const stiff = p.map(() => 0);
    for (let i = 0; i < p.length; i++)
        for (let j = i + 1; j < p.length; j++) {
            let d = sub(p[i], p[j]);
            if (norm(d) < 1e-9)
                d = mul(perp(p[i]), .001);
            const r = Math.max(cutoff, norm(d));
            const a = 3 / r ** 5 + .25 / r ** 3;
            const f = mul(d, a);
            F[i] = add(F[i], f);
            F[j] = sub(F[j], f);
            stiff[i] += 4 * a;
            stiff[j] += 4 * a;
        }
    const f = F.map((v, i) => i === held ? zero() : tangent(p[i], v));
    return { f, k: Math.max(1, ...stiff), max: Math.max(0, ...f.map(norm)) };
}
function waterStep(s, dt, power, drag) {
    const o = forces(s.p, s.held);
    if (o.max < 1e-8) {
        s.vel = s.p.map(zero);
        return;
    }
    const h = Math.min(dt * 1.05 * power / drag, .65 / o.k, .022 / Math.max(o.max, 1e-9));
    s.p = s.p.map((a, i) => {
        if (i === s.held) {
            s.vel[i] = zero();
            return a;
        }
        const q = unit(add(a, mul(o.f[i], h)));
        s.vel[i] = mul(tangent(q, sub(q, a)), 1 / dt);
        return q;
    });
    s.dirty = true;
    s.exact = false;
}
// Kick / geodesic drift (parallel transported velocity) / kick.
function iceStep(s, dt, power, gamma) {
    let remaining = dt;
    let o = forces(s.p, s.held);
    if (o.max < 1e-8 && s.vel.every(v => norm(v) < 1e-8))
        return;
    for (let k = 0; k < 48 && remaining > 1e-7; k++) {
        const a = power / mass;
        const speed = Math.max(0, ...s.vel.map(norm));
        const h = Math.min(remaining, .018, .21 / Math.sqrt(a * o.k), .065 / Math.max(.1, speed), Math.sqrt(.035 / Math.max(.001, a * o.max)));
        const d = Math.exp(-gamma * h / 2);
        for (let i = 0; i < s.p.length; i++) {
            if (i === s.held) {
                s.vel[i] = zero();
                continue;
            }
            const q = s.p[i];
            const v = tangent(q, add(mul(s.vel[i], d), mul(o.f[i], .5 * h * a)));
            const speed = norm(v);
            const angle = speed * h;
            if (speed > 1e-10) {
                const u = mul(v, 1 / speed);
                s.p[i] = unit(add(mul(q, Math.cos(angle)), mul(u, Math.sin(angle))));
                s.vel[i] = mul(add(mul(u, Math.cos(angle)), mul(q, -Math.sin(angle))), speed);
            }
            else
                s.vel[i] = v;
        }
        o = forces(s.p, s.held);
        for (let i = 0; i < s.p.length; i++)
            if (i !== s.held)
                s.vel[i] = mul(tangent(s.p[i], add(s.vel[i], mul(o.f[i], .5 * h * a))), d);
        remaining -= h;
    }
    s.dirty = true;
    s.exact = false;
}
function measurements(p, vel, power, held) {
    let min = PI;
    let E = 0;
    for (let i = 0; i < p.length; i++)
        for (let j = i + 1; j < p.length; j++) {
            E += pairPotential(norm(sub(p[i], p[j])));
            min = Math.min(min, Math.acos(clamp(dot(p[i], p[j]), -1, 1)));
        }
    const ss = vel.reduce((a, v) => a + dot(v, v), 0);
    return { angle: p.length > 1 ? min * 180 / PI : null, energy: power * E, kinetic: .5 * mass * ss, rms: Math.sqrt(ss / Math.max(1, p.length)), force: power * forces(p, held).max };
}

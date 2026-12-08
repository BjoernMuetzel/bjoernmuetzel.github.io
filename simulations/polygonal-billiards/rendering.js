// Canvas rendering only: uses the same path for the preview and PNG export.
const C = { x: 500, y: 325 };
const RAY_COLOR = '#08246b';
const BOUNDARY_WIDTH = 4.5;
// Draw the same geometry on screen and on a high-resolution export canvas.
function render(target, g, k, a, limit, exporting = false, thickness = 1.5) {
    target.save();
    target.fillStyle = '#fff';
    target.fillRect(0, 0, c.width, c.height);
    target.translate(C.x, C.y);
    target.beginPath();
    if (g.circle)
        target.arc(0, 0, R, 0, 2 * Math.PI);
    else {
        target.moveTo(g.v[0].x, g.v[0].y);
        g.v.slice(1).forEach(p => target.lineTo(p.x, p.y));
        target.closePath();
    }
    target.fillStyle = '#fff';
    target.fill();
    target.strokeStyle = '#000';
    target.lineWidth = BOUNDARY_WIDTH;
    target.lineJoin = 'round';
    target.stroke();
    const pts = a.pts;
    const rayColor = RAY_COLOR;
    target.lineCap = 'round';
    for (let i = 0; i < limit; i++) {
        target.beginPath();
        target.moveTo(pts[i].x, pts[i].y);
        target.lineTo(pts[i + 1].x, pts[i + 1].y);
        target.strokeStyle = rayColor;
        target.lineWidth = !exporting && i === 0 ? thickness * 1.5 : thickness;
        target.stroke();
    }
    if (!exporting) {
        let p = pts[0];
        let back = add(p, mul(a.d, -32));
        target.beginPath();
        target.moveTo(back.x, back.y);
        target.lineTo(p.x, p.y);
        target.strokeStyle = rayColor;
        target.lineWidth = thickness * 2;
        target.stroke();
        target.beginPath();
        target.arc(p.x, p.y, 5, 0, 2 * Math.PI);
        target.fillStyle = rayColor;
        target.fill();
    }
    target.restore();
}

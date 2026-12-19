/* A 3D model of two places in the office, for the lock screen: the lounge around the white column, and the corridor of focus
   pods that ends at the bonsai. (The presentation room is in sim.js.)
   Positions are measured from the as-built floor plan AV-LAY-05-001; heights, materials and lights are judged from photos.
   Metres. x: east, z: south, both from the column at gridlines D and 2. y: height. A camera's yaw 0 looks north.
   The soft light is worked out in advance by tools/bake-office.js and stored in office-light.js: run it again after changing the model. */
(root => {
  const PLAIN = 0, OAK = 1, RIBS = 2, KUMIKO = 3, ROPE = 4, CARPET = 5, LIGHT = 6, LATTICE = 7, FELT = 8, BLIND = 9, LEATHER = 10, GLASS = 11, RESIN = 12, TREE = 13, NEEDLE = 14, WINDOW = 15, CONCRETE = 16, CLAY = 17;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => mul(a, 1 / (len(a) || 1)), mix = (a, b, k) => a + (b - a) * k;

  /* ---------- The model: a list of four-cornered faces ---------- */
  function build() {
    const faces = [], lamps = []; // lamps: small lights, as points {p, n, e}; the big glowing surfaces light the room themselves
    let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    let zone = 1; // 1 lounge, 2 pods, 3 both
    // Corners in order round the edge. face: a direction the front looks towards. cell: how finely the light is stored.
    // ns: a direction for each corner, to shade a curved surface smoothly.
    function quad(a, b, c, d, col, o = {}) {
      let n = cross(sub(b, a), sub(d, a)); if (len(n) < 1e-9) n = cross(sub(c, b), sub(d, b)); n = norm(n);
      if (o.face && dot(n, o.face) < 0) n = mul(n, -1);
      const w = Math.max(len(sub(b, a)), len(sub(c, d))), h = Math.max(len(sub(d, a)), len(sub(c, b))), cell = o.cell || .3;
      faces.push({ a, b, c, d, n, col, mat: o.mat || PLAIN, w, h, nu: Math.max(1, Math.min(90, Math.round(w / cell))), nv: Math.max(1, Math.min(90, Math.round(h / cell))), e: o.e || 0, zone, solid: o.solid !== false, ns: o.ns });
    }
    const flat = (x0, x1, z0, z1, y, col, o) => quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], col, o);
    const floor = (x0, x1, z0, z1, y, col, o) => flat(x0, x1, z0, z1, y, col, { face: [0, 1, 0], ...o });
    const ceil = (x0, x1, z0, z1, y, col, o) => flat(x0, x1, z0, z1, y, col, { face: [0, -1, 0], ...o });
    // Upright faces: alongX runs east to west at one z; alongZ runs north to south at one x. way: which way the front looks, 1 or -1
    const alongX = (x0, x1, y0, y1, z, way, col, o) => quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], col, { face: [0, 0, way], ...o });
    const alongZ = (z0, z1, y0, y1, x, way, col, o) => quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], col, { face: [way, 0, 0], ...o });
    function box(x0, x1, y0, y1, z0, z1, col, o = {}) {
      alongX(x0, x1, y0, y1, z0, -1, col, o); alongX(x0, x1, y0, y1, z1, 1, col, o); alongZ(z0, z1, y0, y1, x0, -1, col, o); alongZ(z0, z1, y0, y1, x1, 1, col, o);
      if (!o.open) { floor(x0, x1, z0, z1, y1, col, o); ceil(x0, x1, z0, z1, y0, col, o); }
    }
    // A straight round bar from one point to another, r0 thick at the start and r1 at the end
    function rod(a, b, r0, r1, sides, col, o = {}) {
      const f = norm(sub(b, a)), u = norm(Math.abs(f[1]) > .9 ? cross(f, [1, 0, 0]) : cross(f, [0, 1, 0])), v = cross(f, u);
      const at = (p, r, i) => { const t = i / sides * Math.PI * 2; return add(p, add(mul(u, Math.cos(t) * r), mul(v, Math.sin(t) * r))); };
      for (let i = 0; i < sides; i++) { const m = (i + .5) / sides * Math.PI * 2; quad(at(a, r0, i), at(a, r0, i + 1), at(b, r1, i + 1), at(b, r1, i), col, { cell: 9, ...o, face: add(mul(u, Math.cos(m)), mul(v, Math.sin(m))) }); }
    }
    const WHITE = [.8, .79, .77], GREY = [.36, .38, .39], TIMBER = [.7, .47, .27], FLOOR = [.56, .4, .25], DARK = [.02, .02, .022], LEATH = [.42, .13, .05], PALE = [.66, .48, .3], STEEL = [.45, .45, .45];
    const strip = (x0, x1, z0, z1, y, n, e, step = .5) => { // a run of small lights
      const L = Math.hypot(x1 - x0, z1 - z0), k = Math.max(1, Math.round(L / step));
      for (let i = 0; i < k; i++) { const t = (i + .5) / k; lamps.push({ p: [mix(x0, x1, t), y, mix(z0, z1, t)], n: norm(n), e: mul(e, L / k) }); }
    };
    const WARM = [1, .86, .7], COOL = [1, .97, .95];

    /* ---------- The lounge ---------- */
    const N = -6.35, E = 4.4, WX = -4.55, S = 2.7, R = 3.1, C = 2.75, LOW = 2.45, HIGH = 2.95; // north, east and west walls, south piers and recess; ceilings
    zone = 1;
    floor(WX, E, N, .72, 0, FLOOR, { mat: OAK, cell: .16 }); floor(WX, -3.2, -10.6, N, 0, FLOOR, { mat: OAK });
    zone = 3;
    floor(-5.5, 9, .72, R, 0, FLOOR, { mat: OAK, cell: .2 }); floor(9, 15.2, .72, R, 0, FLOOR, { mat: OAK, cell: .16 });
    zone = 1; floor(-19, -5.5, .72, S, 0, FLOOR, { mat: OAK, cell: .4 }); floor(15.2, 19, .72, S, 0, FLOOR, { mat: OAK, cell: .5 });
    floor(-3.45, 3.1, -5.55, -1.4, .012, [.21, .205, .215], { mat: CARPET, cell: .12, solid: false });

    // North wall: kumiko screens over glass, ribbed timber between them, and the open door to the second meeting room
    const ribs = (x0, x1) => alongX(x0, x1, 0, LOW + .1, N, 1, TIMBER, { mat: RIBS, cell: .16 });
    const screen = (a, b, way, along) => { const o = { mat: KUMIKO, cell: .2, solid: false }; along === 'x' ? alongX(a, b, .1, LOW + .1, N, way, TIMBER, o) : alongZ(a, b, .1, LOW + .1, E, way, TIMBER, o);
      along === 'x' ? alongX(a, b, 0, .1, N, way, TIMBER, { cell: .2 }) : alongZ(a, b, 0, .1, E, way, TIMBER, { cell: .2 }); };
    ribs(-3.2, -3.02); screen(-3.02, -2.07, 1, 'x'); screen(-2.07, -.99, 1, 'x'); ribs(-.99, .19); screen(.19, 1.44, 1, 'x'); screen(1.44, 2.79, 1, 'x'); ribs(2.79, 3.12); ribs(4.2, E);
    [-2.07, 1.44].forEach(x => box(x - .012, x + .012, .1, LOW, N, N + .02, TIMBER, { cell: .5 }));
    alongX(3.12, 4.2, 2.3, LOW + .1, N, 1, TIMBER, { mat: RIBS, cell: .16 }); // over the door
    quad([3.16, .01, N], [3.62, .01, -7.3], [3.62, 2.3, -7.3], [3.16, 2.3, N], TIMBER, { mat: RIBS, cell: .16, face: [1, 0, .4] }); // the door, standing open
    rod([3.63, .75, -7.2], [3.63, 1.85, -7.2], .013, .013, 6, STEEL);
    alongZ(-10.6, N, 0, C, -3.2, -1, WHITE);
    // The meeting rooms behind the north wall, with daylight from the window
    [[-3.1, 3.02], [3.1, 8.8]].forEach(([a, b], k) => {
      floor(a, b, -10.5, N, 0, [.12, .12, .13]); ceil(a, b, -10.5, N, C, WHITE); alongZ(-10.5, N, 0, C, a, 1, WHITE); alongZ(-10.5, N, 0, C, b, -1, WHITE);
      alongX(a, b, 0, C, -10.5, 1, [.3, .55, .8], { mat: WINDOW, e: .95, cell: .5 });
      const cx = k ? 5.94 : 0; box(cx - 1.8, cx + 1.8, .7, .74, -8.95, -8.05, PALE); box(cx - 1.2, cx - 1.1, 0, .7, -8.8, -8.2, PALE, { open: 1 }); box(cx + 1.1, cx + 1.2, 0, .7, -8.8, -8.2, PALE, { open: 1 });
      [-1.3, -.5, .5, 1.3].forEach(x => [[-9.25, -1], [-7.75, 1]].forEach(([z, s]) => chair(cx + x, z, s)));
    });
    function chair(x, z, s) { // a tub chair on a swivel base; s: which side its back is
      const G = [.42, .39, .37]; box(x - .27, x + .27, .42, .49, z - .24, z + .24, G, { cell: .6 });
      for (let i = 0; i < 6; i++) { const at = t => { const a = Math.PI * t; return [x + Math.cos(a) * .3, 0, z + s * Math.sin(a) * .28]; }, p = at(i / 6), q = at((i + 1) / 6), up = t => .62 + .2 * Math.sin(Math.PI * t);
        quad([p[0], .45, p[2]], [q[0], .45, q[2]], [q[0], up((i + 1) / 6), q[2]], [p[0], up(i / 6), p[2]], G, { cell: .6, face: [0, 0, N > z ? 1 : -1] }); }
      rod([x, .05, z], [x, .42, z], .025, .025, 5, DARK); [0, 1.26, 2.51, 3.77, 5.03].forEach(a => rod([x, .1, z], [x + Math.sin(a) * .28, .05, z + Math.cos(a) * .28], .016, .012, 4, STEEL));
    }
    // East wall: the two smaller meeting rooms, each a kumiko screen and a ribbed door
    screen(N, -4.15, -1, 'z'); alongZ(-4.15, -2.93, 0, LOW + .1, E, -1, TIMBER, { mat: RIBS, cell: .16 }); screen(-2.93, -.7, -1, 'z'); alongZ(-.7, .72, 0, LOW + .1, E, -1, TIMBER, { mat: RIBS, cell: .16 });
    [-3.05, .38].forEach(z => rod([E - .05, .75, z], [E - .05, 1.85, z], .014, .014, 6, STEEL));
    [[N, -2.96], [-2.9, .5]].forEach(([a, b]) => { floor(E, 8.7, a, b, 0, [.12, .12, .13]); alongZ(a, b, 0, C, 8.7, -1, WHITE); alongX(E, 8.7, 0, C, a, 1, WHITE); alongX(E, 8.7, 0, C, b, -1, WHITE); ceil(E, 8.7, a, b, C, WHITE);
      ceil(5.2, 8, (a + b) / 2 - .5, (a + b) / 2 + .5, C - .01, WARM, { mat: LIGHT, e: .7 }); const z = (a + b) / 2; box(5.6, 8, .7, .74, z - .45, z + .45, PALE); [6, 6.8, 7.6].forEach(x => { chair(x, z - .75, -1); chair(x, z + .75, 1); }); });
    // West wall: ribbed cupboards lit from above, either side of the white doors to the presentation room
    [[-7.65, -4.88], [-2.95, -.12]].forEach(([a, b]) => {
      alongZ(a, b, .05, 2.35, WX, 1, TIMBER, { mat: RIBS, cell: .14 }); alongZ(a, b, 0, .05, WX - .03, 1, DARK); ceil(WX - .2, WX, a, b, 2.5, WHITE); alongZ(a, b, 2.35, 2.5, WX - .2, 1, WHITE, { cell: .2 });
      strip(WX + .1, WX + .1, a, b, 2.4, [-.6, -1, 0], mul(WARM, .5), .3);
      for (let i = 1; i < 4; i++) { const z = mix(a, b, i / 4 + (i === 2 ? 0 : i === 1 ? .04 : -.04)); box(WX - .01, WX + .012, .8, 1.55, z - .045, z + .045, STEEL, { cell: .5 }); box(WX, WX + .016, .84, 1.51, z - .012, z + .012, DARK, { cell: .6 }); }
    });
    alongZ(-10.6, -7.65, 0, C, WX, 1, WHITE); ceil(WX, -3.2, -10.6, N, C, WHITE); alongX(WX, -3.2, 0, C, -10.6, 1, [.3, .55, .8], { mat: WINDOW, e: .95, cell: .5 });
    alongZ(-4.88, -2.95, 0, 2.5, WX, 1, WHITE, { cell: .2 }); [-4.4, -3.92, -3.43].forEach(z => box(WX, WX + .004, 0, 2.4, z - .004, z + .004, GREY, { cell: 1, solid: false }));
    alongZ(-.12, .72, 0, C, WX, 1, WHITE, { cell: .2 }); alongZ(-10.6, .72, 2.5, HIGH, WX, 1, WHITE);
    alongX(-19, WX, 0, C, .72, 1, WHITE, { cell: .4 }); // the long white wall of the passage
    alongZ(.72, S, 0, C, -19, 1, TIMBER, { mat: RIBS, cell: .5 }); strip(-18.2, -18.2, .9, 2.6, C - .03, [-.8, -1, 0], mul(WARM, 1.1), .4); // and the screen doors at its far end
    zone = 3; alongX(E, 8.8, 0, C, .72, 1, WHITE); alongX(8.8, 10.72, 0, C, .72, 1, WHITE, { cell: .12 });
    // South wall: grey piers with a black felt recess between them, strewn with white porcelain petals
    zone = 1;
    alongX(-19, -3.8, 0, C, S, -1, GREY, { mat: CONCRETE, cell: .4 }); alongZ(S, R, 0, C, -3.8, 1, GREY, { mat: CONCRETE, cell: .2 });
    alongX(-3.8, 2.3, 0, LOW, R, -1, [.022, .023, .028], { mat: FELT, cell: .2 }); ceil(-3.8, 2.3, S, R, LOW, GREY, { mat: CONCRETE }); alongX(-3.8, 2.3, LOW, C, S, -1, GREY, { mat: CONCRETE });
    ceil(-3.75, 2.25, 3.0, 3.06, LOW - .005, COOL, { mat: LIGHT, e: 1.3, solid: false }); strip(-3.75, 2.25, 3, 3, LOW - .03, [0, -1, .35], mul(COOL, .42), .35);
    alongZ(S, R, 0, C, 2.3, -1, GREY, { mat: CONCRETE, cell: .2 });
    zone = 3; alongX(2.3, 3.4, 0, C, S, -1, GREY, { mat: CONCRETE }); alongX(3.4, 7.8, 0, 2.4, S, -1, TIMBER, { mat: RIBS, cell: .2 }); alongX(3.4, 7.8, 2.4, C, S, -1, WHITE); alongX(7.8, 10.72, 0, C, S, -1, GREY, { mat: CONCRETE, cell: .2 });
    zone = 1;
    for (let i = 0; i < 170; i++) {
      const t = Math.pow(rnd(), .62), x = mix(1.9, -3.55, t) + (rnd() - .5) * .3, y = mix(2.28, 1.15, Math.pow(t, 1.5)) + (rnd() + rnd() - 1) * mix(.12, .62, t * t), s = .03 + rnd() * .022, a = rnd() * 6.28;
      if (y > 2.36 || x > 2.2 || x < -3.72) continue;
      for (let k = 0; k < 3; k++) { const b = a + k * 2.1, p = (r, w, o) => [x + Math.cos(b + w) * r, y + Math.sin(b + w) * r, R - o];
        quad(p(.004, 0, .012), p(s, -.75, .035), p(s * 1.3, 0, .062), p(s, .75, .035), [.8, .78, .74], { cell: 9, face: [0, .3, -1], solid: false }); }
    }

    // Ceilings. Over the column a lower one, with a glowing dish cut into it; over the benches a light box behind white fins.
    const X0 = -3.3, X1 = 3.1, Z0 = -1.7, Z1 = 1.2;
    zone = 3; ceil(-5.5, 9, Z1, R, C, WHITE, { cell: .25 }); ceil(8.8, 15.2, .72, R, C, WHITE, { cell: .25 }); zone = 1; ceil(-19, -5.5, .72, S, C, WHITE, { cell: .5 });
    ceil(-5.5, X0, .72, Z1, C, WHITE); ceil(WX, X0, Z0, .72, C, WHITE); ceil(X1, E, Z0, .72, C, WHITE); ceil(X1, 9, .72, Z1, C, WHITE);
    alongX(X0, X1, LOW, C, Z1, 1, WHITE, { cell: .2 }); alongZ(Z0, Z1, LOW, C, X0, -1, WHITE, { cell: .2 }); alongZ(Z0, Z1, LOW, C, X1, 1, WHITE, { cell: .2 }); alongX(WX, E, LOW, HIGH, Z0, -1, WHITE, { cell: .2 });
    ceil(WX, E, N + .22, -5.75, LOW, WHITE, { cell: .25 }); alongX(WX, E, LOW, HIGH, -5.75, 1, WHITE, { cell: .25 }); // along the screens, with a gap that lights them from above
    alongX(WX, E, LOW, C, N + .22, -1, WHITE, { cell: .3 }); strip(-3.1, 4.3, N + .14, N + .14, LOW + .12, [0, -1, -.35], mul(WARM, .5), .3); alongX(-3.2, E, LOW + .1, C, N, 1, WHITE, { cell: .3 });
    ceil(-3.2, E, N, N + .22, C - .03, WARM, { mat: LIGHT, e: .9, solid: false });
    ceil(E - .25, E, -5.75, Z0, HIGH, WHITE); alongZ(-5.75, Z0, LOW + .1, HIGH, E, -1, WHITE); strip(E - .1, E - .1, N, .6, LOW + .1, [.4, -1, 0], mul(WARM, .4), .35);
    const BX0 = -2.75, BX1 = 2.6, BZ0 = -5.45, BZ1 = -1.85;
    ceil(WX, BX0, -5.75, Z0, HIGH, WHITE); ceil(BX1, E - .25, -5.75, Z0, HIGH, WHITE); ceil(BX0, BX1, -5.75, BZ0, HIGH, WHITE); ceil(BX0, BX1, BZ1, Z0, HIGH, WHITE);
    alongX(BX0, BX1, HIGH, 3.25, BZ0, 1, WHITE); alongX(BX0, BX1, HIGH, 3.25, BZ1, -1, WHITE); alongZ(BZ0, BZ1, HIGH, 3.25, BX0, 1, WHITE); alongZ(BZ0, BZ1, HIGH, 3.25, BX1, -1, WHITE);
    ceil(BX0, BX1, BZ0, BZ1, 3.25, COOL, { mat: LIGHT, e: 2.1 });
    box(-.24, .1, 2.97, 3.24, BZ0, BZ1, WHITE, { cell: .4 });
    for (let i = 0; i < 11; i++) [-.24 - .225 * (i + .5), .1 + .225 * (i + .5)].forEach(x => box(x - .02, x + .02, 2.9, 3.13, BZ0 - .1, BZ1 + .08, [.74, .73, .71], { cell: .45 }));
    // the line of light along the passage
    zone = 3; ceil(-15, 9.5, 2.05, 2.14, C - .004, COOL, { mat: LIGHT, e: 1.5, solid: false, cell: 3 }); strip(-15, 9.5, 2.1, 2.1, C - .02, [0, -1, 0], mul(COOL, .3), .6); zone = 1;

    // The oval table and the glowing dish above it, both turned as on the plan
    const egg = (t, rx, rz) => { const a = t * Math.PI * 2, k = 1 + .1 * Math.cos(a), x = Math.cos(a) * rx, z = Math.sin(a) * rz * k, q = .165; return [x * Math.cos(q) - z * Math.sin(q) + .06, x * Math.sin(q) + z * Math.cos(q) - .02]; };
    const M = 56, at = (i, rx, rz, y) => { const [x, z] = egg(i / M, rx, rz); return [x, y, z]; };
    const around = (r0, y0, r1, y1, col, o) => { for (let i = 0; i < M; i++) quad(at(i, r0[0], r0[1], y0), at(i + 1, r0[0], r0[1], y0), at(i + 1, r1[0], r1[1], y1), at(i, r1[0], r1[1], y1), col, { cell: .25, ...o, face: typeof o.face === 'function' ? o.face(at(i + .5, 1, 1, 0)) : o.face }); };
    const T = [2.26, .78], out = p => [p[0], 0, p[2]], GLOSS = [.84, .82, .8];
    around([.28, .2], 1.05, [1.4, .55], 1.05, GLOSS, { face: [0, 1, 0] }); around([1.4, .55], 1.05, T, 1.05, GLOSS, { face: [0, 1, 0] });
    around(T, 1.05, T, .995, GLOSS, { face: out }); around(T, .995, [1.9, .62], .95, GLOSS, { face: [0, -1, 0] }); around([1.9, .62], .95, [.3, .22], .93, GLOSS, { face: [0, -1, 0] });
    const H = [2.0, .74];
    around(H, LOW, [1.97, .76], 2.62, [.9, .9, .9], { face: p => mul(out(p), -1), mat: LIGHT, e: 1.35 }); around([1.97, .76], 2.62, [1.2, .5], 2.72, [1, .98, .95], { face: [0, -1, 0], mat: LIGHT, e: 1.05 }); around([1.2, .5], 2.72, [.1, .1], 2.74, [1, .98, .95], { face: [0, -1, 0], mat: LIGHT, e: .72 });
    { // the lower ceiling, from the edge of the dish out to its own edges
      const edge = t => { const [x, z] = egg(t, H[0], H[1]), kx = x > 0 ? X1 / x : X0 / x, kz = z > 0 ? Z1 / z : Z0 / z, k = Math.min(Math.abs(kx), Math.abs(kz)); return [x * k, LOW, z * k]; };
      const ts = []; for (let i = 0; i < 80; i++) ts.push(i / 80);
      [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1]].forEach(([x, z]) => { let best = 0, d = 9; for (let i = 0; i < 4000; i++) { const p = egg(i / 4000, H[0], H[1]), v = Math.abs(Math.atan2(p[1] * x - p[0] * z, p[0] * x + p[1] * z)); if (v < d) { d = v; best = i / 4000; } } ts.push(best); });
      ts.sort((a, b) => a - b); ts.forEach((t, i) => { const u = i + 1 < ts.length ? ts[i + 1] : ts[0] + 1, [ax, az] = egg(t, H[0], H[1]), [bx, bz] = egg(u, H[0], H[1]); quad([ax, LOW, az], [bx, LOW, bz], edge(u), edge(t), WHITE, { face: [0, -1, 0], cell: .22 }); });
    }
    // The column: seven sides, its facets shifting from ring to ring
    const PLAN = [[-.35, 0], [-.17, -.35], [.05, -.34], [.32, -.1], [.22, .2], [-.03, .25], [-.22, .18]];
    const RINGS = [[0, 1.34, 0], [1.05, 1.14, .04], [1.42, 1.18, -.05], [2.08, 1.42, .05], [2.74, 1.14, 0]];
    const ring = RINGS.map(([y, k, tw], j) => PLAN.map(([x, z], i) => { const r = k * (1 + (rnd() - .5) * .07), dy = j === 2 || j === 3 ? (rnd() - .5) * .42 : 0; return [(x * Math.cos(tw) - z * Math.sin(tw)) * r, y + dy, (x * Math.sin(tw) + z * Math.cos(tw)) * r]; }));
    for (let j = 1; j < ring.length; j++) for (let i = 0; i < 7; i++) { const k = (i + 1) % 7, a = ring[j - 1][i], b = ring[j - 1][k], c = ring[j][k], d = ring[j][i], o = p => ({ cell: .16, face: [p[0], 0, p[2]] });
      if ((i + j) % 2) { quad(a, b, c, c, GLOSS, o(add(a, c))); quad(a, c, d, d, GLOSS, o(add(a, c))); } else { quad(a, b, d, d, GLOSS, o(add(b, d))); quad(b, c, d, d, GLOSS, o(add(b, d))); } }
    // Bar stools
    [[.75, 1.08], [1.28, 1.16], [-1.35, .66], [-1.86, .5]].forEach(([x, z], k) => {
      const SEAT = [.2, .075, .035], LEG = [.33, .17, .08];
      for (let i = 0; i < 14; i++) { const p = (t, r, y) => [x + Math.cos(t / 14 * 6.2832) * r, y, z + Math.sin(t / 14 * 6.2832) * r], f = p(i + .5, 1, 0), o = sub(f, [x, 0, z]);
        quad(p(i, .165, .72), p(i + 1, .165, .72), p(i + 1, .18, .76), p(i, .18, .76), SEAT, { cell: 1, face: o }); quad(p(i, .18, .76), p(i + 1, .18, .76), p(i + 1, .15, .785), p(i, .15, .785), SEAT, { cell: 1, face: add(o, [0, 1, 0]) });
        quad(p(i, .15, .785), p(i + 1, .15, .785), [x, .79, z], [x, .79, z], SEAT, { cell: 1, face: [0, 1, 0] }); quad(p(i, .165, .72), p(i + 1, .165, .72), [x, .72, z], [x, .72, z], LEG, { cell: 1, face: [0, -1, 0] });
        rod(p(i, .185, .3), p(i + 1, .185, .3), .007, .007, 4, STEEL); }
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .5 + k, c = Math.cos(a), s = Math.sin(a); rod([x + c * .23, 0, z + s * .23], [x + c * .12, .72, z + s * .12], .013, .019, 6, LEG); }
    });
    // Leather benches, in pairs
    [[-2.4, -1.45], [-1.43, -.48], [.15, 1.11], [1.13, 2.1]].forEach(([x0, x1]) => [[-4.62, -3.96], [-2.95, -2.3]].forEach(([z0, z1]) => {
      const cushion = (y0, y1, r, g) => { const a = [x0 + g, x1 - g, z0 + g, z1 - g], o = { mat: LEATHER, cell: .17 }, l = y => [[a[0], y, a[2]], [a[1], y, a[2]], [a[1], y, a[3]], [a[0], y, a[3]]], i = y => [[a[0] + r, y, a[2] + r], [a[1] - r, y, a[2] + r], [a[1] - r, y, a[3] - r], [a[0] + r, y, a[3] - r]];
        const lv = [i(y0), l(y0 + r), l(y1 - r), i(y1)], dir = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
        for (let j = 1; j < 4; j++) for (let k = 0; k < 4; k++) quad(lv[j - 1][k], lv[j - 1][(k + 1) % 4], lv[j][(k + 1) % 4], lv[j][k], LEATH, { ...o, face: add(dir[k], [0, j - 2, 0]) });
        // the top, slightly crowned
        const m = [(a[0] + a[1]) / 2, y1 + r * .35, (a[2] + a[3]) / 2]; for (let k = 0; k < 4; k++) quad(lv[3][k], lv[3][(k + 1) % 4], m, m, LEATH, { ...o, face: [0, 1, 0] }); quad(lv[0][0], lv[0][1], lv[0][2], lv[0][3], LEATH, { ...o, face: [0, -1, 0] }); };
      cushion(.2, .29, .015, .01); cushion(.295, .43, .035, 0);
      [x0 + .08, x1 - .12].forEach(x => { [z0 + .05, z1 - .09].forEach(z => box(x, x + .04, 0, .2, z, z + .04, PALE, { cell: 1, open: 1 })); box(x + .005, x + .035, .1, .14, z0 + .07, z1 - .07, PALE, { cell: .5 }); });
    }));
    // Four hanging screens of knotted rope
    [-2.82, 2.43].forEach(x => [[-4.85, -3.75], [-3.17, -2.08]].forEach(([a, b]) => { alongZ(a, b, .03, 2.92, x, x < 0 ? 1 : -1, [.72, .6, .46], { mat: ROPE, cell: .25, solid: false }); rod([x, .025, a], [x, .025, b], .014, .014, 6, PALE); }));

    /* ---------- The focus pods and the bonsai ---------- */
    zone = 2;
    const L = 10.72, K = 13.15, MID = (L + K) / 2, GL = 10.67, GR = 13.2, POD0 = .3, POD1 = -8.36, BACK = -10.3;
    floor(GL, GR, POD1 - .4, .5, 0, [.74, .73, .71], { mat: RESIN, cell: .14 }); floor(8.9, 15.5, BACK, POD1 - .4, 0, [.74, .73, .71], { mat: RESIN, cell: .16 }); floor(GL, GR, .5, .72, 0, FLOOR, { mat: OAK, cell: .14 });
    ceil(GL, GR, POD1 - .4, .72, C, WHITE, { cell: .2 }); ceil(8.9, 15.5, BACK, POD1 - .4, C, WHITE, { cell: .25 });
    zone = 3; alongX(K, 19, 0, C, .72, 1, WHITE, { cell: .2 }); alongX(K, 19, 0, C, S, -1, GREY, { mat: CONCRETE }); zone = 2;
    [[L, GL, 1], [K, GR, -1]].forEach(([edge, glass, way]) => {
      alongZ(POD0, .72, 0, C, edge, way, WHITE, { cell: .12 }); alongZ(POD1 - .4, POD1, 0, C, edge, way, WHITE, { cell: .12 }); alongX(Math.min(edge, way > 0 ? 8.9 : 15.5), Math.max(edge, way > 0 ? 8.9 : 15.5), 0, C, POD1 - .4, -1, WHITE, { cell: .25 });
      alongZ(POD1, POD0, 2.3, C, edge - way * .02, way, WHITE, { cell: .12 }); alongZ(POD1, POD0, 0, .07, edge - way * .02, way, WHITE, { cell: .12 }); ceil(Math.min(edge, glass - way * .04), Math.max(edge, glass - way * .04), POD1, POD0, 2.3, WHITE);
      alongZ(POD1, POD0, .07, 2.3, glass, way, [.03, .035, .04], { mat: GLASS, cell: 3 });
      // Black steel frames: four pods, each a door between two panes
      const bar = (z0, z1, y0, y1, d = .014) => box(Math.min(glass, glass + way * d), Math.max(glass, glass + way * d), y0, y1, z0, z1, DARK, { cell: 1.2 });
      bar(POD1, POD0, .07, .12); bar(POD1, POD0, 2.24, 2.3);
      const w = (POD0 - POD1) / 4; for (let i = 0; i < 4; i++) { const z = POD0 - i * w;
        bar(z - .035, z, .07, 2.3); bar(z - w, z - w + .035, .07, 2.3); [.66, 1.5].forEach((q, k) => bar(z - q - .024, z - q + .024, .07, 2.3));
        box(Math.min(glass, glass + way * .07), Math.max(glass, glass + way * .05), 1.03, 1.055, z - 1.53, z - 1.4, DARK, { cell: 1 }); }
    });
    [[L - 1, K + 1, 1.15], [L - 1, K + 1, 2.3]].forEach(([a, b, z]) => strip(a, b, z, z, C - .02, [0, -1, z < 2 ? -.5 : 0], mul(COOL, .42), .5));
    // Glowing lattice panels with timber cross beams, then downlights
    const PW = .88; for (let i = 0; i < 6; i++) { const z = -.15 - i * 1.4; ceil(MID - PW, MID + PW, z - 1.34, z, C - .02, [1, .5, .17], { mat: LATTICE, e: 1.5, cell: .35 }); box(MID - PW - .04, MID + PW + .04, C - .07, C - .005, z - .01, z + .05, [.5, .32, .16], { cell: .4 }); }
    box(MID - PW - .04, MID + PW + .04, C - .07, C - .005, -8.56, -8.5, [.5, .32, .16], { cell: .4 }); [-1, 1].forEach(s => box(MID + s * (PW + .02) - .02, MID + s * (PW + .02) + .02, C - .05, C - .005, -8.5, -.15, [.5, .32, .16], { cell: .6 }));
    [-1.15, -.4, .4, 1.15].forEach(x => { [[.085, .5, 0], [.066, 2.5, .003]].forEach(([r, e, d]) => { const at = k => [MID + x + Math.cos(k * Math.PI / 8) * r, C - .004 - d, -9.27 + Math.sin(k * Math.PI / 8) * r]; for (let k = 0; k < 16; k += 2) quad([MID + x, C - .004 - d, -9.27], at(k), at(k + 1), at(k + 2), COOL, { mat: LIGHT, e, cell: 1, solid: false, face: [0, -1, 0] }); }); lamps.push({ p: [MID + x, C - .03, -9.27], n: [0, -1, 0], e: mul(COOL, .55) }); });
    // Daylight through the blinds
    alongX(8.9, 15.5, .06, C, BACK, 1, [.8, .93, 1], { mat: BLIND, e: 1.05, cell: .4 }); alongX(8.9, 15.5, 0, .06, BACK, 1, WHITE, { cell: .3 }); alongZ(BACK, POD1 - .4, 0, C, 8.9, 1, WHITE); alongZ(BACK, POD1 - .4, 0, C, 15.5, -1, WHITE);
    // Opposite, looking out of the print space: grey piers, then ribbed timber. The camera starts from in here.
    [[L, -1], [K, 1]].forEach(([x, s]) => { alongZ(S, R, 0, C, x, -s, GREY, { mat: CONCRETE, cell: .15 }); const x2 = x + s * .25; alongX(Math.min(x, x2), Math.max(x, x2), 0, C, R, 1, GREY, { mat: CONCRETE, cell: .2 }); alongZ(R, 8, 0, C, x2, -s, TIMBER, { mat: RIBS, cell: .3 }); });
    floor(10.4, 13.5, R, 8, 0, FLOOR, { mat: OAK, cell: .2 }); ceil(10.4, 13.5, R, 8, C, WHITE); alongX(10.4, 13.5, 0, C, 8, -1, WHITE);
    ceil(MID - 1.2, MID + 1.2, 3.3, 3.36, C - .004, COOL, { mat: LIGHT, e: 1.2, solid: false }); strip(MID - 1.2, MID + 1.2, 4.6, 4.6, C - .02, [0, -1, -.5], mul(WARM, .8), .4);
    // The plinth, with a raised rim round a tray of gravel
    const PX = MID, PZ = -9.58, BLACK = [.012, .012, .014]; box(PX - .5, PX + .5, .06, .68, PZ - .5, PZ + .5, BLACK, { cell: .2 }); box(PX - .497, PX + .497, 0, .055, PZ - .497, PZ + .497, [.01, .01, .012], { cell: .25 });
    [[-.4, .4, -.31, -.295], [-.4, .4, .295, .31], [-.4, -.385, -.295, .295], [.385, .4, -.295, .295]].forEach(([a, b, c, d]) => box(PX + a, PX + b, .68, .706, PZ + c, PZ + d, BLACK, { cell: .5 }));
    bonsai(PX, PZ);
    // An old pine: pads of needles over a hollow, weathered trunk. Traced over a photo, in its pixels: 850 to the metre, the soil at 1340
    function bonsai(X, Z) {
      const TOP = .79, P = (px, py, z = 0) => [X + (px - 707) / 850, TOP + (1340 - py) / 850, Z + z];
      const BARK = [.105, .06, .035], DEAD = [.25, .165, .105], o = { mat: TREE, solid: false, cell: 9 };
      const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
      const noise = p => { const i = p.map(Math.floor), f = p.map((v, k) => { const t = v - i[k]; return t * t * (3 - 2 * t); }); let s = 0; for (let c = 0; c < 8; c++) { const x = c & 1, y = c >> 1 & 1, z = c >> 2; s += h3(i[0] + x, i[1] + y, i[2] + z) * (x ? f[0] : 1 - f[0]) * (y ? f[1] : 1 - f[1]) * (z ? f[2] : 1 - f[2]); } return s; };
      const spread = (a, k) => a.map(v => v + (rnd() - .5) * k);
      // A skin over rings of points, smoothly shaded; col: a colour, or one for each point
      const skin = (g, col) => { const m = g.length, n = g[0].length, N = g.map((r, j) => r.map((p, i) => norm(cross(sub(g[Math.min(j + 1, m - 1)][i], g[Math.max(j - 1, 0)][i]), sub(r[(i + 1) % n], r[(i + n - 1) % n])))));
        for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; quad(g[j][i], g[j][k], g[j + 1][k], g[j + 1][i], typeof col === 'function' ? col(g[j][i], N[j][i]) : col, { ...o, face: N[j][i], ns: [N[j][i], N[j][k], N[j + 1][k], N[j + 1][i]] }); } };
      const smooth = (pts, k) => { const r = []; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < k; j++) { const t = j / k, p = pts[Math.max(0, i - 1)], a = pts[i], b = pts[i + 1], q = pts[Math.min(pts.length - 1, i + 2)];
        r.push(a.map((v, n) => .5 * (2 * v + (b[n] - p[n]) * t + (2 * p[n] - 5 * v + 4 * b[n] - q[n]) * t * t + (3 * v - p[n] - 3 * b[n] + q[n]) * t * t * t))); } r.push(pts[pts.length - 1]); return r; };
      // A limb along a line of points. r: thickness from 0 to 1 along it; rough: how knotted; flat: how much deeper than wide
      const limb = (pts, r, sides, col, rough = 0, scale = 30) => { let u; skin(pts.map((p, i) => { const f = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])); if (!u) u = Math.abs(f[2]) > .8 ? [1, 0, 0] : [0, 0, 1]; u = norm(sub(u, mul(f, dot(u, f)))); const w = cross(f, u), t = i / (pts.length - 1);
        return Array.from({ length: sides }, (_, k) => { const a = -k / sides * Math.PI * 2, d = add(mul(u, Math.cos(a)), mul(w, Math.sin(a))), R = r(t, a); return add(p, mul(d, R * (1 + rough * (noise(mul(add(p, mul(d, R)), scale)) * 2 - 1)))); }); }), col); };
      const wood = (base, k = 1) => (p, n) => mul(base, (.6 + .8 * noise(mul(p, 55))) * k);

      // The pot: brown clay with cut corners, flaring out to a lip
      const clay = [.125, .08, .052], ring = (w, d, c, y) => [[-w + c, d], [w - c, d], [w, d - c], [w, -d + c], [w - c, -d], [-w + c, -d], [-w, -d + c], [-w, d - c]].map(([x, z]) => [X + x, y, Z + z]);
      const wall = (a, b, up) => a.forEach((p, i) => { const k = (i + 1) % 8, m = mul(add(p, a[k]), .5), out = norm([m[0] - X, 0, m[2] - Z]); quad(p, a[k], b[k], b[i], clay, { ...o, mat: CLAY, face: up === 1 ? [0, 1, 0] : mul(out, up === -1 ? -1 : 1) }); });
      const pot = [[.215, .15, .05, .69], [.222, .157, .052, .72], [.234, .168, .056, .75], [.25, .182, .062, .772], [.272, .2, .07, .785]].map(a => ring(...a)), lip = ring(.274, .202, .07, .799), inner = ring(.246, .176, .06, .799), under = ring(.244, .174, .06, .78);
      pot.forEach((r, i) => wall(r, pot[i + 1] || lip)); wall(lip, inner, 1); wall(inner, under, -1);
      const ground = (y, w, d, col, lift) => { const n = 22, m = 14, g = (i, j) => { const x = (i / n * 2 - 1), z = (j / m * 2 - 1); return [X + x * w, y + lift * (1 - Math.max(x * x, z * z)) + (noise([x * 9, z * 7, y]) - .5) * .012, Z + z * d]; };
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { if ((i === 0 || i === n - 1) && (j === 0 || j === m - 1)) continue; quad(g(i, j), g(i + 1, j), g(i + 1, j + 1), g(i, j + 1), col(i / n, j / m), { ...o, face: [0, 1, 0] }); } };
      ground(.785, .242, .172, (u, v) => noise([u * 7, v * 6, 3]) + (.45 - u) * .5 > .62 ? [.09, .11, .025] : [.07, .045, .028], .02);
      ground(.688, .384, .294, () => mul([.2, .15, .1], .7 + rnd() * .5), 0);
      for (let i = 0; i < 420; i++) { const x = (rnd() * 2 - 1) * .375, z = (rnd() * 2 - 1) * .285, s = .006 + rnd() * .006, p = [X + x, .692, Z + z]; if (Math.abs(x) < .2 && Math.abs(z) < .14) continue;
        skin([0, .5, 1].map(t => Array.from({ length: 5 }, (_, k) => { const a = k / 5 * 6.283 + i; return add(p, [Math.cos(a) * s * Math.cos(t * 1.4), Math.sin(t * 1.5) * s * .8, Math.sin(a) * s * Math.cos(t * 1.4)]); })), mul([.4, .31, .22], .5 + rnd() * .6)); }

      // The old trunk: fluted and hollowed at the foot, narrowing to the living stem
      const path = (pts, k = 5) => smooth(pts.map(p => P(...p)), k), prof = (list, t) => { const x = t * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x)); return mix(list[i], list[i + 1], x - i) / 850; };
      const foot = [112, 100, 86, 78, 76, 80, 80, 66, 38, 25];
      limb(path([[692, 1352], [690, 1325], [686, 1297], [684, 1270], [683, 1243], [680, 1216], [682, 1190], [684, 1163], [684, 1136], [680, 1108]], 6), (t, a) => prof(foot, t) * (1 + (1 - t * .7) * (.13 * Math.sin(a * 5 + t * 4) + .07 * Math.sin(a * 9 - t * 6))) * (.82 + .18 * Math.abs(Math.sin(a))), 60,
        (p, n) => { const k = noise([p[0] * 22, p[1] * 9, p[2] * 22]), dead = Math.min(1, Math.max(0, (k + (p[0] - X) * 2.2 - .5) * 5)); return mul(BARK.map((v, i) => mix(v, DEAD[i], dead * .75)), .45 + 1.0 * noise(mul(p, 42))); }, .3, 26);
      // Roots, and slabs of bare wood down the right side
      [[[[650, 1240, .03], [625, 1290, .05], [590, 1322, .06], [562, 1346, .06]], 44, 30, BARK], [[[700, 1260, .06], [690, 1310, .09], [670, 1348, .11]], 34, 24, BARK], [[[735, 1215, .06], [752, 1265, .085], [778, 1310, .1], [812, 1348, .105]], 22, 15, DEAD], [[[748, 1200, .04], [785, 1222, .06], [815, 1255, .065], [838, 1290, .06]], 30, 9, DEAD], [[[752, 1215, .03], [795, 1245, .035], [826, 1276, .03], [850, 1284, .02]], 26, 5, DEAD], [[[745, 1235, .07], [768, 1270, .09], [792, 1290, .1]], 20, 7, DEAD], [[[730, 1300, -.04], [775, 1330, -.06], [830, 1346, -.07]], 24, 14, BARK], [[[645, 1170, .03], [655, 1230, .065], [645, 1290, .08], [632, 1345, .095]], 24, 20, BARK], [[[696, 1140, .015], [710, 1200, .055], [712, 1270, .07], [722, 1335, .085]], 22, 16, BARK]]
        .forEach(([pts, a, b, c]) => limb(path(pts, 9), (t, a1) => mix(a, b, t) / 850 * (t > .8 ? 1 - (t - .8) * 4 : 1) * (1 + .16 * Math.sin(a1 * 4 + t * 9)), 22, wood(c), .6, 48));
      // Dead branches, bleached and broken off
      [[[705, 1150, .03], [722, 1130, .05], [716, 1116, .06]], [[715, 1160, .02], [748, 1146, .03], [770, 1132, .03], [797, 1117, .025]], [[725, 1165, .04], [752, 1150, .06], [760, 1130, .07], [775, 1122, .07]], [[730, 1180, .03], [770, 1182, .05], [790, 1165, .05], [798, 1152, .05]], [[735, 1190, .03], [775, 1192, .04], [805, 1185, .035], [833, 1192, .03]],
       [[745, 1210, .03], [790, 1222, .03], [815, 1240, .03], [846, 1240, .03]], [[735, 1172, -.02], [765, 1160, -.05], [780, 1140, -.07]], [[760, 1215, .05], [800, 1225, .07], [822, 1218, .08]], [[640, 1170, .03], [600, 1152, .05], [565, 1150, .05], [530, 1140, .04]], [[630, 1190, .04], [600, 1190, .07], [585, 1178, .08]], [[640, 1215, .05], [618, 1212, .08], [606, 1222, .09]], [[640, 1240, .04], [622, 1240, .075], [614, 1250, .08]], [[690, 1160, .05], [676, 1140, .08], [655, 1135, .09]], [[670, 1200, .07], [690, 1205, .105], [700, 1196, .115]], [[750, 1195, .05], [778, 1208, .085], [800, 1200, .1]]]
        .forEach((pts, i) => { const r = i === 8 ? 24 : 9 + i * 5 % 7; limb(path(pts.map((p, k) => k ? [p[0] + (rnd() - .5) * 14, p[1] + (rnd() - .5) * 14, p[2]] : p), 7), (t, a) => r * (1 - t * .93) * (1 + .3 * Math.sin(t * 13 + i) + .18 * Math.sin(a * 3 + t * 8)) / 850, 11, wood(DEAD, 1.1), .6, 75); });

      // Living wood: the stem, then each bough out to its pads
      const boughs = [[24, 11, [[680, 1120], [678, 1085], [690, 1050, .01], [722, 1018, .015], [755, 990, .01], [768, 955], [752, 915, -.01], [738, 875], [742, 830, .01], [752, 775, .01]]],
        [19, 7, [[625, 1165, .02], [585, 1182, .04], [540, 1174, .05], [495, 1150, .05], [466, 1118, .04], [455, 1095, .03], [410, 1092, .03], [340, 1108, .02]]], [14, 6, [[680, 1075, .01], [640, 1066, .04], [600, 1068, .06], [565, 1092, .06], [520, 1102, .05], [480, 1072, .04], [440, 1055, .03]]], [10, 5, [[690, 1050], [650, 1020, -.03], [600, 1012, -.04], [530, 1015, -.03]]],
        [13, 5, [[735, 1008], [790, 1015, .03], [835, 1045, .05], [870, 1090, .06], [920, 1118, .05], [985, 1122, .04]]], [10, 5, [[755, 990], [810, 1000, -.03], [860, 1030, -.04], [930, 1075, -.03]]], [9, 4, [[765, 960], [805, 985, .06], [860, 1015, .08]]], [9, 4, [[765, 950], [720, 985, .07], [690, 1000, .09]]],
        [10, 5, [[752, 915], [800, 910, .03], [850, 925, .04], [905, 915, .03]]], [9, 4, [[748, 910], [700, 925, .02], [650, 938, .02], [600, 938, .01]]], [8, 4, [[738, 875], [690, 870, .03], [650, 860, .03]]], [8, 4, [[740, 850], [800, 850, -.03], [850, 862, -.04]]], [8, 4, [[740, 880], [750, 890, .07], [760, 895, .13]]], [8, 4, [[740, 880], [740, 885, -.07], [745, 890, -.13]]], [9, 4, [[690, 1050], [700, 1060, -.07], [760, 1070, -.14]]], [8, 4, [[680, 1085], [640, 1110, -.05], [600, 1135, -.09]]]].map(([a, b, pts]) => { const line = path(pts.map((p, i) => i ? [p[0] + (rnd() - .5) * 9, p[1] + (rnd() - .5) * 9, p[2] || 0] : p), 5); limb(line, t => mix(a, b, t) / 850, 10, wood(BARK), .28, 60); return line; }).flat();

      // Pads of foliage: where, how wide, how tall and how deep, and how far in front of the trunk
      const pads = [[755, 778, 78, 52, 80, .01], [690, 838, 80, 44, 80, .03], [822, 836, 82, 48, 85, 0], [893, 900, 72, 42, 75, .02], [755, 868, 95, 44, 95, .08], [750, 862, 95, 46, 80, -.09], [598, 932, 40, 25, 42, .01], [655, 880, 50, 30, 55, .02], [845, 935, 62, 22, 60, .07],
        [716, 978, 50, 24, 50, .09], [796, 962, 56, 28, 56, .05], [868, 1005, 76, 36, 70, .05], [925, 1062, 62, 34, 62, -.02], [976, 1108, 46, 24, 48, .04], [880, 1100, 42, 20, 45, .06], [780, 1058, 70, 24, 60, -.14],
        [525, 988, 72, 38, 70, 0], [615, 1000, 72, 40, 72, -.03], [455, 1030, 82, 40, 80, .02], [372, 1066, 78, 42, 78, .02], [312, 1108, 48, 34, 60, .02], [600, 1045, 66, 28, 62, .06], [510, 1058, 74, 28, 72, .06], [408, 1112, 60, 24, 60, .05], [430, 1160, 34, 20, 34, .05], [380, 1015, 16, 14, 16, 0], [600, 1130, 46, 14, 40, -.09], [690, 1058, 40, 20, 40, .06]];
      // Each pad is carried by a spray of small branches
      pads.forEach(([px, py, rx, ry, rz, z]) => { const c = P(px, py, z), n = Math.round(3 + rx / 14), own = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + px, q = add(c, [Math.cos(a) * rx / 850 * .62, (rnd() * .5 - .35) * ry / 850, Math.sin(a) * rz / 850 * .62]); let near = boughs[0], best = 1e9; for (const b of boughs) { const l = len(sub(b, q)) + (b[1] > q[1] ? .06 : 0); if (l < best) { best = l; near = b; } }
        const line = smooth([near, add(spread(add(mul(near, .6), mul(q, .4)), .03), [0, -.01, 0]), spread(add(mul(near, .25), mul(q, .75)), .025), q], 3); limb(line, t => mix(.0062, .0028, t), 6, wood(BARK), .25, 70); own.push(...line.slice(2)); } boughs.push(...own); });
      const tips = []; pads.forEach(([px, py, rx, ry, rz, z], k) => { const c = P(px, py, z), R = [rx / 850, ry / 850, rz / 850], want = Math.round((R[0] * R[2] * 5200 + R[1] * R[0] * 2000)) + 3;
        for (let i = 0, tries = 0; i < want && tries < want * 14; tries++) { let d = norm([rnd() * 2 - 1, rnd() * 1.28 - .28, rnd() * 2 - 1]); const s = .78 + rnd() * .24, p = add(c, d.map((v, n) => v * R[n] * s));
          if (tips.some(q => len(sub(q.p, p)) < .027) || pads.some(([qx, qy, a, b, e, w], m) => m !== k && len(sub(p, P(qx, qy, w)).map((v, n) => v * 850 / [a, b, e][n])) < .62)) continue;
          i++; tips.push({ p, d: norm(add(mul(norm(d.map((v, n) => v / R[n])), .75), [0, .55, 0])), low: d[1] }); } });
      tips.forEach(({ p, d, low }) => {
        // A crooked twig back towards the nearest bough
        let near = boughs[0], best = 1e9; for (const q of boughs) { const l = len(sub(q, p)) + (q[1] > p[1] ? .05 : 0) ; if (l < best) { best = l; near = q; } }
        const a = sub(p, mul(d, .012)), mid = add(add(mul(near, .45), mul(a, .55)), [0, -.016, 0]);
        limb(smooth([near, spread(mid, .022), spread(add(mul(mid, .35), mul(a, .65)), .012), a, p], 2), t => mix(.0034, .0016, t), 4, mul(BARK, .75));
        // and its tuft of needles, a shuttlecock round the shoot
        const age = rnd(), shade = (.35 + .65 * Math.min(1, Math.max(0, low + .35))) * (.6 + rnd() * .65), col = mul(age > .993 ? [.11, .055, .018] : [.066 + age * .045, .098 + age * .035, .011], shade), u = norm(Math.abs(d[1]) > .9 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0])), v = cross(d, u), L = .025 + rnd() * .008;
        for (let i = 0; i < 46; i++) { const t = Math.sqrt((i + .5) / 46) * 1.45, a1 = i * 2.4 + age * 6, side = add(mul(u, Math.cos(a1)), mul(v, Math.sin(a1))), dir = norm(spread(add(mul(d, Math.cos(t)), mul(side, Math.sin(t))), .22)), from = add(p, mul(d, (1 - t / 1.45) * .007 - .003)), l = L * (.8 + rnd() * .35), w = mul(norm(cross(dir, spread([.15, .2, 1], .8))), .00085);
          const n1 = norm(add(mul(d, .8), mul(dir, .7))), tip = add(add(from, mul(dir, l)), mul(d, l * .12)); quad(sub(from, w), add(from, w), add(tip, mul(w, .55)), sub(tip, mul(w, .55)), mul(col, .8 + rnd() * .4), { ...o, mat: NEEDLE, face: n1, ns: [n1, n1, n1, n1] }); }
      });
    }
    // Faces in order, with where each one's light is stored
    const own = f => f.mat === TREE || f.mat === NEEDLE || f.mat === CLAY; faces.sort((p, q) => own(p) - own(q)); // the bonsai is lit as it is drawn, so it goes last and stores nothing
    let count = 0, stored = 0; faces.forEach(f => { f.at = count; count += (f.nu + 1) * (f.nv + 1); if (!own(f)) stored = count; });
    return { faces, lamps, count, stored };
  }

  /* ---------- Drawing ---------- */
  const VS = `attribute vec3 p,n,c,l;attribute vec3 t;uniform mat4 V;uniform vec3 E,flip,shift;varying vec3 vp,vn,vc,vl,vt;varying float vd;
    void main(){vp=p;vn=n;vc=c;vl=l*l*4.;vt=t;vec3 q=p*flip+shift;vd=distance(q,E);gl_Position=V*vec4(q,1.);}`;
  const FS = `#extension GL_OES_standard_derivatives : enable
    precision highp float;varying vec3 vp,vn,vc,vl,vt;varying float vd;uniform sampler2D M;uniform vec2 size;uniform vec4 clip;uniform vec3 E;uniform float sheen,dim;
    float hash(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.7);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    // how much of a line of half width w, repeating every 1, covers this pixel
    float line(float x,float w){float f=max(fwidth(x),1e-4),d=abs(fract(x+.5)-.5);return mix(smoothstep(w+f*.7,w-f*.7,d),2.*w,smoothstep(.35,1.,f));}
    float tri(vec2 p,float w){return max(line(p.x,w),max(line(dot(p,vec2(.5,.866)),w),line(dot(p,vec2(-.5,.866)),w)));}
    vec3 film(vec3 x){x*=vec3(1.03,1.04,1.13);return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    vec3 mirror(float blur){vec2 q=gl_FragCoord.xy/size;vec3 s=vec3(0.);float w=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){float k=exp(-.35*float(i*i+j*j));s+=texture2D(M,q+vec2(float(i),float(j)*1.8)*blur/size).rgb*k;w+=k;}return pow(s/w,vec3(2.2));}
    void main(){
      if(dot(vp,clip.xyz)<clip.w)discard;
      float m=floor(vt.z+.5),a=1.;vec3 c=vc,N=normalize(vn),I=normalize(vp-E);
      if(m==11.){gl_FragColor=vec4(.02,.023,.026,1.);return;}
      if(m==6.)c*=vl.r*4.; // a light: how bright it glows travels where the light would
      else if(m==7.){ // hemp-leaf lattice: triangles, each split from its middle to its corners. d: how far from the nearest strip
        vec2 q=vt.xy/.118;vec3 g=vec3(q.x,dot(q,vec2(-.5,.866)),dot(q,vec2(-.5,-.866))),t=fract(g);if(t.x+t.y+t.z>1.5)t=1.-t;float lo=min(t.x,min(t.y,t.z)),hi=max(t.x,max(t.y,t.z)),d=min(lo,(1.-lo-hi-lo)/1.732),f=max(fwidth(g.x),fwidth(g.y));
        vec3 s=mix(vec3(.32,.11,.018),vec3(1.05,.44,.085),smoothstep(.015-f,.06+f,d));s=mix(s,vec3(3.4,2.7,1.7),smoothstep(.1-f*.5,.15+f*.5,d));c=mix(s,vec3(1.02,.5,.13),smoothstep(.25,.8,sheen<-.5?1.:f));}
      else if(m==9.){ // white roller blinds with daylight behind: seams, the window bars' soft shadows, and slats showing in the gaps
        float x=vp.x-11.935,gap=1.-smoothstep(.016,.022,abs(abs(mod(x+.63,1.26)-.63)-.63)),bar=smoothstep(.17,.05,abs(mod(x+.28,1.26)-.63));
        c=mix(vec3(1.02,1.2,1.27),vec3(1.5,1.6,1.6),smoothstep(-1.1,1.3,x+.35*vp.y-.3))*(1.04-.1*noise(vp.xy*vec2(1.3,.6)));c*=1.-.24*bar;c*=1.-.05*line(vp.y*14.,.2)*smoothstep(.2,1.,x);
        c*=1.-vec3(.3,.36,.42)*line(vp.y/.48+.1,.009);c=mix(c,vec3(.5,.78,.95)+.35*line(vp.y*38.,.25),gap*.8);}
      else if(m==15.){float h=line(vp.x/1.5,.03),u=noise(vp.xy*vec2(1.1,.55)+3.);c=mix(vec3(.08,.2,.32),vec3(.5,.78,1.),smoothstep(.3,.7,u+.25*step(1.6,vp.y)-.1));c=mix(c,vec3(.75,.9,1.),line(vp.y*17.,.22)*.45*step(vp.y,2.05));c=mix(c,vec3(.05,.07,.1),max(h,line((vp.y-.02)/2.05,.012)));}
      else if(m==14.){ // pine needles: lit from above, and glowing where the daylight comes through from behind
        float k=clamp(vt.y/.026,0.,1.);c=mix(c*vec3(1.5,.62,.8),c*mix(vec3(.75,.8,.8),vec3(1.5,1.4,1.3),k),smoothstep(.04,.2,k));
        c*=vec3(1.75,1.6,1.3)*(.22+.78*max(N.y,0.))+vec3(.95,.8,.6)*max(N.z,0.)*.55+vec3(.75,.85,.8)*(.3+.5*max(-N.z,0.))*k+.12;}
      else if(m==13.||m==17.){
        if(m==13.){vec2 q=vec2(vp.x+.3*vp.z,vp.y*.8+.9*vp.z);float h=noise(q*vec2(210.,60.))*.4+noise(q*vec2(520.,170.))*.35+noise(q*vec2(900.,420.))*.25,f=1.-smoothstep(3.,7.,vd);vec3 X=dFdx(vp),Y=dFdy(vp),r1=cross(Y,N),r2=cross(N,X);float D=dot(X,r1);
          N=normalize(abs(D)*N-sign(D)*(dFdx(h)*r1+dFdy(h)*r2)*.005*f);c*=mix(1.,.4+1.15*smoothstep(.25,.75,h),f);}
        vec3 sky=vec3(.8,.92,1.)*(.5-.5*N.z)*.75,top=vec3(1.7,1.5,1.2)*max(N.y,0.),front=vec3(1.,.82,.6)*max(N.z,0.)*.75;c*=sky+top+front+.16;c*=.45+.55*smoothstep(.7,1.05,vp.y+max(N.y,0.)*.3);}
      else{
        if(m==1.){float r=floor(vp.x/.15),k=vp.z/1.7+hash(vec2(r,3.))*7.;float id=hash(vec2(r,floor(k)));c*=.8+.38*id;c.b*=.92+.16*hash(vec2(id*91.,r));
          float g=noise(vec2(vp.x*95.,vp.z*2.6+id*40.)),f=1.-smoothstep(2.,8.,vd);c*=1.+(g-.5)*.2*f;c*=1.-.5*max(line(vp.x/.15,.008),line(k,.0012));}
        else if(m==2.){float x=vt.x/.046,f=fwidth(x),q=fract(x),s=smoothstep(.0,.12,q)*smoothstep(.72,.6,q);s=mix(s,.62,smoothstep(.14,.45,f));float id=hash(vec2(floor(x),5.));id=mix(id,.5,smoothstep(.14,.45,f));
          c*=mix(.2,1.12,s)*(.82+.36*id);c*=1.+(noise(vec2(floor(x)*7.,vp.y*3.))-.5)*.14;}
        else if(m==3.){vec2 q=vt.xy/.055;float w=max(tri(q,.085),tri(q.yx*1.1547,.05)*.7);c*=1.1;a=mix(.16,1.,w);}
        else if(m==4.){vec2 q=vt.xy/vec2(.05,.042);float o=mod(floor(q.y),2.)*.5;vec2 g=fract(q+vec2(o,0.))-.5;float ring=abs(length(g*vec2(1.,1.15))-.4),f=max(fwidth(q.x),fwidth(q.y));
          float w=smoothstep(.17+f*.5,.13-f*.5,ring)+smoothstep(.1+f*.5,.06-f*.5,abs(g.x+g.y*.4));w=mix(clamp(w,0.,1.),.62,smoothstep(.3,1.,f));float k=hash(floor(q));c*=.75+.45*smoothstep(.16,.0,ring)+.12*k;a=w*smoothstep(.0,.02,vt.y);}
        else if(m==5.){vec2 q=vp.xz;float s=0.;s+=step(q.x*.55+q.y+3.1,0.)*.22;s+=step(-q.x*.8+q.y+2.7,0.)*.16;s+=step(.35,q.x*.25-q.y-2.75+q.x*.4)*.3;s+=step(q.x*1.9+q.y+5.4,0.)*.14;c*=.75+s;c*=.82+.36*noise(q*140.)*(1.-smoothstep(2.,7.,vd))+.09*smoothstep(2.,7.,vd);}
        else if(m==12.){float f=1.-smoothstep(1.5,6.,vd);c*=1.+f*(.16*(noise(vp.xz*260.)-.5)-.16*smoothstep(.74,.84,noise(vp.xz*95.)));}
        else if(m==8.){c*=.75+.5*noise(vp.xy*160.);c*=1.-.6*line((vp.x+.2)/1.22,.004);}
        else if(m==10.){c*=.93+.14*noise(vp.xz*9.+vp.y*5.);}
        else if(m==16.){float u=abs(N.z)>.5?vp.x:vp.z;c*=.92+.16*noise(vec2(u,vp.y)*2.3);c*=1.-.35*max(line(u/1.2,.003),line((vp.y-2.42)/5.,.0009));}
        c*=vl;
        // Sheen: a soft reflection, stronger at a glancing angle
        if(sheen>.5&&(m==1.||m==12.)){float f=pow(1.-max(-I.y,0.),5.);vec3 r=mirror(m==1.?5.:7.);c=c*(1.-.25*f)+r*(m==1.?.03+.36*f:.03+.34*f);}
        else if(m==10.||m==0.&&vc.g>.81){vec3 R=reflect(I,N);float s=max(R.y,0.),f=pow(1.-max(dot(-I,N),0.),5.);c+=vl*(m==10.?.05:.035)*(s*s+4.*f);}
      }
      gl_FragColor=vec4(pow(film(c*dim),vec3(1./2.2)),a);}`;

  function sim(canvas, light) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false, stencil: true }); if (!gl) return null;
    if (!gl.getExtension('OES_standard_derivatives') || !gl.getExtension('OES_element_index_uint')) return null;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; } gl.attachShader(prog, s); }
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null; gl.useProgram(prog);
    const { faces, count, stored } = build(), raw = light ? Uint8Array.from(atob(light), c => c.charCodeAt(0)) : null;
    if (raw && raw.length !== stored * 3) console.warn('office-light.js does not match office.js: run tools/bake-office.js');
    const lit = raw && raw.length === stored * 3 ? raw : null, verts = new Float32Array(count * 15), lists = { 1: [], 2: [], 3: [] }, glass = [], veils = []; // veils: screens you can see through, drawn last, furthest first
    let v = 0;
    faces.forEach(f => {
      const start = f.at, list = f.mat === GLASS || f.mat === KUMIKO || f.mat === ROPE ? [] : lists[f.zone], W = f.nu + 1;
      for (let j = 0; j <= f.nv; j++) for (let i = 0; i <= f.nu; i++, v++) { const s = i / f.nu, t = j / f.nv, o = v * 15;
        for (let k = 0; k < 3; k++) { verts[o + k] = (f.a[k] * (1 - s) + f.b[k] * s) * (1 - t) + (f.d[k] * (1 - s) + f.c[k] * s) * t; verts[o + 3 + k] = f.ns ? f.ns[j ? (i ? 2 : 3) : (i ? 1 : 0)][k] : f.n[k]; verts[o + 6 + k] = f.col[k]; verts[o + 9 + k] = f.mat === LIGHT || f.mat === LATTICE ? Math.sqrt((f.e || 1) / 16) : lit && v < stored ? lit[v * 3 + k] / 255 : .45; }
        verts[o + 12] = s * f.w; verts[o + 13] = t * f.h; verts[o + 14] = f.mat; }
      for (let j = 0; j < f.nv; j++) for (let i = 0; i < f.nu; i++) { const q = start + j * W + i; list.push(q, q + 1, q + W + 1, q, q + W + 1, q + W); }
      if (f.mat === GLASS) glass.push({ list, x: f.a[0], way: f.n[0] }); else if (f.mat === KUMIKO || f.mat === ROPE) veils.push({ list, mid: mul(add(f.a, f.c), .5), zone: f.zone });
    });
    const index = [], span = list => { const s = { at: index.length, n: list.length }; for (const i of list) index.push(i); return s; };
    const part = { 1: span(lists[1]), 3: span(lists[3]), 2: span(lists[2]) }; glass.forEach(g => g.s = span(g.list)); veils.forEach(g => g.s = span(g.list));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW);
    [['p', 0], ['n', 3], ['c', 6], ['l', 9], ['t', 12]].forEach(([n, at]) => { const loc = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 60, at * 4); });
    const U = Object.fromEntries(['V', 'E', 'flip', 'shift', 'M', 'size', 'clip', 'sheen', 'dim'].map(n => [n, gl.getUniformLocation(prog, n)]));
    const draw = s => s.n && gl.drawElements(gl.TRIANGLES, s.n, gl.UNSIGNED_INT, s.at * 4);
    // The floor's reflection is drawn small, upside down, to a picture of its own
    const tex = gl.createTexture(), fb = gl.createFramebuffer(), depth = gl.createRenderbuffer(); let rw = 0, rh = 0, last = '';
    const resize = (w, h) => { rw = w; rh = h; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, x]) => gl.texParameteri(gl.TEXTURE_2D, k, x));
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
    gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(.01, .01, .012, 1); gl.uniform1i(U.M, 0);
    // One frame: cam is {x, y, z, yaw, tilt, width} as in sim.js. Only redrawn when the view changes.
    return cam => {
      const w = Math.round(canvas.clientWidth * Math.min(root.devicePixelRatio || 1, 1.5)), h = Math.round(w * canvas.clientHeight / canvas.clientWidth); if (!w || !h) return;
      const key = [cam.x, cam.y, cam.z, cam.yaw, cam.tilt, cam.width, w, h].join(); if (key === last) return; last = key;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const a = cam.yaw * Math.PI / 180, t = cam.tilt * Math.PI / 180, f = [Math.sin(a) * Math.cos(t), Math.sin(t), -Math.cos(a) * Math.cos(t)], r = [Math.cos(a), 0, Math.sin(a)], u = cross(r, f), e = [cam.x, cam.y, cam.z];
      const sx = 1 / Math.tan(cam.width * Math.PI / 360), sy = sx * w / h, near = .05, far = 45, A = -(far + near) / (far - near), B = -2 * far * near / (far - near);
      gl.uniformMatrix4fv(U.V, false, [sx * r[0], sy * u[0], -A * f[0], f[0], sx * r[1], sy * u[1], -A * f[1], f[1], sx * r[2], sy * u[2], -A * f[2], f[2], -sx * dot(r, e), -sy * dot(u, e), A * dot(f, e) + B, -dot(f, e)]);
      const pods = cam.x > 9.2, zones = pods ? [part[3], part[2]] : [part[1], part[3]], far1st = veils.filter(() => !pods).map(g => ({ g, d: len(sub(g.mid, e)) })).sort((p, q) => q.d - p.d);
      const all = () => { zones.forEach(draw); if (far1st.length) { gl.enable(gl.BLEND); gl.depthMask(false); far1st.forEach(({ g }) => draw(g.s)); gl.depthMask(true); gl.disable(gl.BLEND); } };
      const view = (flip, shift, clip, eye, dim = 1) => { gl.uniform3fv(U.flip, flip); gl.uniform3fv(U.shift, shift); gl.uniform4fv(U.clip, clip); gl.uniform3fv(U.E, eye); gl.uniform1f(U.dim, dim); };
      const q = [Math.max(2, w >> 2), Math.max(2, h >> 2)]; if (q[0] !== rw || q[1] !== rh) resize(q[0], q[1]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, rw, rh); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, null); gl.uniform1f(U.sheen, -1); gl.uniform2f(U.size, rw, rh);
      view([1, -1, 1], [0, 0, 0], [0, 1, 0, .02], e); all(); if (pods) glass.forEach(g => draw(g.s));
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, tex); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.uniform1f(U.sheen, 1); gl.uniform2f(U.size, w, h); const bright = pods ? 1 : 1.14; view([1, 1, 1], [0, 0, 0], [0, 0, 0, -1], e, bright); all();
      // The pods' glass mirrors the corridor: mark where it shows, forget what is behind it, and draw the corridor again the other way round
      if (pods) { gl.enable(gl.STENCIL_TEST); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
        glass.forEach((g, i) => { gl.stencilFunc(gl.ALWAYS, i + 1, 255); draw(g.s); gl.stencilFunc(gl.EQUAL, i + 1, 255); gl.depthFunc(gl.ALWAYS); gl.depthRange(1, 1); draw(g.s); gl.depthRange(0, 1); gl.depthFunc(gl.LESS);
          gl.uniform1f(U.sheen, 0); view([-1, 1, 1], [2 * g.x, 0, 0], [g.way, 0, 0, g.x * g.way + .001], [2 * g.x - e[0], e[1], e[2]], .62); zones.forEach(draw); gl.uniform1f(U.sheen, 1); view([1, 1, 1], [0, 0, 0], [0, 0, 0, -1], e); });
        gl.disable(gl.STENCIL_TEST); }
    };
  }
  root.Office = { build, sim, LIGHT, LATTICE };
})(typeof window === 'undefined' ? globalThis : window);

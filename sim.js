/* A 3D model of the presentation room, standing in for the camera feeds until the real ones are connected.
   Sizes are in metres, measured from the as-built drawings where they give them (see The room, below); finishes are judged from photos.
   x: left to right facing the LED wall, 0 = middle. y: height. z: distance from the LED wall.
   How each light falls on the room is worked out in advance by tools/bake-room.js and stored in room-light.js: run it again after
   changing the model. The panel adds the lights together here, by fader, so any mix of levels can be shown at once. */
(root => {
  const PLAIN = 0, OAK = 1, RIBS = 2, KUMIKO = 3, LED = 4, WOOD = 5, LIGHT = 6, PLASTER = 7, CLOTH = 8, BODY = 10, LENS = 20, BAND = 30, BLIND = 31, BROKEN = 32, VENT = 33, SATIN = 34, GLOSS = 35;
  // Light fittings are BODY or LENS plus the fader that controls them: 0 left spot, 1 centre spot, 2 right spot, 3 front wash, 4 side wash, 5 house lights.
  // The light store has those six, then the left, middle and right thirds of the LED wall, then daylight.
  const GROUPS = 10;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => mul(a, 1 / (len(a) || 1)), mix = (a, b, k) => a + (b - a) * k;

  const H = 2.75, W = 3.6; // ceiling (2750 FCL); half the room's width (7220)
  const PORTAL = [[1.93, 3.06, 3.29, 2.483], [3.06, 4.19, 3.38, 2.576], [4.19, 5.32, 3.47, 2.669]]; // kumiko portal bays: from, to, half width, height
  // The battens across the kumiko, which hide the strip lights behind it, from photos: [z, y, z, y] on the sides, [x, z, x, z] overhead (one half; the other mirrors it)
  const SIDE = [[1.93, 1.52, 3.06, .88], [1.93, .22, 3.06, .88], [3.06, 2.08, 4.19, 1.42], [3.06, .76, 4.19, 1.42], [3.06, .06, 4.19, .72], [4.19, 1.48, 5.32, 2.14], [4.19, .78, 5.32, 1.44], [4.72, 1.09, 5.32, .74], [4.19, .6, 5.2, 0]];
  const ROOF = [[0, 1.93, 1.6, 3.06], [1.6, 3.06, 3.2, 1.93], [0, 4.19, 1.75, 3.06], [1.75, 3.06, 3.38, 4.1], [.5, 4.19, 2.2, 5.32], [2.2, 5.32, 3.47, 4.45]];

  /* ---------- The model: a list of patches, each a grid of points ---------- */
  function build() {
    const patches = [], lamps = [], fittings = []; // lamps: {p, n, e, g, inner, outer, warm}, a small light of fader g; fittings: [fader, where]
    let upper = false, person = false, planOnly = false, seed = 11; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    // upper: left out of the view from above, so it can see in: ceiling, back wall, lamps and audience
    const above = draw => { upper = true; draw(); upper = false; };
    const put = (P, N, nu, nv, w, h, col, o) => patches.push({ P, N, nu, nv, w, h, col, mat: o.mat || PLAIN, e: o.e || 0, g: o.g ?? 5, flat: !!o.flat, seat: !!o.seat, upper, person, planOnly, solid: o.solid !== false });
    // A flat face. Corners in order round the edge. face: a direction its front looks towards. cell: how finely the light is stored.
    function quad(a, b, c, d, col, o = {}) {
      if (o.mat === WOOD && Math.max(len(sub(d, a)), len(sub(c, b))) > Math.max(len(sub(b, a)), len(sub(c, d)))) [a, b, c, d] = [b, c, d, a]; // the grain runs the long way
      let n = cross(sub(b, a), sub(d, a)); if (len(n) < 1e-9) n = cross(sub(c, b), sub(d, b)); n = norm(n); if (o.face && dot(n, o.face) < 0) n = mul(n, -1);
      const w = Math.max(len(sub(b, a)), len(sub(c, d))), h = Math.max(len(sub(d, a)), len(sub(c, b))), cell = o.cell || .3, nu = Math.max(1, Math.min(90, Math.round(w / cell))), nv = Math.max(1, Math.min(90, Math.round(h / cell))), P = [], N = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv; for (let k = 0; k < 3; k++) { P.push((a[k] * (1 - s) + b[k] * s) * (1 - t) + (d[k] * (1 - s) + c[k] * s) * t); N.push(n[k]); } }
      put(P, N, nu, nv, w, h, col, { ...o, flat: true });
    }
    // A curved skin: at(s, t) gives its points for s and t from 0 to 1. out(p, s): roughly which way is outwards there
    function skin(at, nu, nv, col, out, o = {}) {
      const P = [], N = [], E = 1e-3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = Math.min(.985, Math.max(.015, j / nv)), p = at(s, j / nv); let n = norm(cross(sub(at(s + E, t), at(s - E, t)), sub(at(s, t + E), at(s, t - E)))); if (dot(n, out(p, s)) < 0) n = mul(n, -1); P.push(...p); N.push(...n); }
      put(P, N, nu, nv, o.w || 1, o.h || 1, col, o);
    }
    const smooth = (list, t) => { // a curve through every entry
      const x = Math.max(0, Math.min(1, t)) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x)), f = x - i, p = k => list[Math.max(0, Math.min(list.length - 1, k))];
      return list[0].map((_, k) => { const a = p(i - 1)[k], b = p(i)[k], c = p(i + 1)[k], d = p(i + 2)[k]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }); };
    // Turned round an upright axis, from a list of [height, half width, half depth, shift in z]
    function turned(x, z, profile, sides, col, o = {}) { const list = profile.map(([y, rx, rz = rx, dz = 0]) => [y, rx, rz, dz]);
      skin((s, t) => { const [y, rx, rz, dz] = smooth(list, t), a = s * Math.PI * 2; return [x + Math.sin(a) * Math.max(0, rx), y, z + dz + Math.cos(a) * Math.max(0, rz)]; }, sides, o.steps || list.length - 1, col, o.down ? () => [0, -1, 0] : (p, s) => [Math.sin(s * Math.PI * 2), .001, Math.cos(s * Math.PI * 2)], o); }
    const ball = (c, r, sides, rows, col, o) => skin((s, t) => { const a = s * Math.PI * 2, b = (t - .5) * Math.PI; return [c[0] + Math.sin(a) * Math.cos(b) * r[0], c[1] + Math.sin(b) * r[1], c[2] + Math.cos(a) * Math.cos(b) * r[2]]; }, sides, rows, col, p => sub(p, c), o);
    // A round bar along a curve through points [x, y, z, thickness]
    function tube(list, sides, steps, col, o = {}) {
      const mid = t => smooth(list, t).slice(0, 3), flat = list.every(p => Math.abs(p[0] - list[0][0]) < 1e-6);
      const ring = t => { const f = norm(sub(mid(Math.min(1, t + .02)), mid(Math.max(0, t - .02)))), r = flat ? [1, 0, 0] : norm(cross(f, Math.abs(f[2]) > .8 ? [0, 1, 0] : [0, 0, 1])); return [r, cross(r, f)]; };
      skin((s, t) => { const p = smooth(list, t), [r, u] = ring(t), a = s * Math.PI * 2; return [0, 1, 2].map(k => p[k] + (r[k] * Math.cos(a) + u[k] * Math.sin(a)) * p[3]); }, sides, steps, col,
        p => { let best = null, d = 9; for (let i = 0; i <= steps * 2; i++) { const m = mid(i / steps / 2), q = len(sub(p, m)); if (q < d) { d = q; best = m; } } return sub(p, best); }, o);
    }
    function box(x, y, z, w, h, d, col, o = {}) { const X = [x - w / 2, x + w / 2], Y = [y - h / 2, y + h / 2], Z = [z - d / 2, z + d / 2], skip = o.skip || '';
      [0, 1].forEach(i => { const s = i * 2 - 1;
        if (!skip.includes('x')) quad([X[i], Y[0], Z[0]], [X[i], Y[0], Z[1]], [X[i], Y[1], Z[1]], [X[i], Y[1], Z[0]], col, { ...o, face: [s, 0, 0] });
        if (!skip.includes(i ? 'Y' : 'y')) quad([X[0], Y[i], Z[0]], [X[1], Y[i], Z[0]], [X[1], Y[i], Z[1]], [X[0], Y[i], Z[1]], col, { ...o, face: [0, s, 0] });
        if (!skip.includes('z')) quad([X[0], Y[0], Z[i]], [X[1], Y[0], Z[i]], [X[1], Y[1], Z[i]], [X[0], Y[1], Z[i]], col, { ...o, face: [0, 0, s] }); }); }
    // For fittings: a box facing along f, a tube along f, and a round face looking along f, centred at c
    const across = f => { const r = cross(f, [0, 1, 0]); return len(r) > .01 ? [norm(r), cross(norm(r), f)] : [[1, 0, 0], [0, 0, 1]]; }, along = (c, f, k) => add(c, mul(f, k));
    function facing(c, f, w, h, d, col, o = {}) { const [r, u] = across(f), p = (i, j, k) => add(c, add(mul(r, i * w / 2), add(mul(u, j * h / 2), mul(f, k * d / 2)))), q = (a, b, e, g, n) => quad(p(...a), p(...b), p(...e), p(...g), col, { cell: 9, ...o, face: n });
      [1, -1].forEach(s => { q([-1, -1, s], [1, -1, s], [1, 1, s], [-1, 1, s], mul(f, s)); q([s, -1, -1], [s, -1, 1], [s, 1, 1], [s, 1, -1], mul(r, s)); q([-1, s, -1], [1, s, -1], [1, s, 1], [-1, s, 1], mul(u, s)); }); }
    const disc = (c, f, rad, col, o) => { const [r, u] = across(f); skin((s, t) => { const a = s * Math.PI * 2; return add(c, add(mul(r, Math.cos(a) * rad * t), mul(u, Math.sin(a) * rad * t))); }, 16, 1, col, () => f, o); };
    const pipe = (c, f, l, rad, col, o) => { const [r, u] = across(f); skin((s, t) => { const a = s * Math.PI * 2; return add(along(c, f, (t - .5) * l), add(mul(r, Math.cos(a) * rad), mul(u, Math.sin(a) * rad))); }, 12, 1, col, p => { const v = sub(p, c); return sub(v, mul(f, dot(v, f))); }, o); };

    const WHITE = [.78, .765, .74], TOP = [.8, .785, .76], TIMBER = [.7, .46, .25], FLOOR = [.56, .385, .23], ASH = [.8, .63, .46], CAP = [.3, .28, .26], DARK = [.035, .035, .04], FIT = [.75, .74, .72], BEAM = [1, .93, .82];

    /* ---------- The room ----------
       Measured from the as-built drawings: layout AV-LAY-05-PRES-01, ceiling plan AV-RCP-05-PRES, lighting AV-LX-05-PRES-01 and -02,
       LED wall AV-ELE-05-PRES-LED. Distances are from the LED face. The rear ceiling height is an estimate.
       The room opens at the back into the breakout area, which follows further down.
       The side walls run straight back to 5.6 m, just behind the spots, then one wall angles out to a sharp corner at 4.58 m by 7.23 m
       and turns back along the outside of the cupboards. */
    const S0 = 5.6, S1 = 7.23, WR = 4.58, END = 10.2, FAR = 6.6, up = { face: [0, 1, 0] }, dn = { face: [0, -1, 0], mat: PLASTER };
    const floor = (x0, x1, z0, z1, cell) => quad([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], FLOOR, { ...up, mat: OAK, cell });
    floor(-W, W, 0, S0, .1); floor(-FAR, -W, 0, S0, .6); floor(W, FAR, 0, S0, .6); floor(-FAR, FAR, S0, END, .16); above(() => floor(-FAR, FAR, END, 18.9, .2));
    quad([-W, 0, 0], [W, 0, 0], [W, H, 0], [-W, H, 0], WHITE, { face: [0, 0, 1], mat: PLASTER, cell: .12 });
    [0, 1, 2].forEach(i => quad([-3 + i * 2, .656, .02], [-1 + i * 2, .656, .02], [-1 + i * 2, 2.344, .02], [-3 + i * 2, 2.344, .02], [1, 1, 1], { face: [0, 0, 1], mat: LED, e: 1, g: 6 + i, cell: 1 })); // 6000 × 1688, 656 off the floor
    [[0, .645, 6.04, .02], [0, 2.355, 6.04, .02], [-3.01, 1.5, .02, 1.7], [3.01, 1.5, .02, 1.7]].forEach(([x, y, w, h]) => box(x, y, .012, w, h, .024, DARK, { cell: 2 }));
    box(0, .05, .01, 7.2, .1, .02, [.4, .39, .38], { cell: .4 });
    const bar3 = (a, b, n, w, d, col) => { // a batten from a to b, standing d proud of the face that looks along n
      const f = norm(sub(b, a)), v = mul(norm(cross(f, n)), w / 2), o = mul(n, d), q = [add(a, v), add(b, v), sub(b, v), sub(a, v)], wood = { mat: WOOD, cell: .25 };
      quad(...q.map(p => add(p, o)), col, { ...wood, face: n }); quad(q[0], q[1], add(q[1], o), add(q[0], o), col, { ...wood, face: v }); quad(q[3], q[2], add(q[2], o), add(q[3], o), col, { ...wood, face: mul(v, -1) }); };
    const beam = { mat: WOOD, cell: .2 };
    [-1, 1].forEach(s => {
      quad([s * W, 0, 0], [s * W, 0, S0], [s * W, H, S0], [s * W, H, 0], WHITE, { face: [-s, 0, 0], mat: PLASTER, cell: .16 });
      quad([s * W, 0, S0], [s * WR, 0, S1], [s * WR, H, S1], [s * W, H, S0], WHITE, { face: [-s, 0, 1], mat: PLASTER, cell: .2 });
      quad([s * WR, 0, S1], [s * WR, 0, 0], [s * WR, H, 0], [s * WR, H, S1], WHITE, { face: [s, 0, 0], cell: 1.2 });
      PORTAL.forEach(([z0, z1, w, h], i) => { // free-standing kumiko panels down each side, stepping in towards the LED wall, with open space behind them
        const x = s * w, n = [-s, 0, 0];
        quad([x, 0, z0], [x, 0, z1], [x, h, z1], [x, h, z0], TIMBER, { face: n, mat: KUMIKO, e: .55, cell: .14 });
        box(x, h / 2, z0 + (i ? .05 : 0), .1, h, .09, TIMBER, beam); if (i === 2) box(x, h / 2, z1, .1, h, .1, TIMBER, beam);
        box(x, .045, (z0 + z1) / 2, .08, .09, z1 - z0, TIMBER, beam); box(x, h - .05, (z0 + z1) / 2, .08, .1, z1 - z0, TIMBER, beam);
      });
      SIDE.forEach(([z, y, zz, yy]) => { const w = PORTAL.find(b => z >= b[0] - .01 && z < b[1] - .01)[2]; bar3([s * w, y, z], [s * w, yy, zz], [-s, 0, 0], .05, .03, TIMBER); });
    });

    /* Lights, placed from the lighting plan and modelled on the asset register, all finished in white. */
    const loose = { cell: 9, solid: false };
    // Front wash: three Kino Flo Diva-Lite 41 LED panels (LX 1:1-1:3) sitting square on top of the front of the kumiko portal,
    // in line with it, tipped down toward the stage (as in the photos of the room). Dark grey bodies.
    [-1.78, 0, 1.78].forEach(x => {
      const at = [x, 2.58, 1.72], f = norm([0, -.6, -1]); // in front of the portal's front beam
      fittings.push([3, at]); box(x, 2.71, 1.76, .03, .1, .03, DARK, loose);
      facing(at, f, .67, .26, .1, [.07, .07, .08], { mat: BODY + 3, solid: false }); facing(along(at, f, .052), f, .62, .21, .004, BEAM, { mat: LENS + 3, solid: false });
      [-.24, -.08, .08, .24].forEach(k => lamps.push({ p: add(along(at, f, .06), [k, 0, 0]), n: f, e: .42, g: 3 }));
    });
    // Spots: six Fiilex G3 with 36° Leko lens tubes (LX 2:1-2:6), three on a 1 m Eutrac track in each rear corner.
    // Each spot fader is taken to be one fitting from each corner, crossing onto its part of the stage.
    [-1, 1].forEach(s => {
      box(s * 3.08, H - .02, 5.72, 1, .03, .06, FIT, { cell: .5 });
      [[3.4, s < 0 ? 2 : 0], [3.08, 1], [2.75, s < 0 ? 0 : 2]].forEach(([x, g]) => {
        const at = [s * x, 2.55, 5.72], f = norm(sub([[-1.75, 0, 1.75][g], 1.2, 1.55], at)), o = { mat: BODY + g, solid: false };
        fittings.push([g, at]); box(s * x, (H + 2.62) / 2, 5.72, .025, H - 2.62, .025, FIT, loose);
        facing(at, f, .13, .15, .17, FIT, o); pipe(along(at, f, .2), f, .24, .05, FIT, o); pipe(along(at, f, .3), f, .05, .06, FIT, o); disc(along(at, f, .321), f, .046, BEAM, { mat: LENS + g, solid: false });
        lamps.push({ p: along(at, f, .34), n: f, e: 13, g, inner: Math.cos(13 * Math.PI / 180), outer: Math.cos(19 * Math.PI / 180) });
      });
    });
    // A solid top on each wall, so the walls read as solid from above
    quad([-WR, H, -.16], [WR, H, -.16], [WR, H, 0], [-WR, H, 0], CAP, { ...up, cell: 1 }); quad([-WR, 0, -.16], [WR, 0, -.16], [WR, H, -.16], [-WR, H, -.16], WHITE, { cell: 2, face: [0, 0, -1] });
    [-1, 1].forEach(s => quad([s * W, H, 0], [s * W, H, S0], [s * WR, H, S1], [s * WR, H, 0], CAP, { ...up, cell: 1 })); // the cupboards between the room and the outer wall, closed over
    // Side wash: two Fiilex P3 with Fresnel lenses and barn doors (LX 3:1, 3:2) on the front corners of the portal, above the kumiko, aimed at the presenter
    [-1, 1].forEach(s => {
      const at = [s * 3.2, 2.5, 1.68], f = norm(sub([0, 1.4, 1.1], at)), [r, u] = across(f), o = { mat: BODY + 4, solid: false };
      fittings.push([4, at]); box(s * 3.2, 2.67, 1.68, .03, .16, .03, FIT, loose); facing(at, f, .18, .18, .14, FIT, o); disc(along(at, f, .072), f, .075, BEAM, { mat: LENS + 4, solid: false });
      [[u, .18, .005], [mul(u, -1), .18, .005], [r, .005, .18], [mul(r, -1), .005, .18]].forEach(([d, w, h]) => facing(along(along(at, f, .12), d, .095), f, w, h, .09, FIT, o));
      lamps.push({ p: along(at, f, .09), n: f, e: 6, g: 4, inner: Math.cos(16 * Math.PI / 180), outer: Math.cos(34 * Math.PI / 180) });
    });
    planOnly = true; quad([-FAR, 0, END + .03], [FAR, 0, END + .03], [FAR, .5, END + .03], [-FAR, .5, END + .03], WHITE, { face: [0, 0, -1], cell: .6, solid: false }); planOnly = false; // where the view from above stops
    above(() => {
      const top = (x0, x1, z0, z1, cell) => quad([x0, H, z0], [x1, H, z0], [x1, H, z1], [x0, H, z1], TOP, { ...dn, cell });
      top(-W, W, 0, 1.93, .14); top(-W, W, 1.93, 5.32, .5); top(-W, W, 5.32, S0, .09); // one flat ceiling over the stage and the kumiko
      PORTAL.forEach(([z0, z1, w, h], i) => { // the kumiko overhead, each bay a little higher than the one in front, open above up to the ceiling
        quad([-w, h, z0], [w, h, z0], [w, h, z1], [-w, h, z1], TIMBER, { face: [0, -1, 0], mat: KUMIKO, e: .45, cell: .2 });
        box(0, h - .02, z0 + (i ? .05 : 0), w * 2 + .1, .12, .09, TIMBER, beam); if (i === 2) box(0, h - .02, z1, w * 2 + .1, .12, .1, TIMBER, beam);
      });
      ROOF.forEach(([x, z, xx, zz]) => { const lo = Math.min(z, zz), h = PORTAL.find(b => lo >= b[0] - .01 && lo < b[1] - .01)[3]; [-1, 1].forEach(s => bar3([s * x, h, z], [s * xx, h, zz], [0, -1, 0], .05, .03, TIMBER)); });
      [-2.9, -1.75, -.6, .6, 1.75, 2.9].forEach(x => { box(x, 2.71, 5.32, .02, .08, .02, FIT, loose); lamps.push({ p: [x, 2.66, 5.38], n: norm([0, 1, .55]), e: .012, g: 5, warm: 1 }); }); // light spilling over the last beam onto the ceiling
      quad([-W, H, S0], [W, H, S0], [WR, H, S1], [-WR, H, S1], TOP, { ...dn, cell: .12 });
      box(0, H - .03, 6.3, 5.85, .06, .1, DARK, { cell: .5 }); // camera track, 5850 long, on the ceiling

      /* ---------- The breakout area ----------
         Behind the last row: the kitchen, between two timber-clad blocks, with passages round the outside. Positions are measured from the
         floor plan AV-LAY-05-001; heights, finishes and the ceiling are judged from photos. Two oak tables stand where the plan shows one; the rugs are left out. */
      const Z0 = 10.88, Z1 = 15.14, L0 = -3.465, L1 = -4.38, K0 = 3.51, K1 = 4.41, BACK = 18.9, LEDGE = 2.38; // the blocks' ends, the kitchen's face, and each block's inner and outer side
      [-1, 1].forEach(s => top(Math.min(s * WR, s * FAR), Math.max(s * WR, s * FAR), 0, S1, .7));
      const RAFT = [[7.73, 9.81, 2.75], [10.01, 12.1, 2.9], [12.3, 14.4, 3.05]]; let z = S1; // the louvred ceiling (C09 on the ceiling plan): three trays lit from above, each a little wider than the last
      RAFT.forEach(([a, b, r]) => {
        top(-FAR, FAR, z, a, .3); z = b;
        [-1, 1].forEach(s => { quad([s * r, H, a], [s * FAR, H, a], [s * FAR, H, b], [s * r, H, b], TOP, { ...dn, cell: .4 }); box(s * (r + .05), H - .02, (a + b) / 2, .1, .2, b - a + .2, TOP, { cell: .4 }); quad([s * r, H, a], [s * r, H, b], [s * r, H + .26, b], [s * r, H + .26, a], TOP, { face: [-s, 0, 0], cell: .5 }); });
        [[a, 1], [b, -1]].forEach(([q, w]) => { box(0, H - .02, q - w * .05, r * 2, .2, .1, TOP, { cell: .4 }); quad([-r, H, q], [r, H, q], [r, H + .26, q], [-r, H + .26, q], TOP, { face: [0, 0, w], cell: .5 }); });
        quad([-r, H + .26, a], [r, H + .26, a], [r, H + .26, b], [-r, H + .26, b], [1, .95, .88], { face: [0, -1, 0], mat: LIGHT, e: 2.2, cell: 1 });
        for (let i = 0; i < 10; i++) lamps.push({ p: [r * ((i % 5) * .4 - .8), H - .13, mix(a, b, i < 5 ? .27 : .73)], n: [0, -1, 0], e: .34, g: 5 }); // what comes down between the louvres
        for (let i = 1; i < 10; i++) box(0, H + .02, a + (b - a) * i / 10, r * 2, .2, .03, TOP, { cell: .5, skip: 'xY' });
      });
      top(-FAR, FAR, z, BACK, .4);
      // Timber cladding from (x0, z0) to (x1, z1), looking along n: ribs, a ledge, and above it a fluted band lit from the ledge
      const band = (x0, z0, x1, z1, n) => { const l = Math.hypot(x1 - x0, z1 - z0), k = Math.max(1, Math.round(l / .45));
        box((x0 + x1) / 2 + n[0] * .03, LEDGE + .02, (z0 + z1) / 2 + n[2] * .03, Math.abs(x1 - x0) || .07, .045, Math.abs(z1 - z0) || .07, TIMBER, { mat: WOOD, cell: .5 });
        quad([x0, LEDGE + .04, z0], [x1, LEDGE + .04, z1], [x1, H, z1], [x0, H, z0], TIMBER, { face: n, mat: BAND, e: .55, cell: .3 });
        for (let i = 0; i < k; i++) { const t = (i + .5) / k; lamps.push({ p: [mix(x0, x1, t) + n[0] * .07, LEDGE + .06, mix(z0, z1, t) + n[2] * .07], n: norm([n[0], 2, n[2]]), e: .03, g: 5, warm: 1 }); } };
      const ribs = (x0, z0, x1, z1, n, mat = RIBS, y0 = 0, y1 = LEDGE) => quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], TIMBER, { face: n, mat, cell: .25 });
      const E = [1, 0, 0], O = [-1, 0, 0], F = [0, 0, -1], NZ0 = 12.38, NZ1 = 12.8, MIDZ = 12.95; // NZ: the pass-through in the block on the right
      ribs(L0, Z0, L0, MIDZ, E); ribs(L0, MIDZ, L0, Z1, E, BROKEN); band(L0, Z0, L0, Z1, E);
      ribs(K0, Z0, K0, NZ0, O); ribs(K0, NZ0, K0, NZ1, O, RIBS, 0, .8); ribs(K0, NZ0, K0, NZ1, O, RIBS, 2.1); ribs(K0, NZ1, K0, Z1, O, BROKEN); band(K0, Z0, K0, Z1, O);
      [[L1, L0], [K0, K1]].forEach(([a, b]) => { ribs(a, Z0, b, Z0, F); band(a, Z0, b, Z0, F); });
      [[L1, O], [K1, E]].forEach(([x, n]) => { ribs(x, Z0, x, 16.29, n); band(x, Z0, x, 16.29, n); });
      { const wood = { mat: WOOD, cell: .25 }, a = [K0, .8, NZ0], d = K1 - .06; // inside the pass-through: plain timber with a small lamp
        quad(a, [K0, .8, NZ1], [d, .95, NZ1], [d, .95, NZ0], TIMBER, { ...wood, face: [0, 1, 0] }); quad([K0, 2.1, NZ0], [K0, 2.1, NZ1], [d, 2.1, NZ1], [d, 2.1, NZ0], TIMBER, { ...wood, face: [0, -1, 0] });
        [[NZ0, 1], [NZ1, -1]].forEach(([q, s]) => quad([K0, .8, q], [d, .8, q], [d, 2.1, q], [K0, 2.1, q], TIMBER, { ...wood, face: [0, 0, s] })); quad([d, .8, NZ0], [d, .8, NZ1], [d, 2.1, NZ1], [d, 2.1, NZ0], TIMBER, { ...wood, face: O });
        const at = [3.95, 1.72, 12.59]; pipe([3.95, 1.94, 12.59], [0, 1, 0], .32, .006, DARK, loose); turned(at[0], at[2], [[1.62, .05], [1.7, .045], [1.8, .012]], 12, [1, .93, .82], { mat: LIGHT, solid: false }); lamps.push({ p: [3.95, 1.6, 12.59], n: [0, -1, 0], e: .1, g: 5, warm: 1 }, { p: [3.9, 1.7, 12.59], n: [-1, 0, 0], e: .03, g: 5, warm: 1 }); }
      // The kitchen: orange cupboards round an open worktop
      const OR = [.92, .175, .025], X0 = -2.53, X1 = 2.59, N0 = -1.78, N1 = 1.82, UP = 2.21, HEAD = 1.86, WORK = .92, DEEP = .62, steel = [.4, .4, .39], grey = [.4, .4, .41];
      ribs(L0, Z1, X0, Z1, F, BROKEN); ribs(X1, Z1, K0, Z1, F, BROKEN); ribs(X0, Z1, X1, Z1, F, VENT, UP, LEDGE); band(L0, Z1, K0, Z1, F);
      quad([X0, 0, Z1 + .012], [N0, 0, Z1 + .012], [N0, UP, Z1 + .012], [X0, UP, Z1 + .012], DARK, { face: F, cell: 1 }); quad([N1, 0, Z1 + .012], [X1, 0, Z1 + .012], [X1, UP, Z1 + .012], [N1, UP, Z1 + .012], DARK, { face: F, cell: 1 });
      const door = (a, b, y0, y1) => quad([a + .004, y0 + .004, Z1], [b - .004, y0 + .004, Z1], [b - .004, y1 - .004, Z1], [a + .004, y1 - .004, Z1], OR, { face: F, mat: SATIN, cell: .2 });
      door(X0, N0, .08, UP); door(N1, X1, .08, UP); [0, 1, 2].forEach(i => door(mix(N0, N1, i / 3), mix(N0, N1, (i + 1) / 3), HEAD, UP)); for (let i = 0; i < 6; i++) door(mix(N0, N1, i / 6), mix(N0, N1, (i + 1) / 6), .08, WORK - .05);
      quad([N0, HEAD, Z1 + .012], [N1, HEAD, Z1 + .012], [N1, UP, Z1 + .012], [N0, UP, Z1 + .012], DARK, { face: F, cell: 1 }); quad([N0, 0, Z1 + .012], [N1, 0, Z1 + .012], [N1, WORK, Z1 + .012], [N0, WORK, Z1 + .012], DARK, { face: F, cell: 1 });
      quad([X0, 0, Z1 - .001], [X1, 0, Z1 - .001], [X1, .08, Z1 - .001], [X0, .08, Z1 - .001], steel, { face: F, cell: .5 });
      box(0.02, WORK - .022, Z1 + DEEP / 2 - .01, N1 - N0, .045, DEEP + .02, steel, { cell: .2, mat: SATIN, skip: 'x' });
      quad([N0, WORK, Z1 + DEEP], [N1, WORK, Z1 + DEEP], [N1, HEAD, Z1 + DEEP], [N0, HEAD, Z1 + DEEP], grey, { face: F, cell: .18 }); quad([N0, HEAD, Z1], [N1, HEAD, Z1], [N1, HEAD, Z1 + DEEP], [N0, HEAD, Z1 + DEEP], grey, { face: [0, -1, 0], cell: .3 });
      [[N0, E], [N1, O]].forEach(([x, n]) => quad([x, WORK, Z1], [x, WORK, Z1 + DEEP], [x, HEAD, Z1 + DEEP], [x, HEAD, Z1], OR, { face: n, mat: SATIN, cell: .2 }));
      box(0.02, HEAD - .02, Z1 + .2, N1 - N0, .04, .03, FIT, { cell: .5 }); [0, 1, 2, 3].forEach(i => box(mix(N0 + .02, N1 - .02, i / 3), (HEAD + 1.4) / 2, Z1 + .42, .03, HEAD - 1.4, .4, FIT, { cell: .3 })); box(0.02, 1.4, Z1 + .42, N1 - N0, .025, .4, FIT, { cell: .25 }); // shelves
      for (let i = 0; i < 9; i++) turned(-.45 + i * .105, Z1 + .33, [[1.415, .022], [1.45, .036], [1.5, .042]], 8, [.82, .81, .79], { solid: false }); // white cups on the middle shelf
      for (let i = 0; i < 12; i++) { const s = i < 6 ? -1.55 + i * .09 : .75 + (i - 6) * .09; turned(s, Z1 + .33, [[1.415, .028], [1.52, .032]], 8, [.5, .53, .54], { solid: false }); } // and glasses either side
      [-1.45, 1.5].forEach(x => tube([[x, WORK, Z1 + .5, .014], [x, WORK + .24, Z1 + .5, .014], [x, WORK + .31, Z1 + .43, .013], [x, WORK + .27, Z1 + .34, .012]], 8, 8, [.6, .6, .6], { mat: SATIN, solid: false })); // taps
      [-1.2, -.6, 0, .6, 1.2].forEach(x => lamps.push({ p: [x, HEAD - .05, Z1 + .12], n: norm([0, -1, .5]), e: .07, g: 5 }));
      [[L0 + .03, 13.2], [K0 - .03, 13.6]].forEach(([x, q]) => box(x, 1.05, q, .03, .42, .03, [.07, .045, .035], loose)); [-2.62, 2.68].forEach(x => box(x, 1.05, Z1 - .03, .03, .42, .03, [.07, .045, .035], loose)); // door handles
      // Two bare oak tables, end to end, from photos: a plain top on four tapered blades that lean out to the corners, with a dark rail between
      [-1.01, 1.01].forEach(tx => { const tz = 12.75, TL = 2, TD = .92, TOPY = .74, OAKY = [.68, .44, .23], wood = { mat: WOOD, cell: .12 };
        box(tx, TOPY - .019, tz, TL, .038, TD, OAKY, { ...wood, cell: .1 });
        [-1, 1].forEach(sx => { [-1, 1].forEach(sz => { const hi = TOPY - .038, t = [tx + sx * .56, hi, tz + sz * .2], f = [tx + sx * .84, 0, tz + sz * .36];
            const a = norm([sx * .28, 0, sz * .16]), n = [-a[2], 0, a[0]], at = (q, w, d) => add(q, add(mul(a, w), mul(n, d)));
            const T = [at(t, -.1, -.024), at(t, .1, -.024), at(t, .1, .024), at(t, -.1, .024)], B = [at(f, -.03, -.019), at(f, .03, -.019), at(f, .03, .019), at(f, -.03, .019)];
            [[0, 1, mul(n, -1)], [1, 2, a], [2, 3, n], [3, 0, mul(a, -1)]].forEach(([i, j, face]) => quad(B[i], B[j], T[j], T[i], OAKY, { ...wood, face })); });
          box(tx + sx * .56, TOPY - .075, tz, .05, .05, .44, DARK, loose); });
        box(tx, TOPY - .12, tz, 1.12, .035, .035, DARK, loose); });
      // Round the outside: on the left a wall of windows with the blinds down; on the right a pale wall, a glazed opening and a line of light
      quad([-FAR, 0, BACK], [-FAR, 0, 0], [-FAR, H - .16, 0], [-FAR, H - .16, BACK], [.8, .92, 1], { face: E, mat: BLIND, e: 1, g: 9, cell: .9 }); quad([-FAR, H - .16, BACK], [-FAR, H - .16, 0], [-FAR, H, 0], [-FAR, H, BACK], WHITE, { face: E, cell: .6 });
      const PALE = [.6, .59, .56], wallR = (a, b, y0 = 0, y1 = H) => quad([FAR, y0, a], [FAR, y0, b], [FAR, y1, b], [FAR, y1, a], PALE, { face: O, mat: PLASTER, cell: .35 }); wallR(0, 8.2); wallR(10.4, BACK); wallR(8.2, 10.4, 2.2);
      quad([FAR + .12, 0, 8.2], [FAR + .12, 0, 10.4], [FAR + .12, 2.2, 10.4], [FAR + .12, 2.2, 8.2], [.2, .25, .28], { face: O, mat: SATIN, cell: .4 }); [8.22, 9.3, 10.38].forEach(q => box(FAR + .06, 1.1, q, .05, 2.2, .05, DARK, loose)); box(FAR + .06, 2.18, 9.3, .05, .05, 2.2, DARK, loose);
      [[-1, 0, 1], [1, 0, 1], [-1, BACK, -1], [1, 15.7, -1]].forEach(([s, q, w]) => quad([s * W, 0, q], [s * FAR, 0, q], [s * FAR, H, q], [s * W, H, q], WHITE, { face: [0, 0, w], mat: PLASTER, cell: .5 }));
      quad([5.6, H - .004, 4], [5.64, H - .004, 4], [5.64, H - .004, 15.6], [5.6, H - .004, 15.6], [1, .95, .88], { face: [0, -1, 0], mat: LIGHT, cell: 4, solid: false }); for (let q = 4.4; q < 15.6; q += .8) lamps.push({ p: [5.62, H - .02, q], n: [0, -1, 0], e: .3, g: 5 });
      // The red sculpture by the window: wide ribbons, looped through each other. Each point: across, up, towards the room, half the ribbon's width, and its turn in degrees (0 flat on, 90 edge on)
      { const CX = -5.55, CZ = 8.95, RED = [.78, .016, .022], at = (u, y, d) => [CX + d * 1.1, .34 + (y - .3) * 1.08, CZ - u * 1.12]; box(CX, .16, CZ, .95, .32, 1.75, [.02, .02, .022], { cell: .3 });
        const ribbon = (list, mid, closed = true) => { const n = list.length, g = t => { const x = closed ? (t % 1 + 1) % 1 * n : Math.max(0, Math.min(1, t)) * (n - 1), i = Math.floor(x), f = x - i, p = k => closed ? list[(k + n * 2) % n] : list[Math.max(0, Math.min(n - 1, k))];
              return list[0].map((_, k) => { const a = p(i - 1)[k], b = p(i)[k], c = p(i + 1)[k], e = p(i + 2)[k]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - e + f * (3 * (b - c) + e - a))); }); };
          const point = (s, t) => { const q = g(t), b = g(t + .01), a = g(t - .01), T = norm(sub(b.slice(0, 3), a.slice(0, 3))), D = norm(sub([0, 0, 1], mul(T, T[2]))), R = cross(T, D), w = q[4] * Math.PI / 180, M = add(mul(R, Math.cos(w)), mul(D, Math.sin(w))), K = cross(T, M), v = s * Math.PI * 2; return add(q.slice(0, 3), add(mul(M, Math.cos(v) * q[3] * 1.3), mul(K, Math.sin(v) * .035))); };
          const line = Array.from({ length: 61 }, (_, i) => at(...g(i / 60).slice(0, 3)));
          skin((s, t) => at(...point(s, t)), 18, 84, RED, p => { let best = line[0], d = 9; for (const q of line) { const l = len(sub(p, q)); if (l < d) { d = l; best = q; } } return sub(p, best); }, { mat: GLOSS }); };
        ribbon([[.1, 1.5, .05, .12, 20], [.45, 1.42, .1, .1, 50], [.64, 1.05, .05, .13, 80], [.6, .62, -.08, .2, 75], [.32, .42, -.12, .2, 80], [.06, .58, 0, .12, 60], [-.06, .95, .16, .1, 20], [-.04, 1.3, .14, .1, 10]]);
        ribbon([[-.1, 1.62, -.16, .15, 60], [-.36, 1.46, -.14, .12, 80], [-.6, 1.14, -.04, .13, 45], [-.64, .78, .06, .15, 20], [-.42, .45, .14, .14, 15], [-.08, .4, .2, .13, 20], [.18, .62, .22, .13, 10], [.1, .84, .16, .12, -20], [-.16, .7, .1, .06, 10], [-.34, .9, .04, .07, 50], [-.2, 1.16, .06, .13, 30], [.1, 1.4, -.1, .14, 60], [.22, 1.6, -.2, .13, 70]]);
        ribbon([[.2, 1.5, -.22, .1, 40], [.14, 1.2, -.24, .17, 10], [.02, .85, -.2, .16, 10], [-.1, .5, -.12, .12, 30]], 0, false); }
    });
    // House lights, from photos of the room: white saucer lights on the ceiling between the kumiko and the slatted raft,
    // and a row of downlights in the ceiling next to the LED wall. (House lights also light the kumiko from behind.)
    // They stay in the view from above, so the Lighting page shows them.
    [[-3.3, 6.2, .26], [-1.95, 5.85, .2], [-.65, 5.7, .27], [.65, 5.85, .19], [1.95, 5.7, .3], [3.3, 6.2, .23], // the outer two sit behind the corner spots
     [-3.7, 6.75, .22], [-2.55, 6.6, .3], [-1.3, 6.8, .18], [0, 6.62, .3], [1.3, 6.8, .2], [2.55, 6.6, .28], [3.7, 6.75, .2]].forEach(([x, z, r]) => {
      const y = H, a = (r / .25) ** 2; fittings.push([5, [x, y - .26, z]]);
      turned(x, z, [[y - .262, 0], [y - .26, r * .5], [y - .252, r * .86], [y - .238, r * .975]], 24, [1, .93, .82], { mat: LENS + 5, down: 1, solid: false });
      turned(x, z, [[y - .24, r * .97], [y - .228, r], [y - .215, r * .93], [y - .19, r * .6], [y - .17, r * .46]], 24, FIT, { solid: false, steps: 5 }); turned(x, z, [[y - .18, r * .45], [y - .02, r * .45], [y - .005, 0]], 16, FIT, { solid: false, steps: 4 });
      [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5]].forEach(([i, k]) => lamps.push({ p: [x + i * r, y - .27, z + k * r], n: [0, -1, 0], e: .13 * a, g: 5 }));
      lamps.push({ p: [x, y - .16, z], n: [0, 1, 0], e: .02 * a, g: 5 });
      [0, 1, 2, 3].forEach(i => { const q = i * Math.PI / 2; lamps.push({ p: [x + Math.cos(q) * r * 1.05, y - .2, z + Math.sin(q) * r * 1.05], n: norm([Math.cos(q), 1.2, Math.sin(q)]), e: .03 * a, g: 5 }); }); // the rim, which lights the ceiling round it
    });
    [[-2.9, .12], [-1.9, .2], [-.6, .1], [.6, .1], [1.9, .2], [2.9, .12]].forEach(([x, r]) => { fittings.push([5, [x, H - .02, .6]]); disc([x, H - .01, .6], [0, -1, 0], r, [1, .93, .82], { mat: LENS + 5, solid: false }); lamps.push({ p: [x, H - .03, .6], n: [0, -1, 0], e: 11 * r * r, g: 5 }); }); // flush downlights

    // The lectern, from photos: a faceted white shell, narrow at the floor, widest at a crease about 0.42 m up, a little narrower at the top.
    // The top slopes down from the audience side to the presenter side. The presenter side is open: a sloped deck with the
    // presenter's monitor, a shelf, a cubby and a cupboard door at the bottom. Audience side is +z.
    {
      const X = -1.5, Z = 1.75, P = (u, y, v) => [X + u, y, Z + v], mid = P(0, .55, 0), LEC = [.72, .7, .67], o = { cell: .1 };
      const tri = (a, b, c) => { const cen = mul(add(a, add(b, c)), 1 / 3); quad(a, b, c, c, LEC, { ...o, face: sub(cen, mid) }); };
      // rings go round: front left, front right, right, back right, back left, left
      const foot = [P(-.19, 0, .19), P(.19, 0, .19), P(.23, 0, -.01), P(.2, 0, -.21), P(-.2, 0, -.21), P(-.23, 0, .01)];
      const waist = [P(-.3, .46, .28), P(.3, .4, .28), P(.39, .42, .01), P(.31, .36, -.27), P(-.31, .4, -.27), P(-.39, .44, -.01)];
      const top = [P(-.28, 1.18, .25), P(.28, 1.18, .25), P(.31, 1.1, .02), P(.29, 1.0, -.26), P(-.29, 1.0, -.26), P(-.31, 1.1, .02)];
      for (let k = 0; k < 6; k++) { const n = (k + 1) % 6;
        tri(foot[k], foot[n], waist[k % 2 ? n : k]); tri(waist[k], waist[n], foot[k % 2 ? k : n]); // lower band, closed all round (the cupboard door at the back)
        if (k !== 3) { tri(waist[k], waist[n], top[k % 2 ? k : n]); tri(top[k], top[n], waist[k % 2 ? n : k]); } // upper band, open on the presenter side
      }
      // Inside, seen from the presenter: cubby back, shelves, the sloped deck, the monitor
      const IN = [.5, .49, .46], back = { ...o, face: [0, 0, -1] }, flat = { ...o, ...up };
      quad(P(-.27, .4, -.04), P(.27, .4, -.04), P(.27, .95, -.04), P(-.27, .95, -.04), IN, back);             // back of the cubby
      quad(P(-.28, .4, -.27), P(.28, .36, -.27), P(.28, .4, -.04), P(-.28, .4, -.04), IN, flat);              // cubby floor (top of the cupboard)
      quad(P(-.28, .74, -.24), P(.28, .74, -.24), P(.28, .74, -.04), P(-.28, .74, -.04), IN, flat);            // shelf
      quad(P(-.27, .95, -.24), P(.27, .95, -.24), P(.27, 1.15, .22), P(-.27, 1.15, .22), IN, flat);            // sloped deck
      quad(P(-.28, 1.0, -.26), P(.28, 1.0, -.26), P(.28, .95, -.24), P(-.28, .95, -.24), LEC, back);           // front lip of the deck
      const f = norm([0, .92, -.4]), m = P(-.03, 1.08, .02); // square to the deck
      facing(m, f, .46, .29, .03, [.012, .012, .014]); facing(along(m, f, .016), f, .42, .24, .002, [.02, .05, .03]); // the monitor and its screen
    }

    // People, kept plain: no faces. way: 1 looks along +z, -1 towards the LED wall
    const SKIN = [[.47, .29, .205], [.38, .22, .145], [.23, .12, .075], [.52, .34, .25], [.15, .08, .05], [.42, .25, .17]], HAIR = [[.03, .02, .016], [.09, .045, .022], [.016, .014, .014], [.2, .12, .06], [.05, .03, .02], [.24, .22, .2]];
    const TOPS = [[.2, .05, .06], [.05, .085, .15], [.5, .47, .42], [.065, .1, .075], [.25, .17, .1], [.085, .075, .12], [.02, .022, .028], [.36, .17, .14], [.17, .185, .2]], cloth = { mat: CLOTH };
    function headOf(x, y, z, way, k) { const face = SKIN[k % 6], hair = HAIR[(k * 5 + 2) % 6];
      turned(x, z, [[y - .2, .06], [y - .13, .05], [y - .06, .052]], 10, face); turned(x, z, [[y - .118, .012, .02, way * .03], [y - .105, .036, .048, way * .024], [y - .06, .056, .074, way * .008], [y, .069, .088], [y + .05, .07, .086], [y + .09, .046, .058], [y + .108, 0, 0]], 18, face, { steps: 12 });
      ball([x, y + .022, z - way * .022], [.08, .1, .09], 20, 12, hair, cloth); if (k % 3 === 1) ball([x, y - .06, z - way * .05], [.088, .13, .06], 12, 7, hair, cloth);
      [-1, 1].forEach(s => ball([x + s * .075, y - .005, z], [.012, .028, .018], 6, 3, face)); }
    const limb = (list, col, steps = 4) => tube(list, 8, steps, col, cloth);
    person = true;
    { const x = -1.5, z = 1.1, NAVY = [.022, .03, .05], TR = [.035, .035, .042]; // the presenter, hands on the lectern
      turned(x, z, [[.86, .165, .115], [1.0, .16, .115], [1.2, .185, .125], [1.36, .205, .12], [1.45, .17, .095], [1.49, .08, .07], [1.51, .055, .055]], 18, NAVY, { ...cloth, steps: 12 }); headOf(x, 1.68, z, 1, 3);
      [-1, 1].forEach(s => { limb([[x + s * .09, .92, z, .095], [x + s * .1, .5, z + .01, .07], [x + s * .105, .07, z - .01, .052]], TR, 5); ball([x + s * .11, .04, z + .05], [.045, .042, .13], 10, 5, [.02, .015, .012]);
        limb([[x + s * .13, 1.44, z, .03], [x + s * .185, 1.405, z, .06], [x + s * .245, 1.16, z - .02, .05], [x + s * .2, 1.07, z + .24, .038]], NAVY, 6); ball([x + s * .19, 1.06, z + .28], [.036, .028, .052], 8, 5, SKIN[3]); }); }
    person = false;
    // Audience. Pale ash sled chairs (from the photo) in three blocks of three with two aisles. The chairs show from above; the people do not.
    const seats = []; [2.7, 3.55, 4.4, 5.25, 6.1].forEach((z, r) => [-2.15, 0, 2.15].forEach(b => [-.58, 0, .58].forEach(o => seats.push([b + o, z, r]))));
    seats.forEach(([x, z]) => {
      const ash = { mat: WOOD, cell: .22, seat: 1, w: .47, h: .2 };
      box(x, .449, z, .43, .016, .41, ASH, ash);
      const back = k => (s, t) => { const a = s * 2 - 1; return [x + a * .235, .605 + t * .215, z + .235 + (t - .5) * .035 - .05 * a * a + k]; }; // curved round the sitter
      skin(back(-.007), 6, 1, ASH, () => [0, 0, -1], ash); skin(back(.007), 6, 1, ASH, () => [0, 0, 1], ash); skin((s, t) => back(mix(-.007, .007, t))(s, 1), 6, 1, ASH, () => [0, 1, 0], ash);
      [-1, 1].forEach(s => { const q = x + s * .222; tube([[q, .76, z + .19, .012], [q, .45, z + .19, .014], [q, .06, z + .235, .014], [q, .014, z + .2, .014], [q, .014, z - .18, .014], [q, .05, z - .215, .014], [q, .44, z - .17, .013]], 5, 12, ASH, ash); });
    });
    person = true;
    above(() => seats.forEach(([x, z, r], i) => {
      if ((i * 7 + r * 3) % 5 <= 1) return;
      const k = (i * 3 + r * 2) % 9, col = TOPS[k], TR = [[.03, .035, .055], [.02, .02, .022], [.12, .1, .08]][i % 3], lean = (rnd() - .5) * .04, w = .95 + rnd() * .1, h = (rnd() - .5) * .06, X = x + lean, Z = z + .05;
      turned(X, Z, [[.45, .175, .14, .02], [.58, .165, .13, .02], [.78, .18 * w, .125, .01], [.94, .205 * w, .115], [1.02 + h, .17, .095], [1.06 + h, .08, .07], [1.085 + h, .056, .056]], 16, col, { ...cloth, steps: 11 }); headOf(X + lean * .5, 1.25 + h, Z - .02, -1, i + r);
      [-1, 1].forEach(s => { limb([[X + s * .09, .52, Z, .085], [X + s * .1, .52, Z - .24, .074], [X + s * .105, .49, Z - .43, .062], [X + s * .105, .28, Z - .45, .052], [X + s * .105, .07, Z - .43, .042]], TR, 7); ball([X + s * .105, .035, Z - .48], [.042, .036, .115], 8, 4, [.02, .018, .017]);
        limb([[X + s * .12, 1.005 + h, Z, .028], [X + s * .18, .965 + h, Z, .058], [X + s * .235, .74, Z + .01, .048], [X + s * .12, .62, Z - .22, .036]], col, 6); ball([X + s * .1, .61, Z - .26], [.034, .027, .045], 7, 4, SKIN[(i + r) % 6]); });
    }));
    person = false;
    // What shows only from above, then what always shows, then the rest; and where each patch's light is stored
    patches.sort((p, q) => q.planOnly - p.planOnly || p.upper - q.upper); let count = 0; patches.forEach(f => { f.at = count; count += (f.nu + 1) * (f.nv + 1); });
    return { patches, lamps, fittings, count };
  }

  // What is stored for each point: [fader, colour], colour -1 for brightness only
  const CHANNELS = [[0, -1], [1, -1], [2, -1], [3, -1], [4, -1], [5, 0], [5, 1], [5, 2], [6, -1], [7, -1], [8, -1], [9, -1]];

  /* ---------- Drawing ---------- */
  const glsl = (list, name) => `float ${name}(vec2 p){float d=9.;${list.map(s => `d=min(d,seg(p,vec4(${s.map(v => v.toFixed(3)).join()})));`).join('')}return d;}`;
  const VS = `attribute vec3 p,n,c,l,t;uniform mat4 V;uniform vec3 E;uniform float flip;varying vec3 vp,vn,vc,vl,vt;varying float vd;
    void main(){vp=p;vn=n;vc=c;vl=l;vt=t;vec3 q=vec3(p.x,p.y*flip,p.z);vd=distance(q,E);gl_Position=V*vec4(q,1.);}`;
  const FS = `#extension GL_OES_standard_derivatives : enable
    precision highp float;varying vec3 vp,vn,vc,vl,vt;varying float vd;uniform sampler2D M,W;uniform vec2 size;uniform vec3 E,spots;uniform float sheen,dim,plan,pick,front,side,house,flip;
    float hash(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.7);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    // how much of a line of half width w, repeating every 1, covers this pixel
    float line(float x,float w){float f=max(fwidth(x),1e-4),d=abs(fract(x+.5)-.5);return mix(smoothstep(w+f*.7,w-f*.7,d),2.*w,smoothstep(.35,1.,f));}
    float tri(vec2 p,float w){float a=line(p.x,w),b=line(dot(p,vec2(.5,.866)),w),c=line(dot(p,vec2(-.5,.866)),w);return 1.-(1.-a)*(1.-b)*(1.-c);}
    float seg(vec2 p,vec4 s){vec2 a=p-s.xy,b=s.zw-s.xy;return length(a-b*clamp(dot(a,b)/dot(b,b),0.,1.));}
    ${glsl(SIDE, 'sides')}${glsl(ROOF, 'roofs')}
    vec3 film(vec3 x){x*=vec3(1.02,1.04,1.12);return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    vec3 mirror(float blur){vec2 q=gl_FragCoord.xy/size;vec3 s=vec3(0.);float w=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){float k=exp(-.35*float(i*i+j*j));s+=texture2D(M,q+vec2(float(i),float(j)*1.8)*blur/size).rgb*k;w+=k;}return pow(s/w,vec3(2.2));}
    // Clusters of triangles in the kumiko are filled with a star. Which ones is decided at the triangle's middle, so each is filled whole
    float filled(vec2 q){vec3 k=floor(vec3(q.x,dot(q,vec2(.5,.866)),dot(q,vec2(-.5,.866))));vec2 m=vec2(k.x+.5,(k.y+k.z+1.)/1.732);return step(.56,noise(m*vec2(.24,.2))*.6+noise(m*.55+9.)*.4);}
    void main(){
      float m=floor(vt.z+.5);vec3 c=vc,N=normalize(vn),I=normalize(vp-vec3(E.x,E.y*flip,E.z));
      if(flip<0.&&vp.y<.015)discard;
      if(m==4.){gl_FragColor=vec4(texture2D(W,vec2((vp.x+3.)/6.,(2.344-vp.y)/1.688)).rgb,1.);return;}
      // Light fittings: the lens glows with its fader; the fader in use lights its fittings up in the fader colour
      if(m>9.5&&m<29.){float lens=step(19.5,m),g=m-10.-10.*lens,lv=g<.5?spots.x:g<1.5?spots.y:g<2.5?spots.z:g<3.5?front:g<4.5?side:house,hi=1.-step(.5,abs(g-pick));
        vec3 k=lens>.5?film(vc*(.05+5.*lv*lv+.6*lv)):film(vc*(vl+.03+.12*plan)*dim);k=pow(k,vec3(1./2.2));
        gl_FragColor=vec4(mix(k,vec3(1.,.72,.28)*(1.15+.25*lens),.9*hi),1.);return;}
      // From above, the floor stops at the walls
      if(plan>.5&&m==1.&&(vp.z>10.2||abs(vp.x)>(vp.z<5.6?3.6:vp.z<7.23?3.6+.601*(vp.z-5.6):6.5)))discard;
      vec3 L=vl+.004;if(plan>.5&&vp.y>2.74)L=vec3(.2);
      if(m==6.)c*=.04+4.*house;
      else if(m==30.){ // the fluted band above the timber, lit from the ledge below it
        float x=vt.x/.085,q=fract(x),f=fwidth(x),s=mix(smoothstep(.0,.1,q)*smoothstep(.42,.32,q),.36,smoothstep(.2,.7,f)),y=vt.y;
        c=vc*L*.5+house*2.2*mix(vec3(1.3,.66,.24)*(.3+2.1*exp(-y*13.)),vec3(.62,.29,.1)*(.35+1.1*exp(-y*9.)),s);}
      else if(m==31.){ // daylight through white blinds: seams, the window bars' soft shadows, and the gaps between blinds
        float x=vp.z-8.95,gap=1.-smoothstep(.016,.024,abs(mod(x+.2,1.5)-.75)),bar=smoothstep(.17,.05,abs(mod(x+.9,1.5)-.75));
        c=vec3(.84,.98,1.06)*(1.04-.1*noise(vec2(vp.z*1.3,vp.y*.6)))*(1.-.2*bar);c*=1.-vec3(.34,.4,.44)*line(vp.y/.48+.1,.01);c=mix(c,vec3(.36,.6,.75)+.3*line(vp.y*30.,.25),gap*.8);}
      else if(m==3.){ // kumiko: the front of the lattice, its sides going back, and the lit space behind, each shifted as the eye moves
        bool roof=abs(N.y)>.5;vec2 P=roof?vp.xz:vp.zy,go=roof?I.xz/max(abs(I.y),.12):I.zy/max(abs(I.x),.12);float deep=roof?2.75-vp.y:3.6-abs(vp.x);
        vec2 B=P+go*deep*.75;float d=roof?roofs(vec2(abs(B.x),B.y)):sides(B);
        float g=.16+1.9*exp(-d*d/.007)+.8*exp(-d/.17);vec3 strip=mix(vec3(1.,.6,.3),vec3(1.,.82,.6),clamp(g*.8,0.,1.))*g*house*(roof?1.5:2.3);
        vec3 behind=strip+vec3(.7,.6,.5)*L*.22;
        vec2 q=P/.047,r=(P+go*.02)/.047;float fa=1.-smoothstep(.5,1.6,max(fwidth(q.x),fwidth(q.y))),F=mix(.3,filled(q),fa),R=mix(.3,filled(r),fa);
        float w=1.-(1.-tri(q,.055))*(1.-F*tri(q.yx*1.732,.085)),s=1.-(1.-tri(r,.07))*(1.-R*tri(r.yx*1.732,.11));
        c=mix(behind,vc*(L*.45+strip*.38),s);c=mix(c,vc*(L+strip*.1),w);}
      else{
        if(m==1.){float r=floor(vp.z/.15),k=vp.x/1.7+hash(vec2(r,3.))*7.,id=hash(vec2(r,floor(k)));c*=.8+.38*id;c.b*=.92+.16*hash(vec2(id*91.,r));
          float g=noise(vec2(vp.z*95.,vp.x*2.6+id*40.)),f=1.-smoothstep(2.,8.,vd);c*=1.+(g-.5)*.2*f;c*=1.-.5*max(line(vp.z/.15,.008),line(k,.0012));}
        else if(m==2.){float x=vt.x/.046,f=fwidth(x),q=fract(x),s=smoothstep(.0,.12,q)*smoothstep(.72,.6,q);s=mix(s,.62,smoothstep(.14,.45,f));float id=hash(vec2(floor(x),5.));id=mix(id,.5,smoothstep(.14,.45,f));
          c*=mix(.2,1.12,s)*(.82+.36*id);c*=1.+(noise(vec2(floor(x)*7.,vp.y*3.))-.5)*.14;}
        else if(m==32.){ // ribs that stop at different heights, with a rail at 0.92 m and shorter ones under it
          float x=vt.x/.052,f=fwidth(x),q=fract(x),n=floor(x),far=smoothstep(.14,.5,f),y=vp.y,a=hash(vec2(n,5.)),b=hash(vec2(n,9.)),e=max(fwidth(y),.002);
          float up=smoothstep(-e,e,y-(a<.4?.92:1.08+.5*b)),low=step(.3,b)*smoothstep(e,-e,y-(.2+.7*a))*step(y,.92),on=mix(max(up,low),smoothstep(.85,1.6,y)*.6+.4,far);
          float s=mix(smoothstep(.0,.12,q)*smoothstep(.72,.6,q),.62,far);c*=mix(.82,mix(.22,1.12,s),on)*(.84+.32*mix(a,.5,far));c*=1.+(noise(vec2(n*7.,y*3.))-.5)*.14;
          float rail=smoothstep(.026+e,.026-e,abs(y-.92));c=mix(c,vc*1.08,rail);c*=1.-.45*smoothstep(.0,.02,.894-y)*smoothstep(.05,.02,.894-y);}
        else if(m==33.){float x=vt.x/.05,s=mix(smoothstep(.0,.08,fract(x))*smoothstep(.56,.48,fract(x)),.5,smoothstep(.2,.7,fwidth(x)));c*=mix(.06,1.05,s);}
        else if(m==5.){float g=noise(vec2(vt.x*5.+vp.x*3.,vt.y*130.+vp.z*7.)),h=noise(vec2(vt.x*1.7+vp.z*2.,vt.y*26.+vp.x*3.));c*=1.+((g-.5)*.16+(h-.5)*.16)*(1.-smoothstep(2.,6.,vd));}
        else if(m==7.){bool up=abs(N.y)>.5;vec2 q=up?vp.xz:vec2(abs(N.z)>.5?vp.x:vp.z,vp.y);c*=.985+.03*noise(q*2.1);c*=1.-.22*max(line(q.x/1.8+.5,.0012),up?line(q.y/1.8+.25,.0012):line((q.y-.35)/2.1,.001));}
        else if(m==8.){float r=pow(1.-max(dot(-I,N),0.),3.);c*=.94+.12*noise(vec2(vp.x+vp.z,vp.y)*260.)*(1.-smoothstep(1.,4.,vd));c+=vc*r*.2;}
        c*=L;
        // Sheen: a soft reflection, stronger at a glancing angle
        if(sheen>.5&&m==1.){float f=pow(1.-max(-I.y,0.),5.);c=c*(1.-.25*f)+mirror(5.)*(.03+.36*f);}
        else if(m>33.5){ // satin cupboards and steel, and the gloss red sculpture: they catch the daylight and the lit ceiling
          vec3 R=reflect(I,N);float f=pow(1.-abs(dot(I,N)),5.),g=m-34.,w=smoothstep(.1,.9,-R.x),t=smoothstep(mix(.1,.55,g),mix(1.,.75,g),R.y);c+=(vec3(.8,.95,1.)*.5*w*step(vp.x,-3.6)+vec3(1.,.9,.78)*t*house*1.3)*mix(.025,.09,g)*(1.+3.*f);}
        else if(m==5.||m==0.){float f=pow(1.-max(dot(-I,N),0.),5.),s=max(reflect(I,N).y,0.);c+=L*(.02*s*s+.1*f);}
      }
      gl_FragColor=vec4(pow(film(c*dim),vec3(1./2.2)),1.);}`;

  let shared = null, stored = null; // the model and its light are the same for every picture of the room, so they are made once
  const model = () => {
    if (shared) return shared;
    const { patches, count, fittings } = build(), verts = new Float32Array(count * 12), index = []; let open = 0, first = 0, v = 0;
    patches.forEach(f => { const W = f.nu + 1;
      for (let j = 0; j <= f.nv; j++) for (let i = 0; i <= f.nu; i++, v++) { const q = (j * W + i) * 3, o = v * 12; for (let k = 0; k < 3; k++) { verts[o + k] = f.P[q + k]; verts[o + 3 + k] = f.N[q + k]; verts[o + 6 + k] = f.col[k]; } verts[o + 9] = i / f.nu * f.w; verts[o + 10] = j / f.nv * f.h; verts[o + 11] = f.mat; }
      for (let j = 0; j < f.nv; j++) for (let i = 0; i < f.nu; i++) { const q = f.at + j * W + i; index.push(q, q + 1, q + W + 1, q, q + W + 1, q + W); } if (!f.upper) open = index.length; if (f.planOnly) first = index.length; });
    return shared = { verts, index: new Uint32Array(index), first, open, count, fittings };
  };
  function light(count) { // each channel as numbers, once room-light.js has loaded; until then there is none
    if (stored || !root.ROOM_LIGHT) return stored;
    const raw = Uint8Array.from(atob(root.ROOM_LIGHT.data), c => c.charCodeAt(0));
    if (raw.length !== count * CHANNELS.length) { console.warn('room-light.js does not match sim.js: run tools/bake-room.js'); root.ROOM_LIGHT = null; return null; }
    return stored = root.ROOM_LIGHT.scale.map((s, c) => Float32Array.from(raw.subarray(c * count, (c + 1) * count), b => b * b / 65025 * s));
  }
  const GAIN = { spot: .72, front: .8, side: .7, house: 1.55, wall: .9 }, TINT = [1, .935, .85], DAY = [.42, .5, .58]; // how bright each light is at full, the colour of the stage lights, and the daylight, which no fader changes

  const RoomSim = canvas => {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl || !gl.getExtension('OES_standard_derivatives') || !gl.getExtension('OES_element_index_uint')) return null;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; } gl.attachShader(prog, s); }
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null; gl.useProgram(prog); gl.enable(gl.DEPTH_TEST);
    const { verts, index, first, open, count, fittings } = model(), still = gl.createBuffer(), glow = gl.createBuffer(), moving = gl.createBuffer(), lit = new Float32Array(count * 3).fill(.3);
    gl.bindBuffer(gl.ARRAY_BUFFER, still); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, glow); gl.bufferData(gl.ARRAY_BUFFER, lit, gl.DYNAMIC_DRAW);
    const U = Object.fromEntries(['V', 'E', 'M', 'W', 'size', 'sheen', 'dim', 'plan', 'pick', 'spots', 'front', 'side', 'house', 'flip'].map(n => [n, gl.getUniformLocation(prog, n)]));
    const parts = [['p', 0], ['n', 3], ['c', 6], ['t', 9]].map(([n, at]) => [gl.getAttribLocation(prog, n), at * 4]), atL = gl.getAttribLocation(prog, 'l'); parts.forEach(([l]) => gl.enableVertexAttribArray(l));
    const use = buffer => { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); parts.forEach(([l, at]) => gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 48, at)); };
    gl.uniform1i(U.M, 0); gl.uniform1i(U.W, 1); gl.clearColor(.01, .01, .012, 1);

    /* ---------- What is on the LED wall ---------- */
    const led = document.createElement('canvas'); led.width = 1280; led.height = 360;
    const g = led.getContext('2d', { willReadFrequently: true }), pictures = {};
    let changed = true, average = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; // the colour of each third of the wall
    const picture = src => {
      if (!pictures[src]) { const i = pictures[src] = new Image(); i.onload = () => changed = true; i.src = src; }
      return pictures[src].complete && pictures[src].naturalWidth ? pictures[src] : null;
    };
    const texture = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v)); return t; };
    texture(1); const tex = texture(0), fb = gl.createFramebuffer(), depth = gl.createRenderbuffer(); let rw = 0, rh = 0;
    function paintWall(wall) {
      g.fillStyle = '#000'; g.fillRect(0, 0, 1280, 360);
      const back = wall.background && picture(wall.background); if (back) g.drawImage(back, 0, 0, 1280, 360);
      wall.sources.forEach(s => { const i = picture(s.src); if (i) g.drawImage(i, (s.x - s.w / 2) * 12.8, (s.y - s.h / 2) * 3.6, s.w * 12.8, s.h * 3.6); });
      gl.activeTexture(gl.TEXTURE1);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, led);
        const d = g.getImageData(0, 0, 1280, 360).data, n = [0, 0, 0], sum = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        for (let i = 0; i < d.length; i += 4 * 97) { const t = Math.min(2, Math.floor(i / 4 % 1280 / 426.7)); n[t]++; for (let k = 0; k < 3; k++) sum[t][k] += (d[i + k] / 255) ** 2.2; }
        average = sum.map((a, t) => a.map(v => v / n[t]));
      } catch (e) { // the browser won't let the pictures be read here, so show a plain lit wall
        average = [0, 1, 2].map(() => [.22, .22, .22]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128]));
      }
      gl.activeTexture(gl.TEXTURE0);
    }
    const resize = (w, h) => { rw = w; rh = h; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
    // Adds the lights together at every point, by fader and by what is on the wall
    let mean = [.3, .3, .3]; // a fair light for the other cameras, which move and so have none stored
    function addUp(v) {
      const L = light(count); if (!L) return; const h = v.house * GAIN.house;
      for (let k = 0; k < 3; k++) { const s = GAIN.spot * TINT[k], a = v.left * s, b = v.center * s, c = v.right * s, d = v.front * GAIN.front * TINT[k], e = v.side * GAIN.side * TINT[k], [x, y, z] = average.map(a => a[k] * GAIN.wall), H = L[5 + k];
        for (let i = 0, o = k; i < count; i++, o += 3) lit[o] = L[0][i] * a + L[1][i] * b + L[2][i] * c + L[3][i] * d + L[4][i] * e + H[i] * h + L[8][i] * x + L[9][i] * y + L[10][i] * z + L[11][i] * DAY[k]; }
      mean = [.5, .42, .34].map(k => k * h + .11 * v.front + .03);
      gl.bindBuffer(gl.ARRAY_BUFFER, glow); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lit);
    }
    // The other cameras, as plain shapes
    let shapes = [];
    function block(x, y, z, w, h, d, col, turn) { const c = Math.cos(turn), s = Math.sin(turn), p = (i, j, k) => { const a = i * w / 2, b = k * d / 2; return [x + a * c - b * s, y + j * h / 2, z + a * s + b * c]; };
      [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 0, 1], [0, 1, 0], [1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]]].forEach(([u, v, n]) => [-1, 1].forEach(o => { const N = [n[0] * c - n[2] * s, n[1], n[0] * s + n[2] * c].map(q => q * o);
        [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([i, j]) => shapes.push(...p(...[0, 1, 2].map(k => u[k] * i + v[k] * j + n[k] * o)), ...N, ...col, 0, 0, PLAIN)); })); }

    /* ---------- One frame ----------
       cams: every camera as {n, x, y, z, yaw, tilt, width}, angles in degrees. yaw 0 looks at the LED wall. width: angle of view.
       light: each light from 0 to 1: left, center, right, front, side, house. fromAbove: leave out the ceiling, back wall and audience.
       The picture is only redrawn when something has changed. */
    let last = '', lastWall = '', lastLight = '', matrix = null;
    const frame = ({ cams, on, light: v, wall, fromAbove }) => {
      const w = Math.round(canvas.clientWidth * Math.min(root.devicePixelRatio || 1, 1.5)), h = Math.round(w * canvas.clientHeight / canvas.clientWidth); if (!w || !h) return;
      const wallKey = JSON.stringify(wall), ready = !!(stored || root.ROOM_LIGHT), key = JSON.stringify([cams, on, v, w, h, !!fromAbove, ready]) + wallKey; if (key === last && !changed) return; last = key;
      const repaint = changed || wallKey !== lastWall; if (repaint) { changed = false; lastWall = wallKey; paintWall(wall); }
      const lightKey = [v.left, v.center, v.right, v.front, v.side, v.house, ready].join(); if (repaint || lightKey !== lastLight) { lastLight = lightKey; addUp(v); }
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      shapes = [];
      cams.forEach(c => { if (c.n === on) return; const a = c.yaw * Math.PI / 180, fx = Math.sin(a), fz = -Math.cos(a), col = c.n < 3 ? [.72, .71, .69] : [.02, .02, .022];
        block(c.x, c.y, c.z, .17, .17, .2, col, a); block(c.x + fx * .13, c.y, c.z + fz * .13, .09, .09, .08, [.006, .006, .008], a); block(c.x, c.y + .14, c.z, .12, .12, .12, col, a); if (c.n > 4) block(c.x, (c.y + .2 + H) / 2, c.z, .06, H - c.y - .2, .06, col, a); });
      gl.bindBuffer(gl.ARRAY_BUFFER, moving); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shapes), gl.DYNAMIC_DRAW);
      const c = cams.find(c => c.n === on), a = c.yaw * Math.PI / 180, t = c.tilt * Math.PI / 180,
        f = [Math.sin(a) * Math.cos(t), Math.sin(t), -Math.cos(a) * Math.cos(t)], r = [Math.cos(a), 0, Math.sin(a)], u = cross(r, f), e = [c.x, c.y, c.z],
        sx = 1 / Math.tan(c.width * Math.PI / 360), sy = sx * w / h, near = c.near ?? (fromAbove ? 20 : .06), far = fromAbove ? 70 : 40, A = -(far + near) / (far - near), B = -2 * far * near / (far - near);
      matrix = [
        sx * r[0], sy * u[0], -A * f[0], f[0], sx * r[1], sy * u[1], -A * f[1], f[1], sx * r[2], sy * u[2], -A * f[2], f[2],
        -sx * dot(r, e), -sy * dot(u, e), A * dot(f, e) + B, -dot(f, e)];
      gl.uniformMatrix4fv(U.V, false, matrix); gl.uniform3fv(U.E, e); gl.uniform3f(U.spots, v.left, v.center, v.right); gl.uniform1f(U.front, v.front); gl.uniform1f(U.side, v.side); gl.uniform1f(U.house, v.house); gl.uniform1f(U.pick, v.pick ?? -1);
      gl.uniform1f(U.plan, fromAbove ? 1 : 0); gl.uniform1f(U.dim, fromAbove ? 1.25 : 1);
      const draw = () => {
        use(still); gl.enableVertexAttribArray(atL); gl.bindBuffer(gl.ARRAY_BUFFER, glow); gl.vertexAttribPointer(atL, 3, gl.FLOAT, false, 0, 0); gl.drawElements(gl.TRIANGLES, fromAbove ? open : index.length - first, gl.UNSIGNED_INT, fromAbove ? 0 : first * 4);
        if (shapes.length) { use(moving); gl.disableVertexAttribArray(atL); gl.vertexAttrib3fv(atL, mean); gl.drawArrays(gl.TRIANGLES, 0, shapes.length / 12); }
      };
      // The floor's reflection is drawn small, upside down, to a picture of its own
      if (!fromAbove) { const q = [Math.max(2, w >> 2), Math.max(2, h >> 2)]; if (q[0] !== rw || q[1] !== rh) resize(q[0], q[1]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, rw, rh); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, null); gl.uniform1f(U.sheen, 0); gl.uniform1f(U.flip, -1); gl.uniform2f(U.size, rw, rh); draw();
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, tex); }
      gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1f(U.sheen, fromAbove ? 0 : 1); gl.uniform1f(U.flip, 1); gl.uniform2f(U.size, w, h); draw();
    };
    frame.fittings = fittings;
    // Where a point in the room falls in the last picture, as % from the left and top
    frame.where = ([x, y, z]) => { const m = matrix, at = i => m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12]; if (at(3) <= .05) return null; return [(at(0) / at(3) + 1) * 50, (1 - at(1) / at(3)) * 50]; }; // null: behind the camera
    return frame;
  };
  Object.assign(RoomSim, { build, GROUPS, CHANNELS }); root.RoomSim = RoomSim;
})(typeof window === 'undefined' ? globalThis : window);

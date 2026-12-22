// Bygger verdenen: terreng, baner, bygninger, trær, tribune og lys.
// Kartkoordinater: x = meter øst, y = meter nord. I three.js blir det (x, høyde, -y).
const V = {};
V.rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4120);
V.touch = matchMedia('(pointer:coarse)').matches;
V.C = [60, 0]; V.HALF = 500;
V.banes = [
  { id: 'hoved', c: [94.2, 34.3], a: Math.atan2(11, 105), L: 105, W: 68 },
  { id: 'track', c: [0, 0], a: Math.atan2(99.3, -10.2), L: 100, W: 63 }
];
V.toLocal = (b, x, y) => { const dx = x - b.c[0], dy = y - b.c[1], c = Math.cos(b.a), s = Math.sin(b.a); return [dx * c + dy * s, -dx * s + dy * c]; };
V.toWorld = (b, u, v) => { const c = Math.cos(b.a), s = Math.sin(b.a); return [b.c[0] + u * c - v * s, b.c[1] + u * s + v * c]; };
V.TRIB = { u: 2, v: -36, len: 42, rows: 5, d: .8, h: .42 }; // tribunen, i hovedbanens koordinater

V.build = function (scene, D) {
  const T = THREE, H = V.banes[0], A = V.banes[1], rnd = V.rnd;
  const pts = f => { const r = []; for (let i = 0; i < f.length; i += 2) r.push([f[i], f[i + 1]]); return r; };
  const inside = (p, x, y) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
  V.inside = inside;
  const lam = (color, o) => new T.MeshLambertMaterial(Object.assign({ color }, o));
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const tex = (c, aniso = 8) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const add = (g, m, x = 0, h = 0, y = 0, par = scene, sh = true) => { const o = new T.Mesh(g, m); o.position.set(x, h, -y); o.castShadow = sh; o.receiveShadow = true; par.add(o); return o; };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);

  /* ---------- terreng ---------- */
  const hm = D.h, zz = hm.z0 + 5;
  const dem = (x, y) => {
    const n = hm.n, f = q => Math.max(0, Math.min(n - 1.001, (q + hm.r) / (2 * hm.r) * (n - 1)));
    const u = f(x), v = f(y), i = u | 0, j = v | 0, a = u - i, b = v - j, d = hm.d;
    return (d[j * n + i] * (1 - a) + d[j * n + i + 1] * a) * (1 - b) + (d[(j + 1) * n + i] * (1 - a) + d[(j + 1) * n + i + 1] * a) * b - zz;
  };
  const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const land = (x, y) => { const r = Math.max(Math.abs(x - V.C[0]), Math.abs(y)); return r < 430 ? 0 : dem(x, y) * smooth(430, 900, r); };
  V.land = land;
  { // fjell og fjord rundt
    const n = V.touch ? 120 : 170, g = new T.PlaneGeometry(2 * hm.r, 2 * hm.r, n, n), p = g.attributes.position, col = [], c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), r = Math.max(Math.abs(x - 60), Math.abs(y));
      let h = land(x, y); const abs = dem(x, y) + hm.z0; const sea = abs < 1 && r > 600;
      p.setZ(i, r < 440 ? -9 : h - (r < 560 ? .6 : 0));
      const e = dem(x + 60, y) - dem(x - 60, y), q = dem(x, y + 60) - dem(x, y - 60), sl = Math.hypot(e, q) / 120, k = rnd() * .05;
      if (sea) c.setRGB(.10, .22, .30); else if (sl > .55 || abs > 330) c.setRGB(.19 + k, .20 + k, .17 + k); else if (sl > .13 || abs > 110) c.setRGB(.07 + k * .6, .16 + k, .06 + k * .4); else c.setRGB(.17 + k, .24 + k, .10 + k);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.rotateX(-Math.PI / 2);
    add(g, new T.MeshLambertMaterial({ vertexColors: true }), 0, 0, 0, scene, false);
  }

  /* ---------- bakken nær stadion, malt fra kartet ---------- */
  const S = V.touch ? 2048 : 4096, k = S / (2 * V.HALF), [gc, g] = canvas(S, S);
  g.setTransform(k, 0, 0, -k, (V.HALF - V.C[0]) * k, V.HALF * k);
  const path = (ps, close = true) => { g.beginPath(); for (const p of ps) { p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); if (close) g.closePath(); } };
  g.fillStyle = '#6d8c46'; g.fillRect(-600, -600, 1300, 1300);
  const fill = (list, c) => { for (const rs of list || []) { path(rs.map(pts)); g.fillStyle = c; g.fill('evenodd'); } };
  fill(D.f, '#8fa651'); fill(D.g, '#3d5a2b');
  for (let i = 0; i < 26000; i++) { g.fillStyle = rnd() < .5 ? '#2f4a1c22' : '#c2cf7a1c'; const s = 1 + rnd() * 5; g.fillRect(V.C[0] - 500 + rnd() * 1000, -500 + rnd() * 1000, s, s); }
  g.globalCompositeOperation = 'destination-out'; fill(D.w, '#000'); g.globalCompositeOperation = 'source-over';
  fill([D.g.find(r => Math.abs(r[0][0] - 94.9) < .1)].filter(Boolean), '#3d5a2b');
  // asfalt: industri, parkering, plassen rundt aktivitetshuset
  g.fillStyle = '#7f7f7a';
  path([[[-105, 105], [185, 112], [180, 205], [-110, 200]]]); g.fill();
  path([[[38, 100], [140, 102], [215, 99], [246, 92], [240, 60], [214, 20], [212, 4], [150, 0], [143, 78], [41, 66]]]); g.fill();
  path([[[-150, 60], [-45, 70], [-42, -60], [-30, -120], [30, -110], [34, -90], [-20, -205], [-150, -205]]]); g.fill();
  path([[[40, -8], [146, 0], [146, -4], [100, -9], [44, -40], [36, -92], [28, -84], [44, -50]]]); g.fill();
  for (const p of D.p) { path([pts(p)]); g.fill(); }
  g.lineJoin = g.lineCap = 'round';
  for (const [w, c] of [[1.6, '#a3a08f'], [0, '#5e6063']]) for (const [rw, f] of D.r) { path([pts(f)], false); g.lineWidth = rw + w; g.strokeStyle = rw < 3.5 && !w ? '#74746f' : c; g.stroke(); }
  g.setLineDash([3, 6]); g.lineWidth = .25; g.strokeStyle = '#fff'; for (const [rw, f] of D.r) if (rw > 7) { path([pts(f)], false); g.stroke(); } g.setLineDash([]);
  g.strokeStyle = '#fffc'; g.lineWidth = .15; // p-plasser nord for hovedbanen
  for (let u = -46; u < 40; u += 2.6) for (const v of [39.5, 55]) { const a = V.toWorld(H, u, v), b = V.toWorld(H, u, v + 5); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  // løpebanen: rødt dekke, gress i sørsvingen, kulefelt i nord
  const oval = [[30, -81.2], [42.4, -63.2], [45.7, -46.8], [34.3, 59.4], [31.1, 72.4], [20.6, 82.6], [4.6, 86.6], [-7.4, 86.4], [-25.4, 81.1], [-33.4, 75.1], [-40.2, 68.5], [-41.1, 51.5], [-30.4, -56], [-25.5, -69.5], [-15, -80.5], [0, -86.5], [16, -87.5]];
  g.fillStyle = '#9a4638'; path([oval]); g.fill();
  const strip = (u0, u1, v0, v1, c) => { path([[V.toWorld(A, u0, v0), V.toWorld(A, u1, v0), V.toWorld(A, u1, v1), V.toWorld(A, u0, v1)]]); g.fillStyle = c; g.fill(); };
  strip(-58, 76, 33, 39.5, '#9a4638'); // langsiden i vest, 100 meter
  strip(-51.5, 51.5, -32.5, 32.5, '#8b8d88');
  { const c = V.toWorld(A, -51, 0); g.fillStyle = '#3f7a3a'; g.beginPath(); g.save(); g.translate(...c); g.rotate(A.a); g.ellipse(0, 0, 28, 31.5, 0, Math.PI / 2, Math.PI * 1.5); g.restore(); g.fill(); }
  g.fillStyle = '#cfc7b0'; { const c = V.toWorld(A, 55, 17); g.beginPath(); g.moveTo(...c); g.arc(c[0], c[1], 21, .35, 1.15); g.fill(); }
  g.strokeStyle = '#fff'; g.lineWidth = .12;
  V.RUN = { u0: 62, u1: -38, v0: 33, v1: 39.5 };
  { path([[V.toWorld(H, -55, -36), V.toWorld(H, 55, -36), V.toWorld(H, 55, 37), V.toWorld(H, -55, 37)]]); g.fillStyle = '#8b8d88'; g.fill(); }
  V.groundCanvas = gc;
  { // vannmaske
    const [mc, m] = canvas(1024, 1024); m.drawImage(gc, 0, 0, 1024, 1024); const d = m.getImageData(0, 0, 1024, 1024).data;
    V.water = (x, y) => { const i = Math.floor((x - V.C[0] + V.HALF) * 1.024), j = Math.floor((V.HALF - y) * 1.024); return i >= 0 && j >= 0 && i < 1024 && j < 1024 && d[(j * 1024 + i) * 4 + 3] < 128; };
  }
  {
    const pg = new T.PlaneGeometry(1000, 1000, 60, 60), p = pg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, land(p.getX(i) + V.C[0], p.getY(i)));
    pg.computeVertexNormals(); pg.rotateX(-Math.PI / 2);
    add(pg, new T.MeshLambertMaterial({ map: tex(gc, 16), alphaTest: .5 }), V.C[0], 0, 0, scene, false);
    const [wc, w] = canvas(256, 256); w.fillStyle = '#24434d'; w.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { w.fillStyle = ['#3b6670', '#1b353e', '#7fa3a855'][i % 3]; w.fillRect(rnd() * 256, rnd() * 256, 10 + rnd() * 40, 1.5); }
    const wt = tex(wc); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(90, 90); V.waterTex = wt;
    const wp = new T.PlaneGeometry(1000, 1000); wp.rotateX(-Math.PI / 2); add(wp, lam(0xffffff, { map: wt }), V.C[0], -1.1, 0, scene, false);
  }

  /* ---------- fotballbanene ---------- */
  const nets = (() => { const [c, n] = canvas(64, 64); n.strokeStyle = '#fff'; n.lineWidth = 4; n.strokeRect(0, 0, 64, 64); const t = tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; })();
  const netMat = (rx, ry, o = 1) => { const t = nets.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new T.MeshBasicMaterial({ map: t, transparent: true, side: T.DoubleSide, opacity: o, depthWrite: false, color: 0xdddddd }); };
  const white = lam(0xffffff), steel = lam(0x8b9296), dark = lam(0x2b3033), green = lam(0x4e9f45), conc = lam(0xa7a69f);
  V.lit = [];
  const goal = (gr, u, dir, w, h) => {
    const G = new T.Group(); G.position.set(u, 0, 0); G.rotation.y = dir > 0 ? 0 : Math.PI; gr.add(G); const r = .06, d = h * .8;
    const cyl = (l) => new T.CylinderGeometry(r, r, l, 8);
    for (const s of [-1, 1]) { add(cyl(h), white, 0, h / 2, s * w / 2, G); const b = add(cyl(d), white, d / 2, .05, s * w / 2, G); b.rotation.z = Math.PI / 2; const q = add(new T.PlaneGeometry(d, h), netMat(d * 5, h * 5, .5), d / 2, h / 2, s * w / 2, G, false); q.receiveShadow = false; }
    const bar = add(cyl(w), white, 0, h, 0, G); bar.rotation.x = Math.PI / 2;
    const bk = add(new T.PlaneGeometry(w, h), netMat(w * 5, h * 5, .5), d, h / 2, 0, G, false); bk.rotation.y = Math.PI / 2;
    const tp = add(new T.PlaneGeometry(d, w), netMat(d * 5, w * 5, .5), d / 2, h, 0, G, false); tp.rotation.x = Math.PI / 2;
    return G;
  };
  for (const b of V.banes) {
    const gr = b.g = new T.Group(); gr.position.set(b.c[0], 0, -b.c[1]); gr.rotation.y = b.a; scene.add(gr);
    const m = 2, big = !V.touch, q = big ? 30 : 18, cw = Math.round((b.L + 2 * m) * q), ch = Math.round((b.W + 2 * m) * q), [c, x] = canvas(cw, ch);
    x.fillStyle = b.id === 'hoved' ? '#41703f' : '#476f42'; x.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 60000; i++) { x.fillStyle = ['#1f55261c', '#7fb36a16', '#0c2a1016'][i % 3]; x.fillRect(rnd() * cw, rnd() * ch, 2 + rnd() * 7, 2 + rnd() * 7); }
    x.setTransform(q, 0, 0, q, cw / 2, ch / 2); x.strokeStyle = '#f4f6ee'; x.fillStyle = '#f4f6ee'; x.lineWidth = .12;
    const L = b.L / 2, W = b.W / 2; x.strokeRect(-L, -W, 2 * L, 2 * W); x.beginPath(); x.moveTo(0, -W); x.lineTo(0, W); x.stroke(); x.beginPath(); x.arc(0, 0, 9.15, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, .2, 0, 7); x.fill();
    for (const s of [-1, 1]) {
      x.strokeRect(s > 0 ? L - 16.5 : -L, -20.16, 16.5, 40.32); x.strokeRect(s > 0 ? L - 5.5 : -L, -9.16, 5.5, 18.32);
      x.beginPath(); x.arc(s * (L - 11), 0, .16, 0, 7); x.fill(); const t = Math.acos(5.5 / 9.15), o = s > 0 ? Math.PI : 0; x.beginPath(); x.arc(s * (L - 11), 0, 9.15, o - t, o + t); x.stroke();
      for (const v of [-1, 1]) { x.beginPath(); x.arc(s * L, v * W, 1, 0, 7); x.save(); x.clip(); x.stroke(); x.restore(); const p = add(new T.CylinderGeometry(.02, .02, 1.5, 6), white, s * L, .75, v * W, gr); const f = add(new T.PlaneGeometry(.4, .3), lam(0x4e9f45, { side: T.DoubleSide }), s * L + .2, 1.35, v * W, gr); }
      goal(gr, s * L, s, 7.32, 2.44);
    }
    const pl = new T.PlaneGeometry(b.L + 2 * m, b.W + 2 * m); pl.rotateX(-Math.PI / 2); add(pl, lam(0xffffff, { map: tex(c, 16), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 0, .03, 0, gr, false);
  }
  { // løpebanene som egne flater, så de er skarpe på nært hold
    const flat = (u, v, l, w, m, h) => { const p = new T.PlaneGeometry(l, w); p.rotateX(-Math.PI / 2); m.polygonOffset = true; m.polygonOffsetFactor = -6; m.polygonOffsetUnits = -6; add(p, m, u, h, v, A.g, false); };
    const [c, x] = canvas(256, 256); x.fillStyle = '#9a4638'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { x.fillStyle = i % 2 ? '#b8624f55' : '#5f241b55'; x.fillRect(rnd() * 256, rnd() * 256, 2, 2); } const t = tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(50, 2.5);
    flat(9, 36.2, 132, 6.5, lam(0xffffff, { map: t }), .02); for (let i = 0; i <= 5; i++) flat(9, 33.2 + i * 1.22, 132, .06, lam(0xffffff), .035); for (const u of [62, -38]) flat(u, 36.25, .1, 6.1, lam(0xffffff), .036);
  }
  // sjuermål på siden
  for (const [b, u, v] of [[H, -30, 36], [A, 20, -31.3], [A, -30, -31.3]]) { const o = goal(b.g, 0, 1, 5, 2); o.position.set(u, 0, -v); o.rotation.y = v > 0 ? Math.PI / 2 : -Math.PI / 2; }

  /* ---------- gjerder, skilt og innbytterbenker ---------- */
  V.segs = []; // [x1,y1,x2,y2,høyde] som stopper ball og spiller
  const fence = (b, u0, v0, u1, v1, h, solid = true) => {
    const l = Math.hypot(u1 - u0, v1 - v0), G = new T.Group(); G.position.set((u0 + u1) / 2, 0, -(v0 + v1) / 2); G.rotation.y = Math.atan2(v1 - v0, u1 - u0); b.g.add(G);
    if (h > 2) add(new T.PlaneGeometry(l, h), netMat(l * 2.2, h * 2.2, .38), 0, h / 2, 0, G, false);
    for (let i = 0; i <= l + .1; i += l / Math.round(l / 4)) add(new T.CylinderGeometry(.04, .04, h, 6), steel, -l / 2 + i, h / 2, 0, G);
    const r = add(new T.CylinderGeometry(.035, .035, l, 6), steel, 0, h, 0, G); r.rotation.z = Math.PI / 2;
    if (solid) V.segs.push([...V.toWorld(b, u0, v0), ...V.toWorld(b, u1, v1), h]);
  };
  for (const s of [-1, 1]) fence(H, s * 56, -24, s * 56, 24, 4.5);
  fence(H, -54, 37.6, -4, 37.6, 1.1); fence(H, 0, 37.6, 54, 37.6, 1.1); fence(H, -54, -36, -22, -36, 1.1); fence(H, 26, -36, 54, -36, 1.1);
  fence(A, 53.5, -20, 53.5, 20, 4.5);
  const sign = (txt, w, h, bg, fg, size = .62) => { const [c, x] = canvas(Math.round(1024), Math.round(1024 * h / w)); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = c.height * size; do { x.font = `700 ${s}px "Barlow Condensed",Impact,sans-serif`; s *= .95; } while (x.measureText(txt).width > c.width * .92); x.fillText(txt, c.width / 2, c.height * .53); return lam(0xffffff, { map: tex(c) }); };
  const boards = ['MIDTBYGDENS IL', 'TAU STADION', 'STIFTET 1936', 'RYFYLKE'];
  for (let i = 0; i < 12; i++) { const u = -50 + i * 8.6 + (i > 5 ? 4 : 0), s = add(new T.PlaneGeometry(6, .9), sign(boards[i % 4], 6, .9, i % 2 ? '#fff' : '#3c8636', i % 2 ? '#2f7a2a' : '#fff'), u, .55, 37.5, H.g, false); s.material.side = T.FrontSide; const b = add(new T.PlaneGeometry(6, .9), dark, u, .55, 37.55, H.g); b.rotation.y = Math.PI; }
  for (const u of [-12, 11]) { // gule innbytterbenker, som på flyfotoet
    const G = new T.Group(); G.position.set(u, 0, -36.3); H.g.add(G); const y = lam(0xf2c21a, { side: T.DoubleSide });
    add(box(5, .08, 1.5), y, 0, 2.05, 0, G); add(box(5, 2, .06), y, 0, 1.05, .72, G); for (const s of [-1, 1]) add(box(.06, 2, 1.5), y, s * 2.5, 1.05, 0, G); add(box(4.6, .1, .45), dark, 0, .48, .35, G);
    V.segs.push([...V.toWorld(H, u - 2.5, 36.9), ...V.toWorld(H, u + 2.5, 36.9), 2]);
  }

  /* ---------- tribunen ---------- */
  {
    const t = V.TRIB, G = new T.Group(); G.position.set(t.u, 0, -t.v); H.g.add(G); const dep = t.rows * t.d;
    for (let i = 0; i < t.rows; i++) add(box(t.len, t.h * (i + 1), t.d), conc, 0, t.h * (i + 1) / 2, -(i + .5) * t.d, G);
    add(box(t.len + .4, 4.6, .2), lam(0x4a5154), 0, 2.3, -dep - .1, G); for (const s of [-1, 1]) add(box(.15, 3.6, dep), lam(0x4a5154), s * (t.len / 2 + .1), 1.8, -dep / 2, G);
    const roof = add(box(t.len + 1, .16, dep + 1.4), lam(0xaeb4b6, { emissive: 0x2c3032 }), 0, 4.75, -dep / 2 + .3, G); roof.rotation.x = -.07;
    for (let i = 0; i <= 7; i++) add(new T.CylinderGeometry(.07, .07, 4.7, 8), steel, -t.len / 2 + i * t.len / 7, 2.35, -.1, G);
    const f = add(new T.PlaneGeometry(16, 1), sign('TAU STADION', 16, 1, '#3c8636', '#fff', .8), 0, 4.72, 1.12, G, false); f.rotation.y = Math.PI; f.position.z = -1.12;
    const per = 74, n = per * t.rows, seat = new T.InstancedMesh(box(.42, .4, .36), lam(0xffffff), n), m = new T.Matrix4(), c = new T.Color(); let q = 0;
    const people = [];
    for (let r = 0; r < t.rows; r++) for (let i = 0; i < per; i++) {
      const u = -t.len / 2 + .6 + i * (t.len - 1.2) / (per - 1), aisle = Math.abs(u + 10) < .7 || Math.abs(u - 10) < .7, x = t.h * (r + 1);
      m.makeTranslation(u, aisle ? -9 : x + .2, (r + .68) * t.d); seat.setMatrixAt(q, m); c.set((i + r * 3) % 14 < 3 ? 0xf2f2ee : 0x3f8f39); seat.setColorAt(q++, c);
      if (!aisle && rnd() < .68) people.push([u, x + .4, (r + .6) * t.d]);
    }
    seat.receiveShadow = true; G.add(seat);
    const body = new T.InstancedMesh(new T.CapsuleGeometry(.19, .42, 3, 7), lam(0xffffff), people.length), head = new T.InstancedMesh(new T.SphereGeometry(.12, 8, 6), lam(0xffffff), people.length);
    const jac = [0x4e9f45, 0x4e9f45, 0xffffff, 0x23303a, 0x8a2f2a, 0x2c4a7c, 0xd8b04a, 0x555b5e], skin = [0xe8b899, 0xf0c8a8, 0xc58b66, 0x8a5a3c];
    people.forEach((p, i) => { c.set(jac[rnd() * jac.length | 0]); body.setColorAt(i, c); c.set(skin[rnd() * 4 | 0]); head.setColorAt(i, c); });
    G.add(body, head); body.frustumCulled = head.frustumCulled = false;
    V.crowd = { body, head, visible(v) { body.visible = head.visible = v; }, update(t, joy) { if (!body.visible) return; people.forEach((p, i) => { const j = joy * Math.abs(Math.sin(t * 7 + i * 1.7)) * .35 + Math.sin(t * 1.3 + i) * .012; m.makeTranslation(p[0], p[1] + .32 + j, p[2]); body.setMatrixAt(i, m); m.makeTranslation(p[0], p[1] + .82 + j, p[2]); head.setMatrixAt(i, m); }); body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true; } };
    V.crowd.update(0, 0); V.crowd.visible(false);
    const b0 = V.toWorld(H, t.u - t.len / 2, t.v - dep), b1 = V.toWorld(H, t.u + t.len / 2, t.v - dep); V.segs.push([...b0, ...b1, 5]);
    for (const s of [-1, 1]) V.segs.push([...V.toWorld(H, t.u + s * t.len / 2, t.v), ...V.toWorld(H, t.u + s * t.len / 2, t.v - dep), 4]);
  }
  V.floor = (x, y) => {
    const t = V.TRIB, [u, v] = V.toLocal(H, x, y), d = t.v - v;
    if (Math.abs(u - t.u) < t.len / 2 && d > 0 && d < t.rows * t.d) return t.h * (Math.floor(d / t.d) + 1);
    return V.water(x, y) ? -1.5 : land(x, y);
  };

  /* ---------- lysmaster ---------- */
  V.lampMat = new T.MeshBasicMaterial({ color: 0xcccccc }); V.spots = [];
  for (const [b, list] of [[H, [[-32, 38.6], [32, 38.6], [-32, -38], [34, -38]]], [A, [[-28, 41], [28, 41], [-28, -33.6], [28, -33.6]]]]) for (const [u, v] of list) {
    const G = new T.Group(); G.position.set(u, 0, -v); G.rotation.y = v > 0 ? 0 : Math.PI; b.g.add(G);
    add(new T.CylinderGeometry(.12, .24, 18, 8), steel, 0, 9, 0, G); add(box(3, .12, .12), steel, 0, 17.9, 0, G);
    for (let i = -1.5; i < 2; i++) { const l = add(box(.6, .5, .25), dark, i * .8, 18.1, -.1, G); l.rotation.x = .5; const p = add(new T.PlaneGeometry(.52, .42), V.lampMat, i * .8, 18.04, -.25, G, false); p.rotation.x = .5 ; }
    if (b === H || u > 0 === v > 0) { const s = new T.SpotLight(0xf3f7ff, 0, 0, 1.12, .7, 0); const p = V.toWorld(b, u, v), q = V.toWorld(b, u * .45, v * .1); s.position.set(p[0], 18, -p[1]); s.target.position.set(q[0], 0, -q[1]); scene.add(s, s.target); V.spots.push(s); }
  }

  /* ---------- bygninger ---------- */
  V.solids = [];
  const winTex = (wall, win, frame, big) => { const [c, x] = canvas(128, 128); x.fillStyle = wall; x.fillRect(0, 0, 128, 128); x.fillStyle = '#0001'; for (let i = 0; i < 128; i += 8) x.fillRect(0, i, 128, 1); if (win) { const w = big ? 92 : 44, h = 56; x.fillStyle = frame; x.fillRect(64 - w / 2 - 5, 32, w + 10, h + 10); x.fillStyle = win; x.fillRect(64 - w / 2, 37, w, h); x.fillStyle = frame; x.fillRect(62, 37, 4, h); } const t = tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; return lam(0xffffff, { map: t, side: T.DoubleSide }); };
  const wallM = { house: ['#eeeae0', '#93312a', '#d9b45c', '#e6e6e2', '#5d6c70'].map(c => winTex(c, '#34444c', '#fff')), school: winTex('#b5876c', '#31424b', '#eee', true), schoolB: winTex('#d8d4ca', '#31424b', '#fff', true), ind: winTex('#9aa1a3'), hall: winTex('#c3c8c9'), annex: winTex('#6a5243', '#2c3a42', '#ddd', true), garage: winTex('#8d4a3f') };
  const roofFlat = lam(0x55585a, { side: T.DoubleSide }), roofs = [lam(0x3a3d40, { side: T.DoubleSide }), lam(0x7a3b2c, { side: T.DoubleSide }), lam(0x4b4f52, { side: T.DoubleSide })], hallRoof = lam(0xb9c4cc, { side: T.DoubleSide });
  const bag = new Map(); // slår sammen geometri per materiale
  const tri = (m, ps, uv) => { let b = bag.get(m); if (!b) bag.set(m, b = { p: [], u: [] }); ps.forEach((q, i) => { b.p.push(q[0], q[2], -q[1]); b.u.push(...uv[i]); }); };
  const quad = (m, a, b, c, d, uw, uh) => tri(m, [a, b, c, a, c, d], [[0, 0], [uw, 0], [uw, uh], [0, 0], [uw, uh], [0, uh]]);
  D.b.forEach(([type, name, f], bi) => {
    let p = pts(f); if (Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < .3) p.pop(); if (p.length < 3) return;
    const hall = /aktivitetshus/.test(name), annex = type === 'yes' && Math.abs(p[0][0] - 176.8) < .5, trib = type === 'yes' && Math.abs(p[0][0] - 77.4) < .3; if (trib) return;
    const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length, z = land(cx, cy) - .3;
    let h = { house: 5.4, semidetached_house: 5.4, garage: 2.7, garages: 2.8, cabin: 3, school: 6.5, industrial: 9, warehouse: 9, retail: 7, civic: 5, roof: 3 }[type] || 4.5; if (hall) h = 7.5; if (annex) h = 4; if (name === 'Ryfylkehallen') h = 9;
    const mat = hall || name === 'Ryfylkehallen' ? wallM.hall : annex ? wallM.annex : /^house|semi|cabin/.test(type) ? wallM.house[bi % 5] : /garage/.test(type) ? wallM.garage : type === 'school' ? (bi % 2 ? wallM.school : wallM.schoolB) : /indus|ware/.test(type) ? wallM.ind : wallM.schoolB;
    let xs = p.map(q => q[0]), ys = p.map(q => q[1]); V.solids.push({ p, h: z + h, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
    const wall = (ps, top) => ps.forEach((a, i) => { const b = ps[(i + 1) % ps.length], l = Math.hypot(a[0] - b[0], a[1] - b[1]); quad(mat, [...a, z], [...b, z], [...b, z + top], [...a, z + top], Math.max(1, Math.round(l / 3.2)), Math.max(1, Math.round(top / 2.8))); });
    wall(p, h);
    const gable = hall || name === 'Ryfylkehallen' || (/^house|semi|cabin|garage$/.test(type) && p.length < 13);
    // orientert ramme rundt bygningen
    let best = null; p.forEach((a, i) => { const b = p[(i + 1) % p.length], t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), s = Math.sin(t), u = p.map(q => q[0] * c + q[1] * s), v = p.map(q => -q[0] * s + q[1] * c), r = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)], ar = (r[1] - r[0]) * (r[3] - r[2]); if (!best || ar < best.ar) best = { ar, r, c, s }; });
    if (gable) {
      let { r: [u0, u1, v0, v1], c, s } = best; const o = hall ? .5 : .45, W = (u, v, q) => [u * c - v * s, u * s + v * c, z + q], sw = (u1 - u0) < (v1 - v0), Q = sw ? (a, b, q) => W(b, a, q) : W; if (sw) [u0, u1, v0, v1] = [v0, v1, u0, u1];
      const vm = (v0 + v1) / 2, rise = (v1 - v0) * (hall || name ? .09 : .36), rm = hall || name ? hallRoof : roofs[bi % 3], e = h - rise * o / ((v1 - v0) / 2);
      quad(rm, Q(u0 - o, v0 - o, e), Q(u1 + o, v0 - o, e), Q(u1 + o, vm, h + rise), Q(u0 - o, vm, h + rise), 1, 1); quad(rm, Q(u0 - o, v1 + o, e), Q(u1 + o, v1 + o, e), Q(u1 + o, vm, h + rise), Q(u0 - o, vm, h + rise), 1, 1);
      for (const u of [u0, u1]) tri(mat, [Q(u, v0, h), Q(u, v1, h), Q(u, vm, h + rise)], [[0, 0], [.1, 0], [.05, .1]]);
    } else { const sh = p.map(q => new T.Vector2(...q)); for (const t of T.ShapeUtils.triangulateShape(sh, [])) tri(roofFlat, t.map(i => [...p[i], z + h]), [[0, 0], [1, 0], [1, 1]]); }
  });
  for (const [m, b] of bag) { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); q.computeVertexNormals(); add(q, m); }
  { const s = add(new T.PlaneGeometry(16, 1.6), sign('TAU AKTIVITETSHUS', 16, 1.6, '#f4f4f0', '#2f7a2a', .8), 150.6, 3, 34.5, scene, false); s.rotation.y = -Math.PI / 2 + .1; }

  /* ---------- trær ---------- */
  {
    const spots = [], woods = D.g.map(rs => rs.map(pts)), near = (x, y) => V.solids.some(s => x > s.b[0] - 3 && x < s.b[2] + 3 && y > s.b[1] - 3 && y < s.b[3] + 3);
    const free = (x, y) => { if (V.water(x, y) || near(x, y)) return false; for (const b of V.banes) { const [u, v] = V.toLocal(b, x, y); if (Math.abs(u) < b.L / 2 + 5 && Math.abs(v) < b.W / 2 + 9) return false; } return !inside(oval, x, y); };
    const px = (() => { const [c, m] = canvas(1000, 1000); m.drawImage(gc, 0, 0, 1000, 1000); const d = m.getImageData(0, 0, 1000, 1000).data; return (x, y) => { const i = ((Math.round(500 - y)) * 1000 + Math.round(x - 60 + 500)) * 4; return [d[i], d[i + 1], d[i + 2]]; }; })();
    const max = V.touch ? 1500 : 3200; let tries = 0;
    while (spots.length < max && tries++ < 60000) { const close = tries % 2, x = 60 + (rnd() - .5) * (close ? 420 : 980), y = (rnd() - .5) * (close ? 420 : 980); if (!woods.some(rs => rs.reduce((k, r) => k !== inside(r, x, y), false)) || !free(x, y)) continue; const c = px(x, y); if (c[1] < c[0] * 1.15) continue; spots.push([x, y, 5 + rnd() * 7]); }
    for (let i = 0; i < 9; i++) spots.push([-60 + i * 14, 109, 4]); spots.push([176, 80, 11], [181, 84, 9]);
    const m = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), up = new T.Vector3(0, 1, 0);
    const trunk = new T.InstancedMesh(new T.CylinderGeometry(.03, .05, .5, 5), lam(0x5b4a3a), spots.length), crown = [0, 1].map(j => { const g = new T.IcosahedronGeometry(.3, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.sin(p.getX(i) * 31 + p.getY(i) * 17 + p.getZ(i) * 23 + j) * .13 + 1; p.setXYZ(i, p.getX(i) * a, p.getY(i) * a * (j ? .85 : 1.15), p.getZ(i) * a); } g.computeVertexNormals(); return new T.InstancedMesh(g, lam(0xffffff), spots.length); });
    spots.forEach(([x, y, h], i) => { const z = land(x, y); q.setFromAxisAngle(up, rnd() * 6); const s = new T.Vector3(h, h, h); trunk.setMatrixAt(i, m.compose(new T.Vector3(x, z + h * .25, -y), q, s)); crown[0].setMatrixAt(i, m.compose(new T.Vector3(x, z + h * .66, -y), q, s)); crown[1].setMatrixAt(i, m.compose(new T.Vector3(x + h * .13 * (rnd() - .5) * 3, z + h * .45, -y + h * .13 * (rnd() - .5) * 3), q, s)); for (const w of crown) w.setColorAt(i, c.setHSL(.25 + rnd() * .07, .38 + rnd() * .15, .2 + rnd() * .11)); });
    for (const o of [trunk, ...crown]) { o.castShadow = !V.touch; o.receiveShadow = true; o.frustumCulled = false; scene.add(o); }
    V.trees = spots;
  }

  /* ---------- parkerte biler ---------- */
  for (let i = 0; i < 17; i++) { const row = rnd() < .6 ? 42 : 57.5, u = -44.7 + Math.floor(rnd() * 32) * 2.6, G = new T.Group(); G.position.set(u, 0, -row); H.g.add(G); if (V.segs.some(s => s.car === row * 1000 + u)) { H.g.remove(G); continue; } const col = lam([0xe9e9e6, 0x1d2126, 0x5c6469, 0x7b1f1f, 0x24406b, 0xb9bdbf][i % 6]); add(box(1.8, .62, 4.3), col, 0, .62, 0, G); add(box(1.55, .55, 2.3), lam(0x1a2226), 0, 1.18, -.2, G); add(box(1.5, .06, 2), col, 0, 1.47, -.2, G); for (const a of [-1, 1]) for (const b of [-1, 1]) { const w = add(new T.CylinderGeometry(.32, .32, .2, 12), dark, a * .82, .32, b * 1.35, G); w.rotation.z = Math.PI / 2; } for (const w of [-1, 1]) { const sg = [...V.toWorld(H, u + w * .9, row - 2.1), ...V.toWorld(H, u + w * .9, row + 2.1), 1.3]; sg.car = row * 1000 + u; V.segs.push(sg); } }

  /* ---------- himmel og sol ---------- */
  const sky = V.sky = new T.Mesh(new T.SphereGeometry(5500, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() }, s: { value: new T.Vector3(0, 1, 0) }, n: { value: 0 }, t: { value: 0 }, sc: { value: new T.Color() } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 a,b,s,sc;uniform float n,t;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec3 q=normalize(d);float e=max(q.y,0.);vec3 c=mix(b,a,pow(e,.55));float m=max(dot(q,s),0.);c+=sc*(pow(m,900.)*3.+pow(m,14.)*.25)*(1.-n);
vec2 p=q.xz/(q.y+.12)*1.6+t*.006;float f=v(p)*.5+v(p*2.1)*.27+v(p*4.3)*.15+v(p*8.7)*.08;float k=smoothstep(.47,.78,f)*smoothstep(.0,.22,q.y);c=mix(c,mix(b*1.12+sc*.12,b*.45,n),k*.8);
c+=n*step(.9975,h(floor(q.xz/(q.y+.3)*170.)))*(1.-k)*step(.05,q.y)*.7;gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); sky.frustumCulled = false; scene.add(sky);
  const hemi = new T.HemisphereLight(), sun = V.sun = new T.DirectionalLight(); sun.castShadow = true; const ms = V.touch ? 1024 : 2048; sun.shadow.mapSize.set(ms, ms); const sc = sun.shadow.camera; sc.left = sc.bottom = -75; sc.right = sc.top = 75; sc.far = 500; sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; scene.add(hemi, sun, sun.target);
  scene.fog = new T.Fog(0, 500, 6000);
  const modes = { dag: [0x2f6fb4, 0xbfd6e4, [.45, .75, .45], 0xfff3df, 3.1, 1.5, 0, 0], kveld: [0x35558f, 0xf0b27c, [-.9, .2, .12], 0xffb070, 2.6, .95, 0, .35], natt: [0x050a18, 0x182338, [.3, .7, .5], 0x93a9d8, .22, .32, 1, 2.6] };
  V.setTime = id => { const [a, b, s, c, i, hi, n, fl] = modes[id], u = sky.material.uniforms; u.a.value.set(a); u.b.value.set(b); V.sunDir = new T.Vector3(...s).normalize(); u.s.value.copy(V.sunDir); u.sc.value.set(c); u.n.value = n; scene.fog.color.set(b); scene.fog.near = n ? 200 : 500; sun.color.set(c); sun.intensity = i; hemi.color.set(n ? 0x5570a0 : 0xdcebf5); hemi.groundColor.set(0x4a5a38); hemi.intensity = hi; for (const l of V.spots) l.intensity = fl; V.lampMat.color.set(fl ? 0xffffff : 0x9aa0a3); V.time = id; };
};

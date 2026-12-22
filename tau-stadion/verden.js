// Bygger verdenen: terreng, baner, bygninger, trær, tribune og lys.
// Kartkoordinater: x = meter øst, y = meter nord. I three.js blir det (x, høyde, -y).
const V = {};
V.rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4120);
V.touch = matchMedia('(pointer:coarse)').matches;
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

  /* ---------- terreng: 4 m rutenett fra Kartverkets laserskanning ---------- */
  const b64 = (q, C) => { const a = atob(q), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); return new C(u.buffer); };
  const [X0, X1, Y0, Y1] = V.box = D.box, [GN, GM] = D.hn, GH = Float32Array.from(b64(D.hm, Int16Array), q => q / 20);
  const hm = D.h, zz = hm.z0 + 5;
  const dem = (x, y) => {
    const n = hm.n, f = q => Math.max(0, Math.min(n - 1.001, (q + hm.r) / (2 * hm.r) * (n - 1)));
    const u = f(x), v = f(y), i = u | 0, j = v | 0, a = u - i, b = v - j, d = hm.d;
    return (d[j * n + i] * (1 - a) + d[j * n + i + 1] * a) * (1 - b) + (d[(j + 1) * n + i] * (1 - a) + d[(j + 1) * n + i + 1] * a) * b - zz;
  };
  const grid = (G, x, y) => { const u = Math.max(0, Math.min(GN - 1.001, (x - X0) / 4)), v = Math.max(0, Math.min(GM - 1.001, (Y1 - y) / 4)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GN + i, B = G[k + GN], C = G[k + 1]; return a + b <= 1 ? G[k] + (C - G[k]) * a + (B - G[k]) * b : G[k + GN + 1] + (B - G[k + GN + 1]) * (1 - a) + (C - G[k + GN + 1]) * (1 - b); };
  const land = V.land = (x, y) => grid(GH, x, y);
  { // fjell og fjord rundt
    const n = V.touch ? 130 : 200, g = new T.PlaneGeometry(2 * hm.r, 2 * hm.r, n, n), p = g.attributes.position, col = [], c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), inn = Math.min(x - X0, X1 - x, y - Y0, Y1 - y), abs = dem(x, y) + hm.z0, sea = abs < 1.5;
      p.setZ(i, inn > 60 ? -70 : inn > 0 ? Math.min(dem(x, y), land(x, y)) - 4 : sea ? -25.1 : dem(x, y));
      const e = dem(x + 60, y) - dem(x - 60, y), q = dem(x, y + 60) - dem(x, y - 60), sl = Math.hypot(e, q) / 120, k = rnd() * .05;
      if (sea) c.setRGB(.05, .13, .17); else if (sl > .55 || abs > 330) c.setRGB(.19 + k, .20 + k, .17 + k); else if (sl > .13 || abs > 110) c.setRGB(.07 + k * .6, .15 + k, .06 + k * .4); else c.setRGB(.17 + k, .24 + k, .10 + k);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.rotateX(-Math.PI / 2);
    add(g, new T.MeshLambertMaterial({ vertexColors: true }), 0, 0, 0, scene, false);
  }

  /* ---------- bakken, malt fra kartet ---------- */
  const oval = [[30, -81.2], [42.4, -63.2], [45.7, -46.8], [34.3, 59.4], [31.1, 72.4], [20.6, 82.6], [4.6, 86.6], [-7.4, 86.4], [-25.4, 81.1], [-33.4, 75.1], [-40.2, 68.5], [-41.1, 51.5], [-30.4, -56], [-25.5, -69.5], [-15, -80.5], [0, -86.5], [16, -87.5]];
  const paint = (g, x0, k, fine) => { // tegner alt i meter, fra x0 og østover
  g.setTransform(k, 0, 0, -k, -x0 * k, Y1 * k);
  const path = (ps, close = true) => { g.beginPath(); for (const p of ps) { p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); if (close) g.closePath(); } };
  const BW = X1 - X0, BH = Y1 - Y0; g.lineJoin = g.lineCap = 'round';
  g.fillStyle = '#6b8a47'; g.fillRect(X0, Y0, BW, BH);
  const fill = (list, c) => { for (const rs of list || []) { path(rs.map(pts)); g.fillStyle = c; g.fill('evenodd'); } };
  fill(D.f, '#86a24e'); fill(D.g, '#45612f'); fill(D.park.map(q => [q]), '#6f9348'); fill((D.rock || []).map(q => [q]), '#8b8b80');
  for (let i = 0; i < (fine ? 40000 : 0); i++) { g.fillStyle = rnd() < .5 ? '#2f4a1c22' : '#c2cf7a1c'; g.beginPath(); g.arc(X0 + rnd() * BW, Y0 + rnd() * BH, .4 + rnd() * 2.6, 0, 7); g.fill(); }
  // asfalt rundt butikker, industri og skoler
  g.strokeStyle = g.fillStyle = '#7d7e7a'; for (const b of D.b) { const w = /retail|indus|ware|commerc|transp/.test(b[0]) ? 26 : b[0] === 'school' ? 14 : /apart|terrace|civic|hotel/.test(b[0]) ? 9 : /garage/.test(b[0]) ? 5 : 0; if (w) { path([pts(b[6])]); g.lineWidth = w; g.stroke(); } }
  path([[[38, 100], [140, 102], [215, 99], [246, 92], [240, 60], [214, 20], [212, 4], [150, 0], [143, 78], [41, 66]]]); g.fill();
  path([[[-150, 60], [-45, 70], [-42, -60], [-30, -120], [30, -110], [34, -90], [-20, -205], [-150, -205]]]); g.fill();
  path([[[40, -8], [146, 0], [146, -4], [100, -9], [44, -40], [36, -92], [28, -84], [44, -50]]]); g.fill();
  path([[[-1008, 40], [-975, 40], [-968, 190], [-1000, 205]]]); g.fill(); // ferjekaia
  for (const p of D.p) { path([pts(p)]); g.fill(); }
  for (const [w, c] of [[.7, '#8d8c84'], [0, '#5a5c5f']]) for (const [rw, f] of D.r) { path([pts(f)], false); g.lineWidth = rw + (rw > 4 ? w : w / 2); g.strokeStyle = rw < 3.5 && !w ? (rw < 2 ? '#8d8068' : '#74746f') : c; g.stroke(); }
  if (fine) { g.setLineDash([3, 5]); g.lineWidth = .2; g.strokeStyle = '#e8c23a'; for (const [rw, f] of D.r) if (rw > 7) { path([pts(f)], false); g.stroke(); } g.setLineDash([]);
    g.strokeStyle = '#fff'; for (let i = 0; i < D.cross.length; i += 2) { const x = D.cross[i], y = D.cross[i + 1]; let best = null, bd = 6; for (const [rw, f] of D.r) if (rw > 4.4) for (let j = 0; j < f.length - 2; j += 2) { const dx = f[j + 2] - f[j], dy = f[j + 3] - f[j + 1], l = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((x - f[j]) * dx + (y - f[j + 1]) * dy) / l)), d = Math.hypot(x - f[j] - t * dx, y - f[j + 1] - t * dy); if (d < bd) { bd = d; best = [dx / Math.sqrt(l), dy / Math.sqrt(l), rw]; } } if (!best) continue; const [c, s, w] = best; g.lineCap = 'butt'; g.lineWidth = .5; for (let q = -w / 2 + .5; q < w / 2; q += 1) { g.beginPath(); g.moveTo(x - s * q - c * 1.5, y + c * q - s * 1.5); g.lineTo(x - s * q + c * 1.5, y + c * q + s * 1.5); g.stroke(); } g.lineCap = 'round'; } }
  for (const [sp, f] of D.pit) { path([pts(f)]); g.fillStyle = { tennis: '#2f62a8', volleyball: '#d9c9a0', basketball: '#b5633f' }[sp] || '#4d8a45'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = .12; g.stroke(); }
  // vann: hull i bakken, med litt fjæresteiner langs fjorden
  g.imageSmoothingEnabled = true; g.save(); g.translate(X0, Y1); g.scale(1, -1); for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) g.drawImage(V.rockImg, a, b); g.restore();
  // broer og brygger legges oppå, så vannet skjæres helt ut
  g.globalCompositeOperation = 'destination-out'; fill(D.w, '#000'); g.save(); g.translate(X0, Y1); g.scale(1, -1); g.drawImage(V.seaImg, 0, 0); g.restore(); g.globalCompositeOperation = 'source-over';
  for (const r of D.g) if (r.length === 1 && r[0].length < 60) { path([pts(r[0])]); g.fillStyle = '#45612f'; g.fill(); } // øyer
  g.strokeStyle = '#fffc'; g.lineWidth = .15; // p-plasser nord for hovedbanen
  for (let u = -46; u < 40; u += 2.6) for (const v of [39.5, 55]) { const a = V.toWorld(H, u, v), b = V.toWorld(H, u, v + 5); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  // løpebanen: rødt dekke, gress i sørsvingen, kulefelt i nord
  g.fillStyle = '#9a4638'; path([oval]); g.fill();
  const strip = (u0, u1, v0, v1, c) => { path([[V.toWorld(A, u0, v0), V.toWorld(A, u1, v0), V.toWorld(A, u1, v1), V.toWorld(A, u0, v1)]]); g.fillStyle = c; g.fill(); };
  strip(-58, 76, 33, 39.5, '#9a4638'); // langsiden i vest, 100 meter
  strip(-51.5, 51.5, -32.5, 32.5, '#8b8d88');
  { const c = V.toWorld(A, -51, 0); g.fillStyle = '#4c6c47'; g.beginPath(); g.save(); g.translate(...c); g.rotate(A.a); g.ellipse(0, 0, 28, 31.5, 0, Math.PI / 2, Math.PI * 1.5); g.restore(); g.fill(); }
  g.fillStyle = '#cfc7b0'; { const c = V.toWorld(A, 55, 17); g.beginPath(); g.moveTo(...c); g.arc(c[0], c[1], 21, .35, 1.15); g.fill(); }
  g.strokeStyle = '#fff'; g.lineWidth = .12;
  V.RUN = { u0: 62, u1: -38, v0: 33, v1: 39.5 };
  { path([[V.toWorld(H, -55, -36), V.toWorld(H, 55, -36), V.toWorld(H, 55, 37), V.toWorld(H, -55, 37)]]); g.fillStyle = '#8b8d88'; g.fill(); }
  };
  { // sjømaske som bilde: hvitt = sjø
    const im = D.seaImage, [c, m] = canvas(im.width, im.height); m.drawImage(im, 0, 0); const d = m.getImageData(0, 0, im.width, im.height); for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = d.data[i] > 128 ? 255 : 0; m.putImageData(d, 0, 0); V.seaImg = c;
    const [c2, m2] = canvas(im.width, im.height); m2.drawImage(c, 0, 0); m2.globalCompositeOperation = 'source-in'; m2.fillStyle = '#77766e'; m2.fillRect(0, 0, im.width, im.height); V.rockImg = c2;
  }
  const W1 = X1 - X0, H1 = Y1 - Y0;
  { // lite kart i 1 px per meter: vannmaske, minikart og fargeoppslag
    const [c, m] = canvas(W1, H1); m.lineJoin = 'round'; paint(m, X0, 1, false); V.groundCanvas = c; const d = V.px = m.getImageData(0, 0, W1, H1).data;
    V.water = (x, y) => { const i = Math.floor(x - X0), j = Math.floor(Y1 - y); return i >= 0 && j >= 0 && i < W1 && j < H1 && d[(j * W1 + i) * 4 + 3] < 128; };
  }
  const GW = new Float32Array(GH); // vannflaten: laveste høyde i nærheten
  for (let j = 1; j < GM - 1; j++) for (let i = 1; i < GN - 1; i++) { let m = GH[j * GN + i], wet = false; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (V.water(X0 + (i + b) * 4, Y1 - (j + a) * 4)) { wet = true; m = Math.min(m, GH[(j + a) * GN + i + b]); } GW[j * GN + i] = wet ? m - .12 : m - 7; }
  {
    const [wc, w] = canvas(256, 256); w.fillStyle = '#1d3b45'; w.fillRect(0, 0, 256, 256); for (let i = 0; i < 320; i++) { w.fillStyle = ['#2c5560', '#152d36', '#6f97a03a'][i % 3]; w.fillRect(rnd() * 256, rnd() * 256, 10 + rnd() * 40, 1.5); }
    const wt = tex(wc); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(150, 80); V.waterTex = wt;
    const half = (GN - 1) / 2;
    for (const [G, tile] of [[GH, true], [GW, false]]) for (let q = 0; q < 2; q++) {
      const pg = new T.PlaneGeometry(W1 / 2, H1, half, GM - 1), p = pg.attributes.position; for (let j = 0, n = 0; j < GM; j++) for (let i = 0; i <= half; i++, n++) p.setZ(n, G[j * GN + i + q * half]);
      pg.computeVertexNormals(); pg.rotateX(-Math.PI / 2); let mat;
      if (tile) { const S = V.touch ? 2048 : 4096, k = S / (W1 / 2), [c, m] = canvas(S, Math.round(H1 * k)); paint(m, X0 + q * W1 / 2, k, true); const t = tex(c, 16); t.onUpdate = () => { c.width = c.height = 1; t.onUpdate = null; }; mat = new T.MeshLambertMaterial({ map: t, alphaTest: .5 }); } else mat = new T.MeshPhongMaterial({ map: wt, shininess: 90, specular: 0x55646a });
      add(pg, mat, X0 + W1 / 4 + q * W1 / 2, 0, (Y0 + Y1) / 2, scene, false);
    }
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
    x.fillStyle = b.id === 'hoved' ? '#4a6d46' : '#4c6c47'; x.fillRect(0, 0, cw, ch);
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
  V.decks = [];
  V.floor = (x, y, z = 1e9) => {
    const t = V.TRIB, [u, v] = V.toLocal(H, x, y), d = t.v - v;
    if (Math.abs(u - t.u) < t.len / 2 && d > 0 && d < t.rows * t.d) return t.h * (Math.floor(d / t.d) + 1);
    let h = V.water(x, y) ? grid(GW, x, y) - 1.15 : land(x, y);
    for (const k of V.decks) { if (x < k.b[0] || x > k.b[2] || y < k.b[1] || y > k.b[3]) continue; const q = k.at(x, y); if (q !== null && q > h && q < z + 1.3) h = q; }
    return h;
  };

  /* ---------- lysmaster ---------- */
  V.lampMat = new T.MeshBasicMaterial({ color: 0xcccccc }); V.spots = [];
  for (const [b, list] of [[H, [[-53, 39.5], [32, 38.6], [-55, -38], [40, -38]]], [A, [[36, 41.6], [-30, 40.5]]]]) for (const [u, v] of list) {
    const G = new T.Group(); G.position.set(u, 0, -v); G.rotation.y = v > 0 ? 0 : Math.PI; b.g.add(G);
    add(new T.CylinderGeometry(.12, .24, 18, 8), steel, 0, 9, 0, G); add(box(3, .12, .12), steel, 0, 17.9, 0, G);
    for (let i = -1.5; i < 2; i++) { const l = add(box(.6, .5, .25), dark, i * .8, 18.1, -.1, G); l.rotation.x = .5; const p = add(new T.PlaneGeometry(.52, .42), V.lampMat, i * .8, 18.04, -.25, G, false); p.rotation.x = .5 ; }
    { const s = new T.SpotLight(0xf3f7ff, 0, 0, 1.12, .7, 0); const p = V.toWorld(b, u, v), q = V.toWorld(b, u * .45, v * .1); s.position.set(p[0], 18, -p[1]); s.target.position.set(q[0], 0, -q[1]); scene.add(s, s.target); V.spots.push(s); }
  }

  /* ---------- bygninger: høyde og takform er målt fra laserskanningen ---------- */
  V.solids = [];
  const winTex = (wall, win, frame, big) => { const [c, x] = canvas(128, 128); x.fillStyle = wall; x.fillRect(0, 0, 128, 128); x.fillStyle = '#0001'; for (let i = 0; i < 128; i += 8) x.fillRect(0, i, 128, 1); if (win) { const w = big ? 92 : 46, h = 56; x.fillStyle = frame; x.fillRect(64 - w / 2 - 5, 32, w + 10, h + 10); x.fillStyle = win; x.fillRect(64 - w / 2, 37, w, h); x.fillStyle = '#ffffff18'; x.fillRect(64 - w / 2, 37, w, 20); x.fillStyle = frame; x.fillRect(62, 37, 4, h); } const t = tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; return lam(0xffffff, { map: t, side: T.DoubleSide }); };
  const G0 = '#34444c', wallM = { house: ['#f0ede4', '#f0ede4', '#e4dfd2', '#8e3029', '#d6b565', '#5d6c70', '#a9b3ad', '#3f4648', '#c9b79a'].map(c => winTex(c, G0, '#fff')), flat: ['#dcd8ce', '#8f8a80', '#5a5f61'].map(c => winTex(c, G0, '#eee', true)), school: winTex('#b5876c', '#31424b', '#eee', true), schoolB: winTex('#d8d4ca', '#31424b', '#fff', true), ind: winTex('#a4aaab'), mill: winTex('#d9d9d2', '#4a5558', '#c4c4bc'), hall: winTex('#c3c8c9'), annex: winTex('#6a5243', '#2c3a42', '#ddd', true), garage: winTex('#e2ddd0'), red: winTex('#8a2f27'), shop: ['#4b5154', '#c9cac6', '#7d8487'].map(c => winTex(c, '#2b3a42', '#222', true)) };
  const roofFlat = lam(0x55585a, { side: T.DoubleSide }), roofs = [0x3a3d40, 0x4b4f52, 0x8a4430, 0x33363a, 0x5a4a42].map(c => lam(c, { side: T.DoubleSide })), hallRoof = lam(0xb9c4cc, { side: T.DoubleSide }), silo = lam(0xb8bfc2);
  const found = lam(0x7c7b75, { side: T.DoubleSide }), clad = c => { const [k, x] = canvas(64, 64); x.fillStyle = c; x.fillRect(0, 0, 64, 64); x.fillStyle = '#0002'; for (let i = 0; i < 64; i += 8) x.fillRect(i, 0, 1, 64); const t = tex(k); t.wrapS = t.wrapT = T.RepeatWrapping; return lam(0xffffff, { map: t, side: T.DoubleSide }); };
  const glass = (() => { const [k, x] = canvas(128, 128); x.fillStyle = '#3a3f41'; x.fillRect(0, 0, 128, 128); const q = x.createLinearGradient(0, 20, 0, 118); q.addColorStop(0, '#6d8a96'); q.addColorStop(1, '#2d4049'); x.fillStyle = q; x.fillRect(6, 20, 54, 98); x.fillRect(68, 20, 54, 98); const t = tex(k); t.wrapS = t.wrapT = T.RepeatWrapping; return lam(0xffffff, { map: t, side: T.DoubleSide }); })();
  const plains = new Map([[wallM.shop[0], clad('#6a7073')], [wallM.shop[1], clad('#cfd0cb')], [wallM.shop[2], clad('#8f3f34')], [wallM.ind, clad('#a4aaab')]]);
  const bag = new Map(); // slår sammen geometri per materiale og kartrute
  const tri = (m, ps, uv) => { const id = m.uuid + (ps[0][0] / 280 | 0) + (ps[0][1] > 0); let b = bag.get(id); if (!b) bag.set(id, b = { m, p: [], u: [] }); ps.forEach((q, i) => { b.p.push(q[0], q[2], -q[1]); b.u.push(...uv[i]); }); };
  const quad = (m, a, b, c, d, uw, uh) => tri(m, [a, b, c, a, c, d], [[0, 0], [uw, 0], [uw, uh], [0, 0], [uw, uh], [0, uh]]);
  const ring = (m, ps, z0, z1) => ps.forEach((a, i) => { const b = ps[(i + 1) % ps.length], l = Math.hypot(a[0] - b[0], a[1] - b[1]); quad(m, [...a, z0], [...b, z0], [...b, z1], [...a, z1], Math.max(1, Math.round(l / 3.2)), Math.max(1, Math.round((z1 - z0) / 2.9))); });
  D.b.forEach(([type, name, z, h, ang, rects, f], bi) => {
    const p = pts(f), cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length;
    if (type === 'yes' && Math.abs(p[0][0] - 77.4) < .3) return; // tribunen bygges for hånd
    const hall = /aktivitetshus|Ryfylkehallen/.test(name), annex = type === 'yes' && Math.abs(p[0][0] - 176.8) < .5, mill = cx < -590 && cx > -740 && cy > -160 && cy < 60 && !/house|garage/.test(type);
    if (!h) h = { house: 5.4, garage: 2.7, shed: 2.5 }[type] || 5;
    const dwell = /^house|semi|cabin|farm$|terrace/.test(type), mat = hall ? wallM.hall : annex ? wallM.annex : mill ? wallM.mill : dwell ? wallM.house[(bi * 7) % 9] : /apart|hotel/.test(type) ? wallM.flat[bi % 3] : /garage/.test(type) ? wallM.garage : /boath|barn|shed/.test(type) ? wallM.red : type === 'school' ? (bi % 2 ? wallM.school : wallM.schoolB) : /indus|ware|service|green/.test(type) ? wallM.ind : /retail|commerc|transp/.test(type) ? wallM.shop[bi % 3] : wallM.schoolB;
    const top = Math.max(h, ...rects.map(q => q[4] + q[5])), xs = p.map(q => q[0]), ys = p.map(q => q[1]);
    V.solids.push({ p, z, h: z + top, wall: h, type, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
    if (type === 'silo') { const rr = (Math.max(...xs) - Math.min(...xs)) / 2; add(new T.CylinderGeometry(rr, rr, top + 1, 24), silo, cx, z + top / 2 - .5, cy); add(new T.ConeGeometry(rr, 1.8, 24), silo, cx, z + top + .9, cy); return; }
    const foot = (S0, a, b, m) => S0.forEach((q, i) => { const w = S0[(i + 1) % S0.length]; quad(m, [...q, a], [...w, a], [...w, b], [...q, b], Math.max(1, Math.round(Math.hypot(q[0] - w[0], q[1] - w[1]) / 4)), 1); });
    foot(p, z - 2.5, z, found); const plain = plains.get(mat); // butikker: vindusrekke nede, kledning over. industri: bare kledning
    if (plain) { const g = mat === wallM.ind ? 0 : Math.min(3.4, h); if (g) foot(p, z, z + g, glass); if (h > g) foot(p, z + g, z + h, plain); } else ring(mat, p, z, z + h);
    const sh = p.map(q => new T.Vector2(...q)); for (const t of T.ShapeUtils.triangulateShape(sh, [])) tri(hall ? hallRoof : roofFlat, t.map(i => [...p[i], z + h]), [[0, 0], [1, 0], [1, 1]]);
    const c = Math.cos(ang), s = Math.sin(ang), W = (u, v, q) => [u * c - v * s, u * s + v * c, z + q], rm = hall || /indus|ware/.test(type) ? hallRoof : mill ? roofs[1] : roofs[(bi * 3) % 5];
    for (let [u0, v0, u1, v1, e, rise, ax] of rects) {
      if (e > h + .3) { { const S1 = [W(u0, v0, 0), W(u1, v0, 0), W(u1, v1, 0), W(u0, v1, 0)].map(q => [q[0], q[1]]); plain ? foot(S1, z + h - .1, z + e, plain) : ring(mat, S1, z + h - .1, z + e); } if (!rise) quad(roofFlat, W(u0, v0, e), W(u1, v0, e), W(u1, v1, e), W(u0, v1, e), 1, 1); }
      if (!rise) continue;
      const Q = ax ? (a, b, q) => W(b, a, q) : W; if (ax) [u0, u1, v0, v1] = [v0, v1, u0, u1]; const o = dwell ? .5 : .25, vm = (v0 + v1) / 2, lo = e - rise * o / ((v1 - v0) / 2), hi = e + rise + .05;
      for (const [v, k] of [[v0, -1], [v1, 1]]) { quad(rm, Q(u0 - o, v + k * o, lo), Q(u1 + o, v + k * o, lo), Q(u1 + o, vm, hi), Q(u0 - o, vm, hi), 1, 1); if (dwell) quad(white, Q(u0 - o, v + k * o, lo - .22), Q(u1 + o, v + k * o, lo - .22), Q(u1 + o, v + k * o, lo), Q(u0 - o, v + k * o, lo), 1, 1); }
      for (const u of [u0, u1]) tri(mat, [Q(u, v0, e), Q(u, v1, e), Q(u, vm, e + rise)], [[0, 0], [.1, 0], [.05, .1]]);
      if (dwell && bi % 2 && u1 - u0 > 6) { const q = Q((u0 + u1) / 2 + 1.5, vm, 0); add(box(.6, 1.3, .6), lam(0x8d5a48), q[0], z + e + rise + .35, q[1]); }
    }
  });
  for (const b of bag.values()) { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); q.computeVertexNormals(); add(q, b.m); }
  { const s = add(new T.PlaneGeometry(16, 1.6), sign('TAU AKTIVITETSHUS', 16, 1.6, '#f4f4f0', '#2f7a2a', .8), 150.6, 3.6, 34.5, scene, false); s.rotation.y = -Math.PI / 2 + .1; }
  // navneskilt på veggen som vender mot nærmeste hovedvei (tekst, ikke logoer)
  for (const [t, x, y, tx, ty] of [['KIWI', -267, 134], ['REMA 1000', -372, 141], ['EXTRA', -205, 167], ['JYSK', -570, 221], ['FARGERIKE', -514, 155], ['CIRCLE K', -549, 146], ['PIZZABAKEREN', -192, 122, -150, 122], ['RYFYLKEHALLEN', -222, 26, -160, 20], ['STRAND VGS', -200, -66, -160, -66], ['TAU SKOLE', -120, -90, -160, -90], ['LILLAND BRYGGERIHOTELL', -612, 245], ['LEGESENTER', -683, 142], ['TOU MØLLE', -672, -30, -620, -30], ['TESS', -509, 187], ['GJENBRUK', -304, 185]]) {
    let S = null, sd = 1e9; for (const o of V.solids) { if (/garage|shed|silo/.test(o.type)) continue; const dx = Math.max(o.b[0] - x, 0, x - o.b[2]), dy = Math.max(o.b[1] - y, 0, y - o.b[3]), d = Math.hypot(dx, dy) + (inside(o.p, x, y) ? 0 : 3); if (d < sd) { sd = d; S = o; } } if (!S || sd > 22) continue;
    const ctr = [(S.b[0] + S.b[2]) / 2, (S.b[1] + S.b[3]) / 2], gx = (tx ?? ctr[0]) - ctr[0], gy = (ty ?? 95) - ctr[1], gl = Math.hypot(gx, gy); let best = null, bs = -1e9;
    S.p.forEach((a, i) => { const b = S.p[(i + 1) % S.p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 5) return; let nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (inside(S.p, mx + nx * .3, my + ny * .3)) { nx = -nx; ny = -ny; } const sc = (nx * gx + ny * gy) / gl * 30 + Math.min(l, 25) * .5 + ((mx - ctr[0]) * gx + (my - ctr[1]) * gy) / gl * .5; if (sc > bs) { bs = sc; best = [mx, my, nx, ny, l]; } }); if (!best) continue;
    const w = Math.min(best[4] * .7, 3 + t.length * .75), h = Math.min(1.5, w / t.length * 1.9), o = add(new T.PlaneGeometry(w, h), sign(t, w, h, '#20352a', '#fff', .74), best[0] + best[2] * .15, S.z + Math.max(2.6, S.wall - h * .75), best[1] + best[3] * .15, scene, false); o.rotation.y = Math.atan2(best[2], -best[3]);
  }

  /* ---------- broer og brygger ---------- */
  const deck = (P, w, hs, mat, rail) => { let L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const tot = L.at(-1) || 1, H0 = d => hs[0] + (hs[1] - hs[0]) * d / tot;
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = L[i] - L[i - 1]; if (l < .05) continue; const ha = H0(L[i - 1]), hb = H0(L[i]), G = new T.Group(); G.position.set((a[0] + b[0]) / 2, (ha + hb) / 2, -(a[1] + b[1]) / 2); G.rotation.set(0, Math.atan2(b[1] - a[1], b[0] - a[0]), Math.atan2(hb - ha, l), 'YXZ'); scene.add(G); add(box(l + .3, .35, w), mat, 0, -.17, 0, G); if (rail) for (const s of [-1, 1]) { add(box(l, .07, .07), steel, 0, 1.05, s * (w / 2 - .1), G); add(box(l, .05, .05), steel, 0, .55, s * (w / 2 - .1), G); for (let q = -l / 2; q <= l / 2; q += 2.5) add(box(.06, 1.05, .06), steel, q, .52, s * (w / 2 - .1), G); } }
    const xs = P.map(q => q[0]), ys = P.map(q => q[1]), m = w / 2 + .1; V.decks.push({ b: [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m], at(x, y) { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], q = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(x - a[0] - q * dx, y - a[1] - q * dy) < m) return H0(L[i - 1] + (L[i] - L[i - 1]) * q); } return null; } }); };
  const asph = lam(0x606366), wood = lam(0x8a7760); for (const [w, f, hs] of D.brg) deck(pts(f), w, hs, w > 5 ? asph : wood, true);
  const boats = []; for (const [closed, kind, w, f] of D.pier) { if (kind !== 'pier') continue; const P = pts(f), wl = Math.min(...P.map(q => grid(GW, ...q))), h = wl + 1.1;
    if (closed) { const s = new T.Shape(P.map(q => new T.Vector2(...q))), g = new T.ExtrudeGeometry(s, { depth: .4, bevelEnabled: false }); g.rotateX(-Math.PI / 2); add(g, wood, 0, h - .4, 0); const xs = P.map(q => q[0]), ys = P.map(q => q[1]); V.decks.push({ b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], at: (x, y) => inside(P, x, y) ? h : null }); }
    else deck(P, Math.max(1.8, w), [h, h], wood, false);
    if (P[0][1] < -150 && P[0][0] < -620) { const E = closed ? null : P; if (E) for (let i = 1; i < E.length; i++) { const a = E[i - 1], b = E[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = (b[0] - a[0]) / l, s = (b[1] - a[1]) / l; for (let q = 2; q < l; q += 3.4) for (const k of [-1, 1]) if (rnd() < .82) { const x = a[0] + c * q - s * k * 4.4, y = a[1] + s * q + c * k * 4.4; if (V.water(x, y)) boats.push([x, y, wl, Math.atan2(c * k, -s * k)]); } } } }
  if (boats.length) { const hull = new T.BufferGeometry(), q = []; const A1 = [[-3, 1.1, .75], [1, 1.15, .85], [3.4, 0, 1.05]], B1 = [[-2.8, .7, -.3], [1, .7, -.3], [2.8, 0, -.2]]; for (const s of [1, -1]) for (let i = 0; i < 2; i++) { const v = (p) => [p[0], p[2], p[1] * s]; q.push(...v(A1[i]), ...v(A1[i + 1]), ...v(B1[i]), ...v(A1[i + 1]), ...v(B1[i + 1]), ...v(B1[i])); } q.push(-3, .75, 1.1, -3, .75, -1.1, -2.8, -.3, .7, -3, .75, -1.1, -2.8, -.3, -.7, -2.8, -.3, .7, -3, .5, 1.1, 1, .6, 1.15, -3, .5, -1.1, 1, .6, 1.15, 1, .6, -1.15, -3, .5, -1.1, 1, .8, 1.15, 3.4, 1, 0, 1, .8, -1.15); hull.setAttribute('position', new T.Float32BufferAttribute(q, 3)); hull.computeVertexNormals();
    const I = [new T.InstancedMesh(hull, lam(0xf3f3ef, { side: T.DoubleSide }), boats.length), new T.InstancedMesh(box(1.9, 1, 1.5), lam(0x39474e), boats.length)], m = new T.Matrix4(), Q = new T.Quaternion(), up = new T.Vector3(0, 1, 0); boats.forEach(([x, y, z, a], i) => { Q.setFromAxisAngle(up, a); const s = .8 + rnd() * .45; I[0].setMatrixAt(i, m.compose(new T.Vector3(x, z + .1, -y), Q, new T.Vector3(s, s, s))); I[1].setMatrixAt(i, m.compose(new T.Vector3(x, z + 1.1 * s, -y), Q, new T.Vector3(s, rnd() < .7 ? s : .01, s))); }); scene.add(...I); }
  V.boats = boats.length;

  /* ---------- trær: hvert tre står der laserskanningen fant det ---------- */
  {
    const a = b64(D.trees, Int16Array), cells = new Map(), W3 = new T.Vector3(), m = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), up = new T.Vector3(0, 1, 0);
    const merge = parts => { const p = [], n = [], col = []; for (let [g, k] of parts) { g = g.index ? g.toNonIndexed() : g; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) { const f = 1 + (g.attributes.position.getY(i) - .6) * .5; col.push(k[0] * f, k[1] * f, k[2] * f); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g; };
    const blob = (r, x, y, z, sy = 1) => { const g = new T.IcosahedronGeometry(r, V.touch ? 0 : 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + Math.sin(p.getX(i) * 41 + p.getY(i) * 27 + p.getZ(i) * 33 + x * 9) * .13; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * sy, p.getZ(i) * f); } g.computeVertexNormals(); g.translate(x, y, z); return g; };
    const tr = [.42, .33, .25], g1 = [1, 1, 1], lauv = merge([[new T.CylinderGeometry(.025, .045, .5, 5).translate(0, .22, 0), tr], [blob(.3, 0, .7, 0, 1), g1], [blob(.25, .17, .5, .07), g1], [blob(.24, -.14, .52, -.13), g1]]), gran = merge([[new T.CylinderGeometry(.02, .035, .3, 5).translate(0, .1, 0), tr], ...[[.24, .5, .4], [.18, .42, .63], [.11, .32, .84]].map(([r, h, y]) => [new T.ConeGeometry(r, h, V.touch ? 6 : 8).translate(0, y, 0), g1])]);
    for (let i = 0; i < a.length; i += 3) { const x = a[i] / 10, y = a[i + 1] / 10, h = a[i + 2] / 10, k = h > 8 && rnd() < (x < -500 && y > 150 ? .4 : .12), id = (Math.floor(x / 170)) + ',' + Math.floor(y / 170) + k; if (V.water(x, y) || inside(oval, x, y)) continue; let e = cells.get(id); if (!e) cells.set(id, e = { k, l: [] }); e.l.push([x, y, h]); }
    const mt = new T.MeshLambertMaterial({ vertexColors: true }); V.trees = 0;
    for (const { k, l } of cells.values()) { const M = new T.InstancedMesh(k ? gran : lauv, mt, l.length); l.forEach(([x, y, h], i) => { const w = Math.min(h, 7 + h * .25) * (k ? .95 : 1.15) * (.9 + rnd() * .3); q.setFromAxisAngle(up, rnd() * 6.3); M.setMatrixAt(i, m.compose(W3.set(x, land(x, y) - .15, -y), q, new T.Vector3(w, h * 1.02, w))); M.setColorAt(i, k ? c.setHSL(.31 + rnd() * .04, .33, .13 + rnd() * .05) : c.setHSL(.235 + rnd() * .075, .36 + rnd() * .14, .17 + rnd() * .1)); }); M.castShadow = !V.touch; M.receiveShadow = true; M.computeBoundingSphere(); scene.add(M); V.trees += l.length; }
  }

  /* ---------- hekker, gjerder, lyktestolper, flaggstenger ---------- */
  const hedge = lam(0x3c5a2a); for (const [kind, f] of [...D.hedge, ...D.fence]) { const P = pts(f); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .3) continue; const hh = kind === 'hedge' ? 1.4 : /wall/.test(kind) ? .9 : .9, o = add(box(l, hh, kind === 'hedge' ? .9 : /wall/.test(kind) ? .4 : .06), kind === 'hedge' ? hedge : /wall/.test(kind) ? conc : steel, (a[0] + b[0]) / 2, land((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) + hh / 2, (a[1] + b[1]) / 2); o.rotation.y = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
  { const n = D.lamp.length / 2, I = [new T.InstancedMesh(new T.CylinderGeometry(.06, .1, 7, 6), steel, n), new T.InstancedMesh(box(.8, .14, .35), V.lampMat, n)], m = new T.Matrix4(); for (let i = 0; i < n; i++) { const x = D.lamp[i * 2], y = D.lamp[i * 2 + 1], z = land(x, y); I[0].setMatrixAt(i, m.makeTranslation(x, z + 3.5, -y)); I[1].setMatrixAt(i, m.makeTranslation(x, z + 7, -y)); } I[0].castShadow = true; scene.add(...I); }
  for (let i = 0; i < D.flag.length; i += 2) add(new T.CylinderGeometry(.05, .08, 9, 6), white, D.flag[i], land(D.flag[i], D.flag[i + 1]) + 4.5, D.flag[i + 1]);

  /* ---------- parkerte biler ---------- */
  {
    const cars = [], used = new Set(), blocked = (x, y) => V.water(x, y) || V.solids.some(o => x > o.b[0] - 2 && x < o.b[2] + 2 && y > o.b[1] - 2 && y < o.b[3] + 2 && (inside(o.p, x, y) || inside(o.p, x + 2, y) || inside(o.p, x - 2, y) || inside(o.p, x, y + 2) || inside(o.p, x, y - 2)));
    for (let i = 0; i < 22; i++) { const row = rnd() < .6 ? 42 : 57.5, u = -44.7 + Math.floor(rnd() * 32) * 2.6, id = row + '|' + u; if (used.has(id)) continue; used.add(id); const [x, y] = V.toWorld(H, u, row); cars.push([x, y, H.a + Math.PI / 2]); for (const w of [-1, 1]) V.segs.push([...V.toWorld(H, u + w * .9, row - 2.1), ...V.toWorld(H, u + w * .9, row + 2.1), 1.3]); }
    for (const f of D.p) { const P = pts(f), a = P[0], b = P[1], t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), s = Math.sin(t), us = P.map(q => q[0] * c + q[1] * s), vs = P.map(q => -q[0] * s + q[1] * c); for (let v = Math.min(...vs) + 3, n = 0; v < Math.max(...vs) - 2; v += n++ % 2 ? 6 : 11) for (let u = Math.min(...us) + 2; u < Math.max(...us) - 1.5; u += 2.7) { const x = u * c - v * s, y = u * s + v * c; if (rnd() < .42 && x > X0 + 5 && x < X1 - 5 && y > Y0 + 5 && y < Y1 - 5 && inside(P, x, y) && !blocked(x, y) && cars.length < 420) cars.push([x, y, t + Math.PI / 2]); } }
    const n = cars.length, B = new T.InstancedMesh(box(4.3, .62, 1.8), lam(0xffffff), n), R0 = new T.InstancedMesh(box(2.1, .5, 1.5), lam(0x1a2226), n), Rf = new T.InstancedMesh(box(1.8, .06, 1.45), lam(0xffffff), n), Wh = new T.InstancedMesh(new T.CylinderGeometry(.32, .32, 1.86, 10).rotateX(Math.PI / 2), dark, n * 2), m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), one = new T.Vector3(1, 1, 1), c = new T.Color();
    cars.forEach(([x, y, a], i) => { const z = land(x, y), put = (M, j, dx, h) => M.setMatrixAt(j, m.compose(new T.Vector3(x + Math.cos(a) * dx, z + h, -y - Math.sin(a) * dx), q, one)); q.setFromAxisAngle(up, a); put(B, i, 0, .62); put(R0, i, -.25, 1.17); put(Rf, i, -.25, 1.44); put(Wh, i * 2, 1.35, .32); put(Wh, i * 2 + 1, -1.35, .32); c.set([0xe9e9e6, 0x1d2126, 0x5c6469, 0x7b1f1f, 0x24406b, 0xb9bdbf, 0xe9e9e6, 0x33383c][rnd() * 8 | 0]); B.setColorAt(i, c); Rf.setColorAt(i, c); });
    B.castShadow = true; scene.add(B, R0, Rf, Wh); V.cars = n;
  }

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

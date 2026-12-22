// Selve spillet: styring, ball, keeper, 100-meter, medaljer, lyd og meny.
(async () => {
  const $ = i => document.getElementById(i), T = THREE, touch = V.touch; if (touch) document.body.classList.add('touch');
  const go = $('go'); let D;
  try { D = await (await fetch('kart.json')).json(); D.seaImage = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/png;base64,' + D.sea; }); await document.fonts.load('700 40px "Barlow Condensed"').catch(() => { }); } catch (e) { go.textContent = 'Kartet kunne ikke lastes. Last siden på nytt.'; return; }
  let R; try { R = new T.WebGLRenderer({ canvas: $('c'), antialias: true }); } catch (e) { go.textContent = 'Nettleseren støtter ikke 3D (WebGL)'; return; }
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(70, 1, .12, 9000);
  V.build(scene, D); V.setTime('dag');
  const size = () => { R.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2)); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 82 : 70; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();
  const H = V.banes[0], A = V.banes[1], hyp = Math.hypot, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* lagring i nettleseren */
  let save = { m: [], best: null }; try { save = Object.assign(save, JSON.parse(localStorage.getItem('tau-stadion') || '{}')); } catch (e) { }
  const store = () => { try { localStorage.setItem('tau-stadion', JSON.stringify(save)); } catch (e) { } };

  /* lyd */
  let ac, master, crowdGain, noiseBuf, muted = false;
  const audio = () => { if (ac) return; try { ac = new AudioContext(); } catch (e) { return; } master = ac.createGain(); master.connect(ac.destination); noiseBuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noiseBuf.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) d[i] = l = l * .6 + (Math.random() * 2 - 1) * .4;
    const loop = (f, q, g) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), n = ac.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; n.gain.value = g; s.connect(b).connect(n).connect(master); s.start(); return n; };
    loop(320, .5, .035); crowdGain = loop(750, .8, 0); };
  const burst = (f, dur, g) => { if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), n = ac.createGain(), t = ac.currentTime; s.buffer = noiseBuf; b.type = 'lowpass'; b.frequency.value = f; n.gain.setValueAtTime(g, t); n.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b).connect(n).connect(master); s.start(t, Math.random()); s.stop(t + dur); };
  const tone = (f, dur, g, type = 'sine', at = 0, f2 = f) => { if (!ac) return; const o = ac.createOscillator(), n = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); n.gain.setValueAtTime(g, t); n.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(n).connect(master); o.start(t); o.stop(t + dur); };
  const kickS = p => { tone(150, .13, .5 * p + .15, 'sine', 0, 50); burst(1400, .06, .3 * p + .1); };
  const whistle = () => { tone(2350, .35, .07, 'square'); tone(2420, .35, .07, 'square'); };

  /* meldinger */
  let msgT; const say = (h, t = '', ms = 4200) => { const d = $('msg').firstElementChild; d.replaceChildren(); const a = document.createElement('h2'); a.textContent = h; d.append(a, t); $('msg').style.opacity = 1; clearTimeout(msgT); msgT = setTimeout(() => $('msg').style.opacity = 0, ms); };
  let goals = 0, saves = 0, joy = 0; const hud = () => { $('s1').textContent = `Mål ${goals} · Redninger ${saves}`; $('s2').textContent = `Medaljer ${save.m.length} av ${spots.length}`; $('s3').textContent = run ? `100 m: ${run.t.toFixed(2)} s` : save.best ? `Bestetid 100 m: ${save.best.toFixed(2)} s` : ''; };

  /* spiller */
  const P = { x: 0, y: 0, z: 0, vz: 0, yaw: 0, pitch: 0, vx: 0, vy: 0, bob: 0, ground: true };
  const face = (x, y) => { P.yaw = Math.atan2(y - P.y, x - P.x); };
  const put = (b, u, v, tu, tv) => { [P.x, P.y] = V.toWorld(b, u, v); P.z = V.floor(P.x, P.y); face(...V.toWorld(b, tu, tv)); P.pitch = 0; P.vx = P.vy = P.vz = 0; };
  const segHit = (x, y, r, z, fn) => { for (const s of V.segs) { if (z > s[4]) continue; const dx = s[2] - s[0], dy = s[3] - s[1], t = clamp(((x - s[0]) * dx + (y - s[1]) * dy) / (dx * dx + dy * dy), 0, 1), nx = x - s[0] - t * dx, ny = y - s[1] - t * dy, d = hyp(nx, ny); if (d < r && d > 1e-6) fn(nx / d, ny / d, r - d); } };
  const inSolid = (x, y, z) => V.solids.some(s => x > s.b[0] && x < s.b[2] && y > s.b[1] && y < s.b[3] && z < s.h && V.inside(s.p, x, y));

  /* baller */
  const ballTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fafafa'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#2f7a2a'; for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { x.beginPath(); const X = i * 43 + (j % 2) * 21 + 10, Y = 16 + j * 32; for (let k = 0; k < 5; k++) x.lineTo(X + 10 * Math.cos(k * 1.257), Y + 8 * Math.sin(k * 1.257)); x.fill(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const BR = .15, balls = [[H, 41.5, 0], [H, 30, 9], [H, 0, 0], [H, 30, -9], [A, 39, 0], [A, 0, 6]].map(([b, u, v]) => { const m = new T.Mesh(new T.SphereGeometry(BR, 20, 14), new T.MeshLambertMaterial({ map: ballTex })); m.castShadow = true; scene.add(m); const o = { m, home: [b, u, v] }; reset(o); return o; });
  function reset(o) { [o.x, o.y] = V.toWorld(...o.home); o.z = BR; o.vx = o.vy = o.vz = 0; o.dead = 0; o.net = null; }
  const ax = new T.Vector3(), dq = new T.Quaternion();
  function stepBall(o, dt) {
    if (o.dead) { if ((o.dead -= dt) <= 0) { reset(o); return; } }
    const px = o.x, py = o.y; o.vz -= 9.8 * dt; const sp = hyp(o.vx, o.vy, o.vz), dr = 1 - Math.min(.5, .011 * sp * dt); o.vx *= dr; o.vy *= dr; o.vz *= dr; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
    const fl = V.floor(o.x, o.y, o.z), wet = V.water(o.x, o.y);
    if (fl > o.z + .05 && fl - V.floor(px, py, o.z) > .25) { o.x = px; o.y = py; o.vx *= -.45; o.vy *= -.45; }
    else if (o.z < fl + BR) { o.z = fl + BR; if (wet) { o.dead ||= 3; o.vx *= .9; o.vy *= .9; } if (o.vz < -1.2) { if (o.vz < -3) burst(500, .07, .12); o.vz *= -.58; } else o.vz = 0; const v = hyp(o.vx, o.vy), k = Math.max(0, v - (1.5 + v * .28) * dt) / (v || 1); o.vx *= k; o.vy *= k; }
    segHit(o.x, o.y, BR, o.z, (nx, ny, d) => { o.x += nx * d; o.y += ny * d; const q = o.vx * nx + o.vy * ny; if (q < 0) { o.vx -= 1.45 * q * nx; o.vy -= 1.45 * q * ny; } });
    if (inSolid(o.x, o.y, o.z)) { o.x = px; o.y = py; o.vx *= -.5; o.vy *= -.5; }
    for (const b of V.banes) { // mål, stolper og nett
      const L = b.L / 2, [u, v] = V.toLocal(b, o.x, o.y), [pu, pv] = V.toLocal(b, px, py), s = Math.sign(u), c = Math.cos(b.a), n = Math.sin(b.a); if (Math.abs(u) < L - 1 || Math.abs(u) > L + 3 || Math.abs(v) > 5) continue;
      let lu = o.vx * c + o.vy * n, lv = -o.vx * n + o.vy * c, U = u, W = v; const set = () => { [o.x, o.y] = V.toWorld(b, U, W); o.vx = lu * c - lv * n; o.vy = lu * n + lv * c; };
      if (o.net === b) { U = s * clamp(Math.abs(u), L + BR, L + 1.8); W = clamp(v, -3.5, 3.5); if (o.z > 2.25) { o.z = 2.25; o.vz = Math.min(0, o.vz); } if (U !== u) lu *= -.12; if (W !== v) lv *= -.12; lu *= 1 - 1.5 * dt; lv *= 1 - 1.5 * dt; set(); continue; }
      const cross = Math.abs(pu) <= L && Math.abs(u) > L;
      const post = Math.abs(Math.abs(u) - L) < .25 && ((Math.abs(Math.abs(v) - 3.66) < .2 && o.z < 2.6) || (Math.abs(v) < 3.66 && Math.abs(o.z - 2.44) < .17));
      if (post && !o.ping) { o.ping = .25; if (Math.abs(o.z - 2.44) < .17) o.vz = o.z > 2.44 ? 3 : -2; lu *= -.55; lv += (v > 0 ? 1 : -1) * 1.5; U = s * (L - .3); set(); tone(620, .5, .16, 'triangle'); if (sp > 6) say('Stang!', 'Så nære.', 1600); continue; }
      if (cross && Math.abs(v) < 3.66 && o.z < 2.44) { o.net = b; o.dead = 3; goals++; joy = 1; hud(); whistle(); burst(1800, .3, .12); if (crowdGain) { const g = crowdGain.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(match ? .5 : .16, t); g.linearRampToValueAtTime(match ? .09 : 0, t + 4); } say('MÅL!', `${Math.round(sp * 3.6)} km/t. ${goals === 1 ? 'Ditt første på Tau Stadion.' : goals + ' mål så langt.'}`, 2600); }
      else if (Math.abs(u) > L + .1 && Math.abs(u) < L + 1.95 && Math.abs(v) < 3.7 && o.z < 2.4) { lu = s * Math.abs(lu) * .3; U = s * (L + 2); set(); }
    }
    o.ping = Math.max(0, (o.ping || 0) - dt);
    // dribling
    const dx = o.x - P.x, dy = o.y - P.y, d = hyp(dx, dy); if (!bike && d < .55 && o.z < P.z + .8 && !o.net) { const v = hyp(P.vx, P.vy); if (v > .5 && o.kt <= 0) { o.vx = P.vx * 1.25 + dx / d; o.vy = P.vy * 1.25 + dy / d; } }
    o.kt = Math.max(0, (o.kt || 0) - dt);
    const mv = hyp(o.x - px, o.y - py); if (mv > 1e-5) { ax.set((-(o.y - py)) / mv, 0, -(o.x - px) / mv); dq.setFromAxisAngle(ax, mv / BR); o.m.quaternion.premultiply(dq); }
    o.m.position.set(o.x, o.z, -o.y);
  }
  let hold = 0; const near = () => { let b = null, bd = 2.3; for (const o of balls) { const d = hyp(o.x - P.x, o.y - P.y); if (d < bd && Math.abs(o.z - P.z) < 2 && !o.net) { bd = d; b = o; } } return b; };
  const kick = () => { const p = clamp(hold / .9, .08, 1), o = near(); hold = 0; $('pow').style.opacity = 0; if (!o) return; const v = 7 + p * 23, el = clamp(P.pitch + .1 + p * .06, .02, 1.1); o.vx = Math.cos(P.yaw) * Math.cos(el) * v; o.vy = Math.sin(P.yaw) * Math.cos(el) * v; o.vz = Math.sin(el) * v; o.z = Math.max(o.z, V.floor(o.x, o.y) + BR + .02); o.kt = .5; o.shot = true; kickS(p); };
  const fetchBall = () => { const o = balls.reduce((a, b) => hyp(a.x - P.x, a.y - P.y) > hyp(b.x - P.x, b.y - P.y) ? b : a); o.x = P.x + Math.cos(P.yaw) * 1.3; o.y = P.y + Math.sin(P.yaw) * 1.3; if (inSolid(o.x, o.y, 1)) { o.x = P.x; o.y = P.y; } o.z = V.floor(o.x, o.y) + BR; o.vx = o.vy = o.vz = 0; o.dead = 0; o.net = null; };

  /* keeper i østre mål */
  const K = { v: 0, dive: 0, lean: 0, cool: 0, g: new T.Group() }; { const l = c => new T.MeshLambertMaterial({ color: c }), a = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; K.g.add(o); return o; }; const y = l(0xf08a24), d = l(0x20262a), s = l(0xe8b899); a(new T.CapsuleGeometry(.23, .5, 4, 10), y, 0, 1.2, 0); a(new T.SphereGeometry(.14, 14, 10), s, 0, 1.75, 0); a(new T.SphereGeometry(.15, 14, 8, 0, 7, 0, 1.5), l(0x4a3020), .02, 1.78, 0); for (const q of [-1, 1]) { a(new T.CapsuleGeometry(.085, .7, 3, 8), d, 0, .45, q * .14); const m = a(new T.CapsuleGeometry(.07, .5, 3, 8), y, -.12, 1.35, q * .42); m.rotation.x = -q * 1; a(new T.SphereGeometry(.11, 10, 8), l(0xffffff), -.16, 1.2 + .32, q * .68); } H.g.add(K.g); }
  function keeper(dt, t) {
    const L = H.L / 2; let aim = Math.sin(t * .8) * .5, thr = null;
    for (const o of balls) { if (o.net) continue; const [u, v] = V.toLocal(H, o.x, o.y), c = Math.cos(H.a), s = Math.sin(H.a), lu = o.vx * c + o.vy * s, lv = -o.vx * s + o.vy * c; if (lu > 4 && u > 10 && u < L) { const q = (L - .7 - u) / lu; if (q < 1.6 && Math.abs(v + lv * q) < 5) thr = { v: v + lv * q, q }; } else if (u > 20 && u < L && Math.abs(v) < 20 && !thr) aim = v * .14; }
    if (thr) { if (!K.seen) K.miss = (Math.random() - .5) * 1.6; K.seen = (K.seen || 0) + dt; } else K.seen = 0; // reaksjonstid og litt feilvurdering
    const go = thr && K.seen > .24; if (go) aim = clamp(thr.v + K.miss, -3.1, 3.1); else if (thr) aim = K.v; const sp = go ? 2.9 : 1.2, d = clamp(aim - K.v, -sp * dt, sp * dt); K.v += d; const tl = go && Math.abs(aim - K.v) > .5 ? Math.sign(aim - K.v) * 1.05 : 0; K.lean += (tl - K.lean) * Math.min(1, dt * 8);
    K.g.position.set(L - .7, Math.abs(Math.sin(t * 5)) * .02, -K.v); K.g.rotation.x = -K.lean; K.cool -= dt;
    if (K.cool <= 0) for (const o of balls) { if (o.net) continue; const [u, v] = V.toLocal(H, o.x, o.y); const reach = Math.abs(K.lean) > .4 ? Math.sign(K.lean) : 0, dv = v - K.v, ok = reach ? dv * reach > -.4 && dv * reach < 1.35 && o.z < 1.35 : Math.abs(dv) < .55 && o.z < 1.95; const v3 = hyp(o.vx, o.vy); if (Math.abs(u - L + .7) < .45 && ok && v3 > 2) { const c = Math.cos(H.a), s = Math.sin(H.a), lv = (Math.random() - .5) * 9, lu = -v3 * .4; o.vx = lu * c - lv * s; o.vy = lu * s + lv * c; o.vz = 1.5 + Math.random() * 2; K.cool = .7; if (o.shot) { saves++; o.shot = false; hud(); say('Reddet!', 'Prøv nærmere stolpen.', 1700); } burst(900, .1, .35); } }
  }

  /* medaljer */
  const spots = [
    [...V.toWorld(H, 14, -39.2), 'Tribunen', 'Tau Stadion fikk ny tribune i 2018.'],
    [...V.toWorld(H, -46, 30), 'Hovedbanen', 'Kunstgresset kom i 2012, og nytt lysanlegg i 2021.'],
    [...V.toWorld(A, 55, 10), 'Fiskå Møllebanen', 'Banen med løpebane rundt fikk nytt kunstgress, tartandekke og lys i 2017.'],
    [222, 74, 'Tau Aktivitetshus', 'Hallen er fra 1994 og har en flate på 40 × 20 meter.'],
    [-172, 45, 'Ryfylkehallen', 'Innendørs kunstgress på 66 × 46 meter. Hallen sto ferdig i 2005.'],
    [46, -34, 'Tauåna', 'Elva renner rett bak tribunen.'],
    [2, -100, 'Skolen', 'Tau ungdomsskole er nærmeste nabo i sør.'],
    [60, 93, 'Klubben', 'Midtbygdens Idrettslag ble stiftet i 1936.'],
    [-606, -95, 'Tou Mølle', 'Siloene ved mølla rager over 20 meter over kaia.'],
    [-545, 20, 'Mølleparken', 'Krossvatnet ligger bare rundt 14 meter over havet, stadion ligger på 25.'],
    [-640, -300, 'Småbåthavna', 'Moloen skjermer brygger med plass til mange titalls båter.'],
    [-986, 125, 'Ferjekaia', 'Du er nå rundt én kilometer fra Tau Stadion.']];
  const mg = new T.CylinderGeometry(.42, .42, .08, 28); mg.rotateX(Math.PI / 2); const medals = spots.map((s, i) => { const m = new T.Mesh(mg, new T.MeshBasicMaterial({ color: 0xffd23a })), r = new T.Mesh(new T.CylinderGeometry(.12, .12, 14, 10, 1, true), new T.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: .28, depthWrite: false })), g = new T.Group(); r.position.y = 6; g.add(m, r); g.position.set(s[0], V.floor(s[0], s[1]) + 1.2, -s[1]); g.visible = !save.m.includes(i); scene.add(g); return g; });

  /* 100 meter */
  let run = null, ru = 0; function sprint(dt) { const [u, v] = V.toLocal(A, P.x, P.y), q = V.RUN, lane = v > q.v0 - 1 && v < q.v1 + 1; if (!run && lane && ru >= q.u0 && u < q.u0 && P.vx * Math.cos(A.a) + P.vy * Math.sin(A.a) < -1) { run = { t: 0 }; tone(900, .25, .25, 'square'); say('100 meter!', touch ? 'Skyv spaken helt fram.' : 'Hold Shift og løp mot sør.', 1800); } if (run) { run.t += dt; if (u <= q.u1) { const t = run.t, rec = !save.best || t < save.best; if (rec) { save.best = t; store(); } run = null; whistle(); joy = .7; say(`${t.toFixed(2)} sekunder`, rec ? 'Ny bestetid!' : `Bestetiden din er ${save.best.toFixed(2)}.`); } else if (!lane || run.t > 60) { run = null; say('Løpet ble avbrutt', 'Hold deg i banene på vestsiden.', 2000); } hud(); } ru = u; }

  /* styring */
  const keys = {}, js = { x: 0, y: 0, id: null, sx: 0, sy: 0 }; let look = null, playing = false, locked = false, fly = false, match = false, bike = false;
  const steer = new T.Group(); { const m = new T.MeshLambertMaterial({ color: 0x2f7a2a }), d = new T.MeshLambertMaterial({ color: 0x1b1d1f }), a = (g, q, x, y, z, rz = 0) => { const o = new T.Mesh(g, q); o.position.set(x, y, z); o.rotation.z = rz; steer.add(o); }; a(new T.CylinderGeometry(.013, .013, .56, 8), m, 0, -.42, -.62, Math.PI / 2); for (const q of [-1, 1]) a(new T.CylinderGeometry(.019, .019, .12, 8), d, q * .27, -.42, -.62, Math.PI / 2); a(new T.CylinderGeometry(.015, .015, .3, 8), m, 0, -.56, -.64); a(new T.SphereGeometry(.03, 10, 8), d, .1, -.4, -.62); steer.visible = false; cam.add(steer); scene.add(cam); }
  const setBike = b => { bike = b; steer.visible = b; };
  const turn = (dx, dy, k) => { P.yaw -= dx * k; P.pitch = clamp(P.pitch - dy * k, -1.35, 1.35); };
  const menu = o => { const l = $('list'); o ??= !l.classList.contains('open'); l.classList.toggle('open', o); $('mb').setAttribute('aria-expanded', o); if (o && document.pointerLockElement) document.exitPointerLock(); };
  addEventListener('keydown', e => { if (!playing || e.repeat) return; keys[e.code] = 1; if (e.code === 'KeyR') fetchBall(); if (e.code === 'KeyM') menu(); if (e.code === 'KeyF') setBike(!bike); if (e.code === 'KeyE') hold = .001; if (/Space|Arrow/.test(e.code) && e.target.tagName !== 'BUTTON') e.preventDefault(); });
  addEventListener('keyup', e => { keys[e.code] = 0; if (e.code === 'KeyE' && hold) kick(); }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; hold = 0; });
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === $('c'); });
  const lock = () => { if (touch) return; try { const p = $('c').requestPointerLock(); p?.catch?.(() => { }); } catch (e) { } };
  $('c').addEventListener('pointerdown', e => { if (!playing) return; menu(false); if (e.pointerType === 'mouse') { if (!locked) lock(); hold = .001; look = { id: e.pointerId, x: e.clientX, y: e.clientY }; } else if (e.clientX < innerWidth * .45 && js.id === null) { js.id = e.pointerId; js.sx = e.clientX; js.sy = e.clientY; } else look = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  addEventListener('pointermove', e => { if (locked) { turn(e.movementX, e.movementY, .0022); return; } if (e.pointerId === js.id) { js.x = clamp((e.clientX - js.sx) / 55, -1, 1); js.y = clamp((e.clientY - js.sy) / 55, -1, 1); $('stick').firstElementChild.style.transform = `translate(${js.x * 38}px,${js.y * 38}px)`; } else if (look?.id === e.pointerId) { turn(e.clientX - look.x, e.clientY - look.y, .0052); look.x = e.clientX; look.y = e.clientY; } });
  const up = e => { if (e.pointerId === js.id) { js.id = null; js.x = js.y = 0; $('stick').firstElementChild.style.transform = ''; } if (look?.id === e.pointerId) look = null; if (e.pointerType === 'mouse' && hold) kick(); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  $('bk').onpointerdown = e => { e.preventDefault(); hold = .001; }; $('bk').onpointerup = $('bk').onpointercancel = () => hold && kick(); $('bj').onpointerdown = () => { keys.Space = 1; setTimeout(() => keys.Space = 0, 120); }; $('bb').onclick = fetchBall; addEventListener('contextmenu', e => e.preventDefault());

  /* meny */
  const setMatch = m => { match = m; V.crowd.visible(m); if (crowdGain) crowdGain.gain.value = m ? .09 : 0; };
  const at = (x, y, tx, ty) => { P.x = x; P.y = y; P.z = V.floor(x, y); P.vx = P.vy = P.vz = 0; P.pitch = 0; face(tx, ty); };
  const items = [['Hovedbanen', () => put(H, 38, 0, 52, 0)], ['Tribunen', () => put(H, 10, -39.4, 0, 0)], ['100 meter', () => put(A, 67, 36, -50, 36)], ['Aktivitetshuset', () => { put(H, 0, 0, 0, 1); P.x = 156; P.y = 72; face(185, 35); }], ['Handelsparken', () => at(-150, 111, -260, 125)], ['Tou Mølle', () => at(-615, -128, -660, 10)], ['Småbåthavna', () => at(-655, -285, -790, -255)], ['Ferjekaia', () => at(-984, 95, -700, 20)], ['Sykkel av/på', () => setBike(!bike), 1], ['Fugleperspektiv', () => { setBike(false); fly = true; P.x = 50; P.y = -105; P.z = 75; P.yaw = 1.5; P.pitch = -.55; say('Fugleperspektiv', touch ? 'Styr med spaken. Velg et sted i menyen for å lande.' : 'Styr med WASD. Velg et sted i menyen for å lande.'); }], ['Dag', () => { V.setTime('dag'); setMatch(false); }, 1], ['Kveld', () => { V.setTime('kveld'); setMatch(false); }, 1], ['Kampkveld i flomlys', () => { V.setTime('natt'); setMatch(true); joy = .5; }, 1], ['Lyd av/på', () => { muted = !muted; if (master) master.gain.value = muted ? 0 : 1; }, 1], ['Nullstill medaljer og tid', () => { save = { m: [], best: null }; store(); medals.forEach(m => m.visible = true); hud(); }, 1]];
  for (const [n, f, keep] of items) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { if (!keep) { fly = false; run = null; } f(); menu(false); b.blur(); }; $('list').append(b); } $('mb').onclick = e => { menu(); e.currentTarget.blur(); };

  /* kart */
  const mm = $('map').getContext('2d'), drawMap = () => { const s = 264, z = 1.05, k = 1; mm.save(); mm.clearRect(0, 0, s, s); mm.fillStyle = '#2b515c'; mm.fillRect(0, 0, s, s); mm.translate(s / 2, s / 2); mm.rotate(P.yaw - Math.PI / 2); mm.scale(z, z); const w = 380, X = (P.x - V.box[0] - w / 2) * k, Y = (V.box[3] - P.y - w / 2) * k; mm.drawImage(V.groundCanvas, X, Y, w * k, w * k, -w / 2, -w / 2, w, w); mm.fillStyle = '#4b4f52'; for (const o of V.solids) { if (Math.abs(o.p[0][0] - P.x) > 220 || Math.abs(o.p[0][1] - P.y) > 220) continue; mm.beginPath(); for (const q of o.p) mm.lineTo(q[0] - P.x, P.y - q[1]); mm.fill(); } for (const b of V.banes) { mm.save(); mm.translate(b.c[0] - P.x, P.y - b.c[1]); mm.rotate(-b.a); mm.fillStyle = '#3f8f45'; mm.strokeStyle = '#fff'; mm.fillRect(-b.L / 2, -b.W / 2, b.L, b.W); mm.strokeRect(-b.L / 2, -b.W / 2, b.L, b.W); mm.restore(); } mm.fillStyle = '#ffd23a'; medals.forEach((m, i) => { if (!m.visible) return; let dx = spots[i][0] - P.x, dy = P.y - spots[i][1]; const d = hyp(dx, dy), l = Math.min(1, 114 / d); mm.beginPath(); mm.arc(dx * l, dy * l, 6, 0, 7); mm.fill(); }); mm.restore(); mm.fillStyle = '#fff'; mm.beginPath(); mm.moveTo(132, 118); mm.lineTo(142, 144); mm.lineTo(132, 138); mm.lineTo(122, 144); mm.fill(); };

  function move(dt) {
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - js.y, s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + js.x; P.yaw += ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * 2 * dt; const l = hyp(f, s); if (l > 1) { f /= l; s /= l; }
    const wet = !fly && V.water(P.x, P.y), sprinting = keys.ShiftLeft || keys.ShiftRight || js.y < -.9, sp = fly ? 60 : wet ? 3 : bike ? (sprinting ? 17 : 11) : sprinting ? 8 : 4.6, c = Math.cos(P.yaw), n = Math.sin(P.yaw), k = Math.min(1, dt * (bike ? 3 : 9)); P.vx += ((c * f + n * s) * sp - P.vx) * k; P.vy += ((n * f - c * s) * sp - P.vy) * k;
    if (fly) { P.x = clamp(P.x + P.vx * dt, V.box[0], V.box[1]); P.y = clamp(P.y + P.vy * dt, V.box[2], V.box[3]); P.z += (Math.max(45, V.floor(P.x, P.y) + 45) - P.z) * Math.min(1, dt); return; }
    const tryTo = (x, y) => { x = clamp(x, V.box[0] + 12, V.box[1] - 12); y = clamp(y, V.box[2] + 12, V.box[3] - 12); if (inSolid(x + Math.sign(x - P.x) * .35, y + Math.sign(y - P.y) * .35, P.z + .5)) return; if (V.floor(x, y, P.z) - P.z > (wet ? 3.2 : .7)) return; P.x = x; P.y = y; }; tryTo(P.x + P.vx * dt, P.y); tryTo(P.x, P.y + P.vy * dt); segHit(P.x, P.y, .35, P.z + .3, (nx, ny, d) => { P.x += nx * d; P.y += ny * d; });
    const fl = V.floor(P.x, P.y, P.z); if (keys.Space && P.ground) { P.vz = 4.6; P.ground = false; } if (P.ground) { if (P.z - fl > .7) P.ground = false; else P.z += (fl - P.z) * Math.min(1, dt * 14); } if (!P.ground) { P.vz -= 12 * dt; P.z += P.vz * dt; if (P.z <= fl) { P.z = fl; P.vz = 0; P.ground = true; } }
    const v = hyp(P.vx, P.vy), ob = P.bob; P.bob += v * dt * 1.35; if (P.ground && v > 1 && Math.floor(P.bob / Math.PI) !== Math.floor(ob / Math.PI)) burst(wet ? 1500 : 420, .07, wet ? .12 : .05);
    medals.forEach((m, i) => { if (m.visible && hyp(spots[i][0] - P.x, spots[i][1] - P.y) < 1.6 && Math.abs(m.position.y - P.z - 1.2) < 2.5) { m.visible = false; save.m.push(i); store(); hud(); [660, 880, 1320].forEach((q, j) => tone(q, .3, .12, 'triangle', j * .09)); say(spots[i][2], spots[i][3] + (save.m.length === spots.length ? ' Du har funnet alle tolv!' : ''), 6000); } }); sprint(dt);
  }

  put(H, 38, 0, 52, 0); hud(); let last = performance.now(), T0 = 0, fr = 0;
  function sim(dt) {
    T0 += dt; joy = Math.max(0, joy - dt * .22);
    if (playing) { move(dt); if (hold) { hold += dt; if (near()) { $('pow').style.opacity = 1; $('pow').firstElementChild.style.width = clamp(hold / .9, 0, 1) * 100 + '%'; } } }
    for (let i = 0; i < 3; i++) for (const o of balls) stepBall(o, dt / 3); keeper(dt, T0);
  }
  function frame(now) {
    const gone = Math.min(.25, (now - last) / 1000), n = Math.ceil(gone / .034) || 1; last = now; for (let i = 0; i < n; i++) sim(gone / n); // samme fart på trege mobiler
    medals.forEach(m => m.children[0].rotation.y = T0 * 2); V.crowd.update(T0, joy); V.waterTex.offset.x = T0 * .012; V.sky.material.uniforms.t.value = T0;
    if (playing) { const v = hyp(P.vx, P.vy); cam.position.set(P.x, P.z + 1.72 + (fly || !P.ground ? 0 : Math.abs(Math.sin(P.bob)) * .045 * Math.min(1, v / 4)), -P.y); cam.rotation.set(P.pitch, P.yaw - Math.PI / 2, 0, 'YXZ'); }
    else { const a = 2.2 + T0 * .035; cam.position.set(85 + Math.cos(a) * 88, 24, -(28 + Math.sin(a) * 88)); cam.lookAt(80, 0, -24); }
    V.sky.position.copy(cam.position); const fx = playing && !fly ? P.x : 80, fy = playing && !fly ? P.y : 25; V.sun.target.position.set(Math.round(fx / 4) * 4, playing && !fly ? Math.round(P.z) : 0, -Math.round(fy / 4) * 4); V.sun.position.copy(V.sunDir).multiplyScalar(220).add(V.sun.target.position);
    if (playing && fr++ % 4 === 0) drawMap(); R.render(scene, cam); if (!window.__stop) requestAnimationFrame(frame);
  }
  const start = () => { playing = true; $('start').style.display = 'none'; document.body.classList.add('on'); audio(); lock(); say('Slå keeperen', touch ? 'Hold Skyt inne for hardere skudd. Dra til høyre for å se deg rundt.' : 'Hold museknappen inne for hardere skudd, og slipp. Sikt med musa.', 5000); };
  go.textContent = 'Spill'; go.disabled = false; go.onclick = start; requestAnimationFrame(frame);
  window.__game = { sim, spots, P, balls, items, V, save, kick, keys, get goals() { return goals; }, get saves() { return saves; }, set hold(v) { hold = v; } };
})();

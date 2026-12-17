// Fold Music, the page. It holds no music of its own: every change goes through SP.Session.edit, which checks
// it, records it and says what it reaches; then the missing phrases are rendered and the playing stems swapped.
{
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const COLORS = ['#c93a2b', '#a05f00', '#1f6fb5', '#6a4a9c', '#4a5a5e', '#0f7a5f', '#a0337a', '#5a6b1f'], STORE = () => `fold-music:${here?.id ?? 'more-than-enough'}:1`;
const SEED = JSON.parse($('pack').textContent), kitOf = (d, p) => SP.isKit(d, p), LIST = []; let here = null; // the songs this page can open, and the open one
let S, sel = { part: 'lead', index: 0, note: null }, solo = new Set(), undo = [], redo = [], last = null, lastMade = new Set(), hear = 'now', against = 'base', busy = Promise.resolve();

// ---------- sound: one gain and one panner per part, every stem started on the same sample ----------
const A = { ctx: null, nodes: new Map(), src: [], t0: 0, at: 0, on: false, loop: null, dur: 1, ver: null };
const version = () => (hear === 'now' ? S.pack.head : against);
function wire(ctx, doc, ver, soloed, dest, when, offset, loop) { // the same graph live and offline, so a test of one is a test of the other
  const out = new Map(), src = [];
  for (const p of doc.parts) {
    const x = S.channels(p.id, ver), b = ctx.createBuffer(x.length, x[0].length, SP.SAMPLE_RATE), s = ctx.createBufferSource(), g = ctx.createGain(), n = ctx.createStereoPanner();
    x.forEach((c, i) => b.copyToChannel(c, i)); s.buffer = b; if (loop) { s.loop = true; s.loopStart = loop[0]; s.loopEnd = loop[1]; }
    g.gain.value = level(p, soloed); n.pan.value = p.pan; s.connect(g).connect(n).connect(dest); s.start(when, offset); out.set(p.id, { g, n }); src.push(s);
  }
  return { out, src };
}
const level = (p, soloed) => ((soloed.size ? !soloed.has(p.id) : p.mute) ? 0 : 10 ** (p.gain / 20));
const now = () => { if (!A.on) return A.at; let t = A.at + Math.max(0, A.ctx.currentTime - (A.ctx.outputLatency || 0) - A.t0); if (A.loop && t > A.loop[1]) t = A.loop[0] + (t - A.loop[0]) % (A.loop[1] - A.loop[0]); return t; };
function start(at) {
  const d = S.pack.docAt(version()), bus = A.ctx.createGain(), w = A.ctx.currentTime + .03; stopSources(); A.dur = S.planOf(version()).length / SP.SAMPLE_RATE;
  if (A.loop && (at < A.loop[0] || at >= A.loop[1])) at = A.loop[0];
  bus.gain.setValueAtTime(0, w); bus.gain.linearRampToValueAtTime(1, w + .012); bus.connect(A.ctx.destination);
  const r = wire(A.ctx, d, version(), solo, bus, w, at, A.loop); Object.assign(A, { nodes: r.out, src: r.src, bus, t0: w, at, on: true, ver: version() });
}
function stopSources() { if (!A.bus) return; const t = A.ctx.currentTime; A.bus.gain.cancelScheduledValues(t); A.bus.gain.setTargetAtTime(0, t, .006); for (const s of A.src) s.stop(t + .05); A.src = []; A.bus = null; }
async function play() {
  if (A.on) { A.at = now(); stopSources(); A.on = false; } else {
    await busy; A.ctx ??= new AudioContext({ sampleRate: SP.SAMPLE_RATE }); await A.ctx.resume(); if (A.at >= A.dur - .05) A.at = 0; start(A.at);
  }
  $('play').textContent = A.on ? 'Pause' : 'Play';
}
const swap = () => { A.dur = S.planOf(version()).length / SP.SAMPLE_RATE; if (A.on) start(Math.min(now(), A.dur)); };
function seek(t) { if (A.on) start(t); else { A.at = t; } tick(true); }
function setLoop() { const p = SP.playings(doc())[sel.index], d = doc(); A.loop = $('loop').getAttribute('aria-pressed') === 'true' && p ? [SP.secondsAt(d, p.beat), SP.secondsAt(d, p.beat + p.beats)] : null; if (A.on) start(now()); }

// ---------- edits ----------
const doc = () => S.doc, part = () => SP.partOf(doc(), sel.part) ?? doc().parts[0], phrase = () => doc().phrases[doc().form[sel.index]], notes = () => SP.notesOf(doc(), part().id, phrase().id), color = id => COLORS[Math.max(0, doc().parts.findIndex(p => p.id === id)) % COLORS.length];
const say = (t, bad) => { $('say').textContent = t; $('say').classList.toggle('bad', !!bad); };
const breathe = () => new Promise(r => setTimeout(r));
const queue = f => (busy = busy.then(f, f).catch(e => say(e.message, true)));
function edit(op, args, how = 'do') {
  return queue(async () => {
    const before = S.pack.head, r = S.edit(op, args, { by: 'artist', at: new Date().toISOString() }), ev = S.pack.world.log.find(r.event);
    if (!r.ok) { say(`Not changed. ${ev.label}: ${r.reason}.`, true); draw(); save(); return false; }
    if (how === 'do') { undo.push(before); redo = []; } hear = 'now'; last = r.report; fixSel();
    const n = S.made.length, st = await S.render(S.pack.head, breathe); lastMade = new Set(S.made.slice(n).map(m => m.id)); swap(); draw(); save();
    const rp = args.part && SP.partOf(doc(), args.part); if (/^NOTE|^PERFORM/.test(op) && rp && SP.isRecording(doc(), rp)) { say(`${ev.label}. The score has changed; ${rp.name} still plays the recording. Give it an instrument to hear its notes.`); return true; }
    say(`${ev.label}. ${st.rendered ? `${st.rendered} of ${last.renders.total} phrase renders made again in ${Math.round(st.ms)} ms, ${last.renders.total - st.rendered} reused.` : op === 'RESTORE' ? 'Everything it needs was already made, so nothing was rendered.' : 'Nothing had to be rendered again.'}`); return true;
  });
}
const back = (from, to, name) => { if (!from.length) return; const v = from.pop(); to.push(S.pack.head); edit('RESTORE', { to: v }, name); };
function fixSel() { const d = doc(); if (!SP.partOf(d, sel.part)) sel.part = d.parts[0].id; sel.index = Math.min(sel.index, d.form.length - 1); if (sel.note && !notes().some(n => n.id === sel.note)) sel.note = null; }
const setNote = (id, set) => edit('NOTE.SET', { part: part().id, phrase: phrase().id, note: id, set });

// ---------- drawing ----------
const peaks = new Map();
function peak(r) { const k = r.key; if (peaks.has(k)) return peaks.get(k); const x = S.cache.get(k); if (!x) return null; const n = 240, o = new Float32Array(n), C = r.channels, a = Math.round(SP.PRE * SP.SAMPLE_RATE) + (r.slice?.open ?? 0), len = r.seconds * SP.SAMPLE_RATE; for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.floor(a + i * len / n), e = Math.min(x.length / C, a + (i + 1) * len / n); j < e; j += 4) m = Math.max(m, Math.abs(x[j * C] ?? 0)); o[i] = m / 32768; } peaks.set(k, o); return o; }
const cols = d => SP.playings(d).map(p => `${p.beats}fr`).join(' ');
function draw() {
  const d = doc(), P = SP.playings(d), T = $('tracks');
  $('title').textContent = LIST.length ? 'More Than Enough' : d.title.replace(/ \(.*\)$/, ''); $('sub').textContent = d.recordings ? `${here?.name ?? d.title}, from your recording. ${SP.songBeats(d) / d.composition.beatsPerBar} bars at ${d.composition.bpm} BPM, ${d.parts.length} parts. Chords and notes were worked out by listening tools.` : `${(/\((.*)\)/.exec(d.title)?.[1] ?? 'song pack').replace(/^./, c => c.toUpperCase())}. ${d.composition.key} major, ${SP.songBeats(d) / d.composition.beatsPerBar} bars, ${d.parts.length} parts.`; if (document.activeElement !== $('bpm')) $('bpm').value = d.composition.bpm;
  $('folds').style.gridTemplateColumns = cols(d);
  $('folds').replaceChildren(...P.map(p => { const b = el('button', { className: 'fold', textContent: d.phrases[p.phrase].name, title: 'Play from here' }); b.onclick = () => { sel.index = p.index; sel.note = null; setLoop(); seek(SP.secondsAt(d, p.beat)); draw(); }; return b; }));
  T.querySelectorAll('.strip,.lane').forEach(e => e.remove());
  d.parts.forEach((p, i) => {
    const c = color(p.id), strip = el('div', { className: 'strip' }); strip.style.setProperty('--c', c); strip.style.gridRow = innerWidth > 760 ? i + 2 : 2 * i + 2;
    const nm = el('button', { className: 'nm' }, el('i'), p.name); nm.onclick = () => { sel.part = p.id; sel.note = null; draw(); };
    const M = el('button', { className: 'ms', textContent: 'M', title: 'Mute' }), O = el('button', { className: 'ms', textContent: 'S', title: 'Solo' }), G = el('input', { type: 'range', min: -30, max: 6, step: .5, value: p.gain }); M.setAttribute('aria-label', `Mute ${p.name}`); O.setAttribute('aria-label', `Solo ${p.name}`); G.setAttribute('aria-label', `${p.name} gain in decibels`);
    M.setAttribute('aria-pressed', p.mute); O.setAttribute('aria-pressed', solo.has(p.id)); M.onclick = () => edit('MIX', { part: p.id, set: { mute: !p.mute } });
    O.onclick = () => { solo.has(p.id) ? solo.delete(p.id) : solo.add(p.id); levels(); draw(); say(solo.size ? `Hearing only ${d.parts.filter(q => solo.has(q.id)).map(q => q.name).join(' and ')}.` : 'Hearing every part.'); };
    G.oninput = () => { const n = A.nodes.get(p.id); if (n && hear === 'now') n.g.gain.setTargetAtTime(level({ ...p, gain: +G.value }, solo), A.ctx.currentTime, .01); }; G.onchange = () => edit('MIX', { part: p.id, set: { gain: +G.value } });
    strip.append(nm, M, O, G);
    const lane = el('div', { className: 'lane' }), cv = el('canvas'), cells = el('div', { className: 'cells' }); lane.style.setProperty('--c', c); lane.style.gridRow = innerWidth > 760 ? i + 2 : 2 * i + 3; if (!level(p, solo)) lane.classList.add('silent'); cells.style.gridTemplateColumns = cols(d);
    P.forEach(pl => { const b = el('button'); b.setAttribute('aria-label', `${p.name}, ${d.phrases[pl.phrase].name}: edit`); b.setAttribute('aria-pressed', p.id === sel.part && pl.index === sel.index); b.onclick = () => { sel = { part: p.id, index: pl.index, note: null }; setLoop(); draw(); }; cells.append(b); });
    lane.append(cv, cells); T.append(strip, lane); drawLane(cv, p, P, c);
  });
  drawScore(); drawReach(); drawVersions(); $('undo').disabled = !undo.length; $('redo').disabled = !redo.length;
  $('hearA').textContent = against === 'base' ? 'Original' : against; $('hearA').setAttribute('aria-pressed', hear !== 'now'); $('hearB').setAttribute('aria-pressed', hear === 'now');
  $('selfie').replaceChildren(el('option', { textContent: 'Or one of these parts', value: '' }), ...d.parts.filter(p => d.instruments[p.instrument].capabilities.kind === 'pitched').map(p => el('option', { value: p.id, textContent: `${p.name}, as rendered` })));
  $('drop').textContent = `Remove ${part().name}`; tick(true);
}
function drawLane(cv, p, P, c) {
  const w = cv.clientWidth, h = cv.clientHeight, k = devicePixelRatio || 1, g = cv.getContext('2d'), d = doc(), total = SP.songBeats(d), R = S.planOf().renders.filter(r => r.part === p.id); cv.width = w * k; cv.height = h * k; g.scale(k, k);
  const css = getComputedStyle(document.body), all = d.form.flatMap(f => SP.notesOf(d, p.id, f)), lo = Math.min(...all.map(n => n.pitch)), hi = Math.max(...all.map(n => n.pitch)), kit = kitOf(d, p), rows = kit ? [...new Set(all.map(n => n.pitch))].sort((a, b) => a - b) : null;
  P.forEach((pl, i) => {
    const x0 = pl.beat / total * w, pw = pl.beats / total * w; if (i % 2) { g.fillStyle = css.getPropertyValue('--shade') || 'rgba(60,120,130,.10)'; g.fillRect(x0, 0, pw, h); }
    const pk = R[i] && peak(R[i]); if (pk) { g.fillStyle = c; g.globalAlpha = .26; for (let j = 0; j < pk.length; j++) { const a = Math.min(1, pk[j] * 2.1) * h * .48; g.fillRect(x0 + j / pk.length * pw, h / 2 - a, pw / pk.length + .5, a * 2); } g.globalAlpha = 1; }
    for (const q of d.gaps[p.id]?.[pl.phrase] ?? []) { g.strokeStyle = c; g.setLineDash([2, 3]); g.strokeRect(x0 + q.at / pl.beats * pw + 1, h * .3, q.dur / pl.beats * pw - 2, h * .4); g.setLineDash([]); }
    for (const n of SP.notesOf(d, p.id, pl.phrase)) { const y = kit ? h - 14 - rows.indexOf(n.pitch) * (h - 24) / Math.max(1, rows.length - 1) : h - 14 - (n.pitch - lo) / Math.max(1, hi - lo) * (h - 24), x = x0 + n.at / pl.beats * pw, nw = Math.max(3, n.dur / pl.beats * pw - 2); g.fillStyle = g.strokeStyle = c; if (n.origin.status === 'authored') g.fillRect(x, y, kit ? Math.min(nw, 6) : nw, 5); else { g.lineWidth = 1.5; g.setLineDash([4, 2]); g.strokeRect(x + .5, y, nw - 1, 5); g.setLineDash([]); } }
  });
}
const levels = () => { if (A.on) for (const p of S.pack.docAt(A.ver).parts) A.nodes.get(p.id)?.g.gain.setTargetAtTime(level(p, solo), A.ctx.currentTime, .008); };

// the score: one part, one phrase, as a piano roll
let roll = null;
function drawScore() {
  const d = doc(), p = part(), ph = phrase(), ns = notes(), inst = d.instruments[p.instrument], kit = kitOf(d, p), rec = SP.isRecording(d, p), c = color(p.id), beats = SP.phraseBeats(d, ph.id), W = Math.max(280, $('roll').parentElement.clientWidth), times = d.form.filter(f => f === ph.id).length;
  document.querySelector('.score').style.setProperty('--c', c); $('where').textContent = `${p.name}, ${ph.name}${times > 1 ? ` (played ${times} times)` : ''}`;
  const ps = ns.map(n => n.pitch), mid = ps.length ? Math.round((Math.min(...ps) + Math.max(...ps)) / 2) : 60, hi = kit ? 0 : Math.max(mid + 8, ...ps.map(x => x + 3)), lo = kit ? 0 : Math.min(mid - 8, ...ps.map(x => x - 3)), rows = kit ? Object.keys(inst.capabilities.pieces).map(Number).sort((a, b) => b - a) : Array.from({ length: hi - lo + 1 }, (_, i) => hi - i), rh = kit ? 52 : 21, L = kit ? 52 : 44, H = rows.length * rh, X = b => L + b / beats * (W - L - 4), Y = m => rows.indexOf(m) * rh;
  const ghost = kit ? '' : d.parts.filter(q => q.id !== p.id && !kitOf(d, q)).flatMap(q => SP.notesOf(d, q.id, ph.id).filter(n => rows.includes(n.pitch)).map(n => `<rect x="${X(n.at)}" y="${Y(n.pitch) + rh - 5}" width="${X(n.dur) - L - 2}" height="4" fill="${color(q.id)}" opacity=".45"/>`)).join('');
  const inChord = n => { const ch = SP.chordAt(ph, n.at), t = ch && SP.chordTones(ch.symbol); return !t || t.includes(n.pitch % 12); };
  $('roll').setAttribute('viewBox', `0 0 ${W} ${H}`); $('roll').style.height = H + 'px';
  $('roll').innerHTML = rows.map((m, i) => { const bl = !kit && [1, 3, 6, 8, 10].includes(m % 12); return `<rect x="${L}" y="${i * rh}" width="${W - L}" height="${rh}" fill="var(${kit ? (i % 2 ? '--fold' : '--paper') : bl ? '--fold' : '--paper'})"/>${kit || !bl ? `<text x="${L - 8}" y="${i * rh + rh / 2 + 5}" text-anchor="end" font-size="13" fill="var(--ink2)">${kit ? esc(inst.capabilities.pieces[m]) : SP.pitchName(m)}</text>` : ''}`; }).join('')
    + Array.from({ length: beats * 2 + 1 }, (_, i) => `<line x1="${X(i / 2)}" x2="${X(i / 2)}" y1="0" y2="${H}" stroke="var(--line)" stroke-width="${i % (2 * d.composition.beatsPerBar) === 0 ? 3 : i % 2 ? .6 : 1.4}"/>`).join('') + ghost
    + (d.gaps[p.id]?.[ph.id] ?? []).map(q => `<g><rect x="${X(q.at)}" y="2" width="${X(q.dur) - L - 1}" height="${H - 4}" fill="none" stroke="${c}" stroke-dasharray="2 4"/><text x="${X(q.at) + 4}" y="16" font-size="13" fill="var(--ink2)">?</text><title>${esc(q.reason)}</title></g>`).join('')
    + ns.map(n => { const x = X(n.at), w = Math.max(8, X(n.dur) - L - 2), y = Y(n.pitch) + 1, h = rh - 2, inf = n.origin.status === 'inferred', on = n.id === sel.note, ly = n.lyric && w > 16 ? n.lyric : ''; return `<g class="n" data-n="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(`${kit ? inst.capabilities.pieces[n.pitch] : SP.pitchName(n.pitch)}${n.lyric ? ' ' + n.lyric : ''}, beat ${n.at + 1}, length ${n.dur}${inf ? ', inferred' : ''}`)}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${inf ? 'var(--paper)' : c}" stroke="${on ? 'var(--go)' : c}" stroke-width="${on ? 4 : 2}" ${inf && !on ? 'stroke-dasharray="5 3"' : ''}/>${!kit && !inChord(n) ? `<circle cx="${x + w - 9}" cy="${y + h / 2}" r="3" fill="none" stroke="${inf ? c : '#fff'}" stroke-width="1.5"/>` : ''}<text class="lyr" x="${x + 5}" y="${y + h / 2 + 5}" font-size="14" fill="${inf ? 'var(--ink)' : '#fff'}" pointer-events="none">${esc(ly.length * 7.5 > w - 6 ? ly.slice(0, Math.max(1, Math.floor((w - 8) / 7.5))) : ly)}</text><rect class="edge" x="${x + w - 7}" y="${y}" width="10" height="${h}" fill="transparent"/></g>`; }).join('');
  roll = { rows, rh, L, W, beats, X, kit };
  $('chords').replaceChildren(...ph.chords.map(ch => { const i = el('input', { type: 'text', value: ch.symbol }); i.setAttribute('aria-label', `Chord at beat ${ch.at + 1}`); i.style.left = X(ch.at) / W * 100 + '%'; i.onchange = () => { const v = i.value.trim(); if (v !== ch.symbol) edit('CHORD', { phrase: ph.id, at: ch.at, symbol: v }); }; return i; }));
  const ws = d.words?.[p.id]?.[ph.id] ?? []; $('words').hidden = !ws.length; $('words').replaceChildren(...ws.map(w => { const s = el('span', { textContent: w.text, className: w.how, title: w.how === 'heard' ? 'Heard clearly' : w.how === 'close' ? 'Heard as something close' : 'Timed from the words around it' }); s.style.left = X(w.at) / W * 100 + '%'; return s; }));
  const K = (a, t) => `<span><svg width="22" height="14"><rect x="1" y="1" width="20" height="12" rx="3" ${a}/></svg>${t}</span>`, C = SP.census(d);
  $('key').innerHTML = K(`fill="${c}"`, `Written (${C.authored})`) + K(`fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="5 3"`, `Inferred by a tool (${C.inferred})`) + K(`fill="none" stroke="${c}" stroke-dasharray="2 4"`, `Heard but not known (${C.gaps})`) + (kit ? '' : `<span><svg width="14" height="14"><circle cx="7" cy="7" r="4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>Outside the chord</span><span>Thin lines are the other parts</span>`);
  $('inst').replaceChildren(...Object.values(d.instruments).filter(i => (i.capabilities.kind === 'recording' ? i.params.part === p.id : i.capabilities.kind === (kit ? 'kit' : 'pitched'))).map(i => el('option', { value: i.id, textContent: i.name, selected: i.id === p.instrument })));
  $('cando').textContent = rec ? 'You are hearing the recording, so changing its notes changes only the score. Choose an instrument to hear the notes played instead.' : kit ? `Synthesised percussion: ${Object.values(inst.capabilities.pieces).join(', ')}.` : `${inst.capabilities.words ? 'Sings the words.' : inst.capabilities.vowels ? "Follows the vowel of each syllable. It doesn't sing words." : 'Ignores the lyric.'} Plays ${SP.pitchName(inst.capabilities.range[0])} to ${SP.pitchName(inst.capabilities.range[1])}.`; $('pan').value = p.pan;
  const n = ns.find(n => n.id === sel.note), ex = n && (d.performance[p.id]?.[n.id] ?? {}); $('del').disabled = !n; $('again').disabled = false; $('cut').disabled = d.form.length < 2;
  $('noteBox').innerHTML = n ? `<div class="side">${kit ? '' : `<label>Syllable <input id="fLy" class="lyr" type="text" value="${esc(n.lyric ?? '')}"></label>`}<div class="two"><label>${kit ? 'Piece' : 'Pitch'} <select id="fPi">${rowsFor(inst, n.pitch).map(m => `<option value="${m}" ${m === n.pitch ? 'selected' : ''}>${esc(kit ? inst.capabilities.pieces[m] : SP.pitchName(m))}</option>`).join('')}</select></label><label>Length in beats <input id="fDu" type="number" min=".25" step=".25" value="${n.dur}"></label></div><div class="two"><label>Loudness <input id="fVe" type="range" min="0.1" max="1" step=".02" value="${ex.vel ?? .75}"></label><label>Early or late <input id="fPu" type="range" min="-60" max="60" step="2" value="${ex.push ?? 0}"></label></div>${n.origin.status === 'inferred' ? `<p class="q">Inferred by ${esc(n.origin.method)}${n.origin.confidence ? `, ${Math.round(n.origin.confidence * 100)}% sure` : ''}. Changing it makes it yours.</p>` : ''}</div>` : '<p class="q">Choose a note to change its syllable, pitch, length or how it is played. Drag it to move it.</p>';
  if (n) { const on = (id, f) => { if ($(id)) $(id).onchange = e => f(e.target.value); }; on('fLy', v => setNote(n.id, { lyric: v.trim() })); on('fPi', v => setNote(n.id, { pitch: +v })); on('fDu', v => setNote(n.id, { dur: +v })); on('fVe', v => edit('PERFORM', { part: p.id, note: n.id, set: { vel: +v } })); on('fPu', v => edit('PERFORM', { part: p.id, note: n.id, set: { push: +v } })); }
}
const rowsFor = (inst, m) => (inst.capabilities.pieces ? Object.keys(inst.capabilities.pieces).map(Number) : Array.from({ length: 25 }, (_, i) => m + 12 - i).filter(x => x >= inst.capabilities.range[0] && x <= inst.capabilities.range[1]));
{ // dragging: the note follows the pointer, and the change is made (or refused) when it is let go
  let g = null; const R = $('roll'), snap = x => Math.round(x / SP.GRID) * SP.GRID;
  R.addEventListener('pointerdown', e => { const t = e.target.closest('.n'); if (!t) return; e.preventDefault(); const n = notes().find(n => n.id === t.dataset.n); if (!n) return; g = { t, n, x: e.clientX, y: e.clientY, size: e.target.classList.contains('edge'), k: roll.W / R.clientWidth, set: {} }; R.setPointerCapture(e.pointerId); });
  R.addEventListener('pointermove', e => { if (!g) return; const db = snap((e.clientX - g.x) * g.k / (roll.W - roll.L - 4) * roll.beats), dr = Math.round((e.clientY - g.y) * g.k / roll.rh); if (g.size) { const dur = Math.max(SP.GRID, g.n.dur + db); g.set = dur === g.n.dur ? {} : { dur }; g.t.querySelector('rect').setAttribute('width', Math.max(8, roll.X(dur) - roll.L - 2)); } else { const i = Math.max(0, Math.min(roll.rows.length - 1, roll.rows.indexOf(g.n.pitch) + dr)), at = Math.max(0, g.n.at + db); g.set = { ...(at !== g.n.at ? { at } : {}), ...(roll.rows[i] !== g.n.pitch ? { pitch: roll.rows[i] } : {}) }; g.t.setAttribute('transform', `translate(${roll.X(at) - roll.X(g.n.at)} ${(i - roll.rows.indexOf(g.n.pitch)) * roll.rh})`); } });
  const end = ok => { if (!g) return; const { n, set } = g; g = null; sel.note = n.id; if (ok && Object.keys(set).length) setNote(n.id, set); else draw(); R.querySelector(`[data-n="${CSS.escape(n.id)}"]`)?.focus(); };
  R.addEventListener('pointerup', () => end(true)); R.addEventListener('pointercancel', () => end(false));
  R.addEventListener('keydown', e => { const t = e.target.closest('.n'); if (!t) return; const n = notes().find(n => n.id === t.dataset.n); if (!n) return; const i = roll.rows.indexOf(n.pitch), D = { ArrowUp: { pitch: roll.rows[i - 1] ?? n.pitch + 1 }, ArrowDown: { pitch: roll.rows[i + 1] ?? n.pitch - 1 }, ArrowLeft: e.shiftKey ? { dur: n.dur - SP.GRID } : { at: n.at - SP.GRID }, ArrowRight: e.shiftKey ? { dur: n.dur + SP.GRID } : { at: n.at + SP.GRID } }[e.key];
    if (D) { e.preventDefault(); sel.note = n.id; setNote(n.id, D).then(() => R.querySelector(`[data-n="${CSS.escape(n.id)}"]`)?.focus()); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); sel.note = n.id; draw(); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); sel.note = n.id; $('del').click(); } });
}
function drawReach() {
  const d = doc(), P = SP.playings(d), g = `minmax(52px,.8fr) repeat(${P.length},minmax(0,1fr)) minmax(0,1fr)`, F = new Map((last?.nodes ?? []).map(n => [n.id, n])), R = S.planOf().renders;
  const box = (id, t, c) => { const n = F.get(id), made = n && (n.kind === 'render' ? lastMade.has(id) : n.fate !== 'reused'), kept = n && !made && n.fate !== 'reused'; return `<span class="nd${made ? ' made' : kept ? ' kept' : ''}${id === 'mix' ? ' mx' : ''}" style="--c:${c}" title="${esc(n?.why.join('; ') || 'unchanged')}">${made ? t : kept ? 'kept' : ''}</span>`; };
  $('reach').textContent = last ? `${lastMade.size} of ${last.renders.total} phrase renders were made for this change. Filled boxes are new; empty ones were reused.` : 'Each box is one part singing one phrase. Change something and the boxes it reaches fill in.';
  $('graph').innerHTML = `<div style="grid-template-columns:${g}"><span></span>${P.map(p => `<span class="hd">${esc(d.phrases[p.phrase].name)}</span>`).join('')}<span class="hd">Whole part</span></div>` + d.parts.map(p => `<div style="grid-template-columns:${g}"><span>${esc(p.name)}</span>${P.map(x => box(R.find(r => r.part === p.id && r.index === x.index).id, 'made', color(p.id))).join('')}${box(`stem:${p.id}`, 'rejoined', color(p.id))}</div>`).join('') + `<div style="grid-template-columns:${g}"><span>Mix</span><span class="nd mx${F.get('mix') && F.get('mix').fate !== 'reused' ? ' made' : ''}" style="grid-column:2/-1;--c:var(--ink)">${F.get('mix') && F.get('mix').fate !== 'reused' ? 'mixed again' : ''}</span></div>`;
  const name = n => { const p = SP.partOf(d, n.part)?.name ?? n.part; return n.kind === 'render' ? `${p}, ${d.phrases[n.phrase]?.name ?? n.phrase}` : p; }; $('why').replaceChildren(...(last?.nodes ?? []).filter(n => n.kind === 'render' && n.fate !== 'reused').slice(0, 6).map(n => el('li', { textContent: `${name(n)}: ${n.why.join('; ')}${n.cached && n.fate !== 'removed' ? ' (already made earlier)' : ''}.` })));
}
function drawVersions() {
  const V = S.pack.versions(), no = S.pack.refusals().map(r => ({ ...r, no: true })), num = id => (id === 'base' ? 0 : +id.slice(1)), head = S.pack.head;
  $('versions').replaceChildren(...[...V, ...no].sort((a, b) => num(b.id) - num(a.id)).map(v => { const li = el('li', { className: v.id === head ? 'cur' : '' }), t = el('div', {}, v.label); if (v.no) { t.className = 'no'; t.append(el('small', { textContent: `Refused: ${v.reason}.` })); li.append(t); return li; } t.append(el('small', { textContent: v.id === 'base' ? 'As it was first written' : v.id === head ? `${v.id}, the version you're on` : v.id })); li.append(t);
    if (v.id !== head) { const c = el('button', { textContent: 'Compare' }), r = el('button', { textContent: 'Restore' }); c.setAttribute('aria-label', `Compare with ${v.label}`); r.setAttribute('aria-label', `Restore ${v.label}`); c.onclick = () => listen(v.id); r.onclick = () => edit('RESTORE', { to: v.id }); li.append(c, r); } return li; }));
}
async function listen(v) { if (v === 'now') hear = 'now'; else { against = v; hear = 'other'; } await queue(async () => { await S.render(version(), breathe); swap(); draw(); say(hear === 'now' ? 'Hearing the version you are working on.' : `Hearing ${against === 'base' ? 'the original' : against}. Press Now to come back at the same moment.`); }); }

let shown = '';
function tick(force) {
  const d = S ? S.pack.docAt(version()) : null; if (d) { let t = now(); if (A.on && !A.loop && t >= A.dur) { stopSources(); A.on = false; A.at = t = 0; $('play').textContent = 'Play'; }
    const b = (t - d.composition.lead) / 60 * d.composition.bpm, total = SP.songBeats(d), x = Math.max(0, Math.min(1, b / total)) * 100; $('head').style.left = `calc(${x}% - 1px)`;
    const q = Math.max(0, Math.min(total - .001, b)), s = `Bar ${Math.floor(q / d.composition.beatsPerBar) + 1}, beat ${Math.floor(q % d.composition.beatsPerBar) + 1}`; if (s !== shown) $('pos').textContent = shown = s; }
  if (force !== true) requestAnimationFrame(tick);
}

// ---------- files ----------
let dl; const inClaude = !!self.claude?.use; if (inClaude) self.claude.use('downloads').then(x => { dl = x; });
async function give(name, bytes, type) { if (inClaude) { if (!dl) return say("This view can't save files. Open the page on claude.ai to export.", true); try { await dl.save({ filename: name, data: new Blob([bytes], { type }) }); say(`Saved ${name}.`); } catch (e) { say(`${name} wasn't saved${e?.message ? `: ${e.message}` : ''}.`, true); } return; } const a = el('a', { href: URL.createObjectURL(new Blob([bytes], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); say(`Saved ${name}.`); }
document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => queue(async () => {
  const d = doc(), x = b.dataset.x, W = 'audio/wav'; say('Writing the file.'); await breathe();
  if (x === 'mix') await give(`${d.id}-mix.wav`, SP.wav(S.mix()), W); if (x === 'stem') await give(`${d.id}-${part().id}.wav`, SP.wav([S.stem(part().id)]), W);
  if (x === 'xml') await give(`${d.id}.musicxml`, SP.musicXml(d), 'application/vnd.recordare.musicxml+xml'); if (x === 'mid') await give(`${d.id}.mid`, SP.midi(d), 'audio/midi');
  if (x === 'pack' || x === 'light') await give(`${d.id}.fold.zip`, await SP.zip(await SP.packFiles(S, { audio: x === 'pack', at: new Date().toISOString() }), `${d.id}.fold`), 'application/zip');
}));
$('open').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; queue(async () => { const N = SP.openPack(await SP.unzip(new Uint8Array(await f.arrayBuffer()))); N.borrow(S); const gone = Object.keys(N.doc.recordings ?? {}).filter(id => !N.hasRecording(id)); if (gone.length) throw new Error(`That pack was saved without its recordings (${gone.join(', ')}). Open the same section here first, or open the pack that includes audio`); const go = () => { $('ask').replaceChildren(); load(N); }; if (!S.pack.history().length) return go(); const y = el('button', { textContent: 'Open it' }), n = el('button', { textContent: 'Keep this one' }); y.onclick = go; n.onclick = () => { $('ask').replaceChildren(); say('Kept the song you have open.'); }; $('ask').replaceChildren(el('p', { textContent: `Open “${N.doc.title}” in place of this song? Export this one first if you want to keep its changes.` }), el('div', { className: 'row' }, y, n)); y.focus(); }); };
async function unfoldInto(x, sr, name) {
  const d = doc(), beats = SP.songBeats(d), u = SP.unfold(x, { sampleRate: sr, bpm: d.composition.bpm, lead: d.composition.lead, beats, range: [28, 91] }); if (!u.notes.length) throw new Error('No single melodic line could be read from that recording');
  let k = 1; while (SP.partOf(d, `unfolded-${k}`)) k++; const f = SP.byPhrase(d, u); sel = { part: `unfolded-${k}`, index: 0, note: null };
  return [{ part: { id: `unfolded-${k}`, name: `Unfolded ${k}`, role: 'other', instrument: 'harp', gain: -4, pan: 0, mute: false }, notes: f.notes, gaps: f.gaps }, `Read ${u.notes.length} notes from ${name}, with ${u.gaps.length} gaps. All of them are guesses until you check them.`];
}
const unfoldFrom = (get, name) => queue(async () => { say(`Listening to ${name}.`); await breathe(); const [x, sr] = await get(); return unfoldInto(x, sr, name); }).then(async r => { if (r && await edit('PART.ADD', r[0])) say(r[1]); });
$('rec').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) unfoldFrom(async () => { const c = new OfflineAudioContext(1, 1, SP.SAMPLE_RATE), b = await c.decodeAudioData(await f.arrayBuffer()), x = new Float32Array(b.length); for (let i = 0; i < b.numberOfChannels; i++) { const y = b.getChannelData(i); for (let j = 0; j < x.length; j++) x[j] += y[j] / b.numberOfChannels; } return [x, b.sampleRate]; }, f.name); };
$('selfie').onchange = e => { const id = e.target.value; if (id) unfoldFrom(async () => [S.stem(id), SP.SAMPLE_RATE], SP.partOf(doc(), id).name); };

// ---------- buttons ----------
$('play').onclick = play; $('home').onclick = () => seek(0); $('loop').onclick = () => { $('loop').setAttribute('aria-pressed', $('loop').getAttribute('aria-pressed') !== 'true'); setLoop(); };
$('hearA').onclick = () => listen(against); $('hearB').onclick = () => listen('now'); $('bpm').onchange = e => { if (+e.target.value !== doc().composition.bpm) edit('TEMPO', { bpm: +e.target.value }); };
$('undo').onclick = () => back(undo, redo, 'undo'); $('redo').onclick = () => back(redo, undo, 'redo');
$('inst').onchange = e => edit('INSTRUMENT', { part: part().id, instrument: e.target.value }); $('pan').oninput = e => { const n = A.nodes.get(part().id); if (n && hear === 'now') n.n.pan.setTargetAtTime(+e.target.value, A.ctx.currentTime, .01); }; $('pan').onchange = e => edit('MIX', { part: part().id, set: { pan: +e.target.value } });
$('del').onclick = () => { const id = sel.note; if (id) edit('NOTE.DELETE', { part: part().id, phrase: phrase().id, note: id }); };
$('add').onclick = () => { const d = doc(), p = part(), ph = phrase(), ns = notes(), inst = d.instruments[p.instrument], kit = kitOf(d, p), beats = SP.phraseBeats(d, ph.id), near = ns.find(n => n.id === sel.note) ?? ns.at(-1), pitch = near?.pitch ?? (kit ? +Object.keys(inst.capabilities.pieces)[0] : Math.round((inst.capabilities.range[0] + inst.capabilities.range[1]) / 2)), clear = at => !ns.some(n => (!kit || n.pitch === pitch) && n.at < at + .5 && at < n.at + n.dur); let at = null; for (let b = 0; b <= beats - .5; b += SP.GRID) if (clear(b)) { at = b; break; }
  if (at === null) return say('There is no room in this phrase. Shorten or delete a note first.', true); let k = 1; const all = Object.values(d.notes[p.id] ?? {}).flat(); while (all.some(n => n.id === `n${k}`)) k++; sel.note = `n${k}`; edit('NOTE.ADD', { part: p.id, phrase: ph.id, note: { id: `n${k}`, at, dur: .5, pitch, origin: { status: 'authored' } } }); };
$('again').onclick = () => { const o = [...doc().form]; o.splice(sel.index + 1, 0, o[sel.index]); edit('FORM', { order: o }); }; $('cut').onclick = () => { const o = [...doc().form]; o.splice(sel.index, 1); edit('FORM', { order: o }); };
$('harm').onclick = () => { const d = doc(), lead = d.parts.find(p => p.role === 'lead') ?? d.parts[0]; let k = 1; while (SP.partOf(d, `harmony-${k}`)) k++; const id = `harmony-${k}`; sel = { part: id, index: sel.index, note: null }; edit('PART.ADD', { part: { id, name: `Harmony ${k}`, role: 'harmony', instrument: 'choir-mid', gain: -4, pan: k % 2 ? -.15 : .15, mute: false }, notes: SP.suggestHarmony(d, lead.id, 'choir-mid') }); };
$('drop').onclick = () => edit('PART.REMOVE', { part: part().id });
addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); $(e.shiftKey ? 'redo' : 'undo').click(); } else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); play(); } });
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => S && draw(), 80); });

// ---------- keeping the work between visits (this browser only) ----------
const state = () => ({ original: S.pack.base, by: S.pack.by, edits: S.pack.history() });
function save() { try { localStorage.setItem(STORE(), JSON.stringify(state())); } catch { /* nowhere to keep it */ } }
function load(session, resumed) {
  if (A.on) { stopSources(); A.on = false; $('play').textContent = 'Play'; } S = session; A.at = 0; A.loop = null; $('loop').setAttribute('aria-pressed', 'false'); solo = new Set(); hear = 'now'; against = 'base'; last = null; lastMade = new Set(); redo = []; sel = { part: doc().parts[0].id, index: 0, note: null };
  undo = S.pack.versions().map(v => v.id).slice(0, -1); draw();
  return queue(async () => { const st = await S.render(S.pack.head, breathe); A.dur = S.planOf().length / SP.SAMPLE_RATE; draw(); say(`${resumed ? 'Picked up where you left off. ' : ''}Ready. ${st.rendered ? `${st.rendered} phrase renders made in ${(st.ms / 1000).toFixed(1)} s.` : ''} Press Play, or choose a phrase to see its notes.`); save(); });
}
const open = s => new SP.Session(SP.SongPack.load(s.original, s.edits, s.by));
// A page built with sections has a songs.json and a listening copy of each part beside it; one built alone has neither.
async function fetchPart(url, ctx) { const r = await fetch(url); if (!r.ok) throw new Error(`Couldn't load ${url}`); const b = await ctx.decodeAudioData(await r.arrayBuffer()); return Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)); }
function choose(id) {
  return queue(async () => {
    const it = LIST.find(x => x.id === id) ?? LIST[0]; if (A.on) { stopSources(); A.on = false; $('play').textContent = 'Play'; } say(`Loading ${it.name}.`); document.body.setAttribute('aria-busy', 'true'); $('section').disabled = true;
    try {
      let kept = null; const was = here; here = it; try { kept = JSON.parse(localStorage.getItem(STORE())); } catch { /* none */ }
      const seed = it.seed ?? { original: await (await fetch(it.doc)).json(), edits: [] }; let s; try { s = kept && SP.contentId(kept.original) === SP.contentId(seed.original) ? open(kept) : open(seed); } catch { s = open(seed); }
      const ctx = new OfflineAudioContext(2, 1, SP.SAMPLE_RATE), ids = Object.keys(it.audio ?? {}); let n = 0; try { await Promise.all(ids.map(async p => { s.addRecording(p, await fetchPart(it.audio[p], ctx), { from: it.from, exact: false }); say(`Loading ${it.name}: ${++n} of ${ids.length} parts.`); })); } catch (e) { here = was; throw e; }
      $('section').value = it.id; peaks.clear(); return [s, s.pack.history().length > 0];
    } finally { document.body.removeAttribute('aria-busy'); $('section').disabled = false; $('section').value = here?.id ?? ''; }
  }).then(r => r && load(...r));
}
const boot = async hot => {
  requestAnimationFrame(tick); try { const r = location.protocol === 'file:' ? null : await fetch('songs.json'); if (r?.ok) LIST.push(...await r.json()); } catch { /* a page on its own */ }
  if (LIST.length) { LIST.push({ id: 'more-than-enough', name: 'Practice chorus (stand-in)', seed: SEED }); $('sections').hidden = false; $('section').replaceChildren(...LIST.map(x => el('option', { value: x.id, textContent: x.name }))); $('section').onchange = e => choose(e.target.value); return choose(hot?.section ?? (LIST.find(x => x.first) ?? LIST[0]).id); }
  let kept = null; try { kept = JSON.parse(localStorage.getItem(STORE())); } catch { /* none */ }
  let s, res = false; try { if (hot?.original ?? kept) { s = open(hot?.original ? hot : kept); res = s.pack.history().length > 0; } } catch { s = null; } load(s ?? open(SEED), res);
};
self.claude?.hot?.snapshot?.(() => (S ? { ...state(), section: here?.id } : {})); if (self.claude?.hot?.ready) self.claude.hot.ready(boot); else boot(self.claude?.hot?.data);

// what the tests use: the live graph rendered offline, and the session itself
self.__foldMusic = { get session() { return S; }, idle: () => busy, edit, select: (p, i, n) => { sel = { part: p, index: i, note: n ?? null }; draw(); }, solo: ids => { solo = new Set(ids); }, async offline(ver = S.pack.head) { const n = S.planOf(ver).length, c = new OfflineAudioContext(2, n, SP.SAMPLE_RATE); wire(c, S.pack.docAt(ver), ver, solo, c.destination, 0, 0); const b = await c.startRendering(); return [b.getChannelData(0), b.getChannelData(1)]; } };
}

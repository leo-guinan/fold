#!/usr/bin/env python3
"""Evaluation reports: per production, comparative, quality-to-compute frontier, controls, reliability, and a
findings index a director agent can query. Every number says where it came from:
  [measured]  deterministic (technical observer, ledger)
  [model]     model observers' judgements (predictions, not audience response)
  [graded]    intent-aware graders' verdicts on model reconstructions

    python3 studio/eval/report.py        # → studio/eval/reports/*.md, findings.jsonl, summary.json
"""
import json, os, statistics as st
HERE = os.path.dirname(os.path.abspath(__file__)); STUDIO = os.path.dirname(HERE)
PACKS = json.load(open(os.path.join(HERE, 'packs', 'index.json')))
RUBRIC = {d['id']: d for d in json.load(open(os.path.join(HERE, 'rubric.json')))['dimensions']}
TECH = json.load(open(os.path.join(HERE, 'runs', 'technical.json')))
MET = json.load(open(os.path.join(HERE, 'runs', 'metrics.json')))
LED = [json.loads(l) for l in open(os.path.join(STUDIO, 'ledger.jsonl')) if l.strip()]
RAW = {}
for f in os.listdir(os.path.join(HERE, 'runs', 'raw')):
    r = json.load(open(os.path.join(HERE, 'runs', 'raw', f)))
    if f.startswith('j'): RAW[r['job']] = r
SPEC = {p: json.load(open(os.path.join(STUDIO, 'out', p, 'spec.json'))) for p in ('first-light', 'the-ornithopter', 'first-light-r1')}
OUTD = os.path.join(HERE, 'reports'); os.makedirs(OUTD, exist_ok=True)
SHOTS = {p[:-11]: json.load(open(os.path.join(HERE, 'logs', p))) for p in os.listdir(os.path.join(HERE, 'logs')) if p.endswith('.shots.json')}


def technique(prod, shot):
    s = next((x for x in SHOTS.get(prod, []) if x['shot'] == shot), None)
    return {'move': s['move'], 'shot_name': s['name'], 'events': s['events']} if s else None

VISUAL = ['composition', 'subject_visibility', 'camera_framing', 'lighting', 'color_coherence', 'readability', 'visual_hierarchy', 'stylistic_consistency', 'shot_transitions']
STORY = ['narrative_clarity', 'causal_clarity', 'world_coherence', 'emotional_transmission', 'pacing', 'repetition']
MUSIC = ['music_sync', 'emotional_av_alignment', 'music_interpretation']


def cfg(job):
    p = PACKS[RAW[job]['pack']]
    return p


def grades(job):
    g = MET['per_reconstruction'].get(job, {}).get('grades', {})
    if not g: return None
    keys = ['retained', 'retained_on_screen', 'events', 'causal', 'order', 'mood', 'distorted', 'introduced_errors']
    return {k: st.mean(g[m][k] for m in g) for k in keys}


def scores(jobs, dims):
    out = {}
    for d in dims:
        vals = [RAW[j]['answer']['scores'][d]['score'] for j in jobs if d in RAW[j]['answer']['scores']]
        num = [v for v in vals if isinstance(v, (int, float))]
        out[d] = {'mean': round(st.mean(num), 2) if num else None, 'sd': round(st.pstdev(num), 2) if len(num) > 1 else None, 'n': len(num), 'unavailable': len(vals) - len(num)}
    return out


def render_cost(prod, look, tier):
    """Wall seconds of the renders that made the frames that were evaluated (the misses for the current keys)."""
    rs = [l for l in LED if l.get('kind') == 'render' and l.get('production') == prod and l.get('look') == look and l.get('tier') == tier]
    cur = {}
    for r in rs: cur[r['shot']] = r['key']
    return round(sum(next((r['wall_s'] for r in rs if r['shot'] == s and r['key'] == k and r['cache'] == 'miss'), 0) for s, k in cur.items()), 1)


def eval_cost(jobs):
    e = [l for l in LED if l.get('kind') == 'evaluate-model' and l.get('job') in jobs]
    return {'jobs': len(e), 'tokens': sum(l.get('tokens') or 0 for l in e), 'agent_seconds': round(sum(l.get('wall_s') or 0 for l in e), 1)}


def shot_of(prod, t):
    spec = SPEC[prod]; b = [0] + spec['cuts'] + [spec['frames'] / spec['fps']]
    for k in range(len(b) - 1):
        if b[k] <= (t or 0) < b[k + 1]: return k + 1, [round(b[k], 2), round(b[k + 1], 2)]
    return len(b) - 1, [round(b[-2], 2), round(b[-1], 2)]


COMPONENT = [('camera', ['framing', 'camera', 'angle', 'close', 'wide', 'shot ', 'composition', 'crop']), ('lighting', ['light', 'dark', 'bright', 'exposure', 'contrast', 'glow', 'shadow']),
             ('effect', ['ring', 'halo', 'pulse']), ('board', ['repeat', 'static', 'nothing happens', 'no event', 'redundant', 'pacing', 'passive', 'reaction']),
             ('asset', ['model', 'figure', 'machine', 'readab', 'recognis', 'recogniz', 'unclear what', 'ambiguous object']), ('look', ['palette', 'colour', 'color', 'style', 'pixel'])]


def component(text):
    t = text.lower()
    for name, words in COMPONENT:
        if any(w in t for w in words): return name
    return 'unknown'


def findings():
    """Every weakness an observer reported (weakest moments, confusions, and low-scored dimensions' suggestions),
    tied to a shot and an interval, with the likely responsible component and whether a partial re-render would do."""
    out = []
    for job, r in RAW.items():
        p = cfg(job)
        if p.get('control') or p.get('control_audio'): continue
        a = r['answer']; prod = p['production']
        items = [(w.get('t'), 'weak moment', w.get('why')) for w in a['engagement'].get('weakest', [])] + [(c.get('t'), 'confusing', c.get('what')) for c in a.get('confusing', [])] \
              + [(w.get('t'), 'strong moment', w.get('why')) for w in a['engagement'].get('strongest', [])]
        for d, s in a['scores'].items():
            if isinstance(s.get('score'), (int, float)) and s['score'] <= 2:
                for t in [None]: items.append((t, f'{d} scored {s["score"]} (whole production)', (s.get('explanation') or '') + ' → ' + (s.get('suggested_improvement') or '')))
        for t, kind, text in items:
            try: t = float(t) if t is not None else None
            except (TypeError, ValueError): t = None
            shot, span = shot_of(prod, t) if t is not None else (None, None)
            comp = component(text or '')
            improvement = text.split(' → ', 1)[1] if ' → ' in (text or '') else None
            out.append({'production': prod, 'look': p['look'], 'tier': p['tier'], 'strategy': p['strategy'], 'observer': r['observer'], 'model': r['model'], 'job': job,
                        'shot': shot, 'interval': span, 't': t, 'kind': kind, 'polarity': 'positive' if kind == 'strong moment' else 'negative',
                        'defect': None if kind == 'strong moment' else (text.split(' → ')[0] if text else text), 'evidence': text,
                        'desired_improvement': improvement or (None if kind == 'strong moment' else 'not stated: observer spec v0.1 asks why a moment is weak, not how to fix it (added in v0.2)'),
                        'technique': technique(prod, shot) if shot else None, 'evaluator': f"fold-eval/{r['observer']}@0.1", 'rubric': 'fold-studio-rubric@0.1',
                        'component': comp, 'component_basis': 'keyword heuristic',
                        'partial_rerender': 'unlocated: needs a timestamp first' if shot is None else f'shot {shot} only' if comp in ('camera', 'lighting', 'effect', 'asset', 'look') else 're-board (changes timing; re-render affected shots)',
                        'source': '[model]'})
    for c in TECH['conditions']:
        if c.get('control'): continue
        prod = c['source'].split('/')[0]; look, tier = c['source'].split('/')[1].split('-')
        for k in c['checks']:
            if not k['pass']:
                out.append({'production': prod, 'look': look, 'tier': tier, 'strategy': 'all frames', 'observer': 'technical', 'model': 'code', 'job': 'technical', 'shot': None, 'interval': None, 't': None,
                            'kind': 'technical failure', 'defect': f"{k['check']}: {json.dumps(k['measured'])}", 'component': 'effect' if 'kick' in k['check'] else 'unknown',
                            'partial_rerender': 'effect shots only (rings: shots with the radio on)' if 'kick' in k['check'] else 'see check', 'source': '[measured]'})
    with open(os.path.join(HERE, 'findings.jsonl'), 'w') as f:
        for x in out: f.write(json.dumps(x) + '\n')
    return out


def by(name_filter):
    return [j for j in RAW if name_filter(cfg(j), RAW[j])]


def fmt(x, nd=2):
    return '—' if x is None else (f'{x:.{nd}f}' if isinstance(x, float) else str(x))


def main():
    F = findings(); md = {}; summary = {}
    # ---------- configurations of First Light (real, not controls), blind visual, shot sheets ----------
    configs = []
    for prod in ('first-light', 'the-ornithopter'):
        for look, tier in [('lowpoly', 'draft'), ('pixel', 'draft'), ('lowpoly', 'preview')]:
            jobs = by(lambda p, r: p['production'] == prod and p['look'] == look and p['tier'] == tier and p['strategy'] == 'shots' and not p.get('control') and r['observer'] == 'blind-visual')
            if not jobs: continue
            G = [grades(j) for j in jobs if grades(j)]
            g = {k: round(st.mean(x[k] for x in G), 3) for k in G[0]} if G else {}
            s = scores(jobs, VISUAL + STORY)
            vis = [s[d]['mean'] for d in VISUAL if s[d]['mean'] is not None]
            configs.append({'production': prod, 'look': look, 'tier': tier, 'observers': len(jobs), 'render_s': render_cost(prod, look, tier), 'retained': g.get('retained'), 'events': g.get('events'),
                            'causal': g.get('causal'), 'mood': g.get('mood'), 'visual_mean': round(st.mean(vis), 2) if vis else None, 'scores': s, 'eval': eval_cost(jobs)})
    # dominated: another config of the same production costs no more and is no worse on every relevant measure, better on one
    rel = ['retained', 'events', 'causal', 'mood', 'visual_mean']
    for c in configs:
        c['dominated_by'] = [f"{o['look']}/{o['tier']}" for o in configs if o is not c and o['production'] == c['production'] and o['render_s'] <= c['render_s']
                             and all((o[k] or 0) >= (c[k] or 0) - 0.05 for k in rel) and any((o[k] or 0) > (c[k] or 0) + 0.05 for k in rel)]
    # ---------- strategies (First Light lowpoly draft) ----------
    strategies = []
    for strat in ('sparse', 'events', 'shots'):
        jobs = by(lambda p, r: p['production'] == 'first-light' and p['look'] == 'lowpoly' and p['tier'] == 'draft' and p['strategy'] == strat and not p.get('control') and r['observer'] == 'blind-visual' and r['model'] == 'opus' and r['replicate'] == 1)
        if not jobs: continue
        G = grades(jobs[0]); p = cfg(jobs[0])
        strategies.append({'strategy': strat, 'frames': p['frames_shown'], 'bytes': p['bytes'], 'tokens': eval_cost(jobs)['tokens'], 'seconds': eval_cost(jobs)['agent_seconds'], **{k: round(G[k], 3) for k in ('retained', 'events', 'causal', 'mood')}})
    # ---------- controls ----------
    base = [j for j in by(lambda p, r: p['name'] == 'FL-lowpoly-shots' and r['model'] == 'opus')]
    baseG = {k: st.mean(grades(j)[k] for j in base) for k in ('retained', 'events', 'causal')}
    baseS = scores(base, VISUAL + STORY)
    expect = {'dark': ['lighting', 'subject_visibility', 'readability'], 'shuffle': ['narrative_clarity', 'causal_clarity', 'shot_transitions', 'world_coherence'],
              'missing': ['narrative_clarity', 'causal_clarity'], 'repeat': ['repetition', 'pacing', 'narrative_clarity']}
    techname = {'dark': 'FL-ctl-dark', 'shuffle': 'FL-ctl-shuffle', 'missing': 'FL-ctl-missing', 'repeat': 'FL-ctl-repeat'}
    controls = []
    for ctl, dims in expect.items():
        jobs = by(lambda p, r: p.get('control') == ctl)
        if not jobs: continue
        s = scores(jobs, dims); g = grades(jobs[0])
        drop = {d: round((s[d]['mean'] or 0) - (baseS[d]['mean'] or 0), 2) for d in dims}
        a = RAW[jobs[0]]['answer']; text = json.dumps(a).lower()
        words = {'dark': ['dark', 'black', 'underexposed', 'hard to see'], 'shuffle': ['order', 'jump', 'out of sequence', 'continuity', 'inconsistent', 'back to'],
                 'missing': [], 'repeat': ['repeat', 'repetit', 'same shot', 'identical', 'loop']}[ctl]
        named = [w for w in words if w in text]
        tc = next(c for c in TECH['conditions'] if c['condition'] == techname[ctl])
        base_fail = {k['check'] for k in TECH['conditions'][0]['checks'] if not k['pass']}
        tfail = [k['check'] for k in tc['checks'] if not k['pass'] and k['check'] not in base_fail]   # new failures only
        controls.append({'control': ctl, 'technical_detected': bool(tfail), 'technical_failed_checks': tfail,
                         'model_score_change': drop, 'model_detected_by_scores': all(v <= -1 for v in drop.values()) or any(v <= -1.5 for v in drop.values()),
                         'model_named_defect': named, 'retained': round(g['retained'], 3), 'retained_change': round(g['retained'] - baseG['retained'], 3), 'events_change': round(g['events'] - baseG['events'], 3)})
    desync = by(lambda p, r: p.get('control_audio'))
    av_fl = by(lambda p, r: p['name'] == 'FL-lowpoly-av')
    sync_ctl = {'technical': next(k for k in next(c for c in TECH['conditions'] if c['condition'] == 'FL-ctl-desync')['checks'] if 'relative' in k['check']),
                'model_music_sync': {'reference': RAW[av_fl[0]]['answer']['scores']['music_sync'].get('score') if av_fl else None, 'desynced': RAW[desync[0]]['answer']['scores']['music_sync'].get('score') if desync else None}}
    # ---------- reliability ----------
    rep = by(lambda p, r: p['name'] == 'FL-lowpoly-shots'); rep_or = by(lambda p, r: p['name'] == 'OR-lowpoly-shots')
    rel_s = scores(rep, VISUAL + STORY); rel_or = scores(rep_or, VISUAL + STORY)
    unstable = sorted([d for d in VISUAL + STORY if (rel_s[d]['sd'] or 0) >= 0.4], key=lambda d: -(rel_s[d]['sd'] or 0))
    agree = MET['agreement']; agree_v = list(agree.values())
    # ---------- economics ----------
    tech_s = TECH['seconds']; ev_all = eval_cost(list(RAW)); grader_tokens = 100568 + 92537  # filled from notifications by add_grader_costs()
    gc = json.load(open(os.path.join(HERE, 'runs', 'grader_costs.json'))) if os.path.exists(os.path.join(HERE, 'runs', 'grader_costs.json')) else {}
    renders = {f"{c['production']} {c['look']}/{c['tier']}": c['render_s'] for c in configs}
    summary = {'configs': configs, 'strategies': strategies, 'controls': controls, 'sync_control': sync_ctl, 'reliability': {'first_light_repeats': rel_s, 'ornithopter_repeats': rel_or, 'unstable_dims': unstable,
               'grader_agreement_mean': round(st.mean(agree_v), 3) if agree_v else None, 'grader_agreement_min': min(agree_v) if agree_v else None},
               'economics': {'technical_seconds': tech_s, 'observers': ev_all, 'graders': gc, 'renders_s': renders}, 'findings': len(F)}
    json.dump(summary, open(os.path.join(OUTD, 'summary.json'), 'w'), indent=1)

    # ---------- comparative report ----------
    L = ['# Fold Studio evaluation v0.1: comparative report', '',
         'Productions: First Light (lowpoly draft, 8-bit draft, Workbench preview) and The Ornithopter (lowpoly draft, Workbench preview). Nothing was re-rendered for this evaluation. '
         'Sources are marked **[measured]** (deterministic code), **[model]** (model observers: predictions, not audience response) and **[graded]** (intent-aware graders judging model reconstructions against the intended propositions).', '',
         '## What was observable', '', '| Observer | Received | Withheld | Unavailable |', '|---|---|---|---|',
         '| Blind visual | still frames (12–36) on contact sheets, timestamped | title, intent, spec, log, audio, cost, renderer | continuous motion; all sound |',
         '| Blind audiovisual | the same frames + beat-tracker audio features (text) | as above, and the waveform | hearing the music: music scores are feature-based estimates |',
         '| Intent-aware grader | intended propositions + shuffled reconstructions R1..Rn | frames, look, strategy, model, control identity, cost | — |',
         '| Technical | spec, log, every frame, song map | — | perceptual judgement |', '| Economic | aggregates and the ledger | — | value to an audience |', '',
         'No model in this environment can watch video or hear audio, so full audiovisual observation is **unavailable**. Every observer scored camera movement "unavailable" (17/17): stills cannot show motion.', '',
         '## Quality-to-compute frontier (First Light and The Ornithopter, shot-sheet observers)', '',
         '| Production | Configuration | Render (s) | Observers | Story retained [graded] | Events | Causes | Mood | Visual mean [model] | Dominated by |', '|---|---|---|---|---|---|---|---|---|---|']
    for c in configs:
        L.append(f"| {c['production']} | {c['look']}/{c['tier']} | {c['render_s']:.0f} | {c['observers']} | {fmt(c['retained'])} | {fmt(c['events'])} | {fmt(c['causal'])} | {fmt(c['mood'])} | {fmt(c['visual_mean'])} | {', '.join(c['dominated_by']) or '—'} |")
    L += ['', '**Read with care:** 1–3 observers per configuration. On First Light the three repeated observers of the draft agreed closely on story retained (0.55 each), so differences of about 0.1 or more there are probably real. On The Ornithopter the two models differed (0.70 vs 0.52), so differences under about 0.2 are not established.', '',
          '**What the frontier shows.** First Light: fidelity paid off for the story. The Workbench preview kept 0.30 of the story against 0.55 for the draft, because this story is carried by light (the dawn, the glowing radio) and Workbench ignores scene lights. The 8-bit version kept 0.38 and lost every causal link (0.00): an observer could no longer tell that the rings came from the radio. The Ornithopter: fidelity did not pay off for the story. The preview kept 0.60 against 0.61 for the draft, at 14% of the render time, because this story is carried by objects and movement. The draft was ahead only on mood (1.00 vs 0.75, one observer). No configuration is strictly dominated, but for story transmission the Ornithopter draft is not demonstrably better than its preview.', '',
          '"Story retained" is the share of intended propositions a blind observer reconstructed (transmitted = 1, partial = ½), averaged over observers and both graders. "Dominated by" lists a configuration that cost no more to render and was at least as good on every measure here and better on one (5-point tolerance on 0–1 measures).', '',
          '### Per dimension [model], mean (sd) over observers', '', '| Dimension | ' + ' | '.join(f"{c['production'][:5]} {c['look']}/{c['tier']}" for c in configs) + ' |', '|---|' + '---|' * len(configs)]
    for d in VISUAL + STORY:
        L.append(f'| {d} | ' + ' | '.join(f"{fmt(c['scores'][d]['mean'], 1)}" + (f" ({fmt(c['scores'][d]['sd'], 1)})" if c['scores'][d]['sd'] is not None else '') + (' ·u' if c['scores'][d]['unavailable'] else '') for c in configs) + ' |')
    L += ['', '`·u` = some observers said "unavailable".', '',
          '## Observation strategies (First Light lowpoly draft, one Opus observer each)', '', '| Strategy | Frames shown | Pack KB | Observer tokens | Seconds | Retained | Events | Causes | Mood |', '|---|---|---|---|---|---|---|---|---|']
    for s in strategies:
        L.append(f"| {s['strategy']} | {s['frames']} | {s['bytes'] // 1024} | {s['tokens']:,} | {s['seconds']} | {fmt(s['retained'])} | {fmt(s['events'])} | {fmt(s['causal'])} | {fmt(s['mood'])} |")
    L += ['', 'Token counts are nearly constant across strategies (≈ 86–92k): most of each run is the observer\'s fixed context and instructions, not the images. Cheaper packs barely save inference here; they matter more when many productions are batched per observer.', '',
          '## Cheapest sufficient observation, by evaluation', '', '| Evaluation | Cheapest input that is sufficient | Evidence | Insufficient |', '|---|---|---|---|',
          '| Narrative (events, order) | event-aligned frames (20) or shot sheets (24) | both retained 0.55 of the story; sparse (12) retained 0.45 [graded] | sparse frames: missed events between samples |',
          '| Causes | shot sheets | shots 0.50 vs events 0.25 and sparse 0.25 [graded]: seeing each shot\'s before and after matters | event frames, sparse frames |',
          '| Exposure, repetition, edit vs spec, permanence | every frame as 48×27 thumbnails, in code | all controls caught, 35 s CPU for 10 conditions [measured] | any model (slower, and missed shuffle/missing) |',
          '| Sync to the music | every frame + onset times, in code; relative to a reference render | caught a 300 ms shift (−292 ms) [measured] | stills + audio features to a model (music_sync 4 → 3, weak); absolute thresholds alone (passed the desync) |',
          '| Camera movement, motion quality | video | — | stills: every observer said unavailable |',
          '| Musical feeling, timbre, emotional fit to sound | audio a model can hear | — | not available in this environment |', '',
          '## Controlled defects: do the evaluators notice?', '', 'Technical column lists only checks that pass on the reference render and fail on the defective one.', '', '| Defect | Technical detected [measured] | Model scores moved [model] | Model named it | Story retained [graded] | Change vs reference |', '|---|---|---|---|---|---|']
    for c in controls:
        L.append(f"| {c['control']} | {'yes' if c['technical_detected'] else 'no'} ({'; '.join(x.split(' (')[0] for x in c['technical_failed_checks'])}) | {', '.join(f'{k} {v:+.1f}' for k, v in c['model_score_change'].items())} | {', '.join(c['model_named_defect']) or '—'} | {fmt(c['retained'])} | {c['retained_change']:+.2f} |")
    sc = sync_ctl
    L += [f"| desync +300 ms (audio features) | {'yes' if not sc['technical']['pass'] else 'no'}: relative shift {sc['technical']['measured']['shift_ms']} ms; the absolute BT.1359 check *passed* | music_sync {sc['model_music_sync']['reference']} → {sc['model_music_sync']['desynced']} | — | — | — |", '',
          '## Reliability', '', f"- **Repeated observers** on First Light lowpoly (Opus ×2, Sonnet ×1): dimensions with sd ≥ 0.4 (on a 0–5 scale): {', '.join(f'{d} ({rel_s[d]['sd']})' for d in unstable) or 'none'}.",
          f"- **Graders** (Opus vs Sonnet, per reconstruction, same verdict on a proposition): mean {fmt(summary['reliability']['grader_agreement_mean'])}, worst {fmt(summary['reliability']['grader_agreement_min'])}.",
          '- Presentation order was randomised per grader; observers never saw other runs\' scores; renderer identity and cost were hidden.', '- Observers were *instructed* to read only their pack; that isolation was not enforced.', '',
          '## Improvement vs regression (experiment improvement-r1)', '',
          'Shot 4 of First Light was re-boarded from this evaluation\'s evidence and re-rendered (shot 4 only; 5 shots from cache). Criteria were registered before results. See [../experiments/improvement-r1.result.md](../experiments/improvement-r1.result.md).', '',
          '- Pairwise judges: improvement preferred in both orders; regression rejected in both orders; identical copies judged identical. **Discrimination established for comparison.**',
          '- Independent scoring (n = 3): shot-4 complaints changed from "nothing new" to "gesture ambiguous"; causal clarity unchanged. **Not sensitive enough to steer by on its own.**',
          '- Graded story retained 0.52 → 0.56.', '',
          '## Cost of evaluating vs rendering', '', f"- Technical observer, all 10 conditions: {tech_s} s CPU [measured].",
          f"- Model observers: {ev_all['jobs']} runs, {ev_all['tokens']:,} tokens, {ev_all['agent_seconds']:.0f} agent-seconds [measured by the runner].",
          f"- Graders: {gc.get('tokens', '?'):,} tokens over {gc.get('jobs', '?')} runs." if gc else '- Graders: see runs/grader_costs.json.',
          '- Renders evaluated (wall s): ' + ', '.join(f'{k} {v:.0f}' for k, v in renders.items()) + '.',
          '- Inference cost in dollars and energy is not visible from inside this harness; tokens are recorded instead.', '']
    md['comparative'] = '\n'.join(L)
    open(os.path.join(OUTD, 'comparative.md'), 'w').write(md['comparative'])

    # ---------- per production ----------
    for prod, intent_file in (('first-light', 'first-light'), ('the-ornithopter', 'the-ornithopter')):
        intent = json.load(open(os.path.join(HERE, 'intent', intent_file + '.json')))['propositions']
        jobs = by(lambda p, r: p['production'] == prod and not p.get('control') and not p.get('control_audio'))
        L = [f"# Evaluation: {prod}", '', '## Technical validation [measured]', '']
        for c in TECH['conditions']:
            if c['source'].startswith(prod) and not c.get('control') and not c.get('control_audio'):
                L.append(f"**{c['source'].split('/')[1]}**: " + '; '.join(f"{'✓' if k['pass'] else '✗'} {k['check']}" + ('' if k['pass'] else f" — {json.dumps(k['measured'])[:160]}") for k in c['checks']))
                L.append('')
        if prod == 'the-ornithopter': L += ['Persistence between productions: ' + '; '.join(f"{'✓' if k['pass'] else '✗'} {k['check']}" for k in TECH['persistence']), '']
        L += ['## Intended vs perceived narrative [graded]', '', '| Proposition | Type | On screen in shots | ' + ' | '.join(f"{cfg(j)['look']}/{cfg(j)['tier']} {cfg(j)['strategy']} {RAW[j]['observer'].replace('blind-', '')} {RAW[j]['model']}" for j in jobs) + ' |', '|---|---|---|' + '---|' * len(jobs)]
        for p in intent:
            row = []
            for j in jobs:
                g = MET['per_reconstruction'].get(j, {}).get('grades', {})
                vs = [g[m]['verdicts'].get(p['id']) for m in g]
                sym = {'transmitted': '●', 'partial': '◐', 'distorted': '✕', 'lost': '○'}
                row.append(''.join(sym.get(v, '?') for v in vs))
            L.append(f"| {p['id']} {p['text'][:70]} | {p['type']} | {', '.join(map(str, p['on_screen_in_shots'])) or 'never'} | " + ' | '.join(row) + ' |')
        L += ['', '● transmitted ◐ partial ✕ distorted ○ lost; two symbols per cell = Opus grader, Sonnet grader.', '', '## What blind observers reported [model]', '']
        for j in jobs[:3]:
            a = RAW[j]['answer']; p = cfg(j)
            L.append(f"**{p['look']}/{p['tier']}, {p['strategy']}, {RAW[j]['observer']} ({RAW[j]['model']})**: mood — {a['mood'].get('trajectory') if isinstance(a['mood'], dict) else a['mood']}")
            L.append('- Strongest: ' + '; '.join(f"{x.get('t')} s {x.get('why')}" for x in a['engagement'].get('strongest', [])[:3]))
            L.append('- Weakest: ' + '; '.join(f"{x.get('t')} s {x.get('why')}" for x in a['engagement'].get('weakest', [])[:3]))
            L.append('- Confusing: ' + '; '.join(f"{x.get('t')} {x.get('what')}" for x in a.get('confusing', [])[:3]))
            L.append('')
        av = [j for j in jobs if RAW[j]['observer'] == 'blind-av']
        if av:
            s = RAW[av[0]]['answer']['scores']
            L += ['## Musical coherence', '', '[measured] See the kick-response check above (picture vs onsets, from pixels; cuts vs downbeats).', '',
                  '[model, from audio features, not listening] ' + '; '.join(f"{d} {s[d].get('score')} — {(s[d].get('explanation') or '')[:180]}" for d in MUSIC), '']
        vis_jobs = [j for j in jobs if RAW[j]['observer'] == 'blind-visual']
        for look, tier in sorted({(cfg(j)['look'], cfg(j)['tier']) for j in vis_jobs}):
            js = [j for j in vis_jobs if cfg(j)['look'] == look and cfg(j)['tier'] == tier]; sc = scores(js, VISUAL + STORY)
            if look == 'lowpoly' and tier == 'draft':
                L += ['## Cinematic quality [model]', '', f'{look}/{tier}, {len(js)} observers. Mean (sd); camera movement could not be judged from stills (unavailable for every observer).', '', '| Dimension | Score | Best evidence | Suggested improvement |', '|---|---|---|---|']
                for d in VISUAL:
                    ex = next((RAW[j]['answer']['scores'][d] for j in js if d in RAW[j]['answer']['scores']), {})
                    L.append(f"| {d} | {fmt(sc[d]['mean'], 1)}{' (' + fmt(sc[d]['sd'], 1) + ')' if sc[d]['sd'] is not None else ''} | {', '.join(str(t) + ' s' for t in (ex.get('evidence') or [])[:3])} | {(ex.get('suggested_improvement') or '')[:120].replace('|', '/')} |")
                L.append('')
        pos = [f for f in F if f['production'] == prod and f.get('polarity') == 'positive' and f['look'] == 'lowpoly' and f['tier'] == 'draft']
        neg = [f for f in F if f['production'] == prod and f.get('kind') == 'weak moment' and f['look'] == 'lowpoly' and f['tier'] == 'draft']
        cnt = lambda fs: sorted({(f['shot'], f['technique']['shot_name'] if f.get('technique') else '—'): len({x['job'] for x in fs if x['shot'] == f['shot']}) for f in fs if f['shot']}.items(), key=lambda kv: -kv[1])
        L += ['## Predicted engagement [model: a prediction, not a retention measurement]', '', 'Strongest moments by shot (observers naming it): ' + ', '.join(f'shot {k[0]} {k[1]} ({v})' for k, v in cnt(pos)) + '.',
              '', 'Weakest moments by shot: ' + ', '.join(f'shot {k[0]} {k[1]} ({v})' for k, v in cnt(neg)) + '.', '',
              'Where attention may decline: ' + '; '.join(f"{x.get('t')} s {x.get('why')}" for j in vis_jobs[:2] for x in RAW[j]['answer']['engagement'].get('attention_decline', [])[:2]) + '.', '']
        wc = scores([j for j in vis_jobs if cfg(j)['look'] == 'lowpoly' and cfg(j)['tier'] == 'draft'], ['world_coherence'])['world_coherence']
        tc = next((c for c in TECH['conditions'] if c['source'] == f'{prod}/lowpoly-draft'), None)
        perm = next((k for k in tc['checks'] if 'permanence' in k['check']), None) if tc else None
        L += ['## World coherence', '', f"- [measured] Object permanence: {'every' if perm and perm['pass'] else 'NOT every'} appearance or disappearance has a cause in the log; deliberate changes: " + ((', '.join(f"{d['node']} at {d['t']} s ({d['event']})" for d in perm['measured']['deliberate']) or 'none besides effect nodes') if perm else '—') + '.',
              f"- [model] world_coherence {fmt(wc['mean'], 1)} (n={wc['n']}).", ''] + ([f"- [measured] Persistence: " + '; '.join(('✓ ' if k['pass'] else '✗ ') + k['check'] for k in TECH['persistence']), ''] if prod == 'the-ornithopter' else [])
        mine = [f for f in F if f['production'] == prod and f['source'] == '[model]' and f.get('polarity') != 'positive']
        cnt = {}
        for f in mine: cnt.setdefault((f['shot'], f['component']), []).append(f)
        L += ['## Improvement opportunities (closed-loop ready)', '', 'Grouped by shot and likely responsible component (a keyword heuristic, to be confirmed). Findings without a timestamp are kept in findings.jsonl as unlocated and left out here. The number of independent observers who raised it is a rough signal of how robust the finding is.', '',
              '| Shot | Interval (s) | Component | Observers | Example | Partial re-render |', '|---|---|---|---|---|---|']
        for (shot, comp), fs in sorted(cnt.items(), key=lambda kv: -len({f['job'] for f in kv[1]})):
            if len({f['job'] for f in fs}) < 2 or shot is None: continue
            L.append(f"| {shot} | {fs[0]['interval'][0]}–{fs[0]['interval'][1]} | {comp} | {len({f['job'] for f in fs})} | {(fs[0]['defect'] or '')[:140].replace('|', '/')} | {fs[0]['partial_rerender']} |")
        cost = [c for c in configs if c['production'] == prod]
        whole = {}
        for f in mine:
            if f['shot'] is None and 'whole production' in f['kind']: whole.setdefault(f['kind'].split(' scored')[0], []).append(f)
        L += ['', 'Whole-production weaknesses (dimension scored ≤ 2 by an observer):', ''] + [f"- **{d}** ({len({f['job'] for f in fs})} observers): {(fs[0]['defect'] or '')[:220]}" for d, fs in sorted(whole.items(), key=lambda kv: -len(kv[1]))]
        L += ['', '## Computational cost', ''] + [f"- {c['look']}/{c['tier']}: render {c['render_s']:.0f} s; evaluation {c['eval']['tokens']:,} tokens over {c['eval']['jobs']} observer runs" for c in cost]
        L += ['', '## Reliability and limitations', '', '- Observers saw stills; motion, camera movement and sound were not observed. Pacing judgements rest on timestamps.', '- Model judgements predict, they do not measure audience response.',
              '- Propositions were written by the same agent that wrote the productions; an independent writer may decompose the intent differently.']
        open(os.path.join(OUTD, f'{prod}.md'), 'w').write('\n'.join(L))
    # ---------- techniques: what worked, what failed, what it cost ----------
    tech = {}
    for f in F:
        if f.get('source') != '[model]' or not f.get('technique') or f.get('look') != 'lowpoly' or f.get('tier') != 'draft': continue
        T = tech.setdefault(f['technique']['move'], {'shots': set(), 'pos': set(), 'neg': set(), 'pos_ex': [], 'neg_ex': []})
        T['shots'].add((f['production'], f['shot'], f['technique']['shot_name']))
        if f['polarity'] == 'positive': T['pos'].add((f['job'], f['shot'])); T['pos_ex'].append(f['evidence'])
        else: T['neg'].add((f['job'], f['shot'])); T['neg_ex'].append(f['evidence'])
    cost = {}
    for l in LED:
        if l.get('kind') == 'render' and l.get('cache') == 'miss' and l.get('tier') == 'draft' and l.get('look') == 'lowpoly':
            cost[(l['production'], l['shot'])] = l['wall_s'] / l['frames']
    obs_per_prod = {pr: len([j for j in RAW if cfg(j)['production'] == pr and cfg(j)['look'] == 'lowpoly' and cfg(j)['tier'] == 'draft' and not cfg(j).get('control') and not cfg(j).get('control_audio')]) for pr in SHOTS}
    L = ['# Camera techniques: what worked, what failed, what it cost', '', 'From blind observers of the lowpoly drafts [model]. A shot counts as praised (or criticised) once per observer who named it as a strongest (or weak/confusing) moment. Cost is measured render time per frame for that shot [measured]. Small numbers: read as leads for the director, not laws.', '',
         '| Move | Used in | Praised (observer×shot) | Criticised | Render s/frame | Example praise | Example criticism |', '|---|---|---|---|---|---|---|']
    rows = []
    for m, T in tech.items():
        c = [cost[(p, sh)] for p, sh, _ in T['shots'] if (p, sh) in cost]
        rows.append((m, T, round(sum(c) / len(c), 2) if c else None))
        L.append(f"| `{m}` | {', '.join(f'{p[:5]}#{sh} {n}' for p, sh, n in sorted(T['shots']))} | {len(T['pos'])} | {len(T['neg'])} | {fmt(rows[-1][2])} | {(T['pos_ex'][0] if T['pos_ex'] else '—')[:90].replace('|', '/')} | {(T['neg_ex'][0] if T['neg_ex'] else '—')[:90].replace('|', '/')} |")
    open(os.path.join(OUTD, 'techniques.md'), 'w').write('\n'.join(L))
    summary['techniques'] = {m: {'shots': len(T['shots']), 'praised': len(T['pos']), 'criticised': len(T['neg']), 's_per_frame': c} for m, T, c in rows}
    json.dump(summary, open(os.path.join(OUTD, 'summary.json'), 'w'), indent=1, default=list)
    print('reports:', os.listdir(OUTD), '| findings', len(F))


if __name__ == '__main__':
    main()

'use client';
import { useEffect, useState } from 'react';
import Charlie, { CharlieState } from '../components/Charlie';
import Diagram from '../components/Diagram';
import { allDevices, byId, setCustom, Device } from '../lib/gear';
import { RIGS, Rig, Link, checkLink, rigStatus, autoLink, chainNotes } from '../lib/rigs';

const BADGE: Record<string, string> = { verified: 'Verified', ai: 'AI-read', likely: 'Likely', unknown: 'Unknown' };
type Tab = 'gear' | 'chain' | 'build';

function Badge({ conf }: { conf: string }) {
  return <span className={'badge ' + conf}>{BADGE[conf]}</span>;
}

const load = (k: string, d: any) => { try { return JSON.parse(localStorage.getItem(k) || '') ?? d; } catch { return d; } };
const save = (k: string, v: any) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

function DeviceCard({ d, open, onToggle, onRemove }: { d: Device; open: boolean; onToggle: () => void; onRemove?: () => void }) {
  return (
    <div className={'card' + (open ? ' open' : '')}>
      <button className="card-head" onClick={onToggle}>
        <div>
          <div className="card-title">{d.name}</div>
          <div className="muted">{d.category}</div>
        </div>
        <Badge conf={d.conf} />
      </button>
      {open && (
        <div className="card-body">
          <p>{d.what}</p>
          {d.conf === 'ai' && <p className="note">An AI read these jacks from the manual it found. Open the source link and spot-check a few before you rely on them.</p>}
          {d.flag && <p className="note warn">{d.flag}</p>}
          {d.gaps && <p className="note">{d.gaps}</p>}
          {d.ports.length > 0 && (
            <>
              <h4>Connections</h4>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Jack</th><th>In / out</th><th>Connector</th><th>Level</th><th>Balanced</th></tr></thead>
                  <tbody>
                    {d.ports.map((p, k) => (
                      <tr key={k}>
                        <td><strong>{p.label}</strong>{p.note && <div className="muted small">{p.note}</div>}</td>
                        <td>{p.dir === 'in' ? 'Input' : 'Output'}</td>
                        <td>{p.conn}</td>
                        <td>{p.level}</td>
                        <td>{p.bal === undefined ? '' : p.bal ? 'Yes' : 'No'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {d.controls && (
            <>
              <h4>Controls</h4>
              <ul className="controls">
                {d.controls.map((c, k) => <li key={k}><strong>{c.label}:</strong> {c.does}</li>)}
              </ul>
            </>
          )}
          {d.phantom && <p><strong>Phantom power:</strong> {d.phantom}</p>}
          {d.power && <p><strong>Power:</strong> {d.power}</p>}
          <p className="muted small">
            {d.source ? <>Source: <a href={d.source.url} target="_blank" rel="noreferrer">{d.source.title}</a></> : 'Source: none yet. This is from general product knowledge and still needs checking against the manual.'}
          </p>
          {d.sources && d.sources.length > 1 && (
            <p className="muted small">Pages the search used: {d.sources.map((s, k) => <span key={k}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>{k < d.sources!.length - 1 ? ', ' : ''}</span>)}</p>
          )}
          {onRemove && <button className="btn small" onClick={onRemove}>Remove from my gear</button>}
        </div>
      )}
    </div>
  );
}

export default function Home() {
  const [tab, setTab] = useState<Tab>('gear');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [rigId, setRigId] = useState<string | null>(null);
  const [step, setStep] = useState(-1);

  // Add Gear
  const [custom, setCustomList] = useState<Device[]>([]);
  const [addQ, setAddQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<Device | null>(null);
  const [addMsg, setAddMsg] = useState('');
  const [needPass, setNeedPass] = useState(false);
  const [pass, setPass] = useState('');

  // Build Chain
  const [chain, setChain] = useState<string[]>([]);
  const [pick, setPick] = useState('');
  const [goal, setGoal] = useState('');
  const [explain, setExplain] = useState('');
  const [explaining, setExplaining] = useState(false);

  useEffect(() => {
    setCustomList(load('geartech.custom', []));
    setChain(load('geartech.chain', []));
    setPass(load('geartech.pass', ''));
  }, []);
  setCustom(custom); // keep the lookup table in step with what is on screen

  const all = allDevices();
  const gear = all.filter((d) => !d.hidden);
  const shown = gear.filter((d) => (d.name + ' ' + d.category).toLowerCase().includes(q.trim().toLowerCase()));
  const rig = RIGS.find((r) => r.id === rigId) || null;
  const nLinks = rig ? rig.links.length : 0;
  const liveChain = chain.filter((id) => all.some((d) => d.id === id));

  async function callAI(payload: any) {
    const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-passcode': pass }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) { setNeedPass(true); return { error: 'This app is locked with a passcode. Enter it below and try again.' }; }
    if (!res.ok && !data.error) data.error = 'Something went wrong talking to the AI service.';
    return data;
  }

  async function lookup() {
    setBusy(true); setFound(null); setAddMsg('');
    try {
      const data = await callAI({ mode: 'lookup', query: addQ });
      if (data.error) setAddMsg(data.error);
      else if (!data.found) setAddMsg(data.reason || 'I could not find a manual for that.');
      else setFound(data.device);
    } catch { setAddMsg('I could not reach the lookup service. Check your connection and try again.'); }
    setBusy(false);
  }

  function addFound() {
    if (!found) return;
    const next = [...custom.filter((d) => d.id !== found.id), found];
    setCustomList(next); save('geartech.custom', next);
    setOpenId(found.id); setFound(null); setAddQ('');
    setAddMsg(`Added ${found.name} to your gear.`);
  }
  function removeCustom(id: string) {
    const next = custom.filter((d) => d.id !== id);
    setCustomList(next); save('geartech.custom', next); setOpenId(null);
    updateChain(chain.filter((c) => c !== id));
  }
  function updateChain(next: string[]) { setChain(next); save('geartech.chain', next); setExplain(''); }
  function move(n: number, by: number) {
    const next = [...liveChain]; const t = n + by;
    if (t < 0 || t >= next.length) return;
    [next[n], next[t]] = [next[t], next[n]]; updateChain(next);
  }

  // Work out the chain with rules.
  const pairs = liveChain.slice(0, -1).map((id, n) => ({ a: id, b: liveChain[n + 1], link: autoLink(id, liveChain[n + 1]) }));
  const links = pairs.map((p) => p.link).filter(Boolean) as Link[];
  const notes = liveChain.length > 1 ? chainNotes(liveChain) : [];
  const chainRig: Rig = { id: 'chain', title: 'Your chain', goal: '', blurb: '', links, settings: [] };
  const chainWarn = [...pairs.flatMap((p) => (p.link ? checkLink(p.link) : [{ level: 'warn' as const, text: `I cannot find a way to connect the ${byId(p.a).name} to the ${byId(p.b).name}.` }])), ...notes].find((c) => c.level === 'warn');

  async function explainChain() {
    setExplaining(true); setExplain('');
    try {
      const data = await callAI({
        mode: 'chain', goal,
        devices: liveChain.map(byId).map((d) => ({ name: d.name, category: d.category, what: d.what, confidence: d.conf, ports: d.ports, controls: d.controls, phantom: d.phantom, gaps: d.gaps })),
        links: pairs.map((p) => (p.link ? { from: p.link.from, to: p.link.to, cable: p.link.cable, checks: checkLink(p.link) } : { from: p.a, to: p.b, checks: ['no connection found'] })).concat(notes as any),
      });
      setExplain(data.error || data.text || 'No answer came back.');
    } catch { setExplain('I could not reach the AI service. The rule checks above still apply.'); }
    setExplaining(false);
  }

  // What Charlie says and how he stands, based on where you are in the app.
  let line = '';
  let pose: CharlieState = 'talking';
  if (tab === 'gear') {
    if (busy) { line = `Hang on, I'm finding the manual for "${addQ}" and reading the back panel.`; pose = 'thinking'; }
    else if (found) { line = `Found it. This is what the manual says the ${found.name} has. Check it looks like yours, then add it.`; pose = 'pointing'; }
    else if (addMsg && !addMsg.startsWith('Added')) { line = addMsg + ' I would rather say that than guess.'; pose = 'concerned'; }
    else if (q.trim() && shown.length === 0) {
      line = `"${q.trim()}" is not in your gear yet. Type it into Add Gear and I'll look up its manual.`;
      pose = 'pointing';
    } else if (openId && all.some((d) => d.id === openId)) {
      const d = byId(openId);
      if (d.conf === 'verified') { line = `I read the manual for the ${d.name}. Every jack here comes from it.${d.gaps ? ' One thing I could not confirm is noted in the card.' : ''}`; pose = 'pointing'; }
      else if (d.conf === 'ai') { line = `These jacks for the ${d.name} were read from the manual by the lookup. Open the source link and spot-check them.`; pose = 'pointing'; }
      else if (d.conf === 'likely') { line = `I know roughly what the ${d.name} has, but I have not checked it against the manual yet. Treat these jacks as likely, not certain.`; pose = 'thinking'; }
      else { line = `I'm not sure about this one. ${d.gaps || ''}`; pose = 'concerned'; }
    } else {
      line = `Hey, I'm Charlie. This is your gear. Green is checked against the manual, blue was read by the lookup, yellow is likely, red means I'm not sure. Got something new? Add it up top.`;
    }
  } else if (tab === 'chain') {
    if (explaining) { line = 'Give me a second to think this chain through.'; pose = 'thinking'; }
    else if (liveChain.length < 2) { line = 'Pick your gear in the order the sound travels: mic first, then each box it passes through, ending at what records or plays it.'; pose = 'pointing'; }
    else if (chainWarn) { line = 'Heads up: ' + chainWarn.text; pose = 'concerned'; }
    else if (explain) { line = 'My read on the whole chain is in the panel below.'; pose = 'pointing'; }
    else { line = 'That chain connects cleanly by the rules. The cables and jacks are listed below. Want my take on how it will sound together? Hit Ask Charlie.'; pose = 'success'; }
  } else if (!rig) {
    line = 'Here is what you can build with the gear you already own. Pick one and I will walk you through every cable.';
    pose = 'pointing';
  } else if (step === -1) {
    line = `${rig.goal} ${rig.blurb} Hit Start and we'll plug it in one cable at a time.`;
  } else if (step < nLinks) {
    const l = rig.links[step];
    const warn = checkLink(l).find((c) => c.level === 'warn');
    line = l.say + (warn ? ' Heads up: ' + warn.text : '');
    pose = warn ? 'concerned' : 'pointing';
  } else if (step === nLinks) {
    line = rig.settings.length ? 'Cables are done. Now the starting settings. Where it says "from the manual", that is fact. Where it says "my suggestion", it is a starting point to tune by ear.' : 'Cables are done. I have no verified settings for this gear yet, so start with every level down and bring them up slowly.';
    pose = rig.settings.length ? 'talking' : 'concerned';
  } else {
    line = 'That is the whole rig. Sing a line and listen. Next version, I will listen with you and tell you which one knob to turn.';
    pose = 'success';
  }

  const cables = rig ? Array.from(new Set(rig.links.map((l) => l.cable))) : [];
  const status = rig ? rigStatus(rig) : null;
  const linkRow = (l: Link, n: number, active: boolean, onClick?: () => void) => (
    <li key={n} className={active ? 'active' : ''} onClick={onClick}>
      <div><strong>{byId(l.from[0]).name}</strong> <em>{l.from[1]}</em> → <strong>{byId(l.to[0]).name}</strong> <em>{l.to[1]}</em></div>
      <div className="muted">Cable: {l.cable}</div>
      {checkLink(l).map((c, k) => <div key={k} className={'check ' + c.level}>{c.level === 'ok' ? '✓' : c.level === 'warn' ? '⚠' : 'ℹ'} {c.text}</div>)}
    </li>
  );

  return (
    <main>
      <header>
        <div className="brand">
          <span className="brand-p">P</span>
          <div>
            <div className="brand-name">GearTech</div>
            <div className="brand-sub">Pipe Dreams Studio · By MPJrecords</div>
          </div>
        </div>
        <nav>
          <button className={tab === 'gear' ? 'on' : ''} onClick={() => setTab('gear')}>My Gear</button>
          <button className={tab === 'chain' ? 'on' : ''} onClick={() => setTab('chain')}>Build a chain</button>
          <button className={tab === 'build' ? 'on' : ''} onClick={() => { setTab('build'); setRigId(null); setStep(-1); }}>Ready-made rigs</button>
        </nav>
      </header>

      {tab === 'gear' && (
        <section>
          <div className="panel">
            <h3>Add gear</h3>
            <p className="muted small">Type the brand and model. I find the manual online, read the jacks and controls, and show you what I found before anything is saved.</p>
            <div className="row">
              <input className="search" placeholder="e.g. Mackie ProFX8v2" value={addQ} maxLength={80} onChange={(e) => setAddQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && addQ.trim().length > 2 && !busy) lookup(); }} />
              <button className="btn primary" disabled={busy || addQ.trim().length < 3} onClick={lookup}>{busy ? 'Reading the manual…' : 'Look up manual'}</button>
            </div>
            {needPass && (
              <div className="row" style={{ marginTop: 8 }}>
                <input className="search" type="password" placeholder="Passcode" value={pass} onChange={(e) => { setPass(e.target.value); save('geartech.pass', e.target.value); }} />
              </div>
            )}
            {addMsg && <p className={'note' + (addMsg.startsWith('Added') ? '' : ' warn')}>{addMsg}</p>}
            {found && (
              <>
                <DeviceCard d={found} open onToggle={() => {}} />
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn primary" onClick={addFound}>Add to my gear</button>
                  <button className="btn" onClick={() => setFound(null)}>Not right, discard</button>
                </div>
              </>
            )}
          </div>

          <input className="search" placeholder="Filter your gear…" value={q} onChange={(e) => { setQ(e.target.value); setOpenId(null); }} />
          <div className="legend">
            <Badge conf="verified" /> checked against the manual
            <Badge conf="ai" /> read from the manual by the lookup
            <Badge conf="likely" /> not checked yet
            <Badge conf="unknown" /> model not identified
          </div>
          <div className="grid">
            {shown.map((d) => <DeviceCard key={d.id} d={d} open={openId === d.id} onToggle={() => setOpenId(openId === d.id ? null : d.id)} onRemove={d.custom ? () => removeCustom(d.id) : undefined} />)}
          </div>
        </section>
      )}

      {tab === 'chain' && (
        <section>
          <div className="panel">
            <h3>Build a chain</h3>
            <p className="muted small">Add gear in the order the sound travels. I match the jacks, name the cables and flag anything that will not work.</p>
            <div className="row">
              <select className="search" value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="">Choose a device…</option>
                {all.filter((d) => !liveChain.includes(d.id) && (d.ports.length > 0)).map((d) => <option key={d.id} value={d.id}>{d.name}{d.hidden ? '' : ` (${d.category})`}</option>)}
              </select>
              <button className="btn primary" disabled={!pick} onClick={() => { updateChain([...liveChain, pick]); setPick(''); }}>Add to chain</button>
              {liveChain.length > 0 && <button className="btn" onClick={() => updateChain([])}>Clear</button>}
            </div>
            <ol className="chain">
              {liveChain.map((id, n) => (
                <li key={id}>
                  <span className="num">{n + 1}</span>
                  <div className="grow"><strong>{byId(id).name}</strong> <Badge conf={byId(id).conf} /></div>
                  <button className="btn small" disabled={n === 0} onClick={() => move(n, -1)} aria-label="Move up">↑</button>
                  <button className="btn small" disabled={n === liveChain.length - 1} onClick={() => move(n, 1)} aria-label="Move down">↓</button>
                  <button className="btn small" onClick={() => updateChain(liveChain.filter((c) => c !== id))} aria-label="Remove">✕</button>
                </li>
              ))}
            </ol>
          </div>

          {liveChain.length > 1 && (
            <>
              {links.length > 0 && <Diagram rig={chainRig} active={-1} />}
              <h3>How it connects</h3>
              <ol className="links">
                {pairs.map((p, n) => p.link ? linkRow(p.link, n, false) : (
                  <li key={n}><div><strong>{byId(p.a).name}</strong> → <strong>{byId(p.b).name}</strong></div><div className="check warn">⚠ I cannot find a way to connect these. One has no usable output, or the other has no input.</div></li>
                ))}
              </ol>
              {notes.length > 0 && (
                <>
                  <h3>The chain as a whole</h3>
                  {notes.map((c, k) => <div key={k} className={'note' + (c.level === 'warn' ? ' warn' : '')}>{c.text}</div>)}
                </>
              )}
              <h3>Cables you need</h3>
              <ul className="controls">{Array.from(new Set(links.map((l) => l.cable))).map((c) => <li key={c}>{c}</li>)}</ul>

              <div className="panel" style={{ marginTop: 18 }}>
                <h3>Ask Charlie</h3>
                <p className="muted small">Optional. Charlie reads the device data above and explains how this chain will work together. He only uses what is in your gear cards.</p>
                <div className="row">
                  <input className="search" placeholder="What is it for? e.g. rock vocal for Smule" value={goal} maxLength={200} onChange={(e) => setGoal(e.target.value)} />
                  <button className="btn primary" disabled={explaining} onClick={explainChain}>{explaining ? 'Thinking…' : 'Ask Charlie'}</button>
                </div>
                {needPass && <div className="row" style={{ marginTop: 8 }}><input className="search" type="password" placeholder="Passcode" value={pass} onChange={(e) => { setPass(e.target.value); save('geartech.pass', e.target.value); }} /></div>}
                {explain && <p className="note explain">{explain}</p>}
              </div>
            </>
          )}
        </section>
      )}

      {tab === 'build' && !rig && (
        <section className="grid">
          {RIGS.map((r) => {
            const s = rigStatus(r);
            return (
              <button key={r.id} className="card rig" onClick={() => { setRigId(r.id); setStep(-1); }}>
                <div className="card-title">{r.title}</div>
                <p>{r.blurb}</p>
                <div className="chips">
                  <span className="chip ready">Ready with your gear</span>
                  <span className={'chip ' + (s.verified ? 'verified' : 'likely')}>{s.verified ? 'All jacks verified' : 'Some jacks not verified'}</span>
                  {s.warn && <span className="chip unknown">Has a warning</span>}
                </div>
                <div className="muted small">{s.devs.map((d) => d.name.split(' (')[0]).join(' → ')}</div>
              </button>
            );
          })}
        </section>
      )}

      {tab === 'build' && rig && status && (
        <section>
          <button className="back" onClick={() => { setRigId(null); setStep(-1); }}>← All rigs</button>
          <h2>{rig.title}</h2>
          <Diagram rig={rig} active={step >= 0 && step < nLinks ? step : -1} />
          <div className="legend">
            <Badge conf="verified" /> <Badge conf="likely" /> <Badge conf="unknown" /> box outline shows how sure I am of each device
          </div>

          <div className="stepper">
            <button disabled={step <= -1} onClick={() => setStep(step - 1)}>Back</button>
            <span>{step === -1 ? 'Overview' : step < nLinks ? `Cable ${step + 1} of ${nLinks}` : step === nLinks ? 'Settings' : 'Done'}</span>
            <button className="primary" disabled={step > nLinks} onClick={() => setStep(step + 1)}>{step === -1 ? 'Start' : 'Next'}</button>
          </div>

          <h3>Cables you need</h3>
          <ul className="controls">{cables.map((c) => <li key={c}>{c}</li>)}</ul>

          <h3>Connections</h3>
          <ol className="links">{rig.links.map((l, n) => linkRow(l, n, n === step, () => setStep(n)))}</ol>

          {rig.settings.length > 0 && (
            <>
              <h3>Starting settings</h3>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Device</th><th>Control</th><th>Start here</th><th>Basis</th></tr></thead>
                  <tbody>
                    {rig.settings.map((s, k) => (
                      <tr key={k}>
                        <td>{byId(s.dev).name.replace('Behringer Ultravoice Digital ', '').replace('Universal Audio ', '').replace('IK Multimedia ', '')}</td>
                        <td><strong>{s.control}</strong></td>
                        <td>{s.start}</td>
                        <td><span className={'badge ' + (s.basis === 'manual' ? 'verified' : 'likely')}>{s.basis === 'manual' ? 'From the manual' : 'My suggestion'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {rig.notes?.map((n) => (
            <div key={n.title} className="note">
              <strong>{n.title}</strong>
              <p>{n.body}</p>
            </div>
          ))}
        </section>
      )}

      <Charlie state={pose} line={line} />
    </main>
  );
}

'use client';
import { useMemo, useState } from 'react';
import Charlie, { CharlieState } from '../components/Charlie';
import Diagram from '../components/Diagram';
import { DEVICES, byId, Device } from '../lib/gear';
import { RIGS, checkLink, rigStatus } from '../lib/rigs';

const BADGE: Record<string, string> = { verified: 'Verified', likely: 'Likely', unknown: 'Unknown' };

function Badge({ conf }: { conf: string }) {
  return <span className={'badge ' + conf}>{BADGE[conf]}</span>;
}

function DeviceCard({ d, open, onToggle }: { d: Device; open: boolean; onToggle: () => void }) {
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
          {d.flag && <p className="note warn">{d.flag}</p>}
          {d.gaps && <p className="note">{d.gaps}</p>}
          {d.ports.length > 0 && (
            <>
              <h4>Connections</h4>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Jack</th><th>In / out</th><th>Connector</th><th>Level</th><th>Balanced</th></tr></thead>
                  <tbody>
                    {d.ports.map((p) => (
                      <tr key={p.label + p.dir}>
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
                {d.controls.map((c) => <li key={c.label}><strong>{c.label}:</strong> {c.does}</li>)}
              </ul>
            </>
          )}
          {d.phantom && <p><strong>Phantom power:</strong> {d.phantom}</p>}
          {d.power && <p><strong>Power:</strong> {d.power}</p>}
          <p className="muted small">
            {d.source ? <>Source: <a href={d.source.url} target="_blank" rel="noreferrer">{d.source.title}</a></> : 'Source: none yet. This is from general product knowledge and still needs checking against the manual.'}
          </p>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  const [tab, setTab] = useState<'gear' | 'build'>('gear');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [rigId, setRigId] = useState<string | null>(null);
  const [step, setStep] = useState(-1);

  const gear = useMemo(() => DEVICES.filter((d) => !d.hidden), []);
  const found = gear.filter((d) => (d.name + ' ' + d.category).toLowerCase().includes(q.trim().toLowerCase()));
  const rig = RIGS.find((r) => r.id === rigId) || null;
  const nLinks = rig ? rig.links.length : 0;

  // What Charlie says and how he stands, based on where you are in the app.
  let line = '';
  let pose: CharlieState = 'talking';
  if (tab === 'gear') {
    if (q.trim() && found.length === 0) {
      line = `I don't know "${q.trim()}" yet, and I won't guess. Send me its manual or a photo of the back panel and I'll add it properly.`;
      pose = 'concerned';
    } else if (openId) {
      const d = byId(openId);
      if (d.conf === 'verified') { line = `I read the manual for the ${d.name}. Every jack here comes from it.${d.gaps ? ' One thing I could not confirm is noted in the card.' : ''}`; pose = 'pointing'; }
      else if (d.conf === 'likely') { line = `I know roughly what the ${d.name} has, but I have not checked it against the manual yet. Treat these jacks as likely, not certain.`; pose = 'thinking'; }
      else { line = `I'm not sure about this one. ${d.gaps || ''}`; pose = 'concerned'; }
    } else {
      line = `Hey, I'm Charlie. This is your gear, pulled from your HaulForge list. Green means I checked it against the manual. Yellow means likely. Red means I'm not sure. Tap anything to see its jacks.`;
    }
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
          <button className={tab === 'build' ? 'on' : ''} onClick={() => { setTab('build'); setRigId(null); setStep(-1); }}>What can I build?</button>
        </nav>
      </header>

      {tab === 'gear' && (
        <section>
          <input className="search" placeholder="Look up a device by brand or model…" value={q} onChange={(e) => { setQ(e.target.value); setOpenId(null); }} />
          <div className="legend">
            <Badge conf="verified" /> checked against the manual
            <Badge conf="likely" /> not checked yet
            <Badge conf="unknown" /> model not identified
          </div>
          <div className="grid">
            {found.map((d) => <DeviceCard key={d.id} d={d} open={openId === d.id} onToggle={() => setOpenId(openId === d.id ? null : d.id)} />)}
          </div>
          {q.trim() && found.length === 0 && <p className="note warn">No match for “{q.trim()}”. GearTech only shows devices it has real data for.</p>}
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
          <ol className="links">
            {rig.links.map((l, n) => (
              <li key={n} className={n === step ? 'active' : ''} onClick={() => setStep(n)}>
                <div><strong>{byId(l.from[0]).name}</strong> <em>{l.from[1]}</em> → <strong>{byId(l.to[0]).name}</strong> <em>{l.to[1]}</em></div>
                <div className="muted">Cable: {l.cable}</div>
                {checkLink(l).map((c, k) => <div key={k} className={'check ' + c.level}>{c.level === 'ok' ? '✓' : c.level === 'warn' ? '⚠' : 'ℹ'} {c.text}</div>)}
              </li>
            ))}
          </ol>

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

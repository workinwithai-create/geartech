import { byId, port, Level, Port } from './gear';

export type Link = {
  from: [string, string];
  to: [string, string];
  as?: Level; // how a combo input is being used
  cable: string;
  say: string;
};

export type Setting = { dev: string; control: string; start: string; basis: 'manual' | 'suggestion' };

export type Rig = {
  id: string;
  title: string;
  goal: string;
  blurb: string;
  links: Link[];
  settings: Setting[];
  notes?: { title: string; body: string }[];
};

export type Check = { level: 'ok' | 'info' | 'warn'; text: string };

// Rule-based checks on one connection. No AI, no guessing.
export function checkLink(l: Link): Check[] {
  const out = port(l.from[0], l.from[1]);
  const inp = port(l.to[0], l.to[1]);
  const a = byId(l.from[0]);
  const b = byId(l.to[0]);
  const checks: Check[] = [];
  if (!out || !inp) return [{ level: 'warn', text: 'I cannot find one of these jacks in my data.' }];
  const inLevel = l.as || inp.level;

  if (out.level === 'line' && inLevel === 'mic')
    checks.push({ level: 'warn', text: `Level mismatch: ${a.name} sends line level, but this input expects mic level. It will distort unless the output is turned far down.` });
  else if (out.level === 'mic' && inLevel === 'line')
    checks.push({ level: 'warn', text: 'Level mismatch: a mic-level signal into a line input will be very quiet and noisy.' });
  else if (out.level === 'inst' && inLevel === 'mic')
    checks.push({ level: 'warn', text: 'A guitar needs a Hi-Z (instrument) input, not a mic input.' });
  else if (out.level === 'line' && inLevel === 'inst')
    checks.push({ level: 'warn', text: 'Line level into an instrument input is too hot. Use a line input instead.' });
  else checks.push({ level: 'ok', text: `Levels match (${out.level} to ${inLevel}).` });

  if (out.bal === false || inp.bal === false) {
    if (out.level !== 'phones' && out.level !== 'usb')
      checks.push({ level: 'info', text: 'Unbalanced connection. Keep this cable short (under about 15 feet) to avoid hum.' });
  }
  for (const d of [a, b]) {
    if (d.hidden) continue;
    if (d.conf === 'ai') checks.push({ level: 'info', text: `${d.name}: jacks were read from the manual by AI. Check the source link before you trust them.` });
    if (d.conf === 'likely') checks.push({ level: 'info', text: `${d.name}: jacks not checked against the manual yet.` });
    if (d.conf === 'unknown') checks.push({ level: 'warn', text: `${d.name}: exact model not identified, so this is my best guess.` });
  }
  return checks;
}

export function rigStatus(r: Rig) {
  const devs = Array.from(new Set(r.links.flatMap((l) => [l.from[0], l.to[0]]))).map(byId).filter((d) => !d.hidden);
  const all = r.links.flatMap(checkLink);
  const verified = devs.every((d) => d.conf === 'verified');
  const warn = all.some((c) => c.level === 'warn');
  return { devs, verified, warn };
}

// ───── Build Chain: work out how two devices connect, using rules only ─────
const is14 = (c: string) => c.includes('1/4');
const isXLR = (c: string) => c.startsWith('XLR') || c.startsWith('combo');

function cableFor(out: Port, inp: Port, as: Level): string {
  if (out.level === 'usb' || inp.level === 'usb') return 'USB cable';
  if (out.level === 'phones') return 'Headphone cable or adapter';
  if (out.level === 'speaker') return 'Speaker cable';
  const combo = inp.conn.startsWith('combo');
  const inXLR = combo ? as === 'mic' : inp.conn.startsWith('XLR');
  const outXLR = out.conn.startsWith('XLR');
  if (outXLR && inXLR) return out.level === 'mic' ? 'XLR mic cable' : 'XLR cable';
  if (outXLR && !inXLR) return 'XLR female to 1/4" TRS cable';
  if (!outXLR && inXLR) return '1/4" TRS to XLR male cable';
  if (out.conn.includes('TS') || inp.conn.includes('TS') || as === 'inst') return '1/4" instrument cable';
  if (is14(out.conn)) return '1/4" TRS cable';
  return `${out.conn} to ${inp.conn} cable`;
}

// Pick the best output-to-input pair between two devices.
export function autoLink(aId: string, bId: string): Link | null {
  const a = byId(aId), b = byId(bId);
  const outs = a.ports.filter((p) => p.dir === 'out' && p.level !== 'midi' && p.level !== 'digital');
  const ins = b.ports.filter((p) => p.dir === 'in' && p.level !== 'midi' && p.level !== 'digital' && !p.label.toLowerCase().includes('sidechain') && !p.label.toLowerCase().includes('power'));
  let best: { score: number; o: Port; i: Port; as: Level } | null = null;
  for (const o of outs) {
    if (o.label.toLowerCase().includes('sidechain') || o.label.toLowerCase().includes('insert')) continue;
    for (const i of ins) {
      if (i.label.toLowerCase().includes('insert')) continue;
      const options: Level[] = i.conn.startsWith('combo') ? ['mic', 'line', 'inst'] : [i.level];
      for (const as of options) {
        let score = o.level === as ? 10 : 1;
        if (o.bal && i.bal) score += 2;
        if (o.label.toUpperCase().includes('MAIN') || o.label.toUpperCase().includes('MONITOR')) score += 1;
        if (!best || score > best.score) best = { score, o, i, as };
      }
    }
  }
  if (!best) return null;
  const cable = cableFor(best.o, best.i, best.as);
  const how = best.i.conn.startsWith('combo') ? (best.as === 'mic' ? ' Use the XLR pins of the combo jack.' : ' Use the round 1/4" hole of the combo jack.') : '';
  return {
    from: [aId, best.o.label], to: [bId, best.i.label], as: best.as, cable,
    say: `Connect ${best.o.label} on the ${a.name} to ${best.i.label} on the ${b.name} with a ${cable}.${how}`,
  };
}

// Things that only show up when you look at the whole chain.
export function chainNotes(ids: string[]): Check[] {
  const notes: Check[] = [];
  const devs = ids.map(byId);
  devs.forEach((d, n) => {
    if (d.needsPhantom) {
      const next = devs[n + 1];
      if (!next) return;
      if (next.phantom && !next.needsPhantom) notes.push({ level: 'info', text: `${d.name} needs +48 V. Plug it in first, then switch phantom power on at the ${next.name}.` });
      else notes.push({ level: 'warn', text: `${d.name} needs +48 V phantom power, and I have no record of the ${next.name} supplying it.` });
    }
  });
  const dyn = devs.filter((d) => /compressor|vocal processor/i.test(d.category));
  if (dyn.length > 1) notes.push({ level: 'info', text: `${dyn.length} devices in this chain compress the signal (${dyn.map((d) => d.name).join(', ')}). Use light settings on each, or bypass one, or the vocal will sound squashed and noisy.` });
  const last = devs[devs.length - 1];
  if (last && !last.hidden && last.ports.some((p) => p.dir === 'out') && !/monitor|speaker|pa|amp/i.test(last.category))
    notes.push({ level: 'info', text: `The chain ends at the ${last.name}. Add what it feeds (phone, computer, speakers or headphones) to finish it.` });
  if (!devs.some((d) => d.hidden || /interface|recorder|monitor|speaker|pa|amp/i.test(d.category)) && devs.length > 1)
    notes.push({ level: 'info', text: 'Nothing in this chain records or plays the sound yet.' });
  return notes;
}

export const RIGS: Rig[] = [
  {
    id: 'smule-rack',
    title: 'Rock vocal for Smule (rack rig)',
    goal: 'A polished, compressed rock vocal going into Smule on your phone.',
    blurb: 'Mic into the VX2496 for tone and compression, then into the Volt 2, then USB to your phone.',
    links: [
      { from: ['nt1', 'Mic output'], to: ['vx2496', 'MIC'], cable: 'XLR mic cable', say: 'Grab an XLR mic cable. Plug the Rode NT1 into the MIC input on the back of the VX2496. Keep +48 V off until it is plugged in.' },
      { from: ['vx2496', 'MAIN OUT (XLR)'], to: ['volt2', 'Input 1 (combo)'], as: 'line', cable: 'XLR female to 1/4" TRS cable', say: 'Now go from MAIN OUT on the VX2496 to Input 1 on the Volt 2. Use the round 1/4" hole in the middle of the combo jack, not the XLR pins. That tells the Volt this is line level.' },
      { from: ['volt2', 'USB-C'], to: ['phone', 'USB-C / Lightning'], cable: 'USB-C cable (plus an adapter if your phone is Lightning)', say: 'Run the USB-C cable from the Volt 2 to your phone. If the Volt does not light up, the phone cannot power it. Plug a 5 volt supply into the 5VDC jack.' },
      { from: ['volt2', 'Headphone Output'], to: ['headphones', 'Plug'], cable: 'Headphones with a 1/4" plug or adapter', say: 'Plug your headphones into the front of the Volt 2 so the mic never hears the backing track.' },
    ],
    settings: [
      { dev: 'vx2496', control: 'LINE button', start: 'Released (out), so the MIC input is active.', basis: 'manual' },
      { dev: 'vx2496', control: '+48 V button', start: 'ON, after the NT1 is plugged in. It is a condenser and will not work without phantom power.', basis: 'suggestion' },
      { dev: 'vx2496', control: 'GAIN', start: 'Sing your loudest line. Raise it until SIG stays lit and CLIP only flickers rarely.', basis: 'manual' },
      { dev: 'vx2496', control: 'LOCUT + FREQUENCY', start: 'On, around 100 Hz, to clear out rumble and handling noise.', basis: 'suggestion' },
      { dev: 'vx2496', control: 'Opto compressor', start: 'Ratio 3:1. Bring the threshold down until loud notes are held back a little.', basis: 'suggestion' },
      { dev: 'vx2496', control: 'PRESENCE and BREATH', start: 'Small boosts only. Rock vocals need presence more than air.', basis: 'suggestion' },
      { dev: 'vx2496', control: 'De-esser THRESHOLD', start: 'Turn it until the ACTIVE LED blinks only on "S" sounds.', basis: 'manual' },
      { dev: 'volt2', control: 'INST button (input 1)', start: 'OFF. The VX2496 is line-level gear, not a guitar.', basis: 'manual' },
      { dev: 'volt2', control: '48V button', start: 'OFF. Nothing is plugged into the XLR inputs.', basis: 'manual' },
      { dev: 'volt2', control: 'Gain 1', start: 'Start at minimum. Raise it until the meter is healthy with no red.', basis: 'manual' },
      { dev: 'volt2', control: 'VINTAGE', start: 'Off at first. The VX2496 already adds tube-style colour.', basis: 'suggestion' },
    ],
    notes: [
      { title: 'Do you need the MDX4600 too?', body: 'Not to start. The VX2496 already has a compressor, an expander and a de-esser. The MDX4600 would add a second compressor and a peak limiter as a safety net. To try it, go VX2496 MAIN OUT to an MDX4600 channel input, then that channel output to the Volt 2. I could not read the MDX4600 controls page, so I will not name its knobs until I have.' },
      { title: 'Why not the iRig here?', body: 'The iRig Pro Duo I/O manual lists mic inputs and Hi-Z instrument inputs only. It has no line input, and a TRS plug mutes the instrument jack. The VX2496 sends line level, so it would overload the iRig. The Volt 2 has real line inputs (up to 22 dBu).' },
    ],
  },
  {
    id: 'smule-simple',
    title: 'Simplest Smule rig (no rack)',
    goal: 'Sing into Smule with the least gear and cables.',
    blurb: 'Mic straight into the iRig, iRig into your phone. Two cables.',
    links: [
      { from: ['nt1', 'Mic output'], to: ['irigduo', 'Mic input 1 / 2'], cable: 'XLR mic cable', say: 'Plug the Rode NT1 into XLR input 1 on the iRig with a normal mic cable. Leave +48V off until it is connected.' },
      { from: ['irigduo', 'Device port (Mini-DIN)'], to: ['phone', 'USB-C / Lightning'], cable: 'The Mini-DIN cable that came with the iRig', say: 'Use the iRig\'s own Mini-DIN cable to reach your phone. On an iPhone, put two AA batteries in the iRig first.' },
      { from: ['irigduo', 'Headphone output'], to: ['headphones', 'Plug'], cable: 'Headphones with a 1/8" plug', say: 'Headphones go into the small jack on the iRig.' },
    ],
    settings: [
      { dev: 'irigduo', control: '+48V switch', start: 'OFF while you plug the NT1 in, then ON. The manual says to connect a condenser first, then switch phantom on. It needs batteries or a power supply to work.', basis: 'manual' },
      { dev: 'irigduo', control: 'GAIN 1', start: 'Sing loud. Aim for an orange LED. Red means back it off.', basis: 'manual' },
      { dev: 'irigduo', control: 'Direct Monitor', start: 'On if you hear a delay on your voice in Smule.', basis: 'manual' },
    ],
  },
  {
    id: 'home-record',
    title: 'Record vocal + acoustic at home',
    goal: 'Record your voice and the Taylor to a computer at the same time.',
    blurb: 'Mic and guitar into the Volt 2, monitors for playback.',
    links: [
      { from: ['nt1', 'Mic output'], to: ['volt2', 'Input 1 (combo)'], as: 'mic', cable: 'XLR mic cable', say: 'Rode NT1 into Input 1 on the Volt 2, using the XLR pins. Plug it in before you turn 48V on.' },
      { from: ['taylor210e', 'Output jack'], to: ['volt2', 'Input 2 (combo)'], as: 'inst', cable: '1/4" instrument cable', say: 'Plug the Taylor into Input 2 with a guitar cable, then press INST on channel 2 so it lights green.' },
      { from: ['volt2', 'USB-C'], to: ['computer', 'USB'], cable: 'USB-C cable', say: 'USB-C from the Volt 2 to your computer. The blue host light means it has been recognised.' },
      { from: ['volt2', 'Monitor 1/L'], to: ['lsr305', '1/4" input'], cable: '2 x 1/4" TRS cables (left and right)', say: 'Run one TRS cable from Monitor 1/L to the left JBL and one from Monitor 2/R to the right JBL.' },
    ],
    settings: [
      { dev: 'volt2', control: 'INST button (input 2)', start: 'ON for the guitar. OFF on input 1.', basis: 'manual' },
      { dev: 'volt2', control: '48V button', start: 'ON for the NT1, after it is plugged in. Turn it off again before unplugging the mic.', basis: 'manual' },
      { dev: 'volt2', control: 'MONITOR knob', start: 'All the way down before you power the JBLs, then bring it up. Turn it down while recording with the mic.', basis: 'suggestion' },
    ],
  },
  {
    id: 'live-harmony',
    title: 'Live vocal with harmonies + guitar',
    goal: 'Play and sing live with pitch correction and automatic harmonies.',
    blurb: 'Mic through both TC-Helicon pedals into the KXD12. The guitar steers the harmonies.',
    links: [
      { from: ['peaveymic', 'Mic output'], to: ['vtcorrect', 'MIC IN'], cable: 'XLR mic cable', say: 'Mic into the VoiceTone Correct first.' },
      { from: ['vtcorrect', 'OUT'], to: ['harmonysinger', 'MIC IN'], cable: 'Short XLR cable', say: 'A short XLR from the Correct into the Harmony Singer.' },
      { from: ['harmonysinger', 'OUT'], to: ['kxd12', 'CH 1 mic input'], cable: 'XLR mic cable', say: 'Harmony Singer OUT goes to the mic input on channel 1 of the KXD12.' },
      { from: ['taylor210e', 'Output jack'], to: ['harmonysinger', 'GUITAR IN'], cable: '1/4" instrument cable', say: 'Guitar into GUITAR IN, so the pedal can hear your chords.' },
      { from: ['harmonysinger', 'GUITAR THRU'], to: ['kxd12', 'CH 1-4 line inputs'], cable: '1/4" instrument cable', say: 'GUITAR THRU carries the guitar on to channel 2 of the KXD12.' },
    ],
    settings: [
      { dev: 'kxd12', control: 'Channel levels', start: 'Start with everything down. Bring up the vocal first, then the guitar.', basis: 'suggestion' },
    ],
  },
  {
    id: 'keys',
    title: 'Keyboard rig',
    goal: 'Play the P-115 louder than its built-in speakers.',
    blurb: 'Piano straight into the KXD12 keyboard amp.',
    links: [
      { from: ['p115', 'AUX OUT L/L+R, R'], to: ['kxd12', 'CH 1-4 line inputs'], cable: '1 or 2 x 1/4" instrument cables', say: 'Run AUX OUT from the piano to a line input on the KXD12. One cable from L/L+R gives mono.' },
    ],
    settings: [],
  },
  {
    id: 'demo-recorder',
    title: 'Song demo with no computer',
    goal: 'Capture a song idea anywhere, straight to an SD card.',
    blurb: 'Guitar and mic into the Zoom R8.',
    links: [
      { from: ['taylor210e', 'Output jack'], to: ['zoomr8', 'INPUT 1 (combo, Hi-Z)'], as: 'inst', cable: '1/4" instrument cable', say: 'Guitar into INPUT 1 and switch Hi-Z on.' },
      { from: ['peaveymic', 'Mic output'], to: ['zoomr8', 'INPUT 2 (combo)'], as: 'mic', cable: 'XLR mic cable', say: 'Mic into INPUT 2.' },
      { from: ['zoomr8', 'PHONES'], to: ['headphones', 'Plug'], cable: 'Headphones', say: 'Headphones into PHONES.' },
    ],
    settings: [],
  },
];

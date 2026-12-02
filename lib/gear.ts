// GearTech device database.
// RULE: a device is "verified" only when its ports were read from the manual
// (see `source`). Everything else is "likely" (from general product knowledge,
// NOT yet checked against the manual) or "unknown" (exact model not identified).

export type Level = 'mic' | 'line' | 'inst' | 'phones' | 'speaker' | 'usb' | 'digital' | 'midi';
export type Conf = 'verified' | 'ai' | 'likely' | 'unknown';

export type Port = {
  label: string;
  dir: 'in' | 'out';
  conn: string;
  level: Level;
  bal?: boolean;
  note?: string;
};

export type Control = { label: string; does: string };

export type Device = {
  id: string;
  name: string;
  category: string;
  what: string;
  conf: Conf;
  source?: { title: string; url: string };
  gaps?: string;
  ports: Port[];
  controls?: Control[];
  phantom?: string;
  power?: string;
  owned?: 'haulforge' | 'chat';
  flag?: string;
  hidden?: boolean;
  needsPhantom?: boolean;
  custom?: boolean;
  sources?: { title: string; url: string }[];
};

const i = (label: string, conn: string, level: Level, bal?: boolean, note?: string): Port => ({ label, dir: 'in', conn, level, bal, note });
const o = (label: string, conn: string, level: Level, bal?: boolean, note?: string): Port => ({ label, dir: 'out', conn, level, bal, note });

export const DEVICES: Device[] = [
  // ───────────── VERIFIED FROM MANUALS ─────────────
  {
    id: 'vx2496',
    name: 'Behringer Ultravoice Digital VX2496',
    category: 'Vocal processor',
    what: 'Mic preamp and voice processor: tube emulation, compressor, expander, voice EQ and de-esser in one rack unit.',
    conf: 'verified',
    source: { title: 'Behringer VX2496 user manual v1.1 (Sept 2003), sections 2, 7 and 8', url: 'https://manualmachine.com/behringer/vx2496/981020-user-manual' },
    gaps: 'Jack names come from the specifications page. The rear-panel page was unreadable, so the labels printed on your unit may be worded slightly differently. The compressor knob labels were also not readable.',
    owned: 'chat',
    flag: 'Not in your HaulForge list. You mentioned it in our chat.',
    phantom: '+48 V button in the input section. Dynamic mics do not need it.',
    power: 'IEC mains cable, max 25 W.',
    ports: [
      i('MIC', 'XLR', 'mic', true),
      i('LINE (XLR)', 'XLR', 'line', true),
      i('LINE (1/4")', '1/4" TRS', 'line', true),
      i('INSERT RETURN', '1/4" TS', 'line', false),
      o('INSERT SEND', '1/4" TS', 'line', false, 'The manual says it is unbalanced but does not name the connector.'),
      o('MAIN OUT (XLR)', 'XLR', 'line', true, 'Servo-balanced, up to +21 dBu.'),
      o('MAIN OUT (1/4")', '1/4" TS', 'line', false),
      o('REC OUT', 'XLR', 'line', true, 'Taken before the de-esser.'),
      o('DIG OUT', 'XLR (AES/EBU)', 'digital', true, '24-bit, 44.1 / 48 / 88.2 / 96 kHz.'),
      i('WORDCLOCK INPUT', 'BNC', 'digital'),
    ],
    controls: [
      { label: 'LINE button', does: 'Pressed = line input, released = mic input.' },
      { label: '+48 V button', does: 'Phantom power for condenser mics.' },
      { label: 'GAIN', does: 'Input level. +10 to +60 dB on MIC, -12 to +12 dB on LINE.' },
      { label: 'SIG / CLIP LEDs', does: 'SIG lights when signal is present. CLIP should only light rarely.' },
      { label: 'LOCUT + FREQUENCY', does: 'Low-cut filter, 12 dB/oct, 15 to 360 Hz.' },
      { label: 'Ø INV', does: 'Flips phase 180 degrees.' },
      { label: 'TUNING / FULL BW (tube emulation)', does: 'TUNING picks the range that gets saturated. FULL BW saturates everything.' },
      { label: 'Opto compressor', does: 'Ratio switchable 3:1 or 9:1, threshold -25 to +10 dB, output up to +20 dB. Knob labels not confirmed.' },
      { label: 'Expander THRESHOLD / DEPTH', does: 'Turns down noise between phrases.' },
      { label: 'ABSENCE', does: 'Cuts harsh frequencies.' },
      { label: 'WARMTH + TUNING', does: 'Low-frequency boost, 130 to 720 Hz.' },
      { label: 'PRESENCE', does: 'Boost around 1.5 kHz.' },
      { label: 'BREATH', does: 'High shelf at 10 kHz (air).' },
      { label: 'De-esser THRESHOLD / CUT FREQ', does: 'Tames "S" sounds, 2.7 to 12 kHz. ACTIVE LED shows it working.' },
      { label: 'MASTER FADER', does: 'Final output level. Meter is calibrated to +4 dBu.' },
    ],
  },
  {
    id: 'mdx4600',
    name: 'Behringer Multicom Pro-XL MDX4600',
    category: 'Compressor (4-channel)',
    what: 'Four channels of compressor, expander/gate, enhancer and peak limiter. Channels 1/2 and 3/4 can be stereo-coupled.',
    conf: 'verified',
    source: { title: 'Behringer MDX4600 manual v1.1 (2002), features and specifications pages', url: 'https://www.manualsdir.com/manuals/53095/behringer-mdx4600.html?page=3' },
    gaps: 'Only the features and specifications pages were readable. The front-panel knob labels and rear-panel labels are NOT confirmed yet, so I will not name its knobs.',
    owned: 'haulforge',
    power: 'IEC mains cable, max 18 W.',
    ports: [
      i('INPUT ch 1-4 (XLR)', 'XLR', 'line', true),
      i('INPUT ch 1-4 (1/4")', '1/4" TRS', 'line', true),
      o('OUTPUT ch 1-4 (XLR)', 'XLR', 'line', true),
      o('OUTPUT ch 1-4 (1/4")', '1/4" TRS', 'line', true),
      i('SIDECHAIN IN', '1/4" TS', 'line', false, 'Listed in the specifications. Count and position not confirmed.'),
      o('SIDECHAIN OUT', '1/4" TS', 'line', false, 'Listed in the specifications. Count and position not confirmed.'),
    ],
    controls: [
      { label: 'Operating level switch', does: 'Selects +4 dBu or -10 dBV. Exact label not confirmed.' },
      { label: 'Stereo couple', does: 'Links channels 1/2 and 3/4. Exact label not confirmed.' },
      { label: 'Compressor, expander, enhancer, low contour, peak limiter', does: 'All present per the features page. Knob labels not confirmed.' },
    ],
  },
  {
    id: 'volt2',
    name: 'Universal Audio Volt 2',
    category: 'USB audio interface',
    what: '2-in / 2-out USB-C interface with Vintage preamp mode. Class-compliant, so it works with computers, tablets and phones.',
    conf: 'verified',
    source: { title: 'Universal Audio Volt 2 Hardware Manual (front panel, rear panel, specifications)', url: 'https://help.uaudio.com/hc/en-us/articles/4409183769620-Volt-2-Hardware-Manual' },
    owned: 'chat',
    phantom: '48V button, feeds BOTH XLR inputs. Turn it off before plugging or unplugging a mic.',
    power: 'USB bus power, or 5 VDC barrel (center positive) when the phone or tablet cannot power it.',
    ports: [
      i('Input 1 (combo)', 'combo XLR / 1/4"', 'mic', true, 'XLR = mic. 1/4" = line (max 22 dBu), or instrument with INST on.'),
      i('Input 2 (combo)', 'combo XLR / 1/4"', 'mic', true, 'XLR = mic. 1/4" = line (max 22 dBu), or instrument with INST on.'),
      o('Monitor 1/L', '1/4" TRS', 'line', true, 'Needs powered speakers or an amp.'),
      o('Monitor 2/R', '1/4" TRS', 'line', true, 'Needs powered speakers or an amp.'),
      o('Headphone Output', '1/4" TRS stereo', 'phones'),
      o('USB-C', 'USB-C', 'usb', undefined, 'USB 2.0, class-compliant.'),
      i('MIDI IN', '5-pin MIDI', 'midi'),
      o('MIDI OUT', '5-pin MIDI', 'midi'),
      i('5VDC Power', 'barrel 5.5 / 2.1 mm', 'usb'),
    ],
    controls: [
      { label: 'Gain knobs (1 and 2)', does: 'Preamp gain. Watch the input meter. Red means too hot.' },
      { label: 'VINTAGE buttons', does: 'Turns on the 610-style preamp character. Orange when on.' },
      { label: 'INST buttons', does: 'Hi-Z for guitar or bass on the 1/4" input. Green when on. Leave OFF for line gear.' },
      { label: '48V button', does: 'Phantom power to both XLR inputs. Solid red when on.' },
      { label: 'MONITOR knob', does: 'Speaker volume.' },
      { label: 'Headphone volume knob', does: 'Headphone volume, separate from the monitors.' },
      { label: 'Direct monitoring button', does: 'Orange = stereo, blue = mono, off = no direct monitoring.' },
    ],
  },
  {
    id: 'irigduo',
    name: 'IK Multimedia iRig Pro Duo I/O',
    category: 'Mobile audio interface',
    what: '2-channel battery-powered interface for iPhone, iPad, Android, Mac and PC.',
    conf: 'verified',
    source: { title: 'IK Multimedia iRig Pro Duo I/O user manual, pages 4 to 19', url: 'https://www.adorama.com/col/productManuals/IKMIPRODUOIO.pdf' },
    gaps: 'You called it an "iRig Duo". I read the manual for the iRig Pro Duo I/O. Check the name on yours. The older iRig Pro Duo is very similar.',
    owned: 'chat',
    flag: 'Not in your HaulForge list. You mentioned it in our chat.',
    phantom: '+48V switch, both channels together. Switch it off before connecting a dynamic mic.',
    power: '2 AA batteries (required on iOS), USB bus power, or 9 VDC.',
    ports: [
      i('Mic input 1 / 2', 'XLR', 'mic', true, 'Mic level only (max about 1.4 Vpp).'),
      i('Instrument input 1 / 2', '1/4" TS', 'inst', false, 'Hi-Z. A TRS plug MUTES this input.'),
      o('LEFT / RIGHT OUT', '1/4" TRS', 'line', true),
      o('Headphone output', '1/8" stereo', 'phones'),
      o('Device port (Mini-DIN)', 'Mini-DIN to Lightning / USB', 'usb', undefined, '24-bit, 44.1 or 48 kHz.'),
      i('MIDI IN', '2.5 mm (adapter)', 'midi'),
      o('MIDI OUT', '2.5 mm (adapter)', 'midi'),
    ],
    controls: [
      { label: 'GAIN knobs', does: 'One per channel. LED: green = low, orange = good, red = too high.' },
      { label: '+48V switch', does: 'Phantom power for both mic inputs.' },
      { label: 'Direct Monitor switch', does: 'Hear your inputs directly. Does not change what is recorded.' },
      { label: 'Headphone and main volume wheels', does: 'Separate levels for headphones and the line outputs.' },
    ],
  },

  // ───────────── LIKELY (not yet checked against the manual) ─────────────
  { id: 'nt1', name: 'Rode NT1 condenser microphone', category: 'Microphone', what: 'Large-diaphragm studio condenser mic, bought as a package with the Volt 2.', conf: 'likely', gaps: 'Not checked against the Rode manual yet. Condenser mics need +48 V phantom power. Tell me which NT1 it is (the 5th Generation also has USB).', owned: 'chat', needsPhantom: true, phantom: 'Needs +48 V from whatever it is plugged into.', ports: [o('Mic output', 'XLR', 'mic', true)] },
  { id: 'peaveymic', name: 'Peavey microphone', category: 'Microphone', what: 'Vocal mic from a Guitar Center combo.', conf: 'unknown', gaps: 'Exact model not identified. Read me the model on the mic body. I am assuming a dynamic mic with an XLR output.', owned: 'haulforge', ports: [o('Mic output', 'XLR', 'mic', true)] },
  { id: 'comp16', name: 'PreSonus COMP16', category: 'Compressor (1-channel)', what: 'Single-channel compressor with presets.', conf: 'likely', owned: 'haulforge', ports: [i('Input', '1/4" TRS', 'line', true), o('Output', '1/4" TRS', 'line', true)] },
  { id: 'zmx52', name: 'Alto ZMX52', category: 'Mixer', what: '5-channel compact mixer: one mic channel plus two stereo line channels.', conf: 'likely', owned: 'haulforge', phantom: 'Phantom switch for the mic channel.', ports: [i('CH 1 MIC', 'XLR', 'mic', true), i('CH 1 LINE', '1/4" TRS', 'line', true), i('CH 2/3 and 4/5 (stereo)', '1/4" TS pair', 'line', false), o('MAIN OUT L / R', '1/4" TS', 'line', false), o('PHONES', '1/4" TRS stereo', 'phones')] },
  { id: 'ux2', name: 'Line 6 TonePort UX2', category: 'USB audio interface', what: 'Older USB interface with two mic inputs and guitar inputs.', conf: 'likely', gaps: 'It is an older unit. Check that drivers exist for your computer before relying on it.', owned: 'haulforge', ports: [i('Mic 1 / 2', 'XLR', 'mic', true), i('Instrument inputs', '1/4" TS', 'inst', false), o('Analog outs L / R', '1/4" TRS', 'line', true), o('USB', 'USB-B', 'usb')] },
  { id: 'fasttrackpro', name: 'M-Audio Fast Track Pro', category: 'USB audio interface', what: '2-channel USB audio and MIDI interface.', conf: 'likely', owned: 'haulforge', ports: [i('Input 1 / 2 (combo)', 'combo XLR / 1/4"', 'mic', true), o('Outputs 1 / 2', '1/4" TRS', 'line', true), o('USB', 'USB-B', 'usb')] },
  { id: 'kontrol1', name: 'NI Audio Kontrol 1', category: 'USB audio interface', what: 'Older USB interface and controller.', conf: 'likely', gaps: 'Older unit. Check driver support first.', owned: 'haulforge', ports: [i('Mic input', 'XLR', 'mic', true), i('Line / instrument input', '1/4" TS', 'inst', false), o('Outputs', '1/4" TRS', 'line', true), o('USB', 'USB-B', 'usb')] },
  { id: 'zoomr8', name: 'Zoom R8', category: 'Recorder', what: 'Standalone 8-track recorder that also works as an interface and controller. Records to SD card.', conf: 'likely', owned: 'haulforge', phantom: 'Phantom power switch for the inputs.', power: 'AC adapter or 4 AA batteries.', ports: [i('INPUT 1 (combo, Hi-Z)', 'combo XLR / 1/4"', 'mic', true, 'Hi-Z switch for guitar.'), i('INPUT 2 (combo)', 'combo XLR / 1/4"', 'mic', true), o('OUTPUT L / R', '1/4" TRS', 'line', true), o('PHONES', '1/4" TRS stereo', 'phones'), o('USB', 'Mini-USB', 'usb')] },
  { id: 'lsr305', name: 'JBL LSR305 monitors (pair)', category: 'Studio monitors', what: 'Powered 5-inch studio monitors.', conf: 'likely', owned: 'haulforge', power: 'Mains power, one cable per speaker.', ports: [i('XLR input', 'XLR', 'line', true), i('1/4" input', '1/4" TRS', 'line', true)] },
  { id: 'kxd12', name: 'Behringer Ultratone KXD12', category: 'PA / keyboard amp', what: '600 W keyboard amp and PA with a built-in 4-channel mixer.', conf: 'likely', owned: 'haulforge', ports: [i('CH 1 mic input', 'XLR', 'mic', true), i('CH 1-4 line inputs', '1/4" TS', 'line', false), o('Line out', '1/4" / XLR', 'line')] },
  { id: 'proreck', name: 'PRORECK powered speaker (12 inch)', category: 'PA speaker', what: 'Powered PA speaker.', conf: 'unknown', gaps: 'Exact model not identified. I am assuming a combo XLR / 1/4" input like most powered speakers.', owned: 'haulforge', ports: [i('Input', 'combo XLR / 1/4"', 'line', true)] },
  { id: 'passport', name: 'Fender Passport PA + 2 speakers', category: 'PA system', what: 'Portable PA: powered mixer with two passive speakers.', conf: 'unknown', gaps: 'Which Passport model is it (150, 250, 300, 500)? The inputs differ.', owned: 'haulforge', ports: [i('Mic / line channels', 'XLR + 1/4"', 'mic', true), o('Speaker outs', '1/4" speaker', 'speaker')] },
  { id: 'gigstar', name: 'VocoPro GigStar', category: 'Karaoke system', what: 'All-in-one 100 W karaoke system with two mics.', conf: 'unknown', gaps: 'Ports not looked up yet.', owned: 'haulforge', ports: [] },
  { id: 'harmonysinger', name: 'TC-Helicon Harmony Singer', category: 'Vocal pedal', what: 'Adds vocal harmonies that follow your guitar chords, plus reverb and tone.', conf: 'likely', owned: 'haulforge', power: '9 V adapter.', ports: [i('MIC IN', 'XLR', 'mic', true), o('OUT', 'XLR', 'mic', true, 'Mic-level output.'), i('GUITAR IN', '1/4" TS', 'inst', false), o('GUITAR THRU', '1/4" TS', 'inst', false)] },
  { id: 'vtcorrect', name: 'TC-Helicon VoiceTone Correct', category: 'Vocal pedal', what: 'Pitch correction, compression, de-essing and tone for vocals.', conf: 'likely', owned: 'haulforge', power: '12 V adapter.', ports: [i('MIC IN', 'XLR', 'mic', true), o('OUT', 'XLR', 'mic', true, 'Mic-level output.')] },
  { id: 'ch1', name: 'BOSS CH-1 Super Chorus', category: 'Guitar pedal', what: 'Chorus pedal.', conf: 'likely', owned: 'haulforge', ports: [i('INPUT', '1/4" TS', 'inst', false), o('OUTPUT A (MONO) / B', '1/4" TS', 'inst', false)] },
  { id: 'julianna', name: 'Walrus Audio Julianna', category: 'Guitar pedal', what: 'Stereo chorus / vibrato pedal.', conf: 'likely', owned: 'haulforge', ports: [i('Input', '1/4" TS', 'inst', false), o('Output L / R', '1/4" TS', 'inst', false)] },
  { id: 'amps', name: 'Guitar amps: Crate GX-30M, Fender G-DEC, Squier Champ 15GR', category: 'Guitar amp', what: 'Three practice amps.', conf: 'likely', owned: 'haulforge', ports: [i('Guitar input', '1/4" TS', 'inst', false)] },
  { id: 'p115', name: 'Yamaha P-115 digital piano', category: 'Keyboard', what: '88-key weighted digital piano with built-in speakers.', conf: 'likely', owned: 'haulforge', ports: [o('AUX OUT L/L+R, R', '1/4" TS', 'line', false), o('PHONES (x2)', '1/4" TRS stereo', 'phones'), o('USB TO HOST', 'USB-B', 'usb')] },
  { id: 'taylor210e', name: 'Taylor 210e (acoustic-electric)', category: 'Guitar', what: 'Dreadnought with Expression System pickup.', conf: 'likely', owned: 'haulforge', power: '9 V battery for the pickup.', ports: [o('Output jack', '1/4" TS', 'inst', false)] },
  { id: 'electrics', name: 'Electric guitars and bass (BC Rich x4, Epiphone x3, Ibanez AS73, Yamaha RGX320FZ, Squier Strats)', category: 'Guitar', what: 'Your electric guitars and the Warlock bass.', conf: 'likely', owned: 'haulforge', ports: [o('Output jack', '1/4" TS', 'inst', false)] },
  { id: 'controllers', name: 'MIDI gear: Arturia MiniLab mkII, M-Audio KeyRig 49, NI Maschine MK1, Yamaha RY10', category: 'MIDI / drum machine', what: 'USB MIDI controllers and a vintage drum machine.', conf: 'likely', owned: 'haulforge', ports: [o('USB (controllers)', 'USB', 'usb'), o('RY10 output', '1/4" TS', 'line', false)] },
  { id: 'hifi', name: 'Hi-fi speakers: JBL L100 Century, DCM CX-17, Infinity IL50', category: 'Passive speakers', what: 'Home hi-fi speakers. They need a power amp or receiver.', conf: 'likely', gaps: 'There is no power amp or receiver in your list, so these cannot be driven by anything else you own.', owned: 'haulforge', ports: [i('Speaker terminals', 'speaker wire', 'speaker')] },

  // ───────────── helpers for diagrams (not gear) ─────────────
  { id: 'phone', name: 'Phone (Smule)', category: 'Device', what: '', conf: 'verified', hidden: true, ports: [i('USB-C / Lightning', 'USB', 'usb')] },
  { id: 'computer', name: 'Computer', category: 'Device', what: '', conf: 'verified', hidden: true, ports: [i('USB', 'USB', 'usb')] },
  { id: 'headphones', name: 'Headphones', category: 'Device', what: '', conf: 'verified', hidden: true, ports: [i('Plug', '1/4" or 1/8" stereo', 'phones')] },
];

// Gear the user added with Add Gear (kept in the browser for now).
let EXTRA: Device[] = [];
export const setCustom = (list: Device[]) => { EXTRA = list; };
export const allDevices = () => [...DEVICES, ...EXTRA];
export const byId = (id: string) => allDevices().find((d) => d.id === id)!;
export const port = (id: string, label: string) => byId(id).ports.find((p) => p.label === label)!;

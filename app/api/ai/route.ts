// GearTech AI route (Google Gemini).
//   mode "lookup": find a device's manual with Google Search and return its jacks and controls.
//   mode "chain":  explain a chain in plain language, using only the device data sent in.
// Needs GEMINI_API_KEY in the Vercel project. Optional: GEMINI_MODEL, GEARTECH_PASSCODE.
export const maxDuration = 60;

const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const LEVELS = ['mic', 'line', 'inst', 'phones', 'speaker', 'usb', 'digital', 'midi'];

async function gemini(prompt: string, search: boolean) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { error: 'No GEMINI_API_KEY is set in the Vercel project, so I cannot look anything up yet.', status: 503 };
  const body: any = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1 } };
  if (search) body.tools = [{ google_search: {} }];
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(body),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) return { error: `The AI service returned an error (${res.status}): ${data?.error?.message || 'no details'}`, status: 502 };
  const cand = data?.candidates?.[0];
  const text = (cand?.content?.parts || []).map((p: any) => p.text || '').join('');
  const sources = (cand?.groundingMetadata?.groundingChunks || [])
    .map((c: any) => c.web)
    .filter((w: any) => w?.uri)
    .map((w: any) => ({ title: String(w.title || w.uri), url: String(w.uri) }))
    .slice(0, 6);
  return { text, sources };
}

const str = (v: any, max = 300) => (typeof v === 'string' ? v.slice(0, max) : '');

export function cleanDevice(raw: any, query: string, sources: { title: string; url: string }[]) {
  const name = str(raw?.name, 120) || query;
  const ports = (Array.isArray(raw?.ports) ? raw.ports : [])
    .filter((p: any) => p && str(p.label) && (p.dir === 'in' || p.dir === 'out'))
    .slice(0, 40)
    .map((p: any) => ({
      label: str(p.label, 60), dir: p.dir, conn: str(p.conn, 40) || 'not stated',
      level: LEVELS.includes(p.level) ? p.level : 'line',
      bal: typeof p.bal === 'boolean' ? p.bal : undefined, note: str(p.note, 200) || undefined,
    }));
  const controls = (Array.isArray(raw?.controls) ? raw.controls : [])
    .filter((c: any) => c && str(c.label))
    .slice(0, 40)
    .map((c: any) => ({ label: str(c.label, 60), does: str(c.does, 220) }));
  const src = raw?.source?.url ? { title: str(raw.source.title, 140) || 'Manual', url: str(raw.source.url, 500) } : sources[0];
  return {
    id: 'c_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50),
    name, category: str(raw?.category, 40) || 'Gear', what: str(raw?.what, 300),
    conf: 'ai', custom: true, ports, controls: controls.length ? controls : undefined,
    phantom: str(raw?.phantom, 200) || undefined, power: str(raw?.power, 200) || undefined,
    needsPhantom: raw?.needsPhantom === true || undefined,
    gaps: str(raw?.gaps, 400) || undefined, source: src, sources,
  };
}

function lookupPrompt(q: string) {
  return `You are an audio equipment technician. Use Google Search to find the official user manual or the manufacturer's specification page for this device: "${q}".

Report ONLY what the manual or manufacturer page states. Never fill a gap from memory. If you cannot find a manual or official spec page for this exact model, or the name is too vague to pick one model, answer {"found": false, "reason": "..."}.

Reply with ONE JSON object and nothing else, in this shape:
{
  "found": true,
  "name": "Brand and exact model",
  "category": "short type, e.g. Mixer, Compressor, USB audio interface, Microphone, Vocal pedal, PA speaker",
  "what": "one sentence on what it does",
  "ports": [{"label": "label printed on the unit", "dir": "in" or "out", "conn": "XLR | 1/4\\" TRS | 1/4\\" TS | combo XLR / 1/4\\" | RCA | USB-C | 1/8\\" stereo | 5-pin MIDI | ...", "level": one of ${JSON.stringify(LEVELS)}, "bal": true or false, "note": "optional short note"}],
  "controls": [{"label": "printed label", "does": "one line"}],
  "phantom": "how phantom power is provided or switched, or empty",
  "needsPhantom": true only if this device is a mic or DI that REQUIRES phantom power,
  "power": "power requirement",
  "gaps": "anything important the manual did not state or you could not read",
  "source": {"title": "document title and section or page", "url": "the page you read"}
}`;
}

function chainPrompt(goal: string, devices: any[], links: any[]) {
  return `You are Charlie, a friendly audio gear technician. Explain how this signal chain works together, in plain language, in under 170 words. Use ONLY the device data below. If the data does not say something, say you do not know rather than guessing. Cover: what each device adds in this order, whether the order is sensible, what to set first, and the one thing most likely to go wrong. No markdown.

Goal: ${goal || 'not given'}

Devices in order (JSON): ${JSON.stringify(devices).slice(0, 14000)}

Connections and rule checks (JSON): ${JSON.stringify(links).slice(0, 5000)}`;
}

export async function POST(req: Request) {
  const pass = process.env.GEARTECH_PASSCODE;
  if (pass && req.headers.get('x-passcode') !== pass) return Response.json({ error: 'passcode' }, { status: 401 });
  const body: any = await req.json().catch(() => ({}));

  if (body.mode === 'lookup') {
    const q = str(body.query, 80).trim();
    if (q.length < 3) return Response.json({ error: 'Type a brand and model first.' }, { status: 400 });
    const r: any = await gemini(lookupPrompt(q), true);
    if (r.error) return Response.json({ error: r.error }, { status: r.status });
    const a = r.text.indexOf('{'), b = r.text.lastIndexOf('}');
    let raw: any = null;
    try { raw = JSON.parse(r.text.slice(a, b + 1)); } catch {}
    if (!raw) return Response.json({ found: false, reason: 'I could not read the answer that came back. Try again, or add the exact model number.' });
    if (!raw.found) return Response.json({ found: false, reason: str(raw.reason, 300) || 'I could not find a manual for that.' });
    const device = cleanDevice(raw, q, r.sources);
    if (!device.ports.length) return Response.json({ found: false, reason: 'I found a page but could not read any jacks from it, so I am not adding it.' });
    return Response.json({ found: true, device });
  }

  if (body.mode === 'chain') {
    const r: any = await gemini(chainPrompt(str(body.goal, 200), body.devices || [], body.links || []), false);
    if (r.error) return Response.json({ error: r.error }, { status: r.status });
    return Response.json({ text: str(r.text, 1600) });
  }
  return Response.json({ error: 'Unknown request.' }, { status: 400 });
}

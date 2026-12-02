'use client';
import { useEffect, useRef, useState } from 'react';

export type CharlieState = 'idle' | 'talking' | 'thinking' | 'pointing' | 'success' | 'listening' | 'concerned';

// Art lives in /public/charlie/. Until those files are uploaded to the repo,
// each pose falls back to the hosted copy below.
const CDN = 'https://d8j0ntlcm91z4.cloudfront.net/user_3Be5LNK5OGdUSR1xubeiI7Fn3YW/';
const FALLBACK: Record<string, string> = {
  idle: 'hf_20261122_160635_6d17447d-6857-49f9-921e-ddf07e1a5d12.png',
  'talk-open': 'hf_20261122_160643_fcd85f5f-a242-4aad-ab27-a85eb3c26f39.png',
  'talk-closed': 'hf_20261122_160708_7a7f4713-d2fc-42ec-aa8c-3d81607d92fe.png',
  thinking: 'hf_20261122_160714_d8e59544-5ad1-42bc-bfc4-b7d51f3465dd.png',
  pointing: 'hf_20261122_160743_44cd7e50-fe9a-45d6-bf71-0ef516c7c060.png',
  success: 'hf_20261122_160748_78a53369-4a0f-40a9-88bf-b5fa22c83d91.png',
  listening: 'hf_20261122_160758_410f2ba5-38f9-4cfa-8e0e-140139442be5.png',
  concerned: 'hf_20261122_160803_16e43ed4-4b3a-45c7-b970-91c8c781ae91.png',
};

function Pose({ name }: { name: string }) {
  const [src, setSrc] = useState(`/charlie/${name}.png`);
  useEffect(() => setSrc(`/charlie/${name}.png`), [name]);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="Charlie the Fox" className="charlie-img" onError={() => { if (!src.startsWith('http')) setSrc(CDN + FALLBACK[name]); }} />
  );
}

export default function Charlie({ state, line }: { state: CharlieState; line: string }) {
  const [shown, setShown] = useState('');
  const [mouth, setMouth] = useState(false);
  const [open, setOpen] = useState(true);
  const [voice, setVoice] = useState(false);
  const timer = useRef<any>(null);

  // Type the line out and flap the mouth while "speaking".
  useEffect(() => {
    clearInterval(timer.current);
    setShown('');
    let n = 0;
    timer.current = setInterval(() => {
      n += 2;
      setShown(line.slice(0, n));
      setMouth((m) => !m);
      if (n >= line.length) clearInterval(timer.current);
    }, 28);
    return () => clearInterval(timer.current);
  }, [line]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (voice && line) window.speechSynthesis.speak(new SpeechSynthesisUtterance(line));
  }, [line, voice]);

  const speaking = shown.length < line.length;
  let pose: string = state;
  if (state === 'talking' || (speaking && state === 'idle')) pose = mouth ? 'talk-open' : 'talk-closed';
  if (state === 'talking' && !speaking) pose = 'talk-closed';

  return (
    <div className={'charlie' + (open ? '' : ' min')}>
      {open && (
        <div className="bubble" aria-live="polite">
          <div className="bubble-name">Charlie</div>
          <p>{shown}</p>
          <div className="bubble-actions">
            <button onClick={() => setVoice((v) => !v)}>{voice ? 'Voice on' : 'Voice off'}</button>
            <button onClick={() => setOpen(false)}>Hide</button>
          </div>
        </div>
      )}
      <button className="charlie-btn" onClick={() => setOpen(true)} aria-label="Show Charlie">
        <Pose name={pose} />
      </button>
    </div>
  );
}

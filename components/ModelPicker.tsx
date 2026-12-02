'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Model } from '@/lib/models';

function ctx(n: number): string {
  if (!n) return '';
  return n >= 1_000_000 ? `${Math.round(n / 1_048_576)}M` : `${Math.round(n / 1024)}K`;
}

function Row({ m, selected, onPick }: { m: Model; selected: boolean; onPick: () => void }) {
  return (
    <button type="button" role="option" aria-selected={selected} className={`opt${selected ? ' on' : ''}`} onClick={onPick}>
      <span className="opt-main">
        <span className="opt-label">{m.label}</span>
        <span className="opt-id">{m.id}</span>
      </span>
      <span className="opt-tags">
        {m.tiers.includes('tee') && <span className="tag">TEE</span>}
        {ctx(m.context) && <span className="tag">{ctx(m.context)}</span>}
      </span>
    </button>
  );
}

export default function ModelPicker({
  models,
  value,
  onChange,
  disabled,
}: {
  models: Model[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const current = models.find((m) => m.id === value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? models.filter((m) => m.label.toLowerCase().includes(s) || m.id.toLowerCase().includes(s)) : models;
  }, [models, q]);
  const unc = shown.filter((m) => m.uncensored);
  const std = shown.filter((m) => !m.uncensored);
  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
    setQ('');
  };

  return (
    <div className="picker" ref={box}>
      <button
        type="button"
        className="picker-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled || models.length === 0}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="picker-name">{current ? current.label : 'Pick a model'}</span>
        {current?.uncensored && <span className="tag">Uncensored</span>}
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      </button>
      {open && (
        <div className="picker-pop" role="listbox" aria-label="Models">
          <input autoFocus className="picker-search" placeholder="Search models" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="picker-list">
            {unc.length > 0 && (
              <>
                <div className="group">Uncensored</div>
                {unc.map((m) => (
                  <Row key={m.id} m={m} selected={m.id === value} onPick={() => pick(m.id)} />
                ))}
              </>
            )}
            {std.length > 0 && (
              <>
                <div className="group">Standard</div>
                {std.map((m) => (
                  <Row key={m.id} m={m} selected={m.id === value} onPick={() => pick(m.id)} />
                ))}
              </>
            )}
            {shown.length === 0 && <div className="empty-row">No models match.</div>}
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Model } from '@/lib/models';
import Markdown from './Markdown';
import ModelPicker from './ModelPicker';
import Mark from './Mark';

type Message = { role: 'user' | 'assistant'; content: string; reasoning?: string; error?: string };
type Conversation = { id: string; title: string; model: string; messages: Message[]; updated: number };

// Chats are kept in this browser's localStorage and nowhere else.
const STORE = 'morse-chat:v1';
const KEY_LINK = 'https://trymorse.ai/inference?src=gh-morse-chat-template';

function load(): Conversation[] {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function save(chats: Conversation[]) {
  try {
    localStorage.setItem(STORE, JSON.stringify(chats));
  } catch {
    // Storage full or blocked: the chat still works, it just won't be kept.
  }
}

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now() + Math.random());
}

function titleOf(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > 48 ? `${t.slice(0, 47)}…` : t || 'New chat';
}

function Thinking({ text, live }: { text: string; live: boolean }) {
  return (
    <details className="thinking" open={live || undefined}>
      <summary>{live ? 'Thinking' : 'Thought'}</summary>
      <div className="thinking-body">{text}</div>
    </details>
  );
}

export default function Chat({
  models,
  defaultModel,
  hasKey,
  modelsError,
}: {
  models: Model[];
  defaultModel: string;
  hasKey: boolean;
  modelsError: string;
}) {
  const [chats, setChats] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [model, setModel] = useState(defaultModel);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [sideOpen, setSideOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const active = chats.find((c) => c.id === activeId) || null;
  const known = useCallback((id: string) => models.some((m) => m.id === id), [models]);

  useEffect(() => {
    setChats(load());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) save(chats);
  }, [chats, loaded]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [active?.messages]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
  }, [input]);

  const openChat = (c: Conversation) => {
    if (busy) return;
    setActiveId(c.id);
    setSideOpen(false);
    if (known(c.model)) setModel(c.model);
  };

  const newChat = () => {
    if (busy) return;
    setActiveId(null);
    setInput('');
    setSideOpen(false);
    inputRef.current?.focus();
  };

  const removeChat = (id: string) => {
    if (busy) return;
    setChats((cs) => cs.filter((c) => c.id !== id));
    if (id === activeId) setActiveId(null);
  };

  const clearAll = () => {
    if (busy || !confirm('Delete every chat stored in this browser?')) return;
    setChats([]);
    setActiveId(null);
  };

  const patchLast = (id: string, fn: (m: Message) => Message) =>
    setChats((cs) =>
      cs.map((c) => (c.id === id ? { ...c, messages: [...c.messages.slice(0, -1), fn(c.messages[c.messages.length - 1])] } : c)),
    );

  const send = async () => {
    const text = input.trim();
    if (!text || busy || !model) return;
    setInput('');

    const id = active?.id || newId();
    const history: Message[] = [...(active?.messages || []), { role: 'user', content: text }];
    const convo: Conversation = {
      id,
      title: active?.title || titleOf(text),
      model,
      messages: [...history, { role: 'assistant', content: '' }],
      updated: Date.now(),
    };
    setChats((cs) => [convo, ...cs.filter((c) => c.id !== id)]);
    setActiveId(id);
    setBusy(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: history.filter((m) => m.role === 'user' || m.content).map(({ role, content }) => ({ role, content })),
        }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({}));
        patchLast(id, (m) => ({ ...m, error: err.error || `The server answered ${res.status}.` }));
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() || '';
        let text = '';
        let thought = '';
        let error = '';
        for (const line of lines) {
          if (!line) continue;
          const ev = JSON.parse(line) as { t: string; v: string };
          if (ev.t === 'text') text += ev.v;
          else if (ev.t === 'reasoning') thought += ev.v;
          else if (ev.t === 'error') error = ev.v;
        }
        if (text || thought || error) {
          patchLast(id, (m) => ({
            ...m,
            content: m.content + text,
            reasoning: thought ? (m.reasoning || '') + thought : m.reasoning,
            error: error || m.error,
          }));
        }
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') patchLast(id, (m) => ({ ...m, error: 'Could not reach the server. Try again.' }));
    } finally {
      abortRef.current = null;
      setBusy(false);
      setChats((cs) => cs.map((c) => (c.id === id ? { ...c, updated: Date.now() } : c)));
    }
  };

  const stop = () => abortRef.current?.abort();
  const current = models.find((m) => m.id === model);
  const notice = !hasKey
    ? 'MORSE_API_KEY is not set on the server yet.'
    : modelsError || (models.length === 0 ? 'No models are listed right now.' : '');

  return (
    <div className="shell">
      <aside className={`side${sideOpen ? ' open' : ''}`}>
        <div className="brand">
          <Mark size={23} />
          <span>Morse</span>
        </div>
        <button type="button" className="new" onClick={newChat} disabled={busy}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          New chat
        </button>
        <nav className="history" aria-label="Chats">
          {[...chats]
            .sort((a, b) => b.updated - a.updated)
            .map((c) => (
              <div key={c.id} className={`item${c.id === activeId ? ' on' : ''}`}>
                <button type="button" className="item-title" onClick={() => openChat(c)} title={c.title}>
                  {c.title}
                </button>
                <button type="button" className="item-x" aria-label="Delete chat" onClick={() => removeChat(c.id)}>
                  ×
                </button>
              </div>
            ))}
        </nav>
        <div className="side-foot">
          <p>Chats are stored only in this browser.</p>
          {chats.length > 0 && (
            <button type="button" className="link" onClick={clearAll}>
              Delete all chats
            </button>
          )}
        </div>
      </aside>

      <main className="main">
        <header className="top">
          <button type="button" className="menu" aria-label="Chats" onClick={() => setSideOpen((o) => !o)}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.4" />
            </svg>
          </button>
          <ModelPicker models={models} value={model} onChange={setModel} disabled={busy} />
          <a className="key-link" href={KEY_LINK} target="_blank" rel="noopener noreferrer">
            Get an API key
          </a>
        </header>

        {notice && (
          <div className="notice">
            {notice}{' '}
            {!hasKey && (
              <>
                Get a key at{' '}
                <a href={KEY_LINK} target="_blank" rel="noopener noreferrer">
                  trymorse.ai/inference
                </a>
                , add it as an environment variable, then redeploy.
              </>
            )}
          </div>
        )}

        <section className="thread" aria-live="polite">
          {!active || active.messages.length === 0 ? (
            <div className="hero">
              <h1>Private, and unrestricted.</h1>
              <p>Uncensored models on your own Morse key. Your key stays on your server, and your chats stay in this browser.</p>
            </div>
          ) : (
            <div className="msgs">
              {active.messages.map((m, i) => {
                const last = i === active.messages.length - 1;
                if (m.role === 'user') {
                  return (
                    <div key={i} className="msg user">
                      <div className="bubble">{m.content}</div>
                    </div>
                  );
                }
                const live = busy && last;
                return (
                  <div key={i} className="msg bot">
                    {m.reasoning && <Thinking text={m.reasoning} live={live && !m.content} />}
                    {m.content ? <Markdown text={m.content} /> : live && !m.reasoning ? <div className="pulse" aria-label="Waiting" /> : null}
                    {m.error && <div className="err">{m.error}</div>}
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>
          )}
        </section>

        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <div className="box">
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              placeholder={current ? `Message ${current.label}` : 'Message'}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
              disabled={!hasKey || !model}
              autoFocus
            />
            {busy ? (
              <button type="button" className="send" aria-label="Stop" onClick={stop}>
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                  <rect x="2" y="2" width="8" height="8" rx="1.5" fill="currentColor" />
                </svg>
              </button>
            ) : (
              <button type="submit" className="send" aria-label="Send" disabled={!input.trim() || !hasKey || !model}>
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path d="M7 12V2M2.5 6.5 7 2l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              </button>
            )}
          </div>
          <p className="hint">Enter to send, Shift+Enter for a new line.</p>
        </form>
      </main>
    </div>
  );
}

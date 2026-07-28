import { useRef, useState } from 'react';
import type { Domain, GdpChatMessage } from '@landscape/shared';
import { useGdpChat, useGdpStatus } from '../../api/useGdp';

const SUGGESTED_PROMPTS = [
  'Add an upswing factor for this issue area with 3 indicators',
  'Set GDP per capita 2047 by researching it',
  'Finalize indicators for the first factor here',
];

export function GdpChatPanel({ domain }: { domain: Domain }) {
  const { data: status } = useGdpStatus();
  const chat = useGdpChat();
  const [messages, setMessages] = useState<(GdpChatMessage & { changed?: boolean })[]>([]);
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || chat.isPending) return;
    const nextMessages: GdpChatMessage[] = [...messages.map(({ role, content }) => ({ role, content })), { role: 'user', content: trimmed }];
    setMessages(nextMessages);
    setInput('');
    // Full history resent every call — stateless completion pattern (no
    // server-side conversation memory), per the brief's section 7.
    chat.mutate(
      { domain, messages: nextMessages },
      {
        onSuccess: ({ reply, changed }) => {
          setMessages((prev) => [...prev, { role: 'assistant', content: reply, changed }]);
          requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }));
        },
      }
    );
  }

  const notConfigured = status && !status.configured;

  return (
    <div className="rounded-lg border border-slate-border bg-white p-4">
      <h2 className="mb-1 font-serif text-lg font-semibold text-navy">GDP analysis · chat</h2>
      <p className="mb-3 text-xs text-slate-muted">
        Describe what you're trying to achieve in <strong>{domain}</strong> — the assistant can directly create/edit
        upswing factors and indicators, set macro GDP figures, and trigger benchmark research, not just talk about it.
      </p>

      {notConfigured && (
        <div className="mb-3 rounded-md border border-accent-orange/40 bg-accent-orange/5 p-3 text-xs text-slate-text">
          <strong className="text-accent-orange">OpenAI key not configured.</strong> This chat panel is fully wired up
          (backend proxy, conversation history, prompt assembly from your platform data) but has no live key to call —
          set a real, rotated <code>OPENAI_API_KEY</code> in <code>.env</code> to enable responses.
        </div>
      )}

      <div ref={scrollRef} className="mb-3 max-h-72 space-y-2 overflow-y-auto rounded-md bg-[#F7FAFB] p-3">
        {messages.length === 0 && <p className="text-xs text-slate-faint">No messages yet — try a suggested prompt below.</p>}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[80%] rounded-lg border px-3 py-2 text-xs ${
                m.role === 'user' ? 'border-navy bg-navy text-white' : 'border-slate-border bg-white text-slate-text'
              }`}
            >
              {m.changed && (
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-teal-dark">✓ updated this page</p>
              )}
              {m.content}
            </div>
          </div>
        ))}
        {chat.isPending && <p className="text-xs text-slate-faint">Thinking…</p>}
        {chat.isError && !notConfigured && (
          <p className="text-xs text-bad">{(chat.error as Error).message}</p>
        )}
      </div>

      <div className="mb-2 flex flex-wrap gap-1.5">
        {SUGGESTED_PROMPTS.map((p) => (
          <button
            key={p}
            onClick={() => send(p)}
            disabled={chat.isPending}
            className="rounded-md border border-slate-border px-2 py-1 text-[11px] text-slate-muted hover:border-teal-dark hover:text-teal-dark disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send(input)}
          placeholder="Describe what you're trying to achieve or evaluate…"
          className="flex-1 rounded-md border border-slate-border px-2.5 py-1.5 text-xs text-slate-text"
        />
        <button
          onClick={() => send(input)}
          disabled={chat.isPending}
          className="rounded-md bg-navy px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
        >
          Send
        </button>
      </div>
    </div>
  );
}

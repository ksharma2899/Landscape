import { useRef, useState } from 'react';
import type { GdpChatMessage, Indicator } from '@landscape/shared';
import { useInsightsChat, useInsightsStatus } from '../../api/useInsights';
import { useSelection } from '../../context/SelectionContext';
import { InsightCards } from './InsightCards';

export function InsightsChatPanel({
  mapIndicator,
  mapValues,
  stateNameByCode,
}: {
  mapIndicator?: Indicator;
  mapValues: { stateLgdCode: string; stateName: string; value: number }[];
  stateNameByCode: Map<string, string>;
}) {
  const { domainFilter, selectedIndicatorIds, selectedStates, selectedPeriods } = useSelection();
  const { data: status } = useInsightsStatus();
  const chat = useInsightsChat();
  const [messages, setMessages] = useState<GdpChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [open, setOpen] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || chat.isPending) return;
    const nextMessages: GdpChatMessage[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextMessages);
    setInput('');
    // Every call resends the full history plus the current filter snapshot —
    // stateless on the backend, so the reply can never reference selections
    // that have since changed (matches the GdpChatPanel pattern).
    chat.mutate(
      {
        domain: domainFilter,
        indicatorIds: selectedIndicatorIds,
        stateLgdCodes: selectedStates,
        periods: selectedPeriods,
        messages: nextMessages,
      },
      {
        onSuccess: (reply) => {
          setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
          requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }));
        },
      }
    );
  }

  const notConfigured = status && !status.configured;

  const scopeLabel = selectedStates.length ? selectedStates.map((c) => stateNameByCode.get(c) ?? c).join(', ') : 'All India';
  const periodLabel = selectedPeriods.length ? selectedPeriods.join('–') : 'all available periods';

  const suggestedPrompts = [
    selectedStates.length ? `What stands out in ${stateNameByCode.get(selectedStates[0]) ?? selectedStates[0]}?` : 'Which states should we prioritise?',
    'What changed since the earliest period?',
    'How reliable is this data?',
  ];

  return (
    <div className="rounded-lg border border-slate-border bg-white p-4">
      <div className="mb-1 flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-teal text-xs font-bold text-white">Ai</span>
        <div className="flex-1">
          <h2 className="font-serif text-base font-semibold text-navy">Insight assistant</h2>
          <p className="text-[10px] text-slate-faint">Claude-powered in full build · scripted demo</p>
        </div>
        <button
          onClick={() => setOpen((o) => !o)}
          className="text-[11px] font-semibold uppercase tracking-wide text-teal-dark hover:underline"
        >
          {open ? 'Collapse' : 'Expand'}
        </button>
      </div>
      {open && (
        <>
          <p className="mb-3 text-xs text-slate-muted">
            Context: <strong>{scopeLabel}</strong> · {selectedIndicatorIds.length} indicator{selectedIndicatorIds.length === 1 ? '' : 's'} · {periodLabel}
          </p>

          <div className="mb-3">
            <InsightCards mapIndicator={mapIndicator} mapValues={mapValues} selectedStates={selectedStates} stateNameByCode={stateNameByCode} />
          </div>

          {notConfigured && (
            <div className="mb-3 rounded-md border border-accent-orange/40 bg-accent-orange/5 p-3 text-xs text-slate-text">
              <strong className="text-accent-orange">OpenAI key not configured.</strong> This chat panel is fully wired up
              (backend proxy, conversation history, prompt assembly from your on-screen selection) but has no live key to
              call — set a real, rotated <code>OPENAI_API_KEY</code> in <code>.env</code> to enable responses.
            </div>
          )}

          <div ref={scrollRef} className="mb-3 max-h-72 space-y-2 overflow-y-auto rounded-md bg-[#F7FAFB] p-3">
            {messages.length === 0 && <p className="text-xs text-slate-faint">No messages yet — try a suggested prompt below.</p>}
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-lg border px-3 py-2 text-xs ${
                    m.role === 'user' ? 'border-navy bg-navy text-white' : 'border-slate-border bg-white text-slate-text'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {chat.isPending && <p className="text-xs text-slate-faint">Thinking…</p>}
            {chat.isError && !notConfigured && <p className="text-xs text-bad">{(chat.error as Error).message}</p>}
          </div>

          <div className="mb-2 flex flex-wrap gap-1.5">
            {suggestedPrompts.map((p) => (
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
              placeholder="Ask about what's on screen…"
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
        </>
      )}
    </div>
  );
}

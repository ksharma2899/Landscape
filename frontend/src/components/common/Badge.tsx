import type { ReactNode } from 'react';

type Tone = 'navy' | 'teal' | 'orange' | 'muted' | 'good' | 'bad';

const TONE_CLASSES: Record<Tone, string> = {
  navy: 'bg-navy/10 text-navy',
  teal: 'bg-teal/10 text-teal-dark',
  orange: 'bg-accent-orange/10 text-accent-orange',
  muted: 'bg-slate-border/60 text-slate-muted',
  good: 'bg-good/10 text-good',
  bad: 'bg-bad/10 text-bad',
};

export function Badge({ tone = 'muted', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${TONE_CLASSES[tone]}`}>
      {children}
    </span>
  );
}

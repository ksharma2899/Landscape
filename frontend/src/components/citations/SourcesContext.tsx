import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { SourceEntry, SourceRegistry } from '@landscape/shared';
import { useSources } from '../../api/useSources';

interface SourcesContextValue {
  registry: SourceRegistry;
  isLoading: boolean;
  getSource: (sourceKey: string) => SourceEntry | undefined;
}

const SourcesContext = createContext<SourcesContextValue | null>(null);

export function SourcesProvider({ children }: { children: ReactNode }) {
  const { data, isLoading } = useSources();

  const value = useMemo<SourcesContextValue>(() => {
    const registry = data ?? {};
    return {
      registry,
      isLoading,
      getSource: (sourceKey: string) => registry[sourceKey],
    };
  }, [data, isLoading]);

  return <SourcesContext.Provider value={value}>{children}</SourcesContext.Provider>;
}

export function useSourcesContext(): SourcesContextValue {
  const ctx = useContext(SourcesContext);
  if (!ctx) throw new Error('useSourcesContext must be used within a SourcesProvider');
  return ctx;
}

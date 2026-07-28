export interface SourceEntry {
  name: string;
  publisher: string;
  year: string;
  type: 'survey' | 'assessment' | 'census' | 'administrative' | 'aggregator';
  url: string;
}

export type SourceRegistry = Record<string, SourceEntry>;

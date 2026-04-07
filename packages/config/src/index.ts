export interface ConfigSource<TValue = unknown> {
  name: string;
  load(): Promise<TValue> | TValue;
}

export interface ConfigSnapshot {
  workspaceRoot: string;
  env: Record<string, string | undefined>;
  profile?: string;
}

export interface ModelCatalogEntry {
  id: string;
  provider: string;
  contextWindow?: number;
  tags?: string[];
}
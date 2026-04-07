export type PluginKind = 'memory' | 'tool' | 'channel' | 'provider' | 'skill';

export interface PluginDescriptor {
  id: string;
  version: string;
  kind: PluginKind | PluginKind[];
  description?: string;
}

export interface PluginModule {
  activate(): Promise<void> | void;
  deactivate?(): Promise<void> | void;
}
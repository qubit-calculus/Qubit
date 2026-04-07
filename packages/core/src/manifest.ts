// Ported from openclaw/src/plugins/manifest.ts
// Rewritten for higher quality by stripping legacy backward-compat fields

export const PLUGIN_MANIFEST_FILENAME = "qubit.plugin.json";

export type PluginKind = "memory" | "context-engine" | "tool" | "channel";

export type PluginManifest = {
  id: string;
  configSchema: Record<string, unknown>;
  enabledByDefault?: boolean;
  kind?: PluginKind | PluginKind[];
  channels?: string[];
  providers?: string[];
  skills?: string[];
  name?: string;
  description?: string;
  version?: string;
  
  // Specific restricted capability boundaries 
  capabilities?: {
    allowShell?: boolean;
    allowFsRead?: boolean;
    allowFsWrite?: boolean;
  };
};

export type PluginManifestLoadResult =
  | { ok: true; manifest: PluginManifest; manifestPath: string }
  | { ok: false; error: string; manifestPath: string };

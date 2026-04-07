import type { qubitConfig } from "../config/config.js";
export declare function getActiveMemorySearchManager(params: {
    cfg: qubitConfig;
    agentId: string;
    purpose?: "default" | "status";
}): Promise<{
    manager: import("./memory-state.js").RegisteredMemorySearchManager | null;
    error?: string;
}>;
export declare function resolveActiveMemoryBackendConfig(params: {
    cfg: qubitConfig;
    agentId: string;
}): import("./memory-state.js").MemoryRuntimeBackendConfig | null;
export declare function closeActiveMemorySearchManagers(cfg?: qubitConfig): Promise<void>;
//# sourceMappingURL=memory-runtime.d.ts.map
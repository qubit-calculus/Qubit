import type { QubitConfig } from "../../config/config.js";
import type { CompiledConfiguredBinding, ConfiguredBindingChannel } from "./binding-types.js";
export type CompiledConfiguredBindingRegistry = {
    rulesByChannel: Map<ConfiguredBindingChannel, CompiledConfiguredBinding[]>;
};
export declare function resolveCompiledBindingRegistry(cfg: QubitConfig): CompiledConfiguredBindingRegistry;
export declare function primeCompiledBindingRegistry(cfg: QubitConfig): CompiledConfiguredBindingRegistry;
export declare function countCompiledBindingRegistry(registry: CompiledConfiguredBindingRegistry): {
    bindingCount: number;
    channelCount: number;
};
//# sourceMappingURL=configured-binding-compiler.d.ts.map
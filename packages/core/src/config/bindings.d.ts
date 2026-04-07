import type { QubitConfig } from "./config.js";
import type { AgentAcpBinding, AgentBinding, AgentRouteBinding } from "./types.agents.js";
export type ConfiguredBindingRule = AgentBinding;
export declare function isRouteBinding(binding: AgentBinding): binding is AgentRouteBinding;
export declare function isAcpBinding(binding: AgentBinding): binding is AgentAcpBinding;
export declare function listConfiguredBindings(cfg: QubitConfig): AgentBinding[];
export declare function listRouteBindings(cfg: QubitConfig): AgentRouteBinding[];
export declare function listAcpBindings(cfg: QubitConfig): AgentAcpBinding[];
//# sourceMappingURL=bindings.d.ts.map
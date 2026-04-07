import { listBootstrapChannelPlugins } from "../channels/plugins/bootstrap-registry.js";
import {} from "./runtime-shared.js";
export function collectChannelConfigAssignments(params) {
    for (const plugin of listBootstrapChannelPlugins()) {
        plugin.secrets?.collectRuntimeConfigAssignments?.(params);
    }
}
//# sourceMappingURL=runtime-config-collectors-channels.js.map
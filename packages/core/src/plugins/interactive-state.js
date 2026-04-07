import { createDedupeCache, resolveGlobalDedupeCache } from "../infra/dedupe.js";
import { resolveGlobalSingleton } from "../shared/global-singleton.js";
const PLUGIN_INTERACTIVE_STATE_KEY = Symbol.for("qubit.pluginInteractiveState");
function getState() {
    return resolveGlobalSingleton(PLUGIN_INTERACTIVE_STATE_KEY, () => ({
        interactiveHandlers: new Map(),
        callbackDedupe: resolveGlobalDedupeCache(Symbol.for("qubit.pluginInteractiveCallbackDedupe"), {
            ttlMs: 5 * 60_000,
            maxSize: 4096,
        }),
    }));
}
export function getPluginInteractiveHandlersState() {
    return getState().interactiveHandlers;
}
export function getPluginInteractiveCallbackDedupeState() {
    return getState().callbackDedupe;
}
export function clearPluginInteractiveHandlersState() {
    getPluginInteractiveHandlersState().clear();
    getPluginInteractiveCallbackDedupeState().clear();
}
//# sourceMappingURL=interactive-state.js.map
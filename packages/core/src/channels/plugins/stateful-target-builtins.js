import { registerStatefulBindingTargetDriver, unregisterStatefulBindingTargetDriver, } from "./stateful-target-drivers.js";
let builtinsRegisteredPromise = null;
export async function ensureStatefulTargetBuiltinsRegistered() {
    if (builtinsRegisteredPromise) {
        await builtinsRegisteredPromise;
        return;
    }
    builtinsRegisteredPromise = (async () => {
        const { acpStatefulBindingTargetDriver } = await import("./acp-stateful-target-driver.js");
        registerStatefulBindingTargetDriver(acpStatefulBindingTargetDriver);
    })();
    try {
        await builtinsRegisteredPromise;
    }
    catch (error) {
        builtinsRegisteredPromise = null;
        throw error;
    }
}
export async function resetStatefulTargetBuiltinsForTesting() {
    builtinsRegisteredPromise = null;
    const { acpStatefulBindingTargetDriver } = await import("./acp-stateful-target-driver.js");
    unregisterStatefulBindingTargetDriver(acpStatefulBindingTargetDriver.id);
}
//# sourceMappingURL=stateful-target-builtins.js.map
import { vi } from "vitest";
export function normalizeRuntimeStdout(value) {
    return value.endsWith("\n") ? value.slice(0, -1) : value;
}
export function stringifyRuntimeJson(value, space = 2) {
    return JSON.stringify(value, null, space > 0 ? space : undefined);
}
export function createCliRuntimeCapture() {
    const runtimeLogs = [];
    const runtimeErrors = [];
    const stringifyArgs = (args) => args.map((value) => String(value)).join(" ");
    const defaultRuntime = {
        log: vi.fn((...args) => {
            runtimeLogs.push(stringifyArgs(args));
        }),
        error: vi.fn((...args) => {
            runtimeErrors.push(stringifyArgs(args));
        }),
        writeStdout: vi.fn((value) => {
            defaultRuntime.log(normalizeRuntimeStdout(value));
        }),
        writeJson: vi.fn((value, space = 2) => {
            defaultRuntime.log(stringifyRuntimeJson(value, space));
        }),
        exit: vi.fn((code) => {
            throw new Error(`__exit__:${code}`);
        }),
    };
    return {
        runtimeLogs,
        runtimeErrors,
        defaultRuntime,
        resetRuntimeCapture: () => {
            runtimeLogs.length = 0;
            runtimeErrors.length = 0;
        },
    };
}
export async function mockRuntimeModule(loadActual, defaultRuntime) {
    const actual = await loadActual();
    return {
        ...actual,
        defaultRuntime: {
            ...actual.defaultRuntime,
            ...defaultRuntime,
        },
    };
}
export function spyRuntimeLogs(runtime) {
    return vi.spyOn(runtime, "log").mockImplementation(() => { });
}
export function spyRuntimeErrors(runtime) {
    return vi.spyOn(runtime, "error").mockImplementation(() => { });
}
export function spyRuntimeJson(runtime) {
    return vi.spyOn(runtime, "writeJson").mockImplementation(() => { });
}
export function firstWrittenJsonArg(writeJson) {
    return (writeJson.mock.calls[0]?.[0] ?? null);
}
//# sourceMappingURL=test-runtime-capture.js.map
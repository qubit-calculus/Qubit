import type { QubitConfig } from "../config/config.js";
import type { TtsAutoMode, TtsProvider } from "../config/types.tts.js";
type TtsStatusSnapshot = {
    autoMode: TtsAutoMode;
    provider: TtsProvider;
    maxLength: number;
    summarize: boolean;
};
export declare function resolveStatusTtsSnapshot(params: {
    cfg: QubitConfig;
    sessionAuto?: string;
}): TtsStatusSnapshot | null;
export {};
//# sourceMappingURL=status-config.d.ts.map
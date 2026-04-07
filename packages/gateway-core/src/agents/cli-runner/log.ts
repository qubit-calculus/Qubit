import { createSubsystemLogger } from "../../logging/subsystem.js";

export const cliBackendLog = createSubsystemLogger("agent/cli-backend");
export const CLI_BACKEND_LOG_OUTPUT_ENV = "qubit_CLI_BACKEND_LOG_OUTPUT";
export const LEGACY_QUBIT_CLI_LOG_OUTPUT_ENV = "qubit_CLAUDE_CLI_LOG_OUTPUT";

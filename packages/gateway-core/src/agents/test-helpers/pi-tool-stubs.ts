import type { AgentTool, AgentToolResult } from "@qubit/gateway-core";
import { Type } from "@sinclair/typebox";

export function createStubTool(name: string): AgentTool {
  return {
    name,
    label: name,
    description: "",
    parameters: Type.Object({}),
    execute: async () => ({}) as AgentToolResult<unknown>,
  };
}

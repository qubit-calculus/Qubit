import type { QubitConfig } from "../../config/types.js";

export type DirectoryConfigParams = {
  cfg: QubitConfig;
  accountId?: string | null;
  query?: string | null;
  limit?: number | null;
};

import type { qubitConfig } from "../../config/types.js";

export type DirectoryConfigParams = {
  cfg: qubitConfig;
  accountId?: string | null;
  query?: string | null;
  limit?: number | null;
};

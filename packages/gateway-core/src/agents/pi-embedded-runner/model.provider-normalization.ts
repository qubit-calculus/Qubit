import type { Api, Model } from "@qubit/providers";
import { normalizeModelCompat } from "../../plugins/provider-model-compat.js";

export function normalizeResolvedProviderModel(params: {
  provider: string;
  model: Model<Api>;
}): Model<Api> {
  return normalizeModelCompat(params.model);
}

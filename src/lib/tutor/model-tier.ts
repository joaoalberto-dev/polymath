/** Which OpenRouter models the tutor may call: development is limited to free-quota models. */
export type ModelTier = "free" | "any";

const FREE_MODEL_SUFFIX = ":free";

export function readModelTier(env: unknown): ModelTier {
  return typeof env === "object" && env !== null && "MODEL_TIER" in env && env.MODEL_TIER === "free"
    ? "free"
    : "any";
}

export const isModelAllowed = (model: string, tier: ModelTier) =>
  tier === "any" || model.endsWith(FREE_MODEL_SUFFIX);

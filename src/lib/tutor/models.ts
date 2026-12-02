import type { ModelTier } from "./model-tier";
import type { ModelList, TutorModel } from "./protocol";

const PAID_MODELS: readonly [TutorModel, ...TutorModel[]] = [
  { id: "anthropic/claude-sonnet-5.5", label: "Claude Sonnet 5.5" },
  { id: "anthropic/claude-haiku-5.5", label: "Claude Haiku 5.5" },
  { id: "openai/gpt-5.6-terra", label: "GPT-5.6 Terra" },
  { id: "google/gemini-3.8-flash", label: "Gemini 3.8 Flash" },
  { id: "deepseek/deepseek-v4.1-flash", label: "DeepSeek V4.1 Flash" },
];

const FREE_MODELS: readonly [TutorModel, ...TutorModel[]] = [
  { id: "google/gemma-4-31b-it:free", label: "Gemma 4 31B (free)" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", label: "Nemotron 3 Ultra (free)" },
  { id: "nvidia/nemotron-3.5-lightning:free", label: "Nemotron 3.5 Lightning (free)" },
];

/** The models the tutor offers in a tier; the first one is the default. */
export function modelsFor(tier: ModelTier): ModelList {
  const [first, ...rest] = tier === "free" ? FREE_MODELS : PAID_MODELS;
  return { models: [first, ...rest], default: first.id };
}

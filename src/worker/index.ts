import { handleTutorApi } from "@/lib/tutor/api";
import { readModelTier } from "@/lib/tutor/model-tier";

export default {
  fetch: (request: Request, env: unknown) => handleTutorApi(request, fetch, readModelTier(env)),
};

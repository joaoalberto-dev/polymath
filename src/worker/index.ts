import { handleTutorApi } from "@/lib/tutor/api";

export default {
  fetch: (request: Request) => handleTutorApi(request, fetch),
};

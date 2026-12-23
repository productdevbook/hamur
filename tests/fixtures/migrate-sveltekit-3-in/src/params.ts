import { defineParams } from "@sveltejs/kit/params";

export const params = defineParams({
  slug: (param) => (/^[a-z-]+$/.test(param) ? param : undefined),
});

import { fail } from "@sveltejs/kit";
import type { Actions } from "./$types";

export const actions: Actions = {
  default: async ({ request }) => {
    const data = await request.formData();
    if (!data.get("email")) return fail(400, { missing: true });
    return { success: true };
  },
};

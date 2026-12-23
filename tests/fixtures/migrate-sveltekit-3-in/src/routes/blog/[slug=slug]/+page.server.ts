import { GREETING } from "$app/env/private";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params }) => {
  return { text: `${GREETING} ${params.slug}` };
};

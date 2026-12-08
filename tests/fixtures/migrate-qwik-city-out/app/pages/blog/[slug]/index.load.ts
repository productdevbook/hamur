import type { Load } from "hamur/app";
import { loadBlogSlug } from "#server";

export const load = (({ params, query }) => loadBlogSlug({ params, query })) satisfies Load;

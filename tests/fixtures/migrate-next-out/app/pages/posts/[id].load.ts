import type { Load } from "hamur/app";
import { loadPostsId } from "#server";

export const load = (({ params, query }) => loadPostsId({ params, query })) satisfies Load;

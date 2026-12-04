import { defineHandler } from "hamur/server";

const load = async ({ params }) => {
  return { slug: params.slug, title: `Post ${params.slug}` };
};

export const loadBlogSlug = defineHandler({ method: "GET", handler: load });

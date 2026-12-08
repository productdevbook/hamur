import { defineHandler } from "hamur/server";
import { postTitle } from "#app/lib/posts";

const useBlogPost = async ({ params }) => {
  return { slug: params.slug, title: postTitle(params.slug) };
};

export const loadBlogSlug = defineHandler({ method: "GET", handler: useBlogPost });

import { component$ } from "@qwik.dev/core";
import { routeLoader$, type DocumentHead } from "@qwik.dev/router";
import { postTitle } from "~/lib/posts";

export const useBlogPost = routeLoader$(async ({ params }) => {
  return { slug: params.slug, title: postTitle(params.slug) };
});

export default component$(() => {
  const post = useBlogPost();
  return (
    <article>
      <h1>{post.value.title}</h1>
      <p>Post {post.value.slug}, read by the loader</p>
    </article>
  );
});

export const head: DocumentHead = {
  title: "A post",
  meta: [{ name: "description", content: "A blog post" }],
  links: [{ rel: "canonical", href: "https://example.com/blog" }],
};

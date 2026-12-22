import { component$, useComputed$ } from "@qwik.dev/core";
import { useData, param, read } from "@hamur/adapter-qwik";
import { loadBlogSlug } from "#server";

export const reads = { blogSlug: read(loadBlogSlug, { params: { slug: param("slug") } }) };

export default component$(() => {
  const loaded = useData(reads)
  const post = useComputed$(() => loaded.value.blogSlug);
  return (
    <article>
      <h1>{post.value.title}</h1>
      <p>Post {post.value.slug}, read by the loader</p>
    </article>
  );
});

export const meta = { head: {
  title: "A post",
  meta: [{ name: "description", content: "A blog post" }],
  link: [{ rel: "canonical", href: "https://example.com/blog" }],
} };

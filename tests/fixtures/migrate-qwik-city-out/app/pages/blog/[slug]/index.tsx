import { component$ } from "@qwik.dev/core";
import { useData } from "@hamur/adapter-qwik";

export default component$(() => {
  const post = useData();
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

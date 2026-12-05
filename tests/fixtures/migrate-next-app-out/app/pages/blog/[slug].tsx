import { posts } from "../../../lib/posts";
import { PostLink } from "../../blog/post-link";
import { notFound } from "hamur/app";

export default async function Post({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = posts.find((candidate) => candidate.slug === slug);
  if (!post) notFound();
  const { Note } = await import("../../../components/note");
  return (
    <article>
      <h1>{post.title}</h1>
      <Note />
      <PostLink slug="next" />
    </article>
  );
}

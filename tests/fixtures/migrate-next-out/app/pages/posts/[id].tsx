import { Link, useData, useHead, param, read } from "@hamur/adapter-react";
import { loadPostsId } from "#server";

export const reads = { postsId: read(loadPostsId, { params: { id: param("id") } }) };

export default function PostPage() {
  const { postsId: { post } } = useData(reads);
  useHead({ title: post.title });
  return (
    <main>
      <h1>{post.title}</h1>
      <Link to="/">Home</Link>
    </main>
  );
}

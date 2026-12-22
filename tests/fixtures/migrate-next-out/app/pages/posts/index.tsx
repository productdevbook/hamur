import { useData, read } from "@hamur/adapter-react";
import { loadPostsIndex } from "#server";

export const reads = { postsIndex: read(loadPostsIndex) };

export default function Posts() {
  const { postsIndex: { posts } } = useData(reads);
  return (
    <ul>
      {posts.map((post) => (
        <li key={post.id}>{post.title}</li>
      ))}
    </ul>
  );
}

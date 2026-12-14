import { loadPostsIndex } from "#server";
import { useAsyncData, useRoute } from "@hamur/adapter-react";

export default function Posts() {
  const { data, error } = useAsyncData(loadPostsIndex, { params: useRoute().params, query: useRoute().search });
  if (error) throw error;
  const { posts }: { posts: Array<{ id: string; title: string }> } = data!;
  return (
    <ul>
      {posts.map((post) => (
        <li key={post.id}>{post.title}</li>
      ))}
    </ul>
  );
}

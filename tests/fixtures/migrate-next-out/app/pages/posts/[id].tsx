import { Link, useData, useHead } from "@hamur/adapter-react";

interface Post {
  id: string;
  title: string;
}

export default function PostPage() {
  const { post } = useData<{ post: Post }>();
  useHead({ title: post.title });
  return (
    <main>
      <h1>{post.title}</h1>
      <Link to="/">Home</Link>
    </main>
  );
}

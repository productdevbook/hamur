import { Link, useHead, useRouter } from "@hamur/adapter-react";

export default function Home() {
  const router = useRouter();
  useHead({ title: "Home", meta: [{ name: "description", content: "Posts read with getServerSideProps" }] });
  return (
    <main>
      <h1>Posts</h1>
      <Link to="/posts/1">First post</Link>
      <button type="button" onClick={() => router.push("/posts/2")}>
        Second post
      </button>
    </main>
  );
}

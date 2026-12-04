import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";

export default function Home() {
  const router = useRouter();
  return (
    <main>
      <Head>
        <title>Home</title>
        <meta name="description" content="Posts read with getServerSideProps" />
      </Head>
      <h1>Posts</h1>
      <Link href="/posts/1">First post</Link>
      <button type="button" onClick={() => router.push("/posts/2")}>
        Second post
      </button>
    </main>
  );
}

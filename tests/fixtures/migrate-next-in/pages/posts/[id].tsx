import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";

interface Post {
  id: string;
  title: string;
}

export const getServerSideProps: GetServerSideProps = async ({ params }) => {
  const id = String(params?.id);
  if (id === "0") return { notFound: true };
  if (id === "old") return { redirect: { destination: "/posts/1", permanent: true } };
  return { props: { post: { id, title: `Post ${id}, read by getServerSideProps` } } };
};

export default function PostPage({ post }: { post: Post }) {
  return (
    <main>
      <Head>
        <title>{post.title}</title>
      </Head>
      <h1>{post.title}</h1>
      <Link href="/">Home</Link>
    </main>
  );
}

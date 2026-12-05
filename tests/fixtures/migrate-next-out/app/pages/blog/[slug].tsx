import Image from "next/image";
import { LikeButton } from "../../blog/like-button";
import { notFound } from "hamur/app";

export const metadata = { title: "Blog" };

export function generateStaticParams() {
  return [{ slug: "hello" }];
}

export default async function BlogPost({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug !== "hello") notFound();
  return (
    <article>
      <h1>{slug}</h1>
      <Image src="/cover.png" alt="Cover" width={640} height={360} />
      <LikeButton />
    </article>
  );
}

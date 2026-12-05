import NextLink from "next/link";

export function PostLink({ slug }: { slug: string }) {
  return <NextLink href={`/blog/${slug}`}>{slug}</NextLink>;
}

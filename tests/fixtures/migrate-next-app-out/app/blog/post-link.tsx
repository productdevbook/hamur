import { Link as NextLink } from "@hamur/adapter-react";

export function PostLink({ slug }: { slug: string }) {
  return <NextLink to={`/blog/${slug}`}>{slug}</NextLink>;
}

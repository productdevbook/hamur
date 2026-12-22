import { useHead, useMatches } from "@hamur/adapter-html"

export default function ChartPending(): string {
  const title = useMatches().at(-1)?.data?.post.title
  useHead({ title })
  return `<p>Drawing ${title}</p>`
}

import { useHead, useMatches } from "@hamur/adapter-preact"

export default function ChartPending() {
  const title = useMatches().at(-1)?.data?.post.title
  useHead({ title })
  return <p>{`Drawing ${title}`}</p>
}

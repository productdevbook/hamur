import { useHead, useMatches } from "@hamur/adapter-solid"

export default function ChartPending() {
  const matches = useMatches()
  const title = () => matches().at(-1)?.data?.post.title
  useHead(() => ({ title: title() }))
  return <p>{`Drawing ${title()}`}</p>
}

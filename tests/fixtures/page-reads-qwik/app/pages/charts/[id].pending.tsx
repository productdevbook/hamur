import { component$ } from "@qwik.dev/core"
import { useHead, useMatches } from "@hamur/adapter-qwik"

export default component$(() => {
  const matches = useMatches()
  const title = matches.value.at(-1)?.data?.post.title
  useHead({ title })
  return <p>{`Drawing ${title}`}</p>
})

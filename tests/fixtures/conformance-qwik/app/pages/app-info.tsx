import { component$ } from "@qwik.dev/core"
import { useNavigation, useRoute, useState } from "@hamur/adapter-qwik"

export default component$(() => {
  const navigation = useNavigation()
  const route = useRoute()
  const hook = useState<string | undefined>("adapterHook")
  return (
    <main>
      <p>{`Navigation: ${navigation.state}`}</p>
      <p>{`Adapter hook: ${String(hook.value)}`}</p>
      <p>{`Full path: ${route.fullPath}`}</p>
      <p>{`Matched: ${route.matched.map((match) => `${match.name}:${match.path}`).join(",")}`}</p>
      <pre>{JSON.stringify(route.matched)}</pre>
    </main>
  )
})

import { component$ } from "@qwik.dev/core"
import { useRouter } from "@hamur/adapter-qwik"

export default component$(() => {
  const router = useRouter()
  return (
    <>
      <button onClick$={() => router.replace("/login")}>Log in</button>
      <button onClick$={() => router.replace({ query: (search) => ({ ...search, code: "42" }) })}>Set the code</button>
    </>
  )
})

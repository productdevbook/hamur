import { component$ } from "@qwik.dev/core"
import { useRequestHeader, useRequestHeaders, useRequestURL, useState } from "@hamur/adapter-qwik"

export default component$(() => {
  const url = useRequestURL()
  useRequestHeaders(["cookie", "authorization"])
  const header = useRequestHeader("accept-language")
  const language = useState("request-language", () => header ?? "none")
  return (
    <main>
      <h1>Request</h1>
      <p>{`Host: ${url.host}`}</p>
      <p>{`Language: ${language.value}`}</p>
    </main>
  )
})

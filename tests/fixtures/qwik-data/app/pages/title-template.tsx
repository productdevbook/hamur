import { component$ } from "@qwik.dev/core"
import { useHead } from "@hamur/adapter-qwik"

export default component$(() => {
  let message = "no error"
  try {
    useHead({ title: "Title template", titleTemplate: ((title?: string) => `${title} | fn`) as never })
  } catch (error) {
    message = (error as Error).message
  }
  return (
    <main>
      <h1>Title template</h1>
      <p id="template-error">{message}</p>
    </main>
  )
})

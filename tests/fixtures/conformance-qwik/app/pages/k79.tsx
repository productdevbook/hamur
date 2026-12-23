import { $, component$ } from "@qwik.dev/core"
import { Form, useAction } from "@hamur/adapter-qwik"
import { k79Big, k79File, k79Go, k79Valid } from "#server"

export default component$(() => {
  const valid = useAction($(k79Valid))
  const big = useAction($(k79Big))
  const file = useAction($(k79File))
  const data = valid.error?.data as { issues: unknown[]; values: { email?: string } } | undefined
  return (
    <main>
      <h1>K79</h1>
      <p>{`Valid: ${valid.state ?? "none"}`}</p>
      <p>{`Valid error: ${valid.error?.status ?? "none"} ${data?.values.email ?? ""} ${data?.issues.length ?? 0}`}</p>
      <p>{`Big: ${big.state?.length ?? 0}`}</p>
      <p>{`File: ${file.state ?? "none"}`}</p>
      <Form action={k79Valid}>
        <input name="email" />
        <button>Check</button>
      </Form>
      <Form action={k79Go}>
        <button>Go</button>
      </Form>
      <Form action={k79Big}>
        <button>Big</button>
      </Form>
      <Form action={k79File} encType="multipart/form-data">
        <input type="file" name="upload" />
        <button>Upload</button>
      </Form>
    </main>
  )
})

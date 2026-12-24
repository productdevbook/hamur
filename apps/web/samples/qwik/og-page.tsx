import { component$ } from "@qwik.dev/core"
import { defineOgImage } from "@hamur/og-image/qwik"

export default component$(() => {
  defineOgImage({ alt: "A lake at dawn" })
  return <h1>A lake at dawn</h1>
})

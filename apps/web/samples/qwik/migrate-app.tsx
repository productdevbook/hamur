import { $, component$, useOnWindow } from "@qwik.dev/core"
import { Outlet, useHead } from "@hamur/adapter-qwik"

export default component$(() => {
  useHead({
    title: "Valibot",
    htmlAttrs: { lang: "en" },
    bodyAttrs: { class: "flex min-h-screen flex-col" },
    meta: [{ name: "description", content: "The modular schema library" }],
  })
  useOnWindow(
    "keydown",
    $((event: Event) => {
      if ((event as KeyboardEvent).key === "/") document.querySelector("input")?.focus()
    }),
  )
  return <Outlet />
})

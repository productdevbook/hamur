import { demo, one, onSubmit, pop, say } from "../utils/demo.ts"
import { listenToTabs } from "../utils/tabs.ts"

/** The first screen of the home page: the page's file in each library, and its answer. */
export default () => {
  const form = demo("page")
  const field = one<HTMLInputElement>("input", form)
  onSubmit(form, () => {
    const slug =
      field.value
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "hello"
    field.value = slug
    say("[data-slug]", slug)
    say("[data-when]", new Date().toISOString())
    pop(one("#answer .view"))
  })
  return listenToTabs((tab) => {
    if (tab.dataset.framework) say("[data-init] span", `--framework ${tab.dataset.framework}`)
    else tab.dispatchEvent(new Event("change", { bubbles: true }))
  })
}

import { onPrehydrate, useHead } from "@hamur/adapter-html"

export default function PrehydratePage(): string {
  useHead({
    htmlAttrs: { class: "c612-light" },
    hydrationSafe: ["class"],
    script: [
      {
        innerHTML: () => {
          document.documentElement.className = "c612-dark"
          document.documentElement.dataset.c612Head = "set"
        },
      },
    ],
  })
  const mark = onPrehydrate((el) => {
    document.documentElement.dataset.c612 = el.tagName.toLowerCase()
  })
  return `<main><h1>Prehydrate</h1><section ${mark}><p>prehydrate-target</p></section></main>`
}

import { Await, useData, useHead } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"

export const meta = { rules: { stream: true } } satisfies PageMeta

export default function K67Stream(): string {
  const { child } = useData<{ child: Promise<string> }>()
  const shown = Await(child, {
    fallback: '<p id="k67-pending">K67 pending</p>',
    then: (text) => {
      useHead({ meta: [{ name: "k67-child", content: "set" }] })
      return `<p id="k67-child">${text}</p>`
    },
  })
  return `<main><h1>K67 stream</h1>${shown}</main>`
}

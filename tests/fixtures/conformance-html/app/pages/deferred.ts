import { Await, useData } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"

export const meta = { rules: { stream: true } } satisfies PageMeta

export default function K68Deferred(): string {
  const { fast, slow } = useData<{ fast: number; slow: Promise<number> }>()
  const shown = Await(slow, {
    fallback: '<p id="k68-waiting">K68 waiting</p>',
    then: (value) => `<p id="k68-slow">K68 slow: ${value}</p>`,
  })
  return `<main><h1>K68 deferred</h1><p id="k68-fast">K68 fast: ${fast}</p>${shown}</main>`
}

import { Await, useData, read } from "@hamur/adapter-html"
import { loadDeferredFail, loadDeferredFailSlow } from "#server"

export const reads = {
  deferredFail: read(loadDeferredFail),
  slow: read(loadDeferredFailSlow, undefined, { lazy: true }),
}

export default function K68DeferredFail(): string {
  const { slow } = useData(reads)
  const shown = Await(slow, {
    fallback: '<p id="k68-waiting">K68 waiting</p>',
    then: (value) => `<p id="k68-slow">K68 slow: ${value}</p>`,
    error: () => '<p id="k68-error">K68 error</p>',
  })
  return `<main><h1>K68 deferred fail</h1>${shown}</main>`
}

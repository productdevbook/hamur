import { Await, useData } from "@hamur/adapter-html"

export default function K68DeferredFail(): string {
  const { slow } = useData<{ slow: Promise<number> }>()
  const shown = Await(slow, {
    fallback: '<p id="k68-waiting">K68 waiting</p>',
    then: (value) => `<p id="k68-slow">K68 slow: ${value}</p>`,
    error: () => '<p id="k68-error">K68 error</p>',
  })
  return `<main><h1>K68 deferred fail</h1>${shown}</main>`
}

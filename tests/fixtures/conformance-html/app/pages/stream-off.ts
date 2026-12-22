import { Await, useData, useHead, read } from "@hamur/adapter-html"
import { loadStreamOffChild } from "#server"

export const reads = { child: read(loadStreamOffChild, undefined, { lazy: true }) }

export default function K67StreamOff(): string {
  const { child } = useData(reads)
  const shown = Await(child, {
    fallback: '<p id="k67-pending">K67 pending</p>',
    then: (text) => {
      useHead({ meta: [{ name: "k67-child", content: "set" }] })
      return `<p id="k67-child">${text}</p>`
    },
  })
  return `<main><h1>K67 stream off</h1>${shown}</main>`
}

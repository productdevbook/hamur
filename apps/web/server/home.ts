import { defineHandler } from "hamur/server"
import { createError } from "hamur/app"
import type { PageEntry } from "@hamur/content"
import { queryCollection } from "@hamur/content/server"
import type { MdElement, MdNode } from "hamur/markdown"

const PAGE = "/getting-started"
const SAMPLE_PAGE = "/server"
const SAMPLE = "forms/server/hello.ts"

const find = (node: MdNode): MdElement | undefined => {
  if (typeof node === "string") return undefined
  if (node[0] === "pre" && node[1].filename === SAMPLE) return node as MdElement
  for (const child of node.slice(2) as MdNode[]) {
    const found = find(child)
    if (found) return found
  }
  return undefined
}

/** The home page's code: the sample as the Server page includes it, so it is the same type-checked file. */
export const getHome = defineHandler({
  method: "GET",
  async handler(_, { event }) {
    const page = await queryCollection<PageEntry>(event, "docs").path(SAMPLE_PAGE).first()
    const block = page && find(page.body)
    if (!block) throw createError({ status: 500, message: `${SAMPLE_PAGE} does not include samples/${SAMPLE}` })
    return { file: SAMPLE, block, page: PAGE }
  },
})

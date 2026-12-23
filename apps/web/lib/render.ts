import { ContentRenderer } from "@hamur/content/html"
import type { MdNode } from "hamur/markdown"
import { libraryTabs, outputTree } from "./code.ts"
import type { LibraryFile } from "./code.ts"

const WRAPPER = "div"

/** The HTML of nodes, with the prose components of `app/components/content/`. */
export const render = (nodes: MdNode[]): string =>
  ContentRenderer({
    value: ["root", {}, ...nodes],
    tag: WRAPPER,
    components: {
      "library-tabs": ({ files }) => libraryTabs(files as LibraryFile[]),
      "output-tree": ({ text }) => outputTree(String(text)),
    },
  }).slice(`<${WRAPPER}>`.length, -`</${WRAPPER}>`.length)

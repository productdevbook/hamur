import type { HeadInput } from "hamur/app"
import copy from "./copy.ts?script"

export const head: HeadInput = { script: [copy, { ...copy, tagPosition: "bodyClose" }] }
// @ts-expect-error the import gives the whole entry, not its URL
export const wrong: HeadInput = { script: [{ src: copy }] }

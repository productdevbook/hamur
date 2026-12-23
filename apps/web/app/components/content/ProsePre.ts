import { codeBlock } from "../../../lib/code.ts"

const NAMED = /^\/\/ ([\w./[\]-]+\.\w+)\n/

/** Each code block in a panel under a bar with its file and Copy. A first line that is only a path is that file. */
export default function ProsePre({
  language = "text",
  filename,
  code = "",
}: {
  language?: string
  filename?: string
  code?: string
}): string {
  const [line, name] = NAMED.exec(code) ?? []
  return codeBlock({
    ...(filename || name ? { name: (filename || name)! } : {}),
    language,
    code: code.slice(line?.length ?? 0).trimEnd(),
  })
}

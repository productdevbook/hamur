export default function ProsePre({
  language = "",
  filename = "",
  highlights = [],
  code = "",
  children = "",
  "data-hamur-edit": edit,
  ...rest
}: {
  language?: string
  filename?: string
  highlights?: number[]
  code?: string
  children?: string
  "data-hamur-edit"?: string
  [attribute: string]: unknown
}): string {
  const attribute = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
  const others = Object.entries(rest)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string")
    .map(([name, value]) => ` ${name}="${attribute(value)}"`)
    .join("")
  return `<pre${others} data-language="${attribute(language)}" data-filename="${attribute(filename)}" data-highlights="${highlights.join(",")}" data-code="${attribute(code)}"${edit === undefined ? "" : ` data-hamur-edit="${attribute(edit)}"`}>${children}</pre>`
}

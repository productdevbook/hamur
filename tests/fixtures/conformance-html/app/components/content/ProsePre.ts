export default function ProsePre({
  language = "",
  filename = "",
  highlights = [],
  children = "",
  "data-hamur-edit": edit,
}: {
  language?: string
  filename?: string
  highlights?: number[]
  children?: string
  "data-hamur-edit"?: string
}): string {
  const attribute = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
  return `<pre data-language="${attribute(language)}" data-filename="${attribute(filename)}" data-highlights="${highlights.join(",")}"${edit === undefined ? "" : ` data-hamur-edit="${attribute(edit)}"`}>${children}</pre>`
}

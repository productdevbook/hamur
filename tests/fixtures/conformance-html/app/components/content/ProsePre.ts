export default function ProsePre({
  language = "",
  filename = "",
  highlights = [],
  children = "",
}: {
  language?: string
  filename?: string
  highlights?: number[]
  children?: string
}): string {
  const attribute = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
  return `<pre data-language="${attribute(language)}" data-filename="${attribute(filename)}" data-highlights="${highlights.join(",")}">${children}</pre>`
}

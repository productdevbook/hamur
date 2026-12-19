const KINDS = new Set(["info", "warning"])
const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Alert({
  type = "info",
  title = "",
  children = "",
}: {
  type?: string
  title?: string
  children?: string
}): string {
  return `<aside class="alert alert-${KINDS.has(type) ? type : "info"}"><strong>${escape(title)}</strong>${children}</aside>`
}

const KINDS = new Set(["info", "warning"])

export default function Alert({
  type = "info",
  title = "",
  children = "",
}: {
  type?: string
  title?: string
  children?: string
}): string {
  return `<aside class="alert alert-${KINDS.has(type) ? type : "info"}"><strong>${title}</strong>${children}</aside>`
}

export default function Alert({
  type,
  title = "",
  children = "",
}: {
  type: string
  title?: string
  children?: string
}): string {
  return `<div class="alert" data-type="${type}" role="note"><div class="alert-title">${title}</div><div class="alert-body">${children}</div></div>`
}

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

/** `children` is HTML already; a prop is text someone typed. */
export default function Note({ type, title = "", children = "" }: Record<string, unknown>): string {
  return `<aside class="note-${escape(type)}"><strong>${escape(title)}</strong>${children}</aside>`
}

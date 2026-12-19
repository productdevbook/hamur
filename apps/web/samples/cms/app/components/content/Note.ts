import { std } from "hamur/server"

/** The form the admin shows for a note, and the check of every save that has one. */
export const propsSchema = std.object({
  type: std.enum(["tip", "warning"]),
  title: std.optional(std.string({ max: 100 })),
})

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

/** `children` is HTML already; a prop is text someone typed. */
export default function Note({ type, title = "", children = "" }: Record<string, unknown>): string {
  return `<aside class="note-${escape(type)}"><strong>${escape(title)}</strong>${children}</aside>`
}

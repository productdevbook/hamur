import { ClientOnly } from "@hamur/adapter-html"

export default function Clock(): string {
  return `<p>${ClientOnly(() => new Date().toLocaleTimeString(), { fallback: "--:--" })}</p>`
}

import { defineConfig } from "hamur"
import type { HeadInput } from "hamur"

const head = {
  title: "Hamur",
  titleTemplate: "%s · Hamur",
  meta: [{ name: "description", content: "A full-stack framework for Bun" }],
  link: [{ rel: "icon", href: "/favicon.svg" }],
} satisfies HeadInput

export default defineConfig(() => ({ app: { head } }))

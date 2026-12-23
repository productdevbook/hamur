import { island } from "@hamur/adapter-html"
import { SITE_URL } from "@hamur/migrate-site/data/frameworks"
import MovePicker from "../../app/islands/MovePicker.ts"
import type { Article, DocPage, Variant } from "../article.ts"
import { href } from "../nav.ts"
import { block } from "../page.ts"

/** Where an app can come from: the picker takes the place of the introduction to the table of guides. */
export const migrationPage = (_: DocPage, { nodes }: Article): Variant => ({
  title: "How do I move my app?",
  lead: `Pick what it runs on, copy the prompt and give it to your coding agent. <a href="${SITE_URL}">migrate.hamur.dev</a> has every guide.`,
  nodes,
  bands: block(
    island(MovePicker, { home: href("/"), full: true }, { on: "interaction" }),
    'data-first aria-label="Your app runs on"',
  ),
})

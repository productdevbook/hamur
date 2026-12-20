import { join } from "node:path"
import { png } from "../../../tests/utils/png.ts"

/** The files of a folder of Markdown as someone keeps one: a home page, posts in an order, a draft, one for later, a translation, and pictures beside them. */
export const FOLDER: Record<string, string | Uint8Array<ArrayBuffer>> = {
  "index.md": "# Notes\n\nSee [the lake](./posts/1.lake.md#shore).\n",
  "posts/1.lake.md": `---
title: The lake
date: 2024-05-01
image: ../pictures/cover.png
---
<!-- A note of the writer. -->

## Shore

![A boat](../pictures/boat.png) and ![X](https://elsewhere.example/x.png), from [home](/index.md).
`,
  "posts/2.gol.md": "---\ntitle: Göl\nlocale: tr\n---\nMerhaba.\n",
  "posts/idea.md": "---\ntitle: Idea\ndraft: true\n---\nLater.\n",
  "posts/later.md": "---\ntitle: Later\ndate: 2998-12-31T21:00:00+03:00\n---\nSoon.\n",
  "pictures/boat.png": png(8, 4),
  "pictures/cover.png": png(6, 3),
  ".obsidian/notes.md": "Not read.\n",
}

export async function writeFolder(dir: string, files: Record<string, string | Uint8Array<ArrayBuffer>>): Promise<void> {
  for (const [name, content] of Object.entries(files)) await Bun.write(join(dir, name), content)
}

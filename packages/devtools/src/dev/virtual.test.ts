import { expect, test } from "bun:test"
import { virtualAnswer } from "./virtual.ts"

const sources: Record<string, string> = {
  "#hamur/routes": "export default [];",
  "#hamur/config": "export const app = {};",
  "#hamur/devtools/config": 'export const baseURL = "/";',
}

const hamur = {
  vfs: {
    ids: () => ["#hamur/routes", "#hamur/devtools/config", "#hamur/config", "#hamur/broken"],
    path: (id: string) => `/app/.hamur/virtual/client/${id.slice("#hamur/".length)}.ts`,
    source: async (id: string) => {
      if (id === "#hamur/broken") throw new Error("boom")
      return sources[id]!
    },
  },
  templates: [
    { filename: "devtools/config", getContents: () => sources["#hamur/devtools/config"]!, write: true },
    { filename: "alpha.ts", getContents: async () => "export {};" },
  ],
} as never

test("the virtual modules come first without the templates' own, then the templates, each sorted; a source that throws shows its message", async () => {
  expect(await virtualAnswer(hamur)).toEqual([
    { id: "#hamur/broken", source: "Could not read this source: boom" },
    { id: "#hamur/config", source: "export const app = {};" },
    { id: "#hamur/routes", source: "export default [];" },
    { id: ".hamur/alpha.ts", source: "export {};" },
    { id: ".hamur/devtools/config", source: 'export const baseURL = "/";', file: ".hamur/devtools/config" },
  ])
})

import { afterAll, beforeAll, describe, expect } from "bun:test"
import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, doorId, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

const SHARED = `const ticks = ((globalThis as { c663?: { count: number; waiting: Set<() => void> } }).c663 ??= { count: 0, waiting: new Set() });`

const SERVER = `import { defineHandler } from "hamur/server";

${SHARED}

export const c663Ticks = defineHandler({
  live: true,
  async *handler(input: { room: string }, { signal }) {
    let sent = -1;
    while (!signal.aborted) {
      if (sent !== ticks.count) {
        sent = ticks.count;
        yield \`\${input.room}:\${ticks.count}\`;
      }
      await new Promise<void>((resolve) => {
        ticks.waiting.add(resolve);
        signal.addEventListener("abort", () => resolve(), { once: true });
      });
    }
  },
});
`

const PUSH = `import { defineHandler } from "hamur/server";

${SHARED}

export const postApiC663Push = defineHandler({
  route: "/api/c663-push",
  method: "POST",
  raw: true,
  handler() {
    ticks.count++;
    for (const wake of ticks.waiting) wake();
    ticks.waiting.clear();
    return { count: ticks.count };
  },
});
`

const REACT_PAGE = `import { useAsyncData } from "@hamur/adapter-react";
import { c663Ticks } from "#server";

function Tick({ name }: { name: string }) {
  const { data } = useAsyncData(c663Ticks, { room: "a" });
  return <p>{\`\${name}: \${data ?? "none"}\`}</p>;
}

export default function C663() {
  return (
    <main>
      <h1>C663</h1>
      <Tick name="One" />
      <Tick name="Two" />
    </main>
  );
}
`

const HTML_PAGE = `import { useAsyncData } from "@hamur/adapter-html";
import { c663Ticks } from "#server";

function tick(name: string): string {
  const ticks = useAsyncData(c663Ticks, { room: "a" });
  const text = () => \`\${name}: \${ticks.data ?? "none"}\`;
  if (typeof document !== "undefined") {
    ticks.subscribe(() => {
      const element = document.getElementById(\`c663-\${name}\`);
      if (element) element.textContent = text();
    });
  }
  return \`<p id="c663-\${name}">\${text()}</p>\`;
}

export default function C663(): string {
  return \`<main><h1>C663</h1>\${tick("One")}\${tick("Two")}</main>\`;
}
`

const PAGES = { react: ["app/pages/c663.tsx", REACT_PAGE], html: ["app/pages/c663.ts", HTML_PAGE] } as const

browserDescribe("live handlers through useAsyncData", () => {
  for (const library of ["react", "html"] as const) {
    describe(`conformance-${library} · preview`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>>
      beforeAll(async () => {
        server = await previewChanged(library, "c663", async (root) => {
          await writeFile(join(root, "server/data/live.ts"), SERVER)
          await writeFile(join(root, "server/api/c663-push.post.ts"), PUSH)
          const door = join(root, "server/index.ts")
          await writeFile(
            door,
            `${await readFile(door, "utf8")}export { c663Ticks } from "./data/live.ts";\nexport { postApiC663Push } from "./api/c663-push.post.ts";\n`,
          )
          await writeFile(join(root, PAGES[library][0]), PAGES[library][1])
        })
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = { label: `c663-${library}`, origin: () => server.origin, output: () => server?.output() ?? "" }

      browserTest(
        "two components on one handler and input open one request, start from the server's first value and both show a later yield",
        target,
        async (page) => {
          const served = await (await fetch(new URL("/c663", server.origin))).text()
          const first = /One: a:(\d+)/.exec(served)?.[1]
          expect(first).toBeDefined()
          expect(served).toContain(`Two: a:${first}`)
          const endpoint = `/_hamur/fn/${doorId("c663Ticks")}`
          const calls = () => page.requests.filter((url) => new URL(url).pathname === endpoint)
          await page.goto("/c663")
          await page.waitFor(
            async () => calls().length,
            (count) => count >= 1,
            "the live request",
          )
          const before = Number(/One: a:(\d+)/.exec(await page.text())?.[1])
          expect(before).toBeGreaterThanOrEqual(Number(first))
          const pushed = (await (await fetch(new URL("/api/c663-push", server.origin), { method: "POST" })).json()) as {
            count: number
          }
          await page.waitForLines([`One: a:${pushed.count}`, `Two: a:${pushed.count}`])
          expect(calls()).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})

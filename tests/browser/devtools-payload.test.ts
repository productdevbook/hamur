import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT, type Page } from "./runner.ts"

const TOOLBAR = `document.querySelector("hamur-devtools")`
const FRAME = `${TOOLBAR}.shadowRoot.querySelector("iframe")`
const DOC = `${FRAME}.contentDocument`
const SHORTCUT = `window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", key: "D", shiftKey: true, altKey: true, bubbles: true }))`
const PATH = "/devtools-payload"
const STATE_ROW = `${DOC}.querySelector('tr[data-state="count"]')`
const ASYNC_ROW = `${DOC}.querySelector('tr[data-async="requests"]')`

const READS = `import { read } from "hamur/app";
import { getGreeting } from "#server";

export const reads = { greeting: read(getGreeting) };
`

/** The page of each playground: a read, `useState("count")` and a `useFetch` of `/api/async` under the key `requests`. */
const PAGES: Record<string, { file: string; source: string }> = {
  react: {
    file: "devtools-payload.tsx",
    source: `import { useFetch, useState } from "@hamur/adapter-react";
${READS}
export default function DevtoolsPayload() {
  const [count] = useState("count", () => 0);
  const { data } = useFetch<{ requests: number }>("/api/async", { key: "requests" });
  return (
    <main>
      <h1>Count: {count}</h1>
      <p>Requests: {data?.requests ?? "loading"}</p>
    </main>
  );
}
`,
  },
  preact: {
    file: "devtools-payload.tsx",
    source: `import { useFetch, useState } from "@hamur/adapter-preact";
${READS}
export default function DevtoolsPayload() {
  const [count] = useState("count", () => 0);
  const { data } = useFetch<{ requests: number }>("/api/async", { key: "requests" });
  return (
    <main>
      <h1>Count: {count}</h1>
      <p>Requests: {data?.requests ?? "loading"}</p>
    </main>
  );
}
`,
  },
  solid: {
    file: "devtools-payload.tsx",
    source: `import { useFetch, useState } from "@hamur/adapter-solid";
${READS}
export default function DevtoolsPayload() {
  const [count] = useState("count", () => 0);
  const { data } = useFetch<{ requests: number }>("/api/async", { key: "requests" });
  return (
    <main>
      <h1>Count: {count()}</h1>
      <p>Requests: {data()?.requests ?? "loading"}</p>
    </main>
  );
}
`,
  },
  vue: {
    file: "devtools-payload.vue",
    source: `<script lang="ts">
${READS}</script>

<script setup lang="ts">
import { useFetch, useState } from "@hamur/adapter-vue";

const count = useState("count", () => 0);
const { data } = useFetch<{ requests: number }>("/api/async", { key: "requests" });
</script>

<template>
  <main>
    <h1>Count: {{ count }}</h1>
    <p>Requests: {{ data?.requests ?? "loading" }}</p>
  </main>
</template>
`,
  },
  svelte: {
    file: "devtools-payload.svelte",
    source: `<script module lang="ts">
${READS}</script>

<script lang="ts">
  import { useFetch, useState } from "@hamur/adapter-svelte";

  const count = useState("count", () => 0);
  const result = useFetch<{ requests: number }>("/api/async", { key: "requests" });
</script>

<main>
  <h1>Count: {count.value}</h1>
  <p>Requests: {result.data?.requests ?? "loading"}</p>
</main>
`,
  },
  html: {
    file: "devtools-payload.ts",
    source: `import { useFetch, useState } from "@hamur/adapter-html";
${READS}
export default function DevtoolsPayload(): string {
  const count = useState("count", () => 0);
  const result = useFetch<{ requests: number }>("/api/async", { key: "requests" });
  return \`<main>
  <h1>Count: \${count.value}</h1>
  <p>Requests: \${result.data?.requests ?? "loading"}</p>
</main>\`;
}
`,
  },
}

const COUNTER = `let requests = 0;

export const countRequest = (): number => ++requests;
export const requestCount = (): number => requests;
`

const ASYNC = `import { defineHandler } from "hamur/server";
import { countRequest } from "./utils/requests.ts";

export const getApiAsync = defineHandler({
  route: "/api/async",
  method: "GET",
  raw: true,
  handler() {
    return { value: "from-api", requests: countRequest() };
  },
});
`

const REQUESTS = `import { defineHandler } from "hamur/server";
import { requestCount } from "./utils/requests.ts";

export const getApiRequests = defineHandler({
  route: "/api/requests",
  method: "GET",
  raw: true,
  handler() {
    return { requests: requestCount() };
  },
});

export const getGreeting = defineHandler({ method: "GET", handler: () => "loaded" });
`

const withPayloadPage = (library: string) => async (root: string) => {
  const page = PAGES[library]!
  await Bun.write(join(root, "app/pages", page.file), page.source)
  await Bun.write(join(root, "server/utils/requests.ts"), COUNTER)
  await Bun.write(join(root, "server/async.ts"), ASYNC)
  await Bun.write(join(root, "server/requests.ts"), REQUESTS)
  const door = await Bun.file(join(root, "server/index.ts")).text()
  await Bun.write(
    join(root, "server/index.ts"),
    `${door}export { getApiRequests, getGreeting } from "./requests.ts";\n`,
  )
}

async function openPayloadTab(page: Page): Promise<void> {
  await page.goto(PATH)
  await page.waitFor(
    () => page.heading(),
    (heading) => heading === "Count: 0",
    "the page",
  )
  await page.waitFor(
    () => page.evaluate<number>(`document.querySelectorAll("hamur-devtools").length`),
    (count) => count === 1,
    "the toolbar",
  )
  await page.evaluate(SHORTCUT)
  await page.waitFor(
    () => page.evaluate<number>(`${FRAME}?.contentDocument?.querySelector("[data-tabs]") ? 1 : 0`),
    (found) => found === 1,
    "the panel",
  )
  await page.evaluate(`${FRAME}.contentWindow.location.hash = "#/payload"`)
  await page.waitFor(
    () => page.evaluate<string>(`${ASYNC_ROW}?.querySelector('[data-col="status"]').textContent ?? ""`),
    (status) => status === "success",
    "the async-data row",
  )
}

/** The Payload and State tab in every playground, through the page hook `window.__hamur_devtools`. One file for the six, to keep the browser job short. */
browserDescribe("devtools Payload and State tab", () => {
  for (const library of Object.keys(PAGES)) {
    describe(`apps/playground/${library} · dev`, () => {
      let server: Awaited<ReturnType<typeof devPlayground>>
      beforeAll(async () => void (server = await devPlayground(library, withPayloadPage(library))), SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-devtools-payload`,
        origin: () => server.origin,
        output: () => server?.output() ?? "",
      }
      const requests = async () =>
        ((await (await fetch(`${server.origin}/api/requests`)).json()) as { requests: number }).requests

      browserTest(
        "the tab shows the values of the matched route's reads, the useState keys, the async-data entry and the payload's bytes",
        target,
        async (page) => {
          await openPayloadTab(page)
          expect(
            await page.evaluate<string>(
              `${DOC}.querySelector('[data-section="data"] li[data-route="devtools-payload"] pre').textContent`,
            ),
          ).toBe(JSON.stringify({ greeting: "loaded" }, null, 2))
          expect(await page.evaluate<string>(`${STATE_ROW}.querySelector("input").value`)).toBe("0")
          expect(await page.evaluate<string>(`${ASYNC_ROW}.querySelector('[data-col="error"]').textContent`)).toBe("–")
          const bytes = await page.evaluate<number>(`window.__hamur_devtools.payload().bytes`)
          expect(bytes).toBeGreaterThan(0)
          expect(await page.evaluate<string>(`${DOC}.querySelector("[data-bytes]").textContent`)).toBe(`${bytes} bytes`)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "Refresh on the async-data key calls router.refresh(key), which runs its handler once",
        target,
        async (page) => {
          await openPayloadTab(page)
          const before = await requests()
          await page.evaluate(`${ASYNC_ROW}.querySelector("button[data-refresh]").click()`)
          await page.waitFor(requests, (count) => count === before + 1, "one more request to /api/async")
          await page.waitFor(
            () => page.evaluate<string>(`${ASYNC_ROW}?.querySelector('[data-col="status"]').textContent ?? ""`),
            (status) => status === "success",
            "the refreshed entry",
          )
          expect(await requests()).toBe(before + 1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest('editing useState("count") in the tab re-renders the page with the value', target, async (page) => {
        await openPayloadTab(page)
        await page.evaluate(
          `(() => { const row = ${STATE_ROW}; row.querySelector("input").value = "7"; row.querySelector("form").requestSubmit(); })()`,
        )
        expect(await page.evaluate<number>(`window.__hamur_devtools.payload().state.count`)).toBe(7)
        // The html adapter has no component state: a state write repaints nothing, so its next paint shows the value.
        if (library === "html") {
          await page.evaluate(
            `window.__hamur_devtools.router.navigate("/").then(() => window.__hamur_devtools.router.navigate(${JSON.stringify(PATH)}))`,
          )
          expect(page.documents.filter((url) => !url.includes("/_hamur/devtools/"))).toHaveLength(1)
        }
        await page.waitFor(
          () => page.heading(),
          (heading) => heading === "Count: 7",
          "the page with the edited count",
        )
        expect(page.problems()).toEqual([])
      })
    })
  }
})

import { afterAll, beforeAll, describe, expect } from "bun:test"
import { readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, doorId, editFile, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"

const NAV = `import { Link, useRouter } from "@hamur/adapter-react";

export default function CfNav() {
  const router = useRouter();
  return (
    <main>
      <h1>CF nav</h1>
      <p>
        <Link to="/about" viewTransition>CF link view transition</Link>
      </p>
      <p>
        <button type="button" onClick={() => void router.push("/about", { viewTransition: true })}>CF navigate view transition</button>
      </p>
      <p>
        <Link to="/cf-kept">CF go kept</Link>
      </p>
    </main>
  );
}
`

const KEPT = `import { Link } from "@hamur/adapter-react";
import { useState } from "react";

export const meta = { keepalive: true };

export default function CfKept() {
  const [count, setCount] = useState(0);
  return (
    <main>
      <h1>CF kept</h1>
      <p>CF count {count}</p>
      <p>
        <button type="button" onClick={() => setCount(count + 1)}>CF add</button>
      </p>
      <p>
        <Link to="/cf-nav">CF back to nav</Link>
      </p>
    </main>
  );
}
`

const FRESH_LOAD = `export const load = () => ({ token: Math.random().toString(36).slice(2) });
`

const FRESH = `import { useAction, useData, useRoute, useRouter } from "@hamur/adapter-react";
import { addRow } from "#server";

export default function CfFresh() {
  const { token } = useData<{ token: string }>();
  const route = useRoute();
  const router = useRouter();
  const save = useAction(addRow);
  return (
    <main>
      <h1>CF fresh</h1>
      <p>{\`CF token \${token}\`}</p>
      <p>{\`CF tab \${route.query.tab ?? "none"}\`}</p>
      <p>{\`CF saved \${save.state ?? "none"}\`}</p>
      <p>
        <button type="button" onClick={() => void router.refresh()}>CF refresh</button>
      </p>
      <p>
        <button type="button" onClick={() => void save.run({ title: "cf" })}>CF save</button>
      </p>
      <p>
        <button type="button" onClick={() => void router.push("/cf-fresh?tab=2", { shallow: true })}>CF shallow</button>
      </p>
    </main>
  );
}
`

const tokenOn = async (page: Page) => /CF token (\w+)/.exec(await page.text())?.[1]
const newToken = (page: Page, before: string | undefined) =>
  page.waitFor(
    () => tokenOn(page),
    (token) => token !== undefined && token !== before,
    "the page's load run again",
  )

/** The written client chunk that exports `name`: a feature module the navigator loads only when a page asks for it. */
async function chunkExporting(root: string, name: string): Promise<string> {
  const dir = join(root, ".output/public/_hamur")
  for (const file of await readdir(dir)) {
    if (!file.endsWith(".js")) continue
    if (new RegExp(`export\\s*\\{[^}]*\\b${name}\\b`).test(await readFile(join(dir, file), "utf8")))
      return `/_hamur/${file}`
  }
  throw new Error(`no client chunk exports ${name}`)
}

const requested = (page: Page, chunk: string) => page.requests.some((url) => new URL(url).pathname.endsWith(chunk))

const WRAP_VIEW_TRANSITION = `(() => {
  const original = document.startViewTransition.bind(document);
  window.__vtCalls = 0;
  window.__vtDone = 0;
  document.startViewTransition = (argument) => {
    window.__vtCalls++;
    const transition = original(argument);
    transition.finished.then(() => { window.__vtDone++; }, () => { window.__vtDone++; });
    return transition;
  };
})()`

const settledViewTransitions = (page: Page) =>
  page.waitFor(
    () => page.evaluate<number[]>("[window.__vtCalls, window.__vtDone]"),
    (counts) => counts[0]! >= 1 && counts[1]! >= 1,
    "a finished view transition",
  )
const atPath = (page: Page, path: string) =>
  page.waitFor(
    () => page.path(),
    (value) => value === path,
    path,
  )

browserDescribe("a feature switched on only at run time loads where the navigator asks and runs", () => {
  describe("conformance-react · app.viewTransition, app.keepalive and the app.data refreshes off", () => {
    let server: Awaited<ReturnType<typeof previewChanged>> | undefined
    let refreshChunk = ""
    let shallowChunk = ""
    beforeAll(async () => {
      server = await previewChanged("react", "client-features", async (root) => {
        await editFile(root, "hamur.config.ts", (source) =>
          source.replace("app: {", 'app: { data: { staleReload: "blocking" },'),
        )
        await writeFile(join(root, "app/pages/cf-nav.tsx"), NAV)
        await writeFile(join(root, "app/pages/cf-kept.tsx"), KEPT)
        await writeFile(join(root, "app/pages/cf-fresh.tsx"), FRESH)
        await writeFile(join(root, "app/pages/cf-fresh.load.ts"), FRESH_LOAD)
      })
      refreshChunk = await chunkExporting(server.root, "createRefresh")
      shallowChunk = await chunkExporting(server.root, "createShallow")
    }, SERVER_TIMEOUT)
    afterAll(() => void server?.stop())
    const target = {
      label: "react-client-features",
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest("Link viewTransition starts one view transition on its navigation", target, async (page) => {
      await page.goto("/cf-nav")
      await page.waitForPage("CF nav", "/cf-nav")
      expect(await page.evaluate<boolean>(`typeof document.startViewTransition === "function"`)).toBe(true)
      await page.evaluate(WRAP_VIEW_TRANSITION)
      await page.click("CF link view transition")
      await page.waitForPage("About", "/about")
      await settledViewTransitions(page)
      expect(await page.evaluate<number>("window.__vtCalls")).toBe(1)
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "navigate(to, { viewTransition: true }) starts one view transition on its navigation",
      target,
      async (page) => {
        await page.goto("/cf-nav")
        await page.waitForPage("CF nav", "/cf-nav")
        await page.evaluate(WRAP_VIEW_TRANSITION)
        await page.click("CF navigate view transition")
        await page.waitForPage("About", "/about")
        await settledViewTransitions(page)
        expect(await page.evaluate<number>("window.__vtCalls")).toBe(1)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "meta.keepalive keeps the state of a page a client navigation left and came back to",
      target,
      async (page) => {
        await page.goto("/cf-nav")
        await page.waitForPage("CF nav", "/cf-nav")
        await page.click("CF go kept")
        await atPath(page, "/cf-kept")
        await page.waitForText("CF count 0")
        await page.click("CF add")
        await page.waitForText("CF count 1")
        await page.click("CF back to nav")
        await atPath(page, "/cf-nav")
        await page.waitForText("CF nav")
        await page.click("CF go kept")
        await atPath(page, "/cf-kept")
        await page.waitForText("CF kept")
        expect((await page.text()).split("\n")).toContain("CF count 1")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "useRouter().refresh() loads the refresh chunk and runs the page's load again",
      target,
      async (page) => {
        await page.goto("/cf-fresh")
        await page.waitForPage("CF fresh", "/cf-fresh")
        const before = await tokenOn(page)
        expect(requested(page, refreshChunk)).toBe(false)
        await page.click("CF refresh")
        await newToken(page, before)
        expect(requested(page, refreshChunk)).toBe(true)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "a function call that refreshes requests the refresh chunk before its answer, and the page's load runs after it",
      target,
      async (page) => {
        await page.goto("/cf-fresh")
        await page.waitForPage("CF fresh", "/cf-fresh")
        const before = await tokenOn(page)
        await page.click("CF save")
        await page.waitFor(async () => requested(page, refreshChunk), Boolean, "the refresh chunk requested")
        expect((await page.text()).split("\n")).toContain("CF saved none")
        await page.waitFor(
          () => page.text(),
          (text) => /CF saved \d+/.test(text),
          "the call's answer",
        )
        await newToken(page, before)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "navigate(to, { shallow: true }) loads the shallow chunk and shows the new query without a load",
      target,
      async (page) => {
        await page.goto("/cf-fresh")
        await page.waitForPage("CF fresh", "/cf-fresh")
        const before = await tokenOn(page)
        expect(requested(page, shallowChunk)).toBe(false)
        await page.click("CF shallow")
        await page.waitForText("CF tab 2")
        expect(await page.path()).toBe("/cf-fresh")
        expect(requested(page, shallowChunk)).toBe(true)
        expect(await tokenOn(page)).toBe(before)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})

const FN_SERVER = `import { defineHandler } from "hamur/server";

export const cfGreet = defineHandler({ method: "GET", handler: () => "CF answer from the function" });
`

const FN_HOME = `import { Link } from "@hamur/adapter-react";

export default function CfFnHome() {
  return (
    <main>
      <h1>CF fn home</h1>
      <p>
        <Link to="/cf-fn">CF go fn</Link>
      </p>
    </main>
  );
}
`

const FN_PAGE = `import { useAsyncData } from "@hamur/adapter-react";
import { cfGreet } from "#server";

export default function CfFn() {
  const { data } = useAsyncData(cfGreet);
  return (
    <main>
      <h1>CF fn</h1>
      <p>{data ?? "CF waiting"}</p>
    </main>
  );
}
`

browserDescribe("a server function's call code loads with the page that calls it", () => {
  describe("conformance-react · a page reached by a client navigation", () => {
    let server: Awaited<ReturnType<typeof previewChanged>> | undefined
    beforeAll(async () => {
      server = await previewChanged("react", "client-features-function", async (root) => {
        await writeFile(join(root, "server/data/cf-fn.ts"), FN_SERVER)
        const door = join(root, "server/index.ts")
        await writeFile(door, `${await readFile(door, "utf8")}export { cfGreet } from "./data/cf-fn.ts";\n`)
        await writeFile(join(root, "app/pages/cf-fn-home.tsx"), FN_HOME)
        await writeFile(join(root, "app/pages/cf-fn.tsx"), FN_PAGE)
      })
    }, SERVER_TIMEOUT)
    afterAll(() => void server?.stop())
    const target = {
      label: "react-client-features-function",
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest("a page calls its function after a client navigation and renders the answer", target, async (page) => {
      await page.goto("/cf-fn-home")
      await page.waitForPage("CF fn home", "/cf-fn-home")
      await page.click("CF go fn")
      await atPath(page, "/cf-fn")
      await page.waitForText("CF answer from the function")
      const endpoint = `/_hamur/fn/${doorId("cfGreet")}`
      expect(page.requests.some((url) => new URL(url).pathname === endpoint)).toBe(true)
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })
  })
})

const STREAM_SERVER = `import { createEventStream, defineHandler } from "hamur/server";

export const cfCount = defineHandler({
  async *handler() {
    for (let n = 1; n <= 3; n++) yield n;
  },
});

export const getApiCfEvents = defineHandler({
  route: "/api/cf-events",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const stream = createEventStream(event);
    stream.push({ n: 1 });
    stream.push({ n: 2 });
    stream.close();
    return stream.send();
  },
});
`

const STREAM_PAGE = `import { useState } from "react";
import { $fetch } from "hamur/app";
import { cfCount } from "#server";

export default function CfStream() {
  const [events, setEvents] = useState<string[]>([]);
  const [values, setValues] = useState<number[]>([]);
  return (
    <main>
      <h1>CF stream</h1>
      <p>{\`CF events \${events.join(",") || "none"}\`}</p>
      <p>{\`CF values \${values.join(",") || "none"}\`}</p>
      <p>
        <button
          type="button"
          onClick={async () => {
            const seen: string[] = [];
            for await (const event of $fetch.stream("/api/cf-events")) {
              seen.push(String((event.data as { n: number }).n));
              setEvents([...seen]);
            }
          }}
        >
          CF read events
        </button>
      </p>
      <p>
        <button
          type="button"
          onClick={async () => {
            const seen: number[] = [];
            for await (const value of (await cfCount()) as AsyncIterable<number>) {
              seen.push(value);
              setValues([...seen]);
            }
          }}
        >
          CF read values
        </button>
      </p>
    </main>
  );
}
`

browserDescribe("the event stream readers load at the first stream", () => {
  describe("conformance-react · a click that reads a stream", () => {
    let server: Awaited<ReturnType<typeof previewChanged>> | undefined
    beforeAll(async () => {
      server = await previewChanged("react", "client-features-stream", async (root) => {
        await writeFile(join(root, "server/data/cf-stream.ts"), STREAM_SERVER)
        const door = join(root, "server/index.ts")
        await writeFile(
          door,
          `${await readFile(door, "utf8")}export { cfCount, getApiCfEvents } from "./data/cf-stream.ts";\n`,
        )
        await writeFile(join(root, "app/pages/cf-stream.tsx"), STREAM_PAGE)
      })
    }, SERVER_TIMEOUT)
    afterAll(() => void server?.stop())
    const target = {
      label: "react-client-features-stream",
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest("$fetch.stream on a click receives its events", target, async (page) => {
      await page.goto("/cf-stream")
      await page.waitForPage("CF stream", "/cf-stream")
      await page.click("CF read events")
      await page.waitForText("CF events 1,2")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest("a server function that returns an AsyncIterable reads its values", target, async (page) => {
      await page.goto("/cf-stream")
      await page.waitForPage("CF stream", "/cf-stream")
      await page.click("CF read values")
      await page.waitForText("CF values 1,2,3")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })
  })
})

const LIVE_SERVER = `import { defineHandler } from "hamur/server";

export const cfLive = defineHandler({
  live: true,
  async *handler() {
    yield "one";
    await new Promise((resolve) => setTimeout(resolve, 200));
    yield "two";
  },
});
`

const LIVE_HOME = `import { Link } from "@hamur/adapter-react";

export default function CfLiveHome() {
  return (
    <main>
      <h1>CF live home</h1>
      <p>
        <Link to="/cf-live">CF go live</Link>
      </p>
    </main>
  );
}
`

const LIVE_PAGE = `import { useEffect, useState } from "react";
import { cfLive } from "#server";

export default function CfLive() {
  const [seen, setSeen] = useState<string[]>([]);
  useEffect(() => cfLive().subscribe((value) => setSeen((all) => [...all, value as string])), []);
  return (
    <main>
      <h1>CF live</h1>
      <p>{\`CF live values \${seen.join(",") || "none"}\`}</p>
    </main>
  );
}
`

browserDescribe("a live query's connection loads with the page that reads it", () => {
  describe("conformance-react · a live page reached by a client navigation", () => {
    let server: Awaited<ReturnType<typeof previewChanged>> | undefined
    beforeAll(async () => {
      server = await previewChanged("react", "client-features-live", async (root) => {
        await writeFile(join(root, "server/data/cf-live.ts"), LIVE_SERVER)
        const door = join(root, "server/index.ts")
        await writeFile(door, `${await readFile(door, "utf8")}export { cfLive } from "./data/cf-live.ts";\n`)
        await writeFile(join(root, "app/pages/cf-live-home.tsx"), LIVE_HOME)
        await writeFile(join(root, "app/pages/cf-live.tsx"), LIVE_PAGE)
      })
    }, SERVER_TIMEOUT)
    afterAll(() => void server?.stop())
    const target = {
      label: "react-client-features-live",
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest("the page renders the two values the handler yields", target, async (page) => {
      await page.goto("/cf-live-home")
      await page.waitForPage("CF live home", "/cf-live-home")
      await page.click("CF go live")
      await atPath(page, "/cf-live")
      await page.waitForText("CF live values one,two")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })
  })
})

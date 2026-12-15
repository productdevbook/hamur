import { beforeAll, expect } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildClient, clientOutDir } from "../../packages/hamur/src/build/client.ts"
import { createContext } from "../../packages/hamur/src/build/context.ts"
import { buildServer } from "../../packages/hamur/src/build/server.ts"
import { linkPackages } from "../utils/app.ts"
import { browserDescribe, browserTest, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

const FIXTURE = join(import.meta.dir, "../fixtures/conformance-react")
const FILE = "decorated.tsx"
const PAGE = `const mark = (target: new () => object, _context: ClassDecoratorContext): void => {
  Object.assign(target, { marked: "yes" });
};

@mark
class Box {}

const marked = (): string => (Box as unknown as { marked?: string }).marked ?? "no";

if (typeof window !== "undefined") Object.assign(window, { decoratedMark: marked });

export default function Page() {
  return (
    <main>
      <h1>Decorated {marked()}</h1>
    </main>
  );
}
`
const KEPT = /@mark\b\s*(?:export\s+)?(?:default\s+)?class\b/

async function jsText(dir: string): Promise<string> {
  const parts: string[] = []
  for await (const file of new Bun.Glob("**/*.{js,mjs}").scan({ cwd: dir }))
    parts.push(await Bun.file(join(dir, file)).text())
  return parts.join("\n")
}

async function probe(): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), "hamur-decorators-"))
  try {
    await cp(FIXTURE, root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    await Bun.write(join(root, "app/pages", FILE), PAGE)
    const hamur = await createContext({ rootDir: root })
    await buildClient(hamur)
    await buildServer(hamur)
    const message = "Bun keeps decorator syntax in the client build; add the kept-decorator error"
    expect(await jsText(clientOutDir(hamur)), message).not.toMatch(KEPT)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

browserDescribe("decorators in the client", () => {
  let server: Awaited<ReturnType<typeof previewChanged>> | undefined
  beforeAll(async () => {
    await probe()
    server = await previewChanged("react", "decorators", (root) =>
      Bun.write(join(root, "app/pages", FILE), PAGE).then(() => undefined),
    )
  }, SERVER_TIMEOUT)

  const target = {
    label: "react-preview-decorators",
    origin: () => server!.origin,
    output: () => server?.output() ?? "",
  }
  browserTest("the decorator is lowered and runs on the server and after hydration", target, async (page) => {
    await page.goto("/decorated")
    expect(await page.heading()).toBe("Decorated yes")
    expect(await page.evaluate<unknown>("window.decoratedMark()")).toBe("yes")
    expect(page.problems()).toEqual([])
  })
})

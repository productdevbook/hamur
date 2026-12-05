import { expect, test } from "bun:test"
import { planLargeApp, PLAN_VERSION, type LargeAppPlan } from "./plan.ts"

const FRAMEWORKS = ["react", "vue"] as const
const PINNED = {
  react: "e9b841ad7982b8d1cf8d652da8fe8d5d511722865efd51dd3d80907cb5e73798",
  vue: "76dc6889c69af0ba5f1253519708b74df8bdb621ae400f3edf8bd68003baa03b",
}

function digest(plan: LargeAppPlan): string {
  const hash = new Bun.CryptoHasher("sha256")
  for (const path of [...plan.files.keys()].sort()) {
    hash.update(path)
    hash.update("\0")
    hash.update(plan.files.get(path)!)
    hash.update("\0")
  }
  return hash.digest("hex")
}

function fanIns(plan: LargeAppPlan): number[] {
  const counts = new Map<string, number>([...plan.imports.keys()].map((path) => [path, 0]))
  for (const targets of plan.imports.values()) for (const to of targets) counts.set(to, (counts.get(to) ?? 0) + 1)
  return [...counts.values()].sort((a, b) => a - b)
}

const isRoot = (path: string) =>
  path.startsWith("app/pages/") ||
  path.startsWith("app/layouts/") ||
  path === "server/index.ts" ||
  path === "hamur.config.ts" ||
  path === "package.json" ||
  path.startsWith("locales/")

function reach(plan: LargeAppPlan, from: Iterable<string>): Set<string> {
  const seen = new Set<string>()
  const stack = [...from]
  while (stack.length) {
    const path = stack.pop()!
    if (seen.has(path)) continue
    seen.add(path)
    for (const to of plan.imports.get(path) ?? []) stack.push(to)
  }
  return seen
}

function hasCycle(plan: LargeAppPlan): boolean {
  const state = new Map<string, 1 | 2>()
  for (const start of plan.imports.keys()) {
    if (state.has(start)) continue
    const stack: Array<{ path: string; next: number }> = [{ path: start, next: 0 }]
    state.set(start, 1)
    while (stack.length) {
      const top = stack[stack.length - 1]!
      const targets = plan.imports.get(top.path) ?? []
      if (top.next >= targets.length) {
        state.set(top.path, 2)
        stack.pop()
        continue
      }
      const to = targets[top.next++]!
      const seen = state.get(to)
      if (seen === 1) return true
      if (seen === undefined) {
        state.set(to, 1)
        stack.push({ path: to, next: 0 })
      }
    }
  }
  return false
}

const patternOf = (file: string) =>
  file
    .replace(/^app\/pages/, "")
    .replace(/\.(tsx|vue)$/, "")
    .replace(/\[\.\.\.(\w+)\]/g, "**:$1")
    .replace(/\[(\w+)\]/g, ":$1")
    .replace(/\/index$/, "/")

test("the same arguments give the same bytes twice", () => {
  for (const framework of FRAMEWORKS) {
    const first = planLargeApp(600, 7, framework)
    const second = planLargeApp(600, 7, framework)
    expect([...second.files]).toEqual([...first.files])
    expect(second.routes).toEqual(first.routes)
    expect(second.edits).toEqual(first.edits)
    expect(digest(planLargeApp(600, 8, framework))).not.toBe(digest(first))
  }
})

test("files.size is size at 100, 600 and 45,000 for both frameworks", () => {
  for (const framework of FRAMEWORKS)
    for (const size of [100, 600, 45_000]) expect(planLargeApp(size, 1, framework).files.size).toBe(size)
})

test(`the SHA-256 of size 200, seed 1 is the pinned value of PLAN_VERSION ${PLAN_VERSION}`, () => {
  expect(PLAN_VERSION).toBe(1)
  for (const framework of FRAMEWORKS) expect(digest(planLargeApp(200, 1, framework))).toBe(PINNED[framework])
})

test("the import graph has no cycle and every file is reachable", () => {
  for (const framework of FRAMEWORKS) {
    const plan = planLargeApp(10_000, 1, framework)
    expect(hasCycle(plan)).toBe(false)
    const reached = reach(plan, [...plan.imports.keys()].filter(isRoot))
    expect([...plan.imports.keys()].filter((path) => !reached.has(path))).toEqual([])
    expect(plan.imports.size).toBe(plan.files.size)
  }
})

test("every import of the graph is written in the importing file", () => {
  for (const framework of FRAMEWORKS) {
    const plan = planLargeApp(600, 1, framework)
    for (const [from, targets] of plan.imports) {
      if (from === "package.json" || from.startsWith("locales/")) continue
      const text = plan.files.get(from)!
      for (const to of targets) expect(text, `${from} -> ${to}`).toContain(to.slice(to.lastIndexOf("/") + 1))
    }
  }
})

test("every named import is exported by the file it names", () => {
  for (const framework of FRAMEWORKS) {
    const plan = planLargeApp(2_000, 1, framework)
    const exported = (text: string) =>
      new Set(
        [...text.matchAll(/export (?:default )?(?:function|const) (\w+)|export \{ (?:default as )?(\w+) \}/g)].map(
          (m) => m[1] ?? m[2]!,
        ),
      )
    let checked = 0
    for (const [from, text] of plan.files) {
      for (const [, names, spec] of text.matchAll(/import \{([^}]+)\} from "([^"]+)"/g)) {
        const target = spec!.startsWith("#app/")
          ? `app/${spec!.slice(5)}`
          : spec!.startsWith("#shared/")
            ? `shared/${spec!.slice(8)}`
            : spec!.startsWith(".")
              ? new URL(spec!, `file:///${from}`).pathname.slice(1)
              : undefined
        const body = target === undefined ? undefined : plan.files.get(target)
        if (body === undefined) continue
        for (const name of names!.split(",").map((part) => part.trim())) {
          expect(exported(body).has(name), `${from}: ${name} from ${target}`).toBe(true)
          checked++
        }
      }
    }
    expect(checked).toBeGreaterThan(1_000)
  }
})

test("fan-in is skewed: median at most 2, p99 at least 50, maximum at least 1 % of size", () => {
  for (const size of [10_000, 45_000]) {
    const sorted = fanIns(planLargeApp(size, 1, "react"))
    const at = (fraction: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))]!
    expect(at(0.5), `median at ${size}`).toBeLessThanOrEqual(2)
    expect(at(0.99), `p99 at ${size}`).toBeGreaterThanOrEqual(50)
    expect(sorted[sorted.length - 1]!, `maximum at ${size}`).toBeGreaterThanOrEqual(size / 100)
  }
})

test("mean fan-out of the files that import is between 3 and 8", () => {
  for (const framework of FRAMEWORKS) {
    const plan = planLargeApp(10_000, 1, framework)
    const outs = [...plan.imports.values()].map((targets) => targets.length).filter((count) => count > 0)
    const mean = outs.reduce((sum, count) => sum + count, 0) / outs.length
    expect(mean).toBeGreaterThanOrEqual(3)
    expect(mean).toBeLessThanOrEqual(8)
    expect(plan.stats.fanOut.mean).toBeCloseTo(mean, 8)
  }
})

test("no server file imports app/ and no app file imports server/", () => {
  const plan = planLargeApp(10_000, 1, "react")
  for (const [from, targets] of plan.imports)
    for (const to of targets) {
      if (from.startsWith("server/")) expect(to.startsWith("app/"), `${from} -> ${to}`).toBe(false)
      if (from.startsWith("app/")) expect(to.startsWith("server/"), `${from} -> ${to}`).toBe(false)
    }
})

test("markers and request paths are unique", () => {
  for (const framework of FRAMEWORKS) {
    const { routes } = planLargeApp(10_000, 1, framework)
    expect(new Set(routes.map((route) => route.marker)).size).toBe(routes.length)
    expect(new Set(routes.map((route) => route.path)).size).toBe(routes.length)
    expect(new Set(routes.map((route) => route.pattern)).size).toBe(routes.length)
    expect(routes.every((route) => /^LA:[0-9a-f]{16}$/.test(route.marker))).toBe(true)
  }
})

test("each edits file holds LA-EDIT:0 once and its route's page reaches it", () => {
  for (const framework of FRAMEWORKS) {
    const plan = planLargeApp(2_000, 1, framework)
    const holders = [...plan.files].filter(([, text]) => text.includes("LA-EDIT:0"))
    expect(holders.map(([path]) => path).sort()).toEqual(
      Object.values(plan.edits)
        .map((edit) => edit.file)
        .sort(),
    )
    for (const [, text] of holders) expect(text.split("LA-EDIT:0").length - 1).toBe(1)
    expect(plan.edits.layout.file).toBe(`app/layouts/default.${framework === "react" ? "tsx" : "vue"}`)
    for (const kind of ["leaf", "util"] as const) {
      const route = plan.routes.find((candidate) => candidate.path === plan.edits[kind].route)
      expect(route, kind).toBeDefined()
      const page = [...plan.files.keys()].find(
        (path) => path.startsWith("app/pages/") && patternOf(path) === route!.pattern,
      )
      expect(page, `${kind}: ${route!.pattern}`).toBeDefined()
      expect(reach(plan, [page!]).has(plan.edits[kind].file), kind).toBe(true)
    }
  }
})

test("the plan names the roles the request rows use and prerenders some static pages", () => {
  const { routes } = planLargeApp(2_000, 1, "react")
  for (const role of ["deep", "data", "api"] as const)
    expect(routes.filter((route) => route.role === role)).toHaveLength(1)
  expect(routes.some((route) => route.prerender)).toBe(true)
  expect(routes.filter((route) => route.kind === "api").every((route) => route.path.startsWith("/api/"))).toBe(true)
})

import { emitFiles } from "./emit.ts"
import { mulberry32, pad, PLAN_VERSION, TOKEN, type Framework, type Kind, type Node } from "./graph.ts"

export { PLAN_VERSION }

export interface PlannedRoute {
  kind: "page" | "api"
  pattern: string
  path: string
  mode: "static" | "param" | "params" | "catch-all" | "data" | "api"
  role?: "deep" | "data" | "api"
  marker: string
  prerender: boolean
}

export interface PlanStats {
  counts: Record<string, number>
  edges: number
  fanIn: { median: number; p99: number; max: number }
  fanOut: { mean: number; max: number }
}

export interface LargeAppPlan {
  size: number
  seed: number
  framework: Framework
  files: Map<string, string>
  imports: Map<string, string[]>
  routes: PlannedRoute[]
  edits: Record<"leaf" | "util" | "layout", { file: string; route: string; token: "LA-EDIT:0" }>
  stats: PlanStats
}

const FIXED = 8
const GROUP_DOMAINS = 24
const ZIPF = 1.1
const ZIPF_OFFSET = 6
const BARREL_SHARE = 0.4

const SHARES: Array<[string, number]> = [
  ["page", 4],
  ["parent", 0.5],
  ["read", 1.5],
  ["handler", 2.5],
  ["serverSide", 2],
  ["barrel", 1.5],
  ["util", 13],
  ["shared", 1.5],
  ["css", 5],
  ["message", 3],
]

function allocate(total: number): Record<string, number> {
  const others = SHARES.reduce((sum, [, share]) => sum + share, 0)
  const target = Math.round((total * others) / 100)
  const exact = SHARES.map(([name, share]) => [name, (total * share) / 100] as const)
  const floors = exact.map(([name, value]) => [name, Math.floor(value), value - Math.floor(value)] as const)
  let left = target - floors.reduce((sum, [, floor]) => sum + floor, 0)
  const order = floors
    .map((entry, index) => ({ index, remainder: entry[2] }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
  const counts: Record<string, number> = Object.fromEntries(floors.map(([name, floor]) => [name, floor]))
  for (const { index } of order) {
    if (left <= 0) break
    counts[floors[index]![0]]!++
    left--
  }
  counts.component = total - target
  return counts
}

const hex8 = (rand: () => number) =>
  Math.floor(rand() * 4294967296)
    .toString(16)
    .padStart(8, "0")

export function planLargeApp(size: number, seed: number, framework: Framework): LargeAppPlan {
  const rand = mulberry32(seed)
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1))
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]!
  const shuffle = <T>(list: T[]): T[] => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[list[i], list[j]] = [list[j]!, list[i]!]
    }
    return list
  }
  const ext = framework === "react" ? "tsx" : "vue"
  const counts = allocate(size - FIXED)
  const nodes = new Map<string, Node>()
  const order: Node[] = []
  let ids = 0
  const make = (path: string, kind: Kind, name: string, tier: number, group = 0): Node => {
    const node: Node = {
      path,
      kind,
      name,
      tier,
      group,
      edges: [],
      fanIn: 0,
      edit: false,
      markers: [],
      keys: 0,
      state: false,
      hot: false,
    }
    nodes.set(path, node)
    order.push(node)
    ids++
    return node
  }
  const used = new Set<string>()
  const marker = () => {
    for (;;) {
      const value = `LA:${hex8(rand)}${hex8(rand)}`
      if (!used.has(value)) {
        used.add(value)
        return value
      }
    }
  }

  make("hamur.config.ts", "config", "config", 9)
  make("package.json", "package", "package", 9)
  make("server/index.ts", "index", "index", 9)
  make("locales/en.json", "locale", "en", 9)
  make("locales/fr.json", "locale", "fr", 9)
  const layouts = ["default", "wide", "plain"].map((name) => make(`app/layouts/${name}.${ext}`, "layout", name, 8))

  const pageCount = counts.page!
  const sections = Math.max(1, Math.round(pageCount / 50))
  const groupsTotal = Math.max(sections, counts.parent! - sections)
  const parents: Node[] = []
  const groupOf = (index: number) =>
    Math.min(groupsTotal - 1, Math.floor((index * groupsTotal) / Math.max(1, pageCount)))
  const sectionOfGroup = (group: number) => Math.min(sections - 1, Math.floor((group * sections) / groupsTotal))
  const firstOfSection = (section: number) => Math.ceil((section * groupsTotal) / sections)
  const groupLocal = (group: number) => group - firstOfSection(sectionOfGroup(group)) + 1
  for (let s = 0; s < sections && parents.length < counts.parent!; s++)
    parents.push(make(`app/pages/s${pad(s + 1)}.${ext}`, "parent", `Section${s + 1}`, 8, s))
  for (let g = 0; g < groupsTotal && parents.length < counts.parent!; g++) {
    const s = sectionOfGroup(g)
    parents.push(make(`app/pages/s${pad(s + 1)}/g${groupLocal(g)}.${ext}`, "parent", `Group${g + 1}`, 8, g))
  }

  const modes: Array<"static" | "param" | "params" | "catch-all"> = []
  const quota = {
    static: Math.round(pageCount * 0.6),
    param: Math.round(pageCount * 0.25),
    params: Math.round(pageCount * 0.1),
    "catch-all": 0,
  }
  quota["catch-all"] = Math.max(0, pageCount - quota.static - quota.param - quota.params)
  for (const mode of ["static", "param", "params", "catch-all"] as const)
    for (let i = 0; i < quota[mode]; i++) modes.push(mode)
  while (modes.length < pageCount) modes.push("static")
  modes.length = pageCount
  shuffle(modes)
  const staticAt = modes.indexOf("static")
  if (staticAt > 0) [modes[0], modes[staticAt]] = [modes[staticAt]!, modes[0]!]
  const pages: Node[] = []
  const pagePattern = new Map<Node, { pattern: string; path: string }>()
  for (let i = 0; i < pageCount; i++) {
    const mode = modes[i]!
    const g = groupOf(i)
    const base = `app/pages/s${pad(sectionOfGroup(g) + 1)}/g${groupLocal(g)}`
    const url = `/s${pad(sectionOfGroup(g) + 1)}/g${groupLocal(g)}`
    let path: string
    let pattern: string
    let request: string
    if (i === 0) {
      path = `app/pages/index.${ext}`
      pattern = "/"
      request = "/"
    } else if (mode === "static") {
      path = `${base}/p${i}.${ext}`
      pattern = request = `${url}/p${i}`
    } else if (mode === "param") {
      path = `${base}/q${i}/[id].${ext}`
      pattern = `${url}/q${i}/:id`
      request = `${url}/q${i}/${int(1, 999)}`
    } else if (mode === "params") {
      path = `${base}/r${i}/[a]/[b].${ext}`
      pattern = `${url}/r${i}/:a/:b`
      request = `${url}/r${i}/${int(1, 99)}/${int(1, 99)}`
    } else {
      path = `${base}/t${i}/[...rest].${ext}`
      pattern = `${url}/t${i}/**:rest`
      request = `${url}/t${i}/${pick(["a", "b", "c"])}/${int(1, 99)}`
    }
    const page = make(path, "page", `Page${i}`, 8, g)
    page.mode = mode
    page.markers = [marker(), marker()]
    page.keys = int(6, 8)
    page.state = true
    pages.push(page)
    pagePattern.set(page, { pattern, path: request })
  }

  const readCount = Math.min(counts.read!, pageCount)
  const readOrder = [...pages.filter((p) => p.mode !== "static"), ...pages.filter((p) => p.mode === "static")]
  const reads = new Map<Node, Node>()
  const staticWithRead = shuffle(pages.filter((p) => p.mode === "static"))
  const withRead = new Set<Node>()
  for (const page of shuffle(readOrder.filter((p) => p.mode !== "static")))
    if (withRead.size < readCount) withRead.add(page)
  for (const page of staticWithRead) if (withRead.size < readCount) withRead.add(page)
  for (const [i, page] of pages.entries()) {
    if (!withRead.has(page)) continue
    reads.set(page, make(`app/reads/get${i}.ts`, "read", `get${i}`, 7, page.group))
    page.read = pick(["call", "call", "compute"])
  }

  const handlerCount = counts.handler!
  const handlerSections = Math.max(1, Math.ceil(handlerCount / 40))
  const handlers: Node[] = []
  for (let i = 0; i < handlerCount; i++) {
    const s = Math.floor((i * handlerSections) / handlerCount) + 1
    const node = make(`server/s${pad(s)}/h${i}.ts`, "handler", `h${i}`, 3)
    node.handlerRoute = `/api/s${pad(s)}/h${i}`
    node.handlerMethod = rand() < 0.8 ? "GET" : "POST"
    node.markers = [marker()]
    handlers.push(node)
  }
  if (handlers.length && !handlers.some((h) => h.handlerMethod === "GET")) handlers[0]!.handlerMethod = "GET"
  const dataCount = Math.round(counts.serverSide! * 0.2)
  const serverUtils: Node[] = []
  const datas: Node[] = []
  for (let i = 0; i < counts.serverSide! - dataCount; i++)
    serverUtils.push(make(`server/utils/su${i}.ts`, "serverUtil", `su${i}`, 2))
  for (let i = 0; i < dataCount; i++) datas.push(make(`server/data/d${i}.json`, "data", `d${i}`, 0))

  const components = counts.component!
  const lazyCount = Math.round(components * 0.08)
  const primCount = Math.round(components * 0.03)
  const sectionCount = Math.round(components * 0.5)
  const featureCount = Math.max(0, components - lazyCount - primCount - sectionCount)
  const groups = Math.max(1, counts.barrel!)
  const placeComponent = (kind: Kind, prefix: string, tier: number, index: number, forced?: number) => {
    const drawn = int(0, groups - 1)
    const group = forced ?? drawn
    const dir = `app/components/d${pad(group % GROUP_DOMAINS)}/g${pad(group)}`
    const node = make(`${dir}/${prefix}${index}.${ext}`, kind, `${prefix}${index}`, tier, group)
    node.state = index % 10 === 0
    return node
  }
  const prims: Node[] = []
  const features: Node[] = []
  const sectionNodes: Node[] = []
  const lazies: Node[] = []
  for (let i = 0; i < primCount; i++) prims.push(placeComponent("primitive", "P", 4, i))
  for (let i = 0; i < featureCount; i++)
    features.push(placeComponent("feature", "F", 5, i, i < counts.barrel! ? i : undefined))
  for (let i = 0; i < sectionCount; i++) sectionNodes.push(placeComponent("section", "S", 6, i))
  for (let i = 0; i < lazyCount; i++) lazies.push(placeComponent("lazy", "Z", 5, i))
  const barrels: Node[] = []
  for (let g = 0; g < counts.barrel!; g++)
    barrels.push(make(`app/components/d${pad(g % GROUP_DOMAINS)}/g${pad(g)}/index.ts`, "barrel", `B${g}`, 7, g))
  const barrelOf = (group: number) => barrels[group]

  const utilCount = counts.util!
  const composableCount = Math.round(utilCount * 0.15)
  const utilLo: Node[] = []
  const utilHi: Node[] = []
  const utilLoCount = Math.round((utilCount - composableCount) * 0.4)
  for (let i = 0; i < utilCount - composableCount; i++) {
    const low = i < utilLoCount
    const node = make(`app/utils/d${pad(i % GROUP_DOMAINS)}/u${i}.ts`, "util", `u${i}`, low ? 2 : 3)
    ;(low ? utilLo : utilHi).push(node)
  }
  for (let i = 0; i < composableCount; i++) {
    const node = make(`app/composables/useC${i}.ts`, "composable", `uc${i}`, 3)
    utilHi.push(node)
  }
  const graphqlUtils = Math.min(40, Math.floor(utilCount / 4))
  for (const node of [...utilHi.filter((n) => n.kind === "util"), ...utilLo].slice(0, graphqlUtils)) node.hot = true
  const sharedNodes: Node[] = []
  for (let i = 0; i < counts.shared!; i++) sharedNodes.push(make(`shared/types/t${i}.ts`, "shared", `K${i}`, 1))

  const css: Node[] = []
  const messages: Node[] = []
  const componentNodes = [...prims, ...features, ...sectionNodes, ...lazies]
  const cssOwners = shuffle([...componentNodes])
  const moduleOwners = shuffle([...componentNodes])
  const cssTotal = counts.css!
  const moduleTotal = Math.round(cssTotal * 0.3)
  for (let i = 0; i < cssTotal - moduleTotal && i < cssOwners.length; i++) {
    const owner = cssOwners[i]!
    const node = make(owner.path.replace(/\.(tsx|vue)$/, ".css"), "css", `k${ids}`, 0)
    owner.edges.push({ to: node.path, syms: [node.name], dynamic: false })
    css.push(node)
  }
  for (let i = 0; i < moduleTotal && i < moduleOwners.length; i++) {
    const owner = moduleOwners[i]!
    const node = make(owner.path.replace(/\.(tsx|vue)$/, ".module.css"), "cssModule", `s${ids}`, 0)
    owner.edges.push({ to: node.path, syms: [node.name], dynamic: false })
    css.push(node)
  }
  const messageOwners = shuffle([...features, ...sectionNodes])
  for (let i = 0; i < counts.message! && messageOwners.length; i++) {
    const owner = messageOwners[i % messageOwners.length]!
    const dir = `app/messages/d${pad(owner.group % GROUP_DOMAINS)}`
    const node = make(`${dir}/m${i}.ts`, "message", `m${i}`, 0)
    owner.edges.push({ to: node.path, syms: [node.name], dynamic: false })
    messages.push(node)
  }

  const zipfCache = new WeakMap<Node[], number[]>()
  const zipf = (pool: Node[]): Node | undefined => {
    if (!pool.length) return undefined
    let cumulative = zipfCache.get(pool)
    if (!cumulative) {
      cumulative = []
      let sum = 0
      for (let i = 0; i < pool.length; i++) cumulative.push((sum += (i + 1 + ZIPF_OFFSET) ** -ZIPF))
      zipfCache.set(pool, cumulative)
    }
    const point = rand() * cumulative[cumulative.length - 1]!
    let lo = 0
    let hi = cumulative.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cumulative[mid]! < point) lo = mid + 1
      else hi = mid
    }
    return pool[lo]
  }
  const uniform = (pool: Node[]): Node | undefined => (pool.length ? pool[Math.floor(rand() * pool.length)] : undefined)

  const link = (from: Node, to: Node | undefined, dynamic = false, viaBarrel = false): boolean => {
    if (!to || to === from) return false
    let target = to
    let sym = to.name
    if (viaBarrel && (to.kind === "primitive" || to.kind === "feature") && rand() < BARREL_SHARE) {
      const barrel = barrelOf(to.group)
      const own = from.kind === "feature" || from.kind === "lazy"
      if (barrel && !(own && to.group >= from.group)) target = barrel
    }
    if (from.edges.some((edge) => edge.syms.includes(sym))) return false
    const existing = from.edges.find((edge) => edge.to === target.path)
    if (existing) {
      existing.syms.push(sym)
      return true
    }
    from.edges.push({ to: target.path, syms: [sym], dynamic })
    return true
  }
  const direct = (from: Node, to: Node | undefined, dynamic = false) => link(from, to, dynamic, false)

  for (const node of sectionNodes) direct(pick(pages), node)
  for (const node of lazies) direct(sectionNodes.length ? pick(sectionNodes) : pick(pages), node, true)
  for (const node of features) direct(sectionNodes.length ? pick(sectionNodes) : pick(pages), node)
  for (const node of prims) direct(pick(features.length ? features : sectionNodes.length ? sectionNodes : pages), node)
  const importers = sectionNodes.length ? sectionNodes : pages
  for (const barrel of barrels) {
    const members = [...prims, ...features].filter((member) => member.group === barrel.group)
    if (!members.length) continue
    const free = (importer: Node) =>
      members.find((member) => !importer.edges.some((edge) => edge.syms.includes(member.name)))
    let importer = pick(importers)
    if (!free(importer)) importer = importers.find((candidate) => free(candidate)) ?? importer
    const member = free(importer)
    if (member) importer.edges.push({ to: barrel.path, syms: [member.name], dynamic: false })
  }
  const anyComponent = [...features, ...sectionNodes, ...prims]
  for (const node of utilHi) direct(pick(anyComponent.length ? anyComponent : pages), node)
  for (const node of utilLo)
    direct(utilHi.length ? pick(utilHi) : pick(anyComponent.length ? anyComponent : pages), node)
  const sharedImporters = [...utilLo, ...utilHi, ...features]
  for (const node of sharedNodes) direct(sharedImporters.length ? pick(sharedImporters) : pick(pages), node)
  for (const node of serverUtils) direct(handlers.length ? pick(handlers) : nodes.get("server/index.ts")!, node)
  for (const node of datas)
    direct(
      serverUtils.length && rand() < 0.7
        ? pick(serverUtils)
        : handlers.length
          ? pick(handlers)
          : nodes.get("server/index.ts")!,
      node,
    )

  const utils = (): Node | undefined => (rand() < 0.6 ? zipf(utilHi) : zipf(utilLo))
  const fill = (node: Node, want: number, choose: () => Node | undefined, viaBarrel = false, dynamic = false) => {
    for (let tries = 0; node.edges.length < want && tries < want * 4; tries++) link(node, choose(), dynamic, viaBarrel)
  }
  const mix =
    (...parts: Array<[number, () => Node | undefined]>) =>
    () => {
      let roll = rand() * parts.reduce((sum, [weight]) => sum + weight, 0)
      for (const [weight, choose] of parts) {
        if ((roll -= weight) < 0) return choose()
      }
      return parts[parts.length - 1]![1]()
    }

  for (const node of pages) fill(node, int(6, 14), () => uniform(sectionNodes))
  for (const node of parents) fill(node, int(2, 5), () => uniform(sectionNodes))
  for (const node of layouts) fill(node, int(2, 4), () => zipf(prims))
  for (const node of sectionNodes)
    fill(
      node,
      int(3, 8),
      mix([55, () => zipf(features)], [25, () => zipf(prims)], [13, utils], [7, () => zipf(sharedNodes)]),
      true,
    )
  for (const node of [...features, ...lazies])
    fill(node, int(3, 8), mix([45, () => zipf(prims)], [40, utils], [15, () => zipf(sharedNodes)]), true)
  for (const node of prims) fill(node, int(1, 4), mix([70, utils], [30, () => zipf(sharedNodes)]))
  for (const node of utilHi) fill(node, int(0, 3), mix([60, () => zipf(utilLo)], [40, () => zipf(sharedNodes)]))
  for (const node of utilLo) fill(node, int(0, 3), () => zipf(sharedNodes))
  for (const node of reads.values()) fill(node, int(0, 3), mix([70, utils], [30, () => zipf(sharedNodes)]))
  for (const node of serverUtils) fill(node, int(0, 3), mix([50, () => zipf(datas)], [50, () => zipf(sharedNodes)]))
  for (const node of handlers)
    fill(node, int(1, 4), mix([50, () => zipf(serverUtils)], [30, () => zipf(datas)], [20, () => zipf(sharedNodes)]))

  for (const [page, read] of reads) page.edges.push({ to: read.path, syms: [read.name], dynamic: false })
  for (const barrel of barrels)
    for (const node of [...prims, ...features])
      if (node.group === barrel.group) barrel.edges.push({ to: node.path, syms: [node.name], dynamic: false })
  const index = nodes.get("server/index.ts")!
  for (const handler of handlers) index.edges.push({ to: handler.path, syms: [handler.name], dynamic: false })

  const importersOf = new Map<string, Node[]>()
  for (const node of order)
    for (const edge of node.edges) {
      const list = importersOf.get(edge.to)
      if (list) list.push(node)
      else importersOf.set(edge.to, [node])
    }
  for (const node of order) node.fanIn = importersOf.get(node.path)?.length ?? 0

  const climb = (start: Node): Node | undefined => {
    const seen = new Set<Node>([start])
    const queue = [start]
    for (let i = 0; i < queue.length; i++) {
      const node = queue[i]!
      for (const parent of importersOf.get(node.path) ?? []) {
        if (parent.kind === "parent" || parent.kind === "layout" || parent.kind === "read" || seen.has(parent)) continue
        if (parent.edges.find((candidate) => candidate.to === node.path)!.dynamic) continue
        if (parent.kind === "page") return parent
        seen.add(parent)
        queue.push(parent)
      }
    }
    return undefined
  }
  const sizeCache = new Map<string, number>()
  const treeSize = (node: Node): number => {
    const cached = sizeCache.get(node.path)
    if (cached !== undefined) return cached
    let total = 1
    for (const edge of node.edges)
      if (!edge.dynamic) {
        const target = nodes.get(edge.to)!
        if (target.kind === "barrel") total += edge.syms.length * 2
        else if (["primitive", "feature", "section"].includes(target.kind)) total += treeSize(target)
      }
    sizeCache.set(node.path, total)
    return total
  }

  const firstWhere = <T>(list: T[], test: (item: T) => boolean) => list.find(test)
  const leafNode =
    firstWhere(sectionNodes, (n) => n.fanIn === 1 && climb(n) !== undefined) ??
    firstWhere(features, (n) => n.fanIn === 1 && climb(n) !== undefined) ??
    firstWhere(
      [...sectionNodes, ...features].sort((a, b) => a.fanIn - b.fanIn),
      (n) => climb(n) !== undefined,
    )
  const utilNode = firstWhere(
    [...utilLo, ...utilHi.filter((n) => n.kind === "util")].sort(
      (a, b) => b.fanIn - a.fanIn || (a.path < b.path ? -1 : 1),
    ),
    (n) => climb(n) !== undefined,
  )
  const homePage = pages[0]!
  if (leafNode) leafNode.edit = true
  if (utilNode) utilNode.edit = true
  layouts[0]!.edit = true

  const dataPages = [
    ...pages.filter((p) => p.read && p.mode === "static"),
    ...pages.filter((p) => p.read && p.mode !== "static"),
  ].slice(0, 10)
  for (const page of dataPages) page.read = "data"
  const withParents = pages.filter(
    (p) => p.mode === "static" && parents.some((q) => q.group === p.group && q.path.includes("/g")),
  )
  const deepPage = [...(withParents.length ? withParents : pages)].sort(
    (a, b) => treeSize(b) - treeSize(a) || (a.path < b.path ? -1 : 1),
  )[0]!
  const apiHandler =
    handlers.find(
      (h) =>
        h.handlerMethod === "GET" &&
        h.edges.some((e) => e.to.startsWith("server/utils/")) &&
        h.edges.some((e) => e.to.endsWith(".json")),
    ) ?? handlers.find((h) => h.handlerMethod === "GET")

  const prerenderSections = new Set<number>()
  for (let s = 0; s < sections; s += 5) prerenderSections.add(s)
  const routes: PlannedRoute[] = []
  for (const page of pages) {
    const { pattern, path } = pagePattern.get(page)!
    const section = sectionOfGroup(page.group)
    const prerender = page.mode === "static" && page !== homePage && prerenderSections.has(section)
    const mode = dataPages[0] === page ? "data" : page.mode!
    const role = page === deepPage ? "deep" : dataPages[0] === page ? "data" : undefined
    routes.push({ kind: "page", pattern, path, mode, ...(role ? { role } : {}), marker: page.markers[0]!, prerender })
    const fr = pattern === "/" ? "/fr" : `/fr${pattern}`
    routes.push({
      kind: "page",
      pattern: fr,
      path: path === "/" ? "/fr" : `/fr${path}`,
      mode,
      marker: page.markers[1]!,
      prerender,
    })
  }
  for (const handler of handlers)
    if (handler.handlerMethod === "GET")
      routes.push({
        kind: "api",
        pattern: handler.handlerRoute!,
        path: handler.handlerRoute!,
        mode: "api",
        ...(handler === apiHandler ? { role: "api" as const } : {}),
        marker: handler.markers[0]!,
        prerender: false,
      })
  const routeOf = (node: Node | undefined) => (node ? pagePattern.get(climb(node) ?? homePage)!.path : "/")
  const edits: LargeAppPlan["edits"] = {
    leaf: { file: leafNode?.path ?? homePage.path, route: routeOf(leafNode), token: TOKEN },
    util: { file: utilNode?.path ?? homePage.path, route: routeOf(utilNode), token: TOKEN },
    layout: { file: layouts[0]!.path, route: "/", token: TOKEN },
  }

  const files = emitFiles({
    framework,
    ext,
    nodes,
    order,
    pages,
    pagePattern,
    handlers,
    prerenderPaths: routes.filter((route) => route.prerender).map((route) => route.path),
  })
  const imports = new Map<string, string[]>()
  for (const node of order)
    imports.set(
      node.path,
      node.edges.map((edge) => edge.to),
    )
  for (const path of files.keys()) if (!imports.has(path)) imports.set(path, [])

  const stats = statsOf(order, files)
  return { size, seed, framework, files, imports, routes, edits, stats }
}

function statsOf(order: Node[], files: Map<string, string>): PlanStats {
  const counts: Record<string, number> = {}
  for (const node of order) counts[node.kind] = (counts[node.kind] ?? 0) + 1
  const fanIn = order.map((node) => node.fanIn).sort((a, b) => a - b)
  const outs = order.map((node) => node.edges.length).filter((n) => n > 0)
  const edges = order.reduce((sum, node) => sum + node.edges.length, 0)
  const at = (list: number[], fraction: number) =>
    list[Math.min(list.length - 1, Math.floor(list.length * fraction))] ?? 0
  return {
    counts,
    edges,
    fanIn: { median: at(fanIn, 0.5), p99: at(fanIn, 0.99), max: fanIn[fanIn.length - 1] ?? 0 },
    fanOut: {
      mean: outs.length ? outs.reduce((sum, n) => sum + n, 0) / outs.length : 0,
      max: outs.reduce((max, n) => Math.max(max, n), 0),
    },
  }
}

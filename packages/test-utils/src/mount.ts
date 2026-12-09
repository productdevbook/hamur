import {
  createPage,
  renderComponent,
  type RenderComponentOptions,
  type RenderedComponent,
  type TestPage,
} from "hamur/test"
import { componentMocks, firstValue, isRouteStub, mockComponentFile, mountServer } from "hamur/test/internal"

export type Library = "react" | "vue" | "preact" | "svelte" | "solid"

export interface MountOptionsOf<P> {
  props?: P
  route?: string
  backend?: "chrome" | "webkit" | "cdp"
}

export interface MountedOf<P> {
  readonly page: TestPage
  text(selector?: string): Promise<string>
  html(selector?: string): Promise<string>
  click(selector: string): Promise<void>
  setProps(props: Partial<P>): Promise<void>
  unmount(): Promise<void>
}

export type RenderSuspendedOptionsOf<P> = Omit<RenderComponentOptions, "props"> & { props?: P }

// The libraries that mount a component: html has none, and angular and qwik have no mount yet.
const LIBRARIES = new Set<string>(["react", "vue", "preact", "svelte", "solid"])
const WAIT = 10_000
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/
const VALUE = `@hamur/test-utils: mountSuspended needs a module path such as "app/components/Counter.vue"; a component value cannot be sent to the browser`
const FRAMES =
  "new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => resolve(true), 50))))"
const READY = `(async () => {
  const end = Date.now() + ${WAIT};
  while (!window.__hamur_test_mount) {
    if (Date.now() > end) throw new Error("the mount entry did not run within ${WAIT} ms");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  await Promise.race([window.__hamur_test_mount.ready, new Promise((_, reject) => setTimeout(() => reject(new Error("the mount did not settle within ${WAIT} ms")), Math.max(1, end - Date.now())))]);
  return true;
})()`

const extensions: Record<Library, string> = {
  react: ".tsx",
  vue: ".vue",
  preact: ".tsx",
  svelte: ".svelte",
  solid: ".tsx",
}
const mockName = (label: string) => label.replace(/^.*[/\\]/, "").replace(/\.[^.]*$/, "")
const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

function isPlain(value: object): boolean {
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function notJSON(value: unknown): string | undefined {
  if (typeof value === "function") return "a function"
  if (typeof value === "bigint" || typeof value === "symbol") return `a ${typeof value}`
  if (typeof value === "number") return Number.isFinite(value) ? undefined : String(value)
  if (typeof value !== "object" || value === null || Array.isArray(value) || isPlain(value)) return undefined
  const name = (value as { constructor?: { name?: unknown } }).constructor?.name
  return typeof name === "string" && name ? `a ${name}` : "not a plain object"
}

function jsonProblem(value: unknown, path: string, seen: Set<object>): string | undefined {
  const problem = notJSON(value)
  if (problem) return `${path} is ${problem}`
  if (typeof value !== "object" || value === null) return undefined
  if (seen.has(value)) return `${path} is a circular reference`
  seen.add(value)
  try {
    if (Array.isArray(value)) {
      for (const [index, item] of value.entries()) {
        const found =
          item === undefined ? `${path}[${index}] is undefined` : jsonProblem(item, `${path}[${index}]`, seen)
        if (found) return found
      }
      return undefined
    }
    for (const [key, item] of Object.entries(value)) {
      if (item === undefined) continue
      const found = jsonProblem(item, IDENTIFIER.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`, seen)
      if (found) return found
    }
    return undefined
  } finally {
    seen.delete(value)
  }
}

function jsonProps(props: unknown): Record<string, unknown> {
  const problem =
    typeof props !== "object" || props === null || Array.isArray(props)
      ? "props is not an object"
      : jsonProblem(props, "props", new Set())
  if (problem) throw new Error(`@hamur/test-utils: mountSuspended props must be JSON values; ${problem}`)
  return props as Record<string, unknown>
}

function entryError(framework: string): Error {
  if (!LIBRARIES.has(framework))
    return new Error(
      `@hamur/test-utils: the app's framework is ${JSON.stringify(framework)}, which has no @hamur/test-utils entry`,
    )
  return new Error(
    `@hamur/test-utils: the app's framework is ${JSON.stringify(framework)}; import mountSuspended from "@hamur/test-utils/${framework}"`,
  )
}

export async function mount<P>(
  library: Library,
  entry: string,
  component: unknown,
  options: MountOptionsOf<P> = {},
): Promise<MountedOf<P>> {
  const stub = isRouteStub(component) ? component : undefined
  if (stub) {
    const value = firstValue(stub.routes)
    if (value !== undefined)
      throw new Error(
        `@hamur/test-utils: mountSuspended needs module paths in createRouteStub; ${JSON.stringify(value)} has a component value`,
      )
  } else if (typeof component !== "string") throw new Error(VALUE)
  const props = jsonProps(options.props ?? {})
  const server = await mountServer()
  if (server.framework !== library) throw entryError(server.framework)
  for (const { label, replacement } of componentMocks().values()) {
    if (typeof replacement === "function") {
      throw new Error(
        `@hamur/test-utils: mountSuspended cannot send the factory of mockComponent(${JSON.stringify(label)}) to the browser; pass a module path: mockComponent(${JSON.stringify(label)}, "test/mocks/${mockName(label)}${extensions[library]}")`,
      )
    }
  }
  const url = await server.document({
    entry,
    component: stub ?? (component as string),
    props,
    route: options.route ?? stub?.initialURL ?? "/",
  })
  const page = await createPage(url, { wait: "load", backend: options.backend })
  try {
    await page.evaluate(READY)
  } catch (error) {
    const problems = page.problems()
    await page.close().catch(() => {})
    throw new Error(
      `@hamur/test-utils: mountSuspended(${stub ? "a route stub" : JSON.stringify(component)}) did not mount: ${message(error)}${problems.length ? `\n${problems.join("\n")}` : ""}`,
      { cause: error },
    )
  }
  const root = `[id=${JSON.stringify(server.rootId)}]`
  const call = (script: string) => page.evaluate(`window.__hamur_test_mount.${script}`)
  const mounted: MountedOf<P> = {
    page,
    text: (selector) => page.text(selector ?? root),
    html: (selector) =>
      selector === undefined
        ? page.evaluate<string>(`document.querySelector(${JSON.stringify(root)})?.innerHTML ?? ""`)
        : page.html(selector),
    async click(selector) {
      await page.click(selector)
      await page.evaluate(FRAMES)
    },
    async setProps(next) {
      await call(`setProps(${JSON.stringify(jsonProps(next))})`)
    },
    async unmount() {
      try {
        await call("unmount()")
      } finally {
        await page.close()
      }
    },
  }
  return mounted
}

export function render<P>(component: unknown, options?: RenderSuspendedOptionsOf<P>): Promise<RenderedComponent> {
  return renderComponent(component, options as unknown as RenderComponentOptions | undefined)
}

export function mockComponent(path: string, replacement: string | (() => unknown)): Promise<void> {
  return mockComponentFile(path, replacement)
}

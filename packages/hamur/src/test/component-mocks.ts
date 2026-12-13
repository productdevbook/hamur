import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { existsSync } from "node:fs"
import { resolve } from "node:path"
import { realPath } from "../build/paths.ts"
import { testRoot } from "./render-store.ts"

type BunTest = typeof import("bun:test")

/** One replaced component file of the test file, as the mount build and `mountSuspended` read it. */
export interface ComponentMock {
  /** The path as the test wrote it, for messages. */
  label: string
  replacement: string | (() => unknown)
  /** The real path of a module-path replacement. */
  replacementFile?: string
}

interface MockedFile {
  original: Record<string, unknown>
  /** Undoes the in-place swap of the original component object, if there is one. */
  restore?: () => void
}

interface MockState {
  files: Map<string, MockedFile>
  mocks: Map<string, ComponentMock>
  test?: BunTest
}

const KEY = Symbol.for("hamur.test.componentMocks")
const shared = globalThis as typeof globalThis & { [KEY]?: MockState }
const state: MockState = (shared[KEY] ??= { files: new Map(), mocks: new Map() })
const q = JSON.stringify

/** The component files replaced in this test file, by real path. */
export function componentMocks(): ReadonlyMap<string, ComponentMock> {
  return state.mocks
}

async function bunTest(): Promise<BunTest> {
  if (typeof Bun === "undefined" || process.env.VITEST)
    throw new DiagnosticError(
      "HAMUR_E1330",
      diagnostic("HAMUR_E1330", { subject: "@hamur/test-utils: mockComponent", advice: "" }),
    )
  return import("bun:test")
}

const isObject = (value: unknown): value is object => typeof value === "object" && value !== null
const isModule = (value: unknown): value is { default: unknown } =>
  typeof value === "object" && value !== null && "default" in value

const clear = (target: object) => {
  for (const key of Reflect.ownKeys(target)) delete (target as Record<PropertyKey, unknown>)[key]
}

/**
 * An object component (Vue's) is read once, when a module that registers it by name is evaluated, so a later `mock.module` cannot reach
 * that module. The original object stays the module's export and takes the replacement's properties; `restore` gives its own back.
 */
function swap(mocked: MockedFile, exportName: string, next: unknown): unknown {
  mocked.restore?.()
  mocked.restore = undefined
  const target = mocked.original[exportName]
  if (!isObject(target) || !isObject(next) || target === next) return next
  const kept = Object.getOwnPropertyDescriptors(target)
  clear(target)
  Object.defineProperties(target, Object.getOwnPropertyDescriptors(next))
  mocked.restore = () => {
    clear(target)
    Object.defineProperties(target, kept)
  }
  return target
}

/** Replaces the component file at `path` (from the app's root) for the rest of the test file; the library entries of `@hamur/test-utils` call it. */
export async function mockComponentFile(path: string, replacement: string | (() => unknown)): Promise<void> {
  const test = await bunTest()
  const { useTestLoader } = await import("./loader.ts")
  const loader = await useTestLoader()
  const rootDir = testRoot()
  const exportName = "default"
  const target = resolve(rootDir, path)
  if (!existsSync(target))
    throw new DiagnosticError(
      "HAMUR_E1341",
      diagnostic("HAMUR_E1341", { subject: "@hamur/test-utils: mockComponent", path: q(path), directory: rootDir }),
    )
  const file = realPath(target)
  let replacementFile: string | undefined
  if (typeof replacement === "string") {
    const replacementPath = resolve(rootDir, replacement)
    if (!existsSync(replacementPath))
      throw new DiagnosticError(
        "HAMUR_E1341",
        diagnostic("HAMUR_E1341", {
          subject: `@hamur/test-utils: mockComponent ${q(path)} replacement`,
          path: q(replacement),
          directory: rootDir,
        }),
      )
    replacementFile = realPath(replacementPath)
  }
  const mocked: MockedFile = state.files.get(file) ?? {
    original: { ...((await import(file)) as Record<string, unknown>) },
  }
  state.files.set(file, mocked)
  const { original } = mocked
  if (!state.test) {
    state.test = test
    test.afterAll(() => {
      for (const [mockedPath, { original: kept, restore }] of state.files) {
        restore?.()
        test.mock.module(mockedPath, () => kept)
      }
      state.files.clear()
      state.mocks.clear()
      state.test = undefined
    })
  }
  state.mocks.set(file, { label: path, replacement, ...(replacementFile === undefined ? {} : { replacementFile }) })
  if (replacementFile !== undefined) {
    await loader.serveFile(replacementFile)
    const replaced = { ...((await import(replacementFile)) as Record<string, unknown>) }
    if (exportName in replaced) replaced[exportName] = swap(mocked, exportName, replaced[exportName])
    test.mock.module(file, () => replaced)
    return
  }
  const factory = replacement as () => unknown
  test.mock.module(file, () => {
    const value = factory()
    return { ...original, [exportName]: swap(mocked, exportName, isModule(value) ? value.default : value) }
  })
}

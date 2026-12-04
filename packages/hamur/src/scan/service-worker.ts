import { existsSync } from "node:fs"
import { join, sep } from "node:path"

export const SERVICE_WORKER_NAMES = ["sw.ts", "sw.mts", "sw.js", "sw.mjs"] as const

/** `<srcDir>/sw.ts` (also `.mts`, `.js`, `.mjs`), the service worker entry; only the app's own `srcDir` is read. */
export function serviceWorkerEntry(srcDir: string | undefined): string | undefined {
  if (typeof srcDir !== "string") return undefined
  for (const name of SERVICE_WORKER_NAMES) {
    const file = join(srcDir, name)
    if (existsSync(file)) return file
  }
  return undefined
}

/** The virtual module only the service worker may import. */
export const SERVICE_WORKER_MODULE = "#hamur/service-worker"

/** The entry the build writes for `serviceWorker.generate: "precache"`. */
export function generatedServiceWorkerEntry(buildDir: string): string {
  return join(buildDir, "service-worker.ts")
}

/** Whether the app has a worker to build, its own or the generated precache one. */
export function hasServiceWorker(options: {
  srcDir: string
  serviceWorker: { generate: false | "precache" | "unregister" }
}): boolean {
  return serviceWorkerEntry(options.srcDir) !== undefined || options.serviceWorker.generate !== false
}

/** Whether `file` is the worker entry, the generated entry or a file of `<srcDir>/sw/`. */
export function isServiceWorkerFile(options: { srcDir: string; buildDir: string }, file: string): boolean {
  return (
    file === serviceWorkerEntry(options.srcDir) ||
    file === generatedServiceWorkerEntry(options.buildDir) ||
    file.startsWith(`${join(options.srcDir, "sw")}${sep}`)
  )
}

import { fromVite } from "@hamur/vite-compat"

interface Context {
  emitFile(file: { type: "asset"; name: string; source: string }): string
  getFileName(referenceId: string): string
  warn(message: string): void
}

let outDir = ""

export default fromVite({
  name: "logo",
  enforce: "pre",
  apply: "build",
  config: () => ({ define: { __LOGO_VERSION__: JSON.stringify("2") } }),
  configResolved(config: { build: { outDir: string } }) {
    outDir = config.build.outDir
  },
  buildStart(this: Context) {
    const ref = this.emitFile({ type: "asset", name: "logo.svg", source: `<svg xmlns="http://www.w3.org/2000/svg"/>` })
    this.warn(`logo at /${this.getFileName(ref)}, written to ${outDir}`)
  },
})

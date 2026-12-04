import type { ClientComponentSource } from "./types.ts"

const q = JSON.stringify

/**
 * The `Adapter.clientComponent` module of an adapter whose runtime exports `clientComponent()` from `<runtime>/server` and
 * `clientComponent(load)` from `<runtime>/client`; the server module never names the component file, so its chunk exists only in the client build.
 */
export function clientComponentModule(
  { target, file }: ClientComponentSource,
  runtime: string,
): { contents: string; extension: string } {
  const from = `import { clientComponent } from ${q(`${runtime}/${target}`)};\n`
  const contents =
    target === "client" && file !== undefined
      ? `${from}export default clientComponent(() => import(${q(file)}));\n`
      : `${from}export default clientComponent();\n`
  return { contents, extension: ".js" }
}

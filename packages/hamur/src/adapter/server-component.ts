import type { ServerComponentSource } from "./types.ts"

const q = JSON.stringify

/**
 * The `Adapter.serverComponent` module of an adapter whose runtime exports `serverComponent(name, component)` from
 * `<runtime>/server` and `serverComponent(name)` from `<runtime>/client`; the client module never names the component file.
 */
export function serverComponentModule(
  { name, target, file }: ServerComponentSource,
  runtime: string,
): { contents: string; extension: string } {
  const from = `import { serverComponent } from ${q(`${runtime}/${target}`)};\n`
  const contents =
    target === "server" && file !== undefined
      ? `${from}import component from ${q(file)};\nexport default serverComponent(${q(name)}, component);\n`
      : `${from}export default serverComponent(${q(name)});\n`
  return { contents, extension: ".js" }
}

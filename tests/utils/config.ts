/** `config`, the text of a `hamur.config.ts`, with `calls` first in its `use` list; the list is added when it has none. */
export function withUse(config: string, ...calls: string[]): string {
  const list = calls.join(", ")
  if (/\buse: \[/.test(config)) return config.replace(/\buse: \[/, () => `use: [${list}, `)
  return config.replace(/export default (?:defineConfig\((?:\(\) => \()?)?\{/, (open) => `${open}\n  use: [${list}],`)
}

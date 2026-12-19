const parsed = (value: unknown): string => `JSON.parse(${JSON.stringify(JSON.stringify(value))});\n`

/** A module whose default export is `value`, with the `named` exports, for the server bundle: an engine reads the one string of `JSON.parse` faster than the same data as an object literal. */
export const dataModule = (value: unknown, named: Record<string, unknown> = {}): string =>
  [
    `export default ${parsed(value)}`,
    ...Object.entries(named).map(([name, item]) => `export const ${name} = ${parsed(item)}`),
  ].join("")

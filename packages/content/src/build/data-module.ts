/** A module whose default export is `value`, for the server bundle: an engine reads the one string of `JSON.parse` faster than the same data as an object literal. */
export const dataModule = (value: unknown): string =>
  `export default JSON.parse(${JSON.stringify(JSON.stringify(value))});\n`

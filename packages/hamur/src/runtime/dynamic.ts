/** The lookup a variable `import()` becomes; `glob` holds one loader per file of its pattern. */
export function __hamurDynamicImport<T = unknown>(
  glob: Readonly<Record<string, () => Promise<T>>>,
  key: string,
): Promise<T> {
  if (!Object.hasOwn(glob, key)) return Promise.reject(new Error(`Unknown variable dynamic import: ${key}`))
  return glob[key]!()
}

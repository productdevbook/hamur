/** The merged options of the module named `name` in the tree, before its defaults; `undefined` when the app does not use it. */
export function optionsOf(
  config: { modules: readonly { "~use": unknown; options: object }[] },
  name: string,
): Record<string, unknown> | undefined {
  return config.modules.find((use) => (use["~use"] as { meta?: { name?: string } }).meta?.name === name)?.options as
    Record<string, unknown> | undefined
}

/** `.hamur/types/scripts.d.ts`, the names `useScripts()` returns: a built-in registry entry with its SDK type, any other name `unknown`. */
export function typesTemplate(builtIn: readonly string[], others: readonly string[]): string {
  const rows = [
    ...builtIn.map(
      (name) => `    ${JSON.stringify(name)}: import("@hamur/scripts").ScriptRegistryApis[${JSON.stringify(name)}];`,
    ),
    ...others.map((name) => `    ${JSON.stringify(name)}: unknown;`),
  ]
  if (rows.length === 0) return "export {};\n"
  return `declare module "@hamur/scripts" {\n  interface HamurScripts {\n${rows.join("\n")}\n  }\n}\nexport {};\n`
}

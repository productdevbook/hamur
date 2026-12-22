/** What the module picker of the home page needs of one module. */
export interface PickedModule {
  name: string
  /** The code of its options. */
  options: string
  kind: string
  react: boolean
}

const escape = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;")
const camel = (name: string): string => name.replace(/-(.)/g, (_, letter: string) => letter.toUpperCase())
const mark = (kind: string, text: string): string => `<i class="${kind}">${text}</i>`
const quoted = (text: string): string => mark("s", `"${text}"`)
const importLine = (what: string, from: string): string =>
  `${mark("k", "import")} ${what} ${mark("k", "from")} ${quoted(from)}\n`

const LINE = 90

/** The command that adds the modules, what it prints in a React app, and the config after it, as HTML. */
export function moduleSetup(picked: PickedModule[]): { command: string; output: string; config: string } {
  const names = picked.map(({ name }) => name)
  const refused = picked.filter(({ react }) => !react)
  const used = refused.length ? [] : picked.filter(({ kind }) => kind === "module")
  const calls = used.map(({ name, options }) => `${mark("f", camel(name))}(${escape(options)})`)
  const use = calls.join(", ").length > LINE ? `\n    ${calls.join(",\n    ")},\n  ` : calls.join(", ")
  return {
    command: `hamur module ${names.length ? `add ${names.join(" ")}` : "search"}`,
    output: refused.length
      ? refused.map(({ name }) => `@hamur/${name} supports html; this app uses react`).join("\n")
      : picked
          .map(({ name, kind }) =>
            kind === "module"
              ? `Added @hamur/${name} to hamur.config.ts`
              : `@hamur/${name} is not a module, so hamur.config.ts is unchanged.`,
          )
          .join("\n") || "Lists the first-party modules, then the npm packages with the keyword hamur-module",
    config: `${importLine("{ defineConfig }", "hamur")}${used.map(({ name }) => importLine(camel(name), `@hamur/${name}`)).join("")}
${mark("k", "export default")} ${mark("f", "defineConfig")}(() =&gt; ({
  framework: ${quoted("react")},
${use ? `  use: [${use}],\n` : ""}}))`,
  }
}

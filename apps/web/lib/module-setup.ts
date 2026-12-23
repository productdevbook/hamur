/** What the command and the config need of a module. */
export interface Setup {
  name: string
  kind: string
  /** The options an app starts with, as code. */
  options?: string | undefined
  /** The modules it cannot do without. */
  needs: string[]
  /** The one library it runs with, when React is not among its libraries. */
  only?: string | undefined
}

const camel = (name: string): string => name.replace(/-(.)/g, (_, letter: string) => letter.toUpperCase())

/** The modules after those they cannot do without, which the CLI does not add by itself. */
const withNeeds = (picked: Setup[]): Setup[] => [
  ...new Map(
    picked
      .flatMap((module) => [
        ...module.needs.map(
          (name) => picked.find((other) => other.name === name) ?? { name, kind: "module", needs: [] },
        ),
        module,
      ])
      .map((module) => [module.name, module]),
  ).values(),
]

export const addCommand = (picked: Setup[]): string =>
  `bunx hamur module ${
    picked.length
      ? `add ${withNeeds(picked)
          .map(({ name }) => name)
          .join(" ")}`
      : "search"
  }`

/** `hamur.config.ts` after the command that adds the modules. */
export function configCode(picked: Setup[]): string {
  const used = withNeeds(picked).filter(({ kind }) => kind === "module")
  const calls = used.map(({ name, options = "" }) => `${camel(name)}(${options})`)
  const list = calls.length > 2 ? `\n    ${calls.join(",\n    ")},\n  ` : calls.join(", ")
  return `import { defineConfig } from "hamur"
${used.map(({ name }) => `import ${camel(name)} from "@hamur/${name}"\n`).join("")}
export default defineConfig(() => ({
  framework: "${picked.find(({ only }) => only)?.only ?? "react"}",
${calls.length ? `  use: [${list}],\n` : ""}}))`
}

/** What the command prints in a React app. */
export function answer(picked: Setup[]): string {
  const refused = picked.filter(({ only }) => only)
  if (refused.length)
    return refused.map(({ name, only }) => `@hamur/${name} supports ${only}; this app uses react`).join("\n")
  return (
    withNeeds(picked)
      .map(({ name, kind }) =>
        kind === "module"
          ? `Added @hamur/${name} to hamur.config.ts`
          : `@hamur/${name} is not a module, so hamur.config.ts is unchanged.`,
      )
      .join("\n") || "Lists the first-party modules, then the npm packages with the keyword hamur-module"
  )
}

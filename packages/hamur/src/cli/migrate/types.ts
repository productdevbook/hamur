import type { Edit } from "../../build/source-scan.ts"

export type Status = "same" | "manual" | "none"

export type Match =
  /** `below` also matches every specifier under `from`: `$lib` and `$lib/utils`. */
  | { kind: "import"; from: string; name?: string; below?: true }
  /** `call` limits it to a use that is called: `h(`. */
  | { kind: "global"; name: string; side?: "app" | "server"; call?: true }
  | { kind: "call"; name: string }
  | { kind: "element"; name: string }
  | { kind: "attribute"; name: string }
  /** A read of a member, in code or in a template: `error.statusCode`. */
  | { kind: "property"; name: string }
  | { kind: "config"; key: string }
  | { kind: "module"; name: string }
  | { kind: "file"; glob: string }
  /** `below` also matches every package under the scope `name` and every deep import of `name`: `@fontsource/inter`, `next-intl/server`. */
  | { kind: "dependency"; name: string; below?: true }
  /** `name` is an exported name, or `async default`, an `async` default export; `files` limits it to the paths it matches. */
  | { kind: "export"; name: string; files?: RegExp }
  | { kind: "directive"; name: string }
  /** An import whose specifier ends in the query `?name`: `./photo.jpg?jsx`. */
  | { kind: "query"; name: string }

export type Rewrite =
  | { kind: "rename"; to: string }
  /** `below` also matches every specifier under `from`: `$lib` and `$lib/utils`. On a `module` row the `modules` entry becomes the default import of `from`. */
  | { kind: "import"; from: string; name?: string; below?: true }
  | { kind: "add-import"; from: string }
  | { kind: "key"; to: string }
  /** `transform` also runs over the file, for the files it creates. */
  | { kind: "move"; to: string; transform?: string }
  /** A `file` row's file: `--write` deletes it. */
  | { kind: "delete" }
  | { kind: "transform"; name: string }
  /** A config key, or an entry of `modules`, that the config no longer holds. */
  | { kind: "remove" }

export interface MigrationRow {
  match: Match
  /** The report's Hamur cell, as Markdown; `–` for `none`. */
  hamur: string
  status: Status
  /** Required for `manual` and `none`: one sentence without a full stop. */
  note?: string
  /** Never on a `none` row, except `remove`. */
  rewrite?: Rewrite
  /** For a `global` row: it applies when `dependencies` or `devDependencies` of the app lists one of these packages, which add the name. */
  when?: string[]
  /** For `none`: the item that would add it. */
  issue?: `C-${number}`
}

export interface MigrationSource {
  id: "nuxt" | "next" | "sveltekit" | "astro" | "qwik-city"
  /** The report's heading: "Nuxt", "Next.js", "SvelteKit", "Astro", "Qwik City". */
  name: string
  /** Config file names; the first that exists wins. */
  config: string[]
  /** The call whose first argument is the config when none of `config` exists, and the files that may hold it: `sveltekit({ … })` of `vite.config.ts`. */
  configCall?: { name: string; files: string[] }
  /** A dependency that recognises the app. */
  packages: string[]
  /** The directories, and root files, that are read besides the config and `package.json`; `""` is the whole app, without the folders that hold a `package.json` of their own. */
  dirs: string[]
  /** Names that are never read; `/name` is one only at the root. */
  skip: string[]
  /** File extensions besides the scripts, `.vue`, `.svelte` and `.astro` that are read: `.md` and `.mdx`, in which only `import` and `export … from` lines are code, and `.css`, which moves with the component that imports it. */
  extensions?: string[]
  /** Files of these extensions are binary: they are never read, `--write` moves them to `to(path)` byte for byte and points imports of them there, and the report lists them under "Not read" with that path. `*` is every extension that is not read as text. */
  assets?: { extensions: string[]; to: (path: string) => string | undefined }
  /** Packages of an older major of the source that stop the command before anything is read, and the message that names `dir` as the user typed it. */
  older?: { packages: string[]; message: (dir: string) => string }
  /** The message for a `dir` the source does not recognise, when it is not the usual one. */
  missing?: (dir: string) => string
  /** The import specifiers, and the package names, the source owns. */
  specifiers: RegExp
  rows: MigrationRow[]
  /** Corrects the file row of `path`, whose rewrite moves it to `to`: another target (with the status and note the move has, when they are not the row's), the reason it stays (`left`), or `false` when the file only looks like the convention. */
  place?: (
    path: string,
    to: string | undefined,
    paths: ReadonlySet<string>,
    texts: ReadonlyMap<string, string>,
  ) => { to: string; left?: string; status?: Status; note?: string } | false | undefined
  /** The specifier prefix the rewrite writes for the files of `dir` (`#app/` for `src/`), which become the files of `to` (`app`): after the moves such a specifier names the file's new path, and one that names a folder names the folder's `index` file. */
  alias?: { prefix: string; dir: string; to: string }
  /** Globs of files that `--write` reports and never rewrites. */
  leave?: string[]
  /** Reads `paths` of `tsconfig.json` or `jsconfig.json` into the `aliases` of each `SourceFile`. */
  aliases?: true
  /** `texts` is every file read, by its path. */
  transforms?: Record<string, (file: SourceFile, texts: ReadonlyMap<string, string>) => FixResult>
  /** Rewrites that run over every code file `--write` may change, with no row to name them: a prop the source and Hamur spell differently. */
  renames?: Record<string, (file: SourceFile) => FixResult>
}

export interface SourceFile {
  /** Relative to `dir`, with `/`. */
  path: string
  source: string
  /** The code ranges masked with `mask`, a template's comments and styles blanked, everything else as in `source`. */
  masked: string
  code: Array<{ start: number; end: number; lang: "ts" | "tsx" | "js" | "jsx" }>
  /** `.vue`, `.svelte` and `.astro` only. */
  template: Array<{ start: number; end: number }>
  /** For a source with `aliases`: each `paths` entry of the form `"@/*": ["./src/*"]` as its prefix (`@/`) and its folder from `dir` (`src`, `""` for `dir` itself). */
  aliases?: Array<{ prefix: string; dir: string }>
}

export interface FixResult {
  edits: Edit[]
  left: Array<{ at: number; reason: string }>
  /** Names the rewritten file now exports for the door, `server/index.ts`, which `--write` re-exports there. */
  door?: string[]
  /** Names the rewritten file now imports, merged into its imports as a row's are. */
  imports?: Array<{ from: string; name: string }>
  /** Names of the source that are, in this file, not what their rows write: the name `to` of `from`, or left for the reason `left`. */
  names?: Record<string, { to: string; from: string; note: string } | { left: string }>
  /** The default export of the rewritten file goes in `middleware` of `defineServer` in the door. */
  middleware?: true
  /** Imports the rewrite leaves unused, by the offset of their statement: the binding `name`, or the whole statement. */
  unused?: Array<{ at: number; name?: string }>
  /** Files the rewrite creates, relative to `dir`, each with the names it exports for the door. */
  files?: Array<{ path: string; text: string; door?: string[] }>
  /** The page, by its path before the moves, that shows the data of a handler in `files`: `write` puts the handler in its `reads`, and throws a `LeftError` for a page it cannot write, which leaves the whole rewrite. */
  page?: { path: string; write: (source: string) => string }
  /** What to look at in what the rewrite wrote, put after the row's note once it is written. */
  note?: string
  /** The transform of the same file this rewrite needs, and why it is left when that one is. */
  after?: { transform: string; reason: string }
}

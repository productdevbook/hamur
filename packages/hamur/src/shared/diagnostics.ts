export { DOCS_URL, DiagnosticError, diagnostic, diagnosticURL } from "./diagnostic-link.ts"

/** One row per diagnostic code; append-only, a row nothing writes any more is retired, never removed. */
export interface DiagnosticRow {
  readonly title: string
  /** The text each site writes after the code, `<name>` for a part that changes; left out where no site writes a fixed text. */
  readonly messages?: readonly string[]
  /** The command's own arguments cause it: the call must change, so the CLI exits with 2. Errors only. */
  readonly usage?: true
  readonly cause: string
  readonly fix: string
  readonly retired?: true
}

export const DIAGNOSTICS = {
  HAMUR_E0001: {
    title: "More than one adapter is installed",
    messages: ["Several Hamur adapters found: <found>. <hint>"],
    cause:
      "More than one `@hamur/adapter-<library>` package is in the app's `dependencies` or `devDependencies`, and `framework` is not set in the config. Hamur cannot tell which library the app uses.",
    fix: "Remove the adapters the app does not use, or set `framework` in `hamur.config.ts` to the one it does.",
  },
  HAMUR_E0002: {
    title: "No adapter is installed",
    messages: [
      "No Hamur adapter found (looked for @hamur/adapter-react, @hamur/adapter-vue, @hamur/adapter-preact, @hamur/adapter-svelte, @hamur/adapter-solid, @hamur/adapter-html, @hamur/adapter-angular and @hamur/adapter-qwik in dependencies and devDependencies). <hint>",
    ],
    cause:
      "No `@hamur/adapter-<library>` package is in the app's `dependencies` or `devDependencies`, and `framework` is not set in the config.",
    fix: "Install one adapter, for example `bun add @hamur/adapter-react`, or set `framework` in `hamur.config.ts`.",
  },
  HAMUR_E0003: {
    title: "A local layer cannot be found",
    messages: ['Cannot find the layer "<entry>" from <from>'],
    cause:
      "An `extends` entry that is a local path points at a folder that does not exist, counting from the file that lists it.",
    fix: "Fix the path, or install the package if the entry names one. A local layer is a folder with `hamur.config.ts`, `app/` or `server/`.",
  },
  HAMUR_E0004: {
    title: "An extends entry has the wrong shape",
    messages: ["extends[<index>] must be a string or [string, { auth?: string; install?: boolean }]"],
    cause: "An entry of `extends` is neither a string nor a `[string, options]` pair.",
    fix: 'Write each layer as a string, or as `["github:owner/repo", { auth, install }]` for a remote layer.',
    retired: true,
  },
  HAMUR_E0005: {
    title: "A local layer is given remote layer options",
    messages: ["extends[<index>]: options are for remote layers (github:, gitlab:, https:)"],
    cause:
      "A local layer is written as `[path, options]`. Only remote layers (`github:`, `gitlab:`, `https:`) take options.",
    fix: "Write the local layer as a plain string, or remove the options.",
    retired: true,
  },
  HAMUR_E0006: {
    title: "A remote layer's auth is not a string",
    messages: ["extends[<index>]: auth must be a string"],
    cause: "The `auth` option of a remote layer is not a string.",
    fix: "Set `auth` to the token as a string, for example `process.env.LAYER_TOKEN`.",
    retired: true,
  },
  HAMUR_E0007: {
    title: "A remote layer's install is not a boolean",
    messages: ["extends[<index>]: install must be a boolean"],
    cause: "The `install` option of a remote layer is not a boolean.",
    fix: "Set `install` to `true` or `false`, or remove it.",
    retired: true,
  },
  HAMUR_E0008: {
    title: "--config names a file that is not .ts, .js or .mjs",
    messages: ['--config must name a .ts, .js or .mjs file (got "<configFile>")'],
    usage: true,
    cause: "The `--config` flag names a file whose extension is not `.ts`, `.js` or `.mjs`.",
    fix: "Pass a config file with one of those extensions.",
  },
  HAMUR_E0009: {
    title: "The config file does not exist",
    messages: ["Config file not found: <file>"],
    cause: "The file given with `--config` does not exist.",
    fix: "Fix the path, or create the file.",
  },
  HAMUR_E0010: {
    title: "--set has no key=value",
    messages: ['--set needs key=value (got "<raw>")'],
    usage: true,
    cause: "A `--set` flag has no `=` in it.",
    fix: "Write `--set key=value`, for example `--set server.port=4000`.",
  },
  HAMUR_E0011: {
    title: "A key=value setting cannot be parsed",
    messages: ["--set <raw>: <parsed>"],
    cause:
      "A `--set` value, or a line of an rc file, has a key that cannot be read as a config path or a value that cannot be parsed. The message after the colon says which.",
    fix: "Fix the key or the value named in the message.",
  },
  HAMUR_E0012: {
    title: "--set names a $ block",
    messages: ["--set <first>: blocks are read from the config file"],
    usage: true,
    cause:
      "A `--set` key starts with `$`. The `$production` and `$development` blocks are read from the config file only.",
    fix: "Put the block in `hamur.config.ts` and set the key there.",
  },
  HAMUR_E0013: {
    title: "--set names a key the command line cannot change",
    messages: ["--set <first>: <FIXED_BY_SET>"],
    usage: true,
    cause:
      "A `--set` key is `rootDir`, `extends` or `dev`. Layers load, and the root is fixed, before `--set` applies.",
    fix: "Pass the root as the `[root]` argument, or set `extends` and `dev` in the config file.",
  },
  HAMUR_E0014: {
    title: "The config file fails to load",
    messages: ["Cannot load <basename>:\n<describeLoadFailure>"],
    cause:
      "Importing `hamur.config.ts` (or `.js`, `.mjs`) threw. The lines after the colon say why, for example a syntax error or a missing import.",
    fix: "Fix the error the message shows, then run the command again.",
  },
  HAMUR_E0015: {
    title: "The config file default-exports no config object",
    messages: ["<basename> must default-export a config object"],
    cause: "The config file ran but its default export is not an object.",
    fix: "Export the config with `export default defineConfig({ … })` or `export default { … }`.",
  },
  HAMUR_E0016: {
    title: "The root directory does not exist",
    messages: ["Root directory not found: <rootDir>", "Root directory not found: <given>"],
    cause: "The root directory given to `hamur upgrade` or `hamur cleanup` does not exist.",
    fix: "Pass a directory that exists, or run the command from the app's folder.",
  },
  HAMUR_E0017: {
    title: "The root is not a directory",
    messages: ["Root is not a directory: <rootDir>"],
    cause: "The root given to a command is a file, not a folder.",
    fix: "Pass the folder that holds the app's `package.json`.",
  },
  HAMUR_E0018: {
    title: "The config holds invalid values",
    messages: ["Invalid config (<file>):\n<problems>", "Invalid config (<file>):\n<listProblems>"],
    cause: "The merged config has one or more values the schema refuses. Each problem is a line under the first.",
    fix: "Fix every line the message lists. Each line names the key and what it expects.",
  },
  HAMUR_E0019: {
    title: "app.head.titleTemplate is a function in the config",
    messages: [
      "app.head.titleTemplate must be a string in hamur.config.ts; use useHead({ titleTemplate }) for a function",
    ],
    cause:
      "`app.head.titleTemplate` is a function in `hamur.config.ts`. A function cannot be written to the build's data.",
    fix: 'Use a string in the config, such as `"%s - My app"`. Use `useHead({ titleTemplate })` in a page or plugin for a function.',
  },
  HAMUR_E0020: {
    title: "A vercel or netlify option has the wrong type",
    messages: [
      "<platform>.functions must be an object",
      "<platform>.config must be an object",
      "<platform>.config.images must be an object",
    ],
    cause: "`vercel.functions`, `vercel.config`, `netlify.functions` or `netlify.config` is not an object.",
    fix: "Make the option an object, or remove it.",
  },
  HAMUR_E0021: {
    title: "experimental.svelteAsync is set without svelte",
    messages: [
      'experimental.svelteAsync needs svelte as the framework or in experimental.islandLibraries (framework is "<framework>")',
    ],
    cause:
      "`experimental.svelteAsync` is set, but svelte is neither the app's framework nor in `experimental.islandLibraries`.",
    fix: "Remove the option, use `@hamur/adapter-svelte`, or list svelte in `experimental.islandLibraries`.",
  },
  HAMUR_E0022: {
    title: "experimental.reactCompiler is set without react",
    messages: [
      'experimental.reactCompiler needs react as the framework or in experimental.islandLibraries (framework is "<framework>")',
    ],
    cause:
      "`experimental.reactCompiler` is set, but react is neither the app's framework nor in `experimental.islandLibraries`.",
    fix: "Remove the option, use `@hamur/adapter-react`, or list react in `experimental.islandLibraries`.",
  },
  HAMUR_E0023: {
    title: "The react option is set without the react adapter",
    messages: ['react needs the react adapter (framework is "<framework>")'],
    cause: "The `react` option is set, but the app's adapter is not react.",
    fix: "Remove the option, or use `@hamur/adapter-react`.",
  },
  HAMUR_E0024: {
    title: "Trusted Types are on with the solid adapter",
    messages: [
      "server.csp.trustedTypes is not supported with @hamur/adapter-solid: solid-js assigns template strings to innerHTML without a Trusted Types policy",
    ],
    cause:
      "`server.csp.trustedTypes` is on and the adapter is solid. solid-js assigns template strings to `innerHTML` without a Trusted Types policy, so the browser would block the page.",
    fix: "Turn `server.csp.trustedTypes` off for a solid app.",
    retired: true,
  },
  HAMUR_E0025: {
    title: "Client trace reports are on without server tracing",
    messages: ["server.clientReports.traces needs server.tracing"],
    cause:
      "`server.clientReports.traces` is on, but `server.tracing` is not. Client trace reports have no server trace to join.",
    fix: "Set `server.tracing`, or turn `server.clientReports.traces` off.",
  },
  HAMUR_E0026: {
    title: "Hash pages with strict-dynamic need build.sri",
    messages: [
      "server.csp.strictDynamic on hash pages needs build.sri; set build.sri or server.csp.strictDynamic: false",
    ],
    cause:
      "`server.csp.strictDynamic` is on for pages that use script hashes, and `build.sri` is `false`. A hash page needs the integrity hashes of its scripts.",
    fix: "Remove `build.sri: false`, or set `server.csp.strictDynamic: false`.",
  },
  HAMUR_E0027: {
    title: "Inline styles are on while the CSP refuses them",
    messages: [
      "build.inlineStyles needs 'unsafe-inline' in style-src or server.csp.mode \"nonce\": the hash of an inline style is not written",
    ],
    cause:
      "`build.inlineStyles` is on, but the CSP does not allow the styles it inlines: `style-src` has no `'unsafe-inline'` and `server.csp.mode` is not `\"nonce\"`. The hash of an inline style is not written.",
    fix: "Add `'unsafe-inline'` to `style-src`, set `server.csp.mode` to `\"nonce\"`, or turn `build.inlineStyles` off.",
  },
  HAMUR_E0028: {
    title: "An inline client bundle needs ssr: false and the static preset",
    messages: ['build.clientBundle "inline" needs ssr: false and the static preset'],
    cause:
      '`build.clientBundle: "inline"` is set, but the app is rendered on the server or the preset is not `static`. An inline bundle is a single HTML file.',
    fix: "Set `ssr: false` and use the `static` preset, or choose another `build.clientBundle`.",
  },
  HAMUR_E0029: {
    title: "An inline client bundle needs hash history",
    messages: ['build.clientBundle "inline" needs app.history "hash"'],
    cause:
      '`build.clientBundle: "inline"` is set and `app.history` is not `"hash"`. A single file has no other URLs to load.',
    fix: 'Set `app.history` to `"hash"`.',
  },
  HAMUR_E0030: {
    title: "Lazy route discovery is on with a single client bundle",
    messages: ['build.clientBundle "<bundle>" needs app.routeDiscovery "initial": lazy discovery loads route chunks'],
    cause:
      "A single client bundle (`build.clientBundle` other than the default) is set with lazy route discovery. Lazy discovery loads route chunks, which a single bundle does not have.",
    fix: 'Set `app.routeDiscovery` to `"initial"`, or use the default client bundle.',
  },
  HAMUR_E0031: {
    title: "A runtime base URL needs a preset that serves its own files",
    messages: [
      'experimental.runtimeBaseURL needs a preset that serves its own files (bun, node); preset "<resolved>" does not',
    ],
    cause: "`experimental.runtimeBaseURL` is set with a preset that does not serve its own files.",
    fix: "Use the `bun` or `node` preset, or remove the option.",
  },
  HAMUR_E0032: {
    title: "The SPA loading template file does not exist",
    messages: ["app.spaLoadingTemplate file not found: <named>"],
    cause: "`app.spaLoadingTemplate` names a file that does not exist.",
    fix: "Fix the path, or create the file.",
  },
  HAMUR_E0033: {
    title: "The dotenv file does not exist",
    messages: ["Dotenv file not found: <file>"],
    cause: "A dotenv file named by the command line or the config does not exist.",
    fix: "Create the file or fix its name.",
  },
  HAMUR_E0034: {
    title: "The mode is not a valid name",
    messages: ['Invalid mode "<mode>"; use letters, digits, "-" and "_", not starting with "-"'],
    usage: true,
    cause:
      "The mode (`--mode`) has characters other than letters, digits, `-` and `_`, or starts with `-`. The mode is part of the `.env.<mode>` file name.",
    fix: "Use a mode such as `staging`.",
  },
  HAMUR_E0035: {
    title: "An rc file line has no key=value",
    messages: ['expected key=value (got "<line>")'],
    cause: "A line of an rc file is not `key=value`, a comment or empty.",
    fix: "Write the line as `key=value`.",
  },
  HAMUR_E0036: {
    title: "An rc file sets a key that belongs in the config",
    messages: [
      '"<parsed>" cannot be set in an rc file; it holds developer settings (<RC_KEYS>); set it in hamur.config.ts',
    ],
    cause: "An rc file sets a key that is not one of the developer settings it allows.",
    fix: "Set the key in `hamur.config.ts`. The message lists the keys the rc file accepts.",
  },
  HAMUR_E0037: {
    title: "An rc file cannot be read",
    messages: ["Cannot read <shown>: <error>"],
    cause: "An rc file exists, but reading it failed. The message ends with the system's reason.",
    fix: "Fix the file's permissions or its type, then run the command again.",
  },
  HAMUR_E0038: {
    title: "The redirects file cannot be read",
    messages: ["redirects: cannot read <shown> (<as>)"],
    cause:
      "The redirects file named in the config cannot be read. The message gives the system's code, for example `ENOENT`.",
    fix: "Fix the path in the redirects option, or create the file.",
  },
  HAMUR_E0039: {
    title: "A redirect's from is not an app path",
    messages: ['from "<from>" must be an app path starting with "/"'],
    cause: "A redirect's `from` does not start with `/`.",
    fix: "Write `from` as an app path such as `/old`.",
  },
  HAMUR_E0040: {
    title: "A redirect's from has a query",
    messages: ['from "<from>" has a query; a redirect matches the path only'],
    cause: "A redirect's `from` has a `?` query. A redirect matches the path only.",
    fix: "Remove the query from `from`.",
  },
  HAMUR_E0041: {
    title: "A redirect's from is a pattern",
    messages: ['from "<from>" is not an exact path; use routeRules for patterns'],
    cause: "A redirect's `from` holds a pattern (`*`, `:name`). The redirects file takes exact paths.",
    fix: "Use `routeRules` for a pattern.",
  },
  HAMUR_E0042: {
    title: "A redirect's to has a wildcard",
    messages: ['to "<to>" has a wildcard; use routeRules for patterns'],
    cause: "A redirect's `to` holds a `*` wildcard.",
    fix: "Write the exact target, or use `routeRules` for a pattern.",
  },
  HAMUR_E0043: {
    title: "A redirect's status is not a redirect status",
    messages: [
      "status <status> is not a redirect status; use 301, 302, 307 or 308",
      "status <written> is not a redirect status; use 301, 302, 307 or 308",
    ],
    cause: "A redirect's `status` is not one of 301, 302, 307 and 308.",
    fix: "Use one of those four, or leave `status` out.",
  },
  HAMUR_E0044: {
    title: "A redirect's to is not a valid target",
    cause:
      "A redirect's `to` is neither an app path nor an absolute URL that can be used as a `Location` header. The message is the reason.",
    fix: "Write `to` as an app path starting with `/`, or as a full `https://` URL.",
  },
  HAMUR_E0045: {
    title: "A redirect's to holds a control character",
    messages: ['to "<to>" holds a control character, which a Location header cannot carry'],
    cause: "A redirect's `to` holds a control character. A `Location` header cannot carry one.",
    fix: "Remove the character from `to`.",
  },
  HAMUR_E0046: {
    title: "A redirect's to holds a lone surrogate",
    messages: ['to "<to>" holds a lone surrogate, which a Location header cannot carry'],
    cause: "A redirect's `to` holds a lone surrogate character, which cannot be written to a header.",
    fix: "Fix the text of `to`.",
  },
  HAMUR_E0047: {
    title: "A redirect is listed twice",
    messages: ['"<from>" is listed twice (<kind> <first> and <number>)'],
    cause: "The same `from` is listed twice in the redirects.",
    fix: "Keep one entry per path.",
  },
  HAMUR_E0048: {
    title: "The redirects JSON file is not valid JSON",
    cause: "The redirects file ends in `.json` but its text is not valid JSON. The message is the parser's reason.",
    fix: "Fix the JSON.",
  },
  HAMUR_E0049: {
    title: "The redirects JSON file holds no array",
    messages: ["<shown> must hold an array of { from, to, status? }"],
    cause: "The redirects JSON file holds something other than an array.",
    fix: "Make the file one array of `{ from, to, status? }` objects.",
  },
  HAMUR_E0050: {
    title: "A redirects JSON entry has the wrong shape",
    messages: ["<place> must be { from: string, to: string, status?: 301 | 302 | 307 | 308 }"],
    cause: "An entry of the redirects JSON file is not `{ from: string, to: string, status? }`.",
    fix: "Fix the entry named in the message.",
  },
  HAMUR_E0051: {
    title: "The redirects CSV file has a wrong header",
    messages: ["the header must be from,to or from,to,status"],
    cause: "The first line of the redirects CSV file is not `from,to` or `from,to,status`.",
    fix: "Start the file with one of those headers.",
  },
  HAMUR_E0052: {
    title: "A redirects CSV line has the wrong number of fields",
    messages: ["<place> must hold <header>"],
    cause: "A line of the redirects CSV file has more or fewer fields than its header.",
    fix: "Give every line the fields of the header.",
  },
  HAMUR_E0053: {
    title: "A remote layer spec is malformed",
    messages: ['Layer "<entry>" must be <value>:<owner>/<repo>[/<subdir>][#<ref>]'],
    cause: "A remote layer in `extends` is not written as `<provider>:<owner>/<repo>[/<subdir>][#<ref>]`.",
    fix: "Write it in that form, for example `github:owner/repo/layer#main`.",
    retired: true,
  },
  HAMUR_E0054: {
    title: "A remote layer URL is not a valid https URL",
    messages: ['Layer "<display>" is not a valid https: URL'],
    cause: "A remote layer with an `https:` spec has a URL that cannot be parsed, or whose scheme is not `https:`.",
    fix: "Write a valid `https://` URL.",
    retired: true,
  },
  HAMUR_E0055: {
    title: "A remote layer URL holds credentials",
    messages: ['Layer "<display>" has credentials in its URL; pass the token as auth'],
    cause: "The URL of a remote layer has a user name or password in it.",
    fix: "Remove the credentials from the URL and give the token with the `auth` option.",
    retired: true,
  },
  HAMUR_E0056: {
    title: "A remote layer cannot be downloaded",
    messages: ['Cannot download the layer "<display>": <value>'],
    cause: "Fetching the archive of a remote layer failed. The message ends with the reason, such as an HTTP status.",
    fix: "Check the spec, the network and the token (`auth`), then try again.",
    retired: true,
  },
  HAMUR_E0057: {
    title: "A remote layer archive is too large to download",
    messages: ['Cannot download the layer "<display>": the archive is larger than <value> bytes'],
    cause: "The archive of a remote layer is larger than the download limit.",
    fix: "Use a smaller layer, or a subfolder of the repository (`github:owner/repo/layer`).",
    retired: true,
  },
  HAMUR_E0058: {
    title: "A remote layer archive is too large unpacked",
    messages: ['Layer archive "<display>" is larger than <value> bytes unpacked'],
    cause: "The unpacked archive of a remote layer is larger than the unpacked limit.",
    fix: "Use a smaller layer.",
    retired: true,
  },
  HAMUR_E0059: {
    title: "A remote layer archive holds too many files",
    messages: ['Layer archive "<display>" has more than <value> files'],
    cause: "A remote layer's archive holds more files than the limit.",
    fix: "Use a smaller layer.",
    retired: true,
  },
  HAMUR_E0060: {
    title: "A remote layer archive holds an unsafe path",
    messages: [
      'Layer archive "<display>" has an unsafe path "<value>"',
      'Layer archive "<display>" has an unsafe path "<path>"',
    ],
    cause: "A path in a remote layer's archive is absolute or leaves the layer with `..`. The archive is refused.",
    fix: "Use a layer whose archive holds only paths below its folder.",
    retired: true,
  },
  HAMUR_E0061: {
    title: "A remote layer archive holds a link",
    messages: ['Layer archive "<display>" has a symbolic or hard link "<value>"'],
    cause: "A remote layer's archive holds a symbolic or hard link. The archive is refused.",
    fix: "Remove the link from the layer's repository.",
    retired: true,
  },
  HAMUR_E0062: {
    title: "A remote layer archive holds an entry that is not a file or a folder",
    messages: ['Layer archive "<display>" has "<value>", which is not a file or a folder'],
    cause: "A remote layer's archive holds an entry that is not a regular file or a folder.",
    fix: "Remove the entry from the layer's repository.",
    retired: true,
  },
  HAMUR_E0063: {
    title: "A remote layer archive holds no layer",
    messages: ['Layer archive "<display>" has no hamur.config.ts, app/ or server/ at its root'],
    cause:
      "A remote layer's archive has no `hamur.config.ts`, `app/` or `server/` at its root (or in the subfolder named in the spec).",
    fix: "Point the spec at the folder that is the layer.",
    retired: true,
  },
  HAMUR_E0064: {
    title: "A remote layer cannot be written to disk",
    messages: ['Layer "<display>": cannot write <path> (<reasonOf>)'],
    cause: "Hamur could not write the unpacked layer to disk. The message ends with the system's reason.",
    fix: "Check the permissions and free space of the layer cache folder.",
    retired: true,
  },
  HAMUR_E0065: {
    title: "A remote layer's package.json is not valid JSON",
    messages: ['Layer "<display>": package.json is not valid JSON (<reasonOf>)'],
    cause: "A remote layer has a `package.json` that is not valid JSON.",
    fix: "Fix the file in the layer's repository.",
    retired: true,
  },
  HAMUR_E0066: {
    title: "A remote layer's install fails",
    messages: ['Layer "<display>": bun install exited <code>'],
    cause: "`install: true` is set for a remote layer and `bun install` in its folder exited with an error.",
    fix: "Run `bun install` in the layer's folder to see the error, or set `install: false`.",
    retired: true,
  },
  HAMUR_E0067: {
    title: "A flag has no value",
    messages: ["<flag> needs a value"],
    usage: true,
    cause: "A command-line flag that takes a value is the last argument, or is followed by another flag.",
    fix: "Give the flag a value, for example `--port 4000`.",
  },
  HAMUR_E0068: {
    title: "A command gets an argument it does not take",
    messages: ["Unexpected argument: <positionals>", "Unexpected argument: <rest>"],
    usage: true,
    cause: "A command got a positional argument it does not take.",
    fix: "Remove the argument.",
  },
  HAMUR_E0069: {
    title: "--log-level is not a log level",
    messages: ['--log-level must be one of <LEVELS> (got "<logLevel>")'],
    usage: true,
    cause: "The value of `--log-level` is not one of the levels the message lists.",
    fix: "Use one of the listed levels.",
  },
  HAMUR_E0070: {
    title: "The CLI cannot edit the config file",
    messages: [
      '<reason>; add "<entry>" to <key> in hamur.config.ts yourself',
      '<reason>; add <name> (import <name> from "<specifier>") to modules in hamur.config.ts yourself',
    ],
    cause:
      "`hamur module add` could not edit `hamur.config.ts` itself, because the config is not a plain object literal the command can read. The message gives the reason first.",
    fix: "Add the entry to the list named in the message by hand.",
  },
  HAMUR_E0071: {
    title: "--docker is used with a preset other than bun or node",
    messages: ["--docker needs the bun or node preset"],
    cause:
      "`--docker` writes a Dockerfile that runs the server output with Bun or Node, and the other presets build for a platform that runs the output itself.",
    fix: "Use the `bun` or `node` preset, or leave `--docker` out.",
  },
  HAMUR_E0072: {
    title: "--open is not an app path",
    messages: ['--open must be a path starting with "/" (got "<open>")'],
    usage: true,
    cause: "The value of `--open` does not start with `/`.",
    fix: "Pass an app path such as `--open /about`.",
  },
  HAMUR_E0073: {
    title: "A command has no such subcommand",
    messages: [
      'Unknown command "hamur seo<command>"; use audit',
      'Unknown command "hamur module<sub>"; use add or search',
      'Unknown command "hamur i18n<command>"; use extract',
      'Unknown command "hamur task<command>"; use list, run, failed or retry',
    ],
    usage: true,
    cause: "A command that has subcommands got one it does not know.",
    fix: "Use a subcommand the message lists.",
  },
  HAMUR_E0074: {
    title: "hamur seo audit finds no prerendered HTML",
    messages: ["No prerendered HTML in .output/public; run hamur generate first"],
    cause: "`hamur seo audit` reads the prerendered HTML in `.output/public`, and the folder has none.",
    fix: "Run `hamur generate` first.",
  },
  HAMUR_E0075: {
    title: "--archive is combined with --watch",
    messages: ["--archive cannot be combined with --watch"],
    usage: true,
    cause: "`--archive` is used together with `--watch`.",
    fix: "Use one of them.",
  },
  HAMUR_E0076: {
    title: "--docker is combined with --watch",
    messages: ["--docker cannot be combined with --watch"],
    usage: true,
    cause: "`--docker` is used together with `--watch`.",
    fix: "Use one of them.",
  },
  HAMUR_E0077: {
    title: "--analyze is given an unknown format",
    messages: ['--analyze takes html or json (got "<mode>")'],
    usage: true,
    cause: "`--analyze` is given a value other than `html` or `json`.",
    fix: "Use `--analyze=html` or `--analyze=json`.",
  },
  HAMUR_E0078: {
    title: "--insights is used without --analyze=html",
    messages: ["--insights needs --analyze=html"],
    usage: true,
    cause: "`--insights` reads the analysis that `--analyze=html` writes; without that mode there is none to read.",
    fix: "Add `--analyze=html`.",
  },
  HAMUR_E0079: {
    title: "The --insights file does not exist",
    messages: ["--insights <file> does not exist"],
    cause: "The file given to `--insights` does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E0080: {
    title: "The --insights file cannot be read",
    cause: "The `--insights` file exists but cannot be used. The message is the reason.",
    fix: "Fix the file, or leave `--insights` out.",
  },
  HAMUR_E0081: {
    title: "--routes holds an invalid pattern",
    usage: true,
    cause: "A pattern of `--routes` cannot be read as a route pattern. The message says why.",
    fix: "Fix the pattern named in the message.",
  },
  HAMUR_E0082: {
    title: "--check-links is passed to hamur generate",
    messages: ["--check-links is a hamur build flag; hamur generate checks links while it prerenders"],
    usage: true,
    cause: "`--check-links` is passed to `hamur generate`, which checks links while it prerenders anyway.",
    fix: "Remove the flag, or use `hamur build --check-links`.",
  },
  HAMUR_E0083: {
    title: "--routes matches no page",
    messages: ['--routes "<values>" matches no page'],
    cause: "None of the page routes matches the value of `--routes`.",
    fix: "Pass a route of the app, such as `--routes /about`.",
  },
  HAMUR_E0084: {
    title: "hamur typecheck runs under Yarn Plug'n'Play",
    messages: [
      "Yarn Plug'n'Play is not supported by hamur typecheck (it looks for node_modules/<checker>); set nodeLinker: node-modules",
    ],
    cause:
      "The app uses Yarn Plug'n'Play and has no `node_modules` folder, where `hamur typecheck` looks for the type checker.",
    fix: "Set `nodeLinker: node-modules` in the Yarn config.",
  },
  HAMUR_E0085: {
    title: "The type checker is not installed",
    cause: "The type checker package (`typescript`, or the checker the app's adapter needs) is not in `node_modules`.",
    fix: "Install the package the message names.",
  },
  HAMUR_E0086: {
    title: "The type checker package has no binary",
    messages: ["<checker> in <directory> has no <checker> binary"],
    cause: "The package of the type checker is installed, but its `package.json` has no `bin` entry for the checker.",
    fix: "Reinstall the package, or install a version that has the binary.",
  },
  HAMUR_E0087: {
    title: "The type checker finds no Node on PATH",
    messages: ["<checker> needs Node ≥ 24 on PATH (the only node found is Bun's, under which it checks nothing)"],
    cause:
      "The type checker needs Node 24 or later on `PATH`. The only `node` found is the one Bun provides, and under it the checker checks nothing.",
    fix: "Install Node 24 or later and put it on `PATH`.",
  },
  HAMUR_E0088: {
    title: "hamur typecheck finds no tsconfig.json",
    messages: ["<tsconfig> does not exist; hamur typecheck checks the project it describes (hamur init writes one)"],
    cause: "`hamur typecheck` checks the project a `tsconfig.json` describes, and the app has none.",
    fix: "Create `tsconfig.json`; `hamur init` writes one.",
  },
  HAMUR_E0089: {
    title: "The output was built with another mode",
    messages: [
      "<config> was built with --mode <built>; run `hamur preview --mode <built>` or rebuild with --mode <options>",
    ],
    cause: "The folder was built with one `--mode` and `hamur preview` is given another.",
    fix: "Run `hamur preview --mode <built mode>`, or build again with the mode you want.",
  },
  HAMUR_E0090: {
    title: "The preset has no local preview runner",
    messages: ['hamur preview --check has no local runner for the "<preset>" preset; its preview command is: <preset>'],
    cause:
      "`hamur preview --check` runs the output on this machine, and the preset has no local runner. The message names the preset's own preview command.",
    fix: "Run the preset's preview command from the message.",
  },
  HAMUR_E0091: {
    title: "A static output has no index.html to preview",
    messages: ["Nothing to preview: <publicDir> has no index.html. Run `hamur generate` first"],
    cause: "The `static` output has no `index.html` in its public folder.",
    fix: "Run `hamur generate` first.",
  },
  HAMUR_E0092: {
    title: "The server entry to preview does not exist",
    messages: ["Nothing to preview: <entry> does not exist. Run `hamur build` first"],
    cause: "The server entry of the build does not exist.",
    fix: "Run `hamur build` first.",
  },
  HAMUR_E0093: {
    title: "The preview archive cannot be read",
    messages: ['Cannot read archive "<file>": <error>', 'Cannot read archive "<file>": <value>'],
    cause: "The archive given to `hamur preview` cannot be opened or unpacked. The message ends with the reason.",
    fix: "Check that the file is a `.tar.gz` made with `hamur build --archive`.",
  },
  HAMUR_E0094: {
    title: "The preview archive holds an unsafe path",
    messages: ['Archive "<file>" has an unsafe path "<value>"', 'Archive "<file>" has an unsafe path "<name>"'],
    cause: "A path in the preview archive is absolute or leaves the folder with `..`. The archive is refused.",
    fix: "Build the archive again with `hamur build --archive`.",
  },
  HAMUR_E0095: {
    title: "The preview archive holds a link",
    messages: ['Archive "<file>" has a symbolic or hard link "<value>"'],
    cause: "The preview archive holds a symbolic or hard link. The archive is refused.",
    fix: "Build the archive again with `hamur build --archive`.",
  },
  HAMUR_E0096: {
    title: "The preview archive holds an entry that is not a file or a folder",
    messages: ['Archive "<file>" has an entry that is not a file or a folder "<value>"'],
    cause: "The preview archive holds an entry that is not a regular file or a folder.",
    fix: "Build the archive again with `hamur build --archive`.",
  },
  HAMUR_E0097: {
    title: "The preview archive is too large unpacked",
    messages: ['Archive "<file>" is larger than <value> bytes unpacked'],
    cause: "The unpacked preview archive is larger than the limit.",
    fix: "Preview the build output folder instead of the archive.",
  },
  HAMUR_E0098: {
    title: "The preview archive holds too many files",
    messages: ['Archive "<file>" has more than <value> files'],
    cause: "The preview archive holds more files than the limit.",
    fix: "Preview the build output folder instead of the archive.",
  },
  HAMUR_E0099: {
    title: "The preview archive does not exist",
    messages: ["Archive not found: <path>"],
    cause: "The archive path given to `hamur preview` does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E0100: {
    title: "The preview archive has no hamur.json",
    messages: ['Archive "<file>" has no hamur.json at its root'],
    cause: "The preview archive has no `hamur.json` at its root, so it is not a Hamur build.",
    fix: "Make the archive with `hamur build --archive`.",
  },
  HAMUR_E0101: {
    title: "--port is not a port number",
    messages: ["Invalid port: <values>", "Invalid --port: <values>"],
    usage: true,
    cause: "The value of `--port` is not an integer from 0 to 65535.",
    fix: "Pass a port number.",
  },
  HAMUR_E0102: {
    title: "The command needs a module that is not installed",
    messages: ["hamur i18n needs @hamur/i18n (bun add @hamur/i18n, then add it to modules)"],
    cause: "`hamur i18n` runs code of `@hamur/i18n`, which cannot be resolved from the app.",
    fix: "Install `@hamur/i18n` and add it to `modules`.",
  },
  HAMUR_E0103: {
    title: "hamur inspect has no file",
    messages: ["hamur inspect needs a file such as app/pages/index.vue"],
    usage: true,
    cause: "`hamur inspect` is run without a file.",
    fix: "Pass a file such as `app/pages/index.vue`.",
  },
  HAMUR_E0104: {
    title: "--target is neither client nor server",
    messages: ['--target must be "client" or "server" (got "<target>")'],
    usage: true,
    cause: "The value of `--target` is not `client` or `server`.",
    fix: "Use one of the two.",
  },
  HAMUR_E0105: {
    title: "hamur inspect names a file that is not a module of the app",
    messages: ["hamur inspect: <file> is not a module of this app"],
    cause: "The file given to `hamur inspect` is not a module of the app.",
    fix: "Pass a page, layout, plugin or other source file of the app.",
  },
  HAMUR_E0106: {
    title: "hamur docs is given an invalid topic",
    messages: ['Invalid topic "<topic>"'],
    usage: true,
    cause: "The topic given to `hamur docs` has a segment with characters that are not plain, or is `.` or `..`.",
    fix: "Pass a topic like `routing` or `deploy/bun`.",
  },
  HAMUR_E0107: {
    title: "hamur warm has no valid origin",
    messages: [
      "hamur warm needs an origin such as https://example.com (got <value>)",
      "hamur warm needs an origin such as https://example.com",
    ],
    usage: true,
    cause: "`hamur warm` is run without an origin, or the origin is not a URL.",
    fix: "Pass an origin such as `https://example.com`.",
  },
  HAMUR_E0108: {
    title: "--concurrency is not a positive integer",
    messages: ["--concurrency must be a positive integer (got <value>)"],
    usage: true,
    cause: "The value of `--concurrency` is not a positive integer.",
    fix: "Pass a number such as `--concurrency 4`.",
  },
  HAMUR_E0109: {
    title: "The hamur warm paths file cannot be read",
    messages: ["Cannot read <file>"],
    cause: "The file given to `hamur warm --routes` cannot be read.",
    fix: "Fix the path and its permissions.",
  },
  HAMUR_E0110: {
    title: "A hamur warm path does not start with /",
    messages: ["a path must start with / (got <line>)"],
    cause: "A line of the file given to `hamur warm --routes` does not start with `/`.",
    fix: "Write every path with a leading `/`.",
  },
  HAMUR_E0111: {
    title: "hamur warm finds no build",
    messages: ["Run hamur build first"],
    cause: "`hamur warm` reads the routes in `hamur.json` of the build output, and the output has none.",
    fix: "Run `hamur build` first, or pass `--routes` with a file.",
  },
  HAMUR_E0112: {
    title: "npm_config_registry is not an http or https URL",
    messages: ['npm_config_registry must be an http or https URL (got "<url>")'],
    cause:
      "The environment variable `npm_config_registry` is set to something that is not an `http:` or `https:` URL. `hamur upgrade` reads the registry from it.",
    fix: "Set it to the registry's URL, or unset it.",
  },
  HAMUR_E0113: {
    title: "The package registry cannot be reached",
    messages: ["Cannot reach <registry>: <reason>"],
    cause:
      "`hamur upgrade` (or `hamur module search`) could not get an answer from the package registry. The message ends with the reason or the HTTP status.",
    fix: "Check the network and the registry URL (`npm_config_registry`), then run the command again.",
  },
  HAMUR_E0114: {
    title: "A package version is not published on the registry",
    cause: "The registry answers 404 for a package or version the command asked for.",
    fix: "Check the name or version you passed.",
    retired: true,
  },
  HAMUR_E0115: {
    title: "hamur has no such dist-tag",
    messages: ['hamur has no tag "<wanted>"'],
    cause: "The version given to `hamur upgrade --to` is a dist-tag the `hamur` package does not have.",
    fix: "Use a tag the registry lists, such as `latest`, or a version number.",
  },
  HAMUR_E0116: {
    title: "The registry answers a dist-tag with something that is not a version",
    messages: ['<registry> answered the <wanted> tag of hamur with "<version>", which is not a version'],
    cause: "The registry's answer for a dist-tag is not a version number.",
    fix: "Use a version number with `--to`, or ask the registry's owner.",
  },
  HAMUR_E0117: {
    title: "hamur has no such version",
    messages: ['hamur has no version "<version>"', 'hamur has no version "<wanted>"'],
    cause: "The version given to `hamur upgrade --to` is not published.",
    fix: "Use a version the registry has.",
  },
  HAMUR_E0118: {
    title: "There is no build to deploy",
    messages: ["Nothing to deploy: <infoFile> does not exist. Run `hamur build` first"],
    cause: "`hamur deploy` reads `hamur.json` of the build output, and it does not exist.",
    fix: "Run `hamur build` first.",
  },
  HAMUR_E0119: {
    title: "The build to deploy was made with --routes",
    messages: ['<relative> was built with --routes "<info>"; build again without --routes before deploying'],
    cause: "The output was built with `--routes`, so it holds some of the pages only.",
    fix: "Build again without `--routes`, then deploy.",
  },
  HAMUR_E0120: {
    title: "The preset has no deploy command",
    messages: ['The "<name>" preset has no deploy command; see the deploy page for <name>'],
    cause: "The preset the build used has no deploy command in `hamur deploy`.",
    fix: "Deploy with the tool of the platform; the deploy page of the preset says how.",
  },
  HAMUR_E0121: {
    title: "The deploy CLI is not on PATH",
    messages: ["<cli> not found on PATH; install it or run: <bunxLine>"],
    cause: "The command line tool that deploys the output (the platform's CLI) is not on `PATH`.",
    fix: "Install it, or run the command the message prints.",
  },
  HAMUR_E0122: {
    title: "hamur module add is given a local path",
    messages: ["hamur module add takes a package name; list a local file in modules yourself"],
    usage: true,
    cause: "The argument of `hamur module add` is a path. The command adds packages.",
    fix: "Pass a package name, or add the local file to `modules` by hand.",
  },
  HAMUR_E0123: {
    title: "hamur module add is given an invalid package name",
    messages: ['Invalid package name "<name>"; use a name as npm writes it, such as @acme/seo or some-module'],
    usage: true,
    cause: "The package name given to `hamur module add` is not a valid npm name.",
    fix: "Write the name as npm does, such as `@acme/seo` or `some-module`.",
  },
  HAMUR_E0124: {
    title: "The module does not support the app's library",
    messages: ["<target> supports <target>; this app uses <framework>"],
    cause: "The module's registry entry lists the libraries it works with, and the app's library is not one of them.",
    fix: "Pick a module that supports the app's library.",
  },
  HAMUR_E0125: {
    title: "hamur module add has no module name",
    messages: ["hamur module add needs a module name"],
    usage: true,
    cause: "`hamur module add` is run without a module name.",
    fix: "Pass the name of the module.",
  },
  HAMUR_E0126: {
    title: "The root has no package.json",
    messages: ["No package.json in <root>", "No package.json in <rootDir>"],
    cause: "The root has no `package.json`. `hamur module add` and `hamur upgrade` change it.",
    fix: "Run the command in the app's folder, or pass the folder.",
  },
  HAMUR_E0127: {
    title: "The app's package.json is not valid JSON",
    messages: ["<manifestFile> is not valid JSON: <error>", "<file> is not valid JSON: <error>"],
    cause: "The `package.json` of the app is not valid JSON. The message ends with the parser's reason.",
    fix: "Fix the file.",
  },
  HAMUR_E0128: {
    title: "The package manager is not on PATH",
    messages: [
      "Install failed: <manager> is not on PATH; run <command>",
      "Install failed: <manager> is not on PATH; the app was written, run <manager> install",
      "Install failed: <manager> is not on PATH; package.json was changed, run <command>",
    ],
    cause:
      "The package manager the command runs to install packages (`bun`, `npm`, `pnpm` or `yarn`) is not on `PATH`. The files were already written.",
    fix: "Install the package manager, or run the install command the message names.",
  },
  HAMUR_E0129: {
    title: "The package install exits with an error",
    messages: [
      "Install failed: <command> exited with <code>",
      "Install failed: <manager> install exited with <code>; the app was written, run it yourself",
      "Install failed: <command> exited with <code>; package.json was changed, run it again",
    ],
    cause: "The package manager exited with an error. The files were already written.",
    fix: "Run the install command yourself and read its error.",
  },
  HAMUR_E0130: {
    title: "--json is passed to a command other than hamur module search",
    messages: ["--json is for hamur module search"],
    cause: "`--json` is passed to a `hamur module` command other than `search`.",
    fix: "Remove the flag, or use `hamur module search --json`.",
    retired: true,
  },
  HAMUR_E0131: {
    title: "--dry-run or --no-install is passed to a command other than hamur module add",
    messages: ["--dry-run and --no-install are for hamur module add"],
    usage: true,
    cause: "`--dry-run` or `--no-install` is passed to a `hamur module` command other than `add`.",
    fix: "Remove the flag.",
  },
  HAMUR_E0132: {
    title: "package.json changes while hamur upgrade runs",
    messages: ["<file> changed while hamur upgrade ran; nothing was written, run it again"],
    cause: "`package.json` changed while `hamur upgrade` was running, so the command did not overwrite it.",
    fix: "Run `hamur upgrade` again.",
  },
  HAMUR_E0133: {
    title: "package.json depends on no Hamur package",
    messages: ["No hamur or @hamur/* package in <file>"],
    cause: "`package.json` lists no `hamur` or `@hamur/*` package.",
    fix: "Run the command in the app's folder.",
  },
  HAMUR_E0134: {
    title: "The hamur dependency has no version range",
    messages: ["hamur in <file> is not a version range (<range>); hamur upgrade changes version ranges only"],
    cause:
      "The `hamur` entry of `package.json` is a path, tag or workspace entry, not a version range. `hamur upgrade` reads the version to move from in that range, and changes version ranges only.",
    fix: "Change the versions by hand, or write `hamur` as a range such as `^1.2.0`.",
  },
  HAMUR_E0135: {
    title: "The registry answers with no package document",
    messages: [
      "<registry> did not answer with a package for hamur",
      "<registry> did not answer with a package for <name>",
    ],
    cause: "The registry answered, but not with a package document for the package.",
    fix: "Check the registry URL (`npm_config_registry`).",
  },
  HAMUR_E0136: {
    title: "The target version is older than the installed one",
    messages: [
      "<name> <version> is older than <current> in package.json; run hamur upgrade --to <target> --major to move back",
    ],
    cause:
      "The version `hamur upgrade` would move `hamur` to, or the newest version of an `@hamur/*` package that accepts it, is older than the lowest version of its range in `package.json`.",
    fix: "Add `--major` to the command, to move back.",
  },
  HAMUR_E0137: {
    title: "The target version has breaking changes",
    messages: ["<name> <version> has breaking changes since <current>; read <changelog> and run hamur upgrade --major"],
    cause:
      "The version `hamur upgrade` would move a package to is outside the range that keeps the API of the version in `package.json`: a new major, and below 1.0 a new minor (`0.0.9` to `0.1.0`). A patch below 1.0, `0.0.9` to `0.0.10`, needs no flag.",
    fix: "Read the changelog the message names, then run `hamur upgrade --major`.",
  },
  HAMUR_E0138: {
    title: "--json is combined with --markdown or --copy",
    messages: ["--json cannot be combined with --markdown or --copy"],
    cause: "`hamur info --json` is combined with `--markdown` or `--copy`.",
    fix: "Use one output flag.",
    retired: true,
  },
  HAMUR_E0139: {
    title: "The task does not exist",
    messages: ["Task <q> not found (tasks: <names>)"],
    cause: "The task name given to `hamur task` is not a task of the app. The message lists the tasks.",
    fix: "Pass one of the listed names.",
  },
  HAMUR_E0140: {
    title: "The task fails",
    messages: ["Task <q> failed: <message>"],
    cause: "The task ran and the server answered with an error. The message ends with the server's message.",
    fix: "Fix the task. The message after the colon is what the task threw.",
  },
  HAMUR_E0141: {
    title: "The running server does not answer the task request",
    messages: [
      "The server on <origin> did not answer GET <URL> within <PROBE_MS> s; stop it, or pass --port for the hamur dev of this root",
    ],
    cause:
      "`hamur task` found a dev server on the port and it did not answer the task request in time. The process on the port may not be this app's `hamur dev`.",
    fix: "Stop the other process, or pass `--port` of the `hamur dev` of this root.",
  },
  HAMUR_E0142: {
    title: "hamur task run has no task name",
    messages: ["hamur task run needs a task name (hamur task run db:seed)"],
    usage: true,
    cause: "`hamur task run` is run without a task name.",
    fix: "Pass the name, for example `hamur task run db:seed`.",
  },
  HAMUR_E0143: {
    title: "--payload is not JSON",
    messages: ["--payload is not JSON: <as>"],
    usage: true,
    cause: "The value of `--payload` is not valid JSON. The message ends with the parser's reason.",
    fix: "Pass JSON, quoted for your shell, for example `--payload '{\"id\":1}'`.",
  },
  HAMUR_E0144: {
    title: "The starter has no template version",
    messages: ["No template version for <name> in the hamur package.json"],
    cause:
      "The `hamur` package's `package.json` has no template version for the starter. Hamur's own package is incomplete.",
    fix: "Install the package again; report it if it persists.",
  },
  HAMUR_E0145: {
    title: "A template cannot be downloaded",
    messages: ["<download>: <value>", "Cannot download <release>: <value>"],
    cause: "`hamur init` could not download a template or the starter release. The message ends with the reason.",
    fix: "Check the network, the spec and the token, then run the command again.",
  },
  HAMUR_E0146: {
    title: "A template archive is too large to download",
    messages: ["<label> is larger than <value> bytes"],
    cause: "The archive of a template is larger than the download limit.",
    fix: "Use a smaller template, or a subfolder of the repository.",
  },
  HAMUR_E0147: {
    title: "A template archive is too large unpacked",
    messages: ["<label> is larger than <value> bytes unpacked"],
    cause: "The unpacked archive of a template is larger than the limit.",
    fix: "Use a smaller template.",
  },
  HAMUR_E0148: {
    title: "A template archive holds too many files",
    messages: ["<label> has more than <value> files"],
    cause: "The archive of a template has more files than the limit.",
    fix: "Use a smaller template.",
  },
  HAMUR_E0149: {
    title: "A template archive holds an unsafe path",
    messages: ['<label> has an unsafe path "<value>"'],
    cause: "A path in a template archive is absolute or leaves the folder with `..`. The archive is refused.",
    fix: "Use another template.",
  },
  HAMUR_E0150: {
    title: "A template archive holds a link",
    messages: ['<label> has a symbolic or hard link "<value>"'],
    cause: "A template archive holds a symbolic or hard link. It is refused.",
    fix: "Remove the link from the template's repository, or use another template.",
  },
  HAMUR_E0151: {
    title: "A template archive holds an entry that is not a file or a folder",
    messages: ['<label> has "<value>", which is not a file or a folder'],
    cause: "A template archive holds an entry that is not a regular file or a folder.",
    fix: "Remove the entry from the template's repository, or use another template.",
  },
  HAMUR_E0152: {
    title: "A template spec is malformed",
    messages: ['Template "<spec>" must be <value>:<owner>/<repo>[/<path>][#<ref>]'],
    usage: true,
    cause: "The `--template` value is not written as `<provider>:<owner>/<repo>[/<path>][#<ref>]`.",
    fix: "Write the template in that form, for example `github:owner/repo/starter#main`.",
  },
  HAMUR_E0153: {
    title: "A template URL holds credentials",
    messages: ['Template "<display>" has credentials in its URL'],
    usage: true,
    cause: "The URL of a template has a user name or password in it.",
    fix: "Remove the credentials from the URL.",
  },
  HAMUR_E0154: {
    title: "A template URL is not a valid https URL",
    messages: ['Template "<display>" is not a valid https: URL'],
    usage: true,
    cause: "The URL of a template cannot be parsed, or its scheme is not `https:`.",
    fix: "Write a valid `https://` URL.",
  },
  HAMUR_E0155: {
    title: "A template's package.json is not valid JSON",
    messages: ["<label> has a package.json that is not valid JSON (<error>)"],
    cause: "The template has a `package.json` that is not valid JSON.",
    fix: "Fix the file in the template.",
  },
  HAMUR_E0156: {
    title: "The starter release lacks the library's folder",
    messages: ["<release> has no <starter>/<framework>/package.json"],
    cause: "The starter release was downloaded, but it has no folder for the app's library.",
    fix: "Choose a library the starter supports, or a template of your own.",
  },
  HAMUR_E0157: {
    title: "A template has no package.json or hamur.config.ts at its root",
    messages: ["<label> has no package.json or hamur.config.ts at its root"],
    cause:
      "The template has neither `package.json` nor `hamur.config.ts` at its root (or the subfolder named in the spec).",
    fix: "Point the spec at the folder that holds the app.",
  },
  HAMUR_E0158: {
    title: "A template holds a file and a file inside it",
    messages: ['The template has a file "<at>" and a file inside it, "<path>"'],
    cause: "The template holds a path that is a file, and another path inside that file.",
    fix: "Fix the template so a path is either a file or a folder.",
  },
  HAMUR_E0159: {
    title: "The CLI would write through a symbolic link",
    messages: [
      "<at> in <dir> is a symbolic link; hamur init does not write through links",
      "<posix> is a symbolic link; hamur add does not write through links",
    ],
    cause: "A path the command would write is a symbolic link, and the command does not write through links.",
    fix: "Remove the link, or write the file in another place.",
  },
  HAMUR_E0160: {
    title: "hamur init would write inside a file",
    messages: ["<at> in <dir> is a file; hamur init would write <path> inside it"],
    cause: "A file already exists where `hamur init` needs a folder for a template path.",
    fix: "Remove or rename the file.",
  },
  HAMUR_E0161: {
    title: "hamur init would write a file over a folder",
    messages: ["<path> in <dir> is a folder; hamur init would write a file there"],
    cause: "A folder already exists where `hamur init` would write a file.",
    fix: "Remove or rename the folder.",
  },
  HAMUR_E0162: {
    title: "A template path is outside the app",
    messages: ["<path> is outside <dir>; hamur init writes only inside the app"],
    cause: "A path of the template, resolved against the target folder, leaves the folder.",
    fix: "Use another template.",
  },
  HAMUR_E0163: {
    title: "git init fails",
    messages: ["git init exited with <code>; the app was written"],
    cause: "`git init` exited with an error after the app was written.",
    fix: "Fix the git installation and run `git init` yourself, or leave `--git-init` out.",
  },
  HAMUR_E0164: {
    title: "The starter does not exist",
    messages: ['Unknown starter "<template>"; use one of: <starters>'],
    usage: true,
    cause: "The starter name given to `hamur init` is not one of the starters. The message lists them.",
    fix: "Use one of the listed names.",
  },
  HAMUR_E0165: {
    title: "--modules is empty",
    messages: ["--modules needs a comma-separated list of module names"],
    usage: true,
    cause: "`--modules` is given an empty value.",
    fix: "Pass a comma-separated list such as `--modules content,seo`.",
  },
  HAMUR_E0166: {
    title: "--modules names an unknown first-party module",
    messages: ['Unknown module "<name>"; first-party modules: <FIRST_PARTY_MODULES>; pass a package name for another'],
    usage: true,
    cause: "A name in `--modules` is not a first-party module and is not a package name.",
    fix: "Use a name from the list in the message, or pass a package name.",
  },
  HAMUR_E0167: {
    title: "--package-manager is not a known package manager",
    messages: ['--package-manager must be one of "bun", "npm", "pnpm", "yarn" (got "<chosen>")'],
    usage: true,
    cause: "The value of `--package-manager` is not `bun`, `npm`, `pnpm` or `yarn`.",
    fix: "Use one of the four.",
  },
  HAMUR_E0168: {
    title: "hamur init has no --framework",
    messages: ["Missing --framework <id> (one of: <ids>)"],
    usage: true,
    cause: "The app is not made from a remote template, and `--framework` is not given.",
    fix: "Pass `--framework` with one of the listed libraries.",
  },
  HAMUR_E0169: {
    title: "--framework names an unknown library",
    messages: ['Unknown framework "<framework>" (one of: <ids>)'],
    usage: true,
    cause: "The value of `--framework` is not one of the libraries the message lists.",
    fix: "Use one of them.",
  },
  HAMUR_E0170: {
    title: "The starter has no version for the library",
    messages: ['Starter "<chosenTemplate>" has no <framework> version; it supports <starter>'],
    usage: true,
    cause: "The starter chosen has no version for the library chosen.",
    fix: "Choose a library the message lists, or another starter.",
  },
  HAMUR_E0171: {
    title: "The target folder is not empty",
    messages: ["<root> is not empty; pass --force to write into it"],
    cause: "The target folder has files and `--force` is not given.",
    fix: "Use an empty folder, or pass `--force` to write into it.",
  },
  HAMUR_E0172: {
    title: "hamur add is given an invalid name",
    messages: [
      'Invalid name "<name>"; use letters, digits and _ - . [ ] ( ) @ separated by "/"',
      'Invalid name "<name>"; the last segment must make an export name that starts with a letter and is not a reserved word',
    ],
    usage: true,
    cause:
      "The name given to `hamur add` has a character other than letters, digits and `_ - . [ ] ( ) @`, separated by `/`, or its last segment does not make an export name that starts with a letter.",
    fix: "Use a name made of those characters.",
  },
  HAMUR_E0173: {
    title: "--route or --method is passed to a template other than handler",
    messages: ["--<flag> is for the handler template"],
    usage: true,
    cause:
      "`--route` and `--method` set the route and method of a server handler, so only the `handler` template takes them.",
    fix: "Remove the flag, or use the `handler` template.",
  },
  HAMUR_E0174: {
    title: "--loader is passed to a template other than page",
    messages: ["--loader is for the page template"],
    usage: true,
    cause: "`--loader` adds a `.load.ts` file next to a page, so only the `page` template takes it.",
    fix: "Remove the flag, or use the `page` template.",
  },
  HAMUR_E0175: {
    title: "--route is not an app path",
    messages: ['--route must be a path starting with "/" (got "<route>")'],
    usage: true,
    cause: "The value of `--route` does not start with `/`.",
    fix: "Pass an app path such as `/api/users`.",
  },
  HAMUR_E0176: {
    title: "--method is not an HTTP method",
    messages: ['--method must be one of <METHODS> (got "<method>")'],
    usage: true,
    cause: "The value of `--method` is not one of the HTTP methods the message lists.",
    fix: "Use one of them.",
  },
  HAMUR_E0177: {
    title: "--method other than get or post has no --route",
    messages: ["--method <method> needs --route: only GET and POST handlers have no public route"],
    usage: true,
    cause: "A handler with a method other than GET or POST has no public route unless `--route` says one.",
    fix: "Pass `--route`.",
  },
  HAMUR_E0178: {
    title: "hamur add has no such template",
    messages: [
      'Unknown template "<template>"; to add a module run hamur module add <template>',
      'Unknown template "<template>"; use one of: <TEMPLATES>',
      'Unknown template "tool"; set experimental.webmcp to add tools',
    ],
    usage: true,
    cause:
      "The template name given to `hamur add` is not one of its templates. The message names the templates, or says to use `hamur module add`.",
    fix: "Use one of the listed templates. For the `tool` template, set `experimental.webmcp` first.",
  },
  HAMUR_E0179: {
    title: "hamur add has no name",
    messages: ["hamur add <template> needs a name"],
    usage: true,
    cause: "`hamur add <template>` is run without a name.",
    fix: "Pass the name of the file to add.",
  },
  HAMUR_E0180: {
    title: "hamur add has no templates for the library",
    messages: ['hamur add has no templates for the library "<config>"'],
    cause: "The app's library has no templates in `hamur add`.",
    fix: "Write the file by hand.",
  },
  HAMUR_E0181: {
    title: "hamur add finds no page to add the file to",
    messages: ["<shown> does not exist; run hamur add page <name> first"],
    cause: "`hamur add loader` needs the page it belongs to, and the page file does not exist.",
    fix: "Run `hamur add page <name>` first.",
  },
  HAMUR_E0182: {
    title: "hamur add would replace an existing file",
    messages: ["<shown> exists; pass --force to replace it"],
    cause: "The file `hamur add` would write exists.",
    fix: "Pass `--force` to replace it, or choose another name.",
  },
  HAMUR_E0183: {
    title: "The door already exports the name",
    messages: ['<shown> already exports "<doorLine>"'],
    cause: "The door file (such as `app/pages/index.ts`) already exports the name `hamur add` would write.",
    fix: "Pass `--force`, or choose another name.",
  },
  HAMUR_E0184: {
    title: "hamur add finds no config file to edit",
    messages: [
      'No hamur.config.ts; add "<listEdit>" to <listEdit> yourself',
      'No hamur.config.ts; import <name> from "<file>" and list it in modules yourself',
    ],
    cause: "`hamur add` would add the new file to a list in `hamur.config.ts`, and there is no config file.",
    fix: "Create `hamur.config.ts`, or add the entry yourself.",
  },
  HAMUR_E0185: {
    title: "A folder changes while hamur cleanup removes it",
    messages: ["<path> changed while it was being removed; stopped"],
    cause:
      "A path `hamur cleanup` removes was replaced by another file or folder while the command ran, so the command stopped.",
    fix: "Stop the process that writes into the folder, then run the command again.",
  },
  HAMUR_E0186: {
    title: "hamur cleanup refuses to remove a folder",
    messages: [
      "Refusing to remove <dir>: it is the root directory",
      "Refusing to remove <dir>: it is outside <rootDir>",
      "Refusing to remove <shown>: it holds <shown>",
      "Refusing to remove <shown>: hamur dev runs there (pid <pid>); run hamur dev stop",
    ],
    cause:
      "`hamur cleanup` refuses to remove a folder that is the root, is outside the root, holds a file the app keeps, or is the build directory of a `hamur dev` that runs.",
    fix: "Do not set a folder of the config (output, build, cache) to such a path; stop the dev server with `hamur dev stop` first.",
  },
  HAMUR_E0187: {
    title: "--inspect and --inspect-brk are combined",
    messages: ["--inspect and --inspect-brk cannot be combined"],
    usage: true,
    cause: "`--inspect` and `--inspect-brk` are both given.",
    fix: "Use one.",
  },
  HAMUR_E0188: {
    title: "An --inspect IPv6 host has no brackets",
    messages: ['<flag> takes an IPv6 host in brackets, as [::1]:9229 (got "<value>")'],
    usage: true,
    cause: "The host of `--inspect` or `--inspect-brk` is an IPv6 address without brackets.",
    fix: "Write it as `[::1]:9229`.",
  },
  HAMUR_E0189: {
    title: "An --inspect port is out of range",
    messages: ['<flag> port must be an integer from 1 to 65535 (got "<portText>")'],
    usage: true,
    cause: "The port of `--inspect` or `--inspect-brk` is not an integer from 1 to 65535.",
    fix: "Pass a port in that range.",
  },
  HAMUR_W0190: {
    title: "A config key that was removed is set",
    cause: "The config sets a key Hamur removed, for example `build.target`. The key has no effect.",
    fix: "Remove the key from the config. The message says what replaced it.",
  },
  HAMUR_W0191: {
    title: "The config sets an unknown experimental or future flag",
    messages: ['Unknown <name> key "<key>"<listKnown>'],
    cause: "`experimental` or `future` has a key Hamur does not know. It has no effect.",
    fix: "Fix the spelling, or remove the key. The message names the closest known key.",
  },
  HAMUR_W0192: {
    title: "server.csp.directives names no CSP directive",
    messages: ['server.csp.directives["<name>"] is not a CSP directive; it is sent as written'],
    cause:
      "A name under `server.csp.directives` looks like a CSP directive, but is not one Hamur knows. It is sent as written.",
    fix: "Fix the name, or leave it if you mean a directive of a newer standard.",
  },
  HAMUR_W0193: {
    title: "A runtimeConfig key shares the env name of a Hamur setting",
    messages: [
      "runtimeConfig.<key> shares HAMUR_<envName> with <owner>; rename it",
      "runtimeConfig.app.<key> shares HAMUR_APP_<envName> with app.<key>; rename it",
    ],
    cause:
      "A `runtimeConfig` key has a name that the environment variable of a Hamur setting is also named after, so `HAMUR_<KEY>` would set both.",
    fix: "Rename the `runtimeConfig` key.",
    retired: true,
  },
  HAMUR_W0194: {
    title: "A route rule's stream: true has no effect",
    messages: [
      'routeRules["<pattern>"].stream: true has no effect: the path is prerendered, and a prerendered page is written whole',
      'routeRules["<pattern>"].stream: true has no effect: the path is cached by isr, swr or cache, and a cached answer is buffered',
    ],
    cause:
      "A route rule sets `stream: true` for a path that is prerendered or cached by `isr`, `swr` or `cache`. Such an answer is written or stored whole.",
    fix: "Remove `stream: true`, or remove the rule key that buffers the path.",
  },
  HAMUR_W0195: {
    title: "The config's hooks name an unknown hook",
    messages: ['Unknown hook "<name>"<hint>'],
    cause: "A name under `hooks` is not a hook of the core or of a loaded module. It never runs.",
    fix: "Fix the name. The message names the closest known hook.",
  },
  HAMUR_W0196: {
    title: "The config has an unknown key",
    messages: ['Unknown config key "<key>"<hint>'],
    cause: "A key of the config is not one Hamur or a loaded module knows.",
    fix: "Fix the spelling or remove the key. The message names the closest known key.",
  },
  HAMUR_W0197: {
    title: "app.keepalive is set in an html app",
    messages: ["app.keepalive has no effect in html apps (no component state)"],
    cause: "`app.keepalive` is set in an app that uses the `html` adapter, which has no component state to keep.",
    fix: "Remove `app.keepalive`.",
  },
  HAMUR_W0198: {
    title: "hamur cleanup cannot load the config and cleans the default directories",
    messages: ["Config not loaded (<error>); cleaning the default directories"],
    cause: "`hamur cleanup` could not load the config, so it cleans the default folders. The message holds the error.",
    fix: "Fix the config error, then run the command again, if you use a non-default output folder.",
  },
  HAMUR_E0199: {
    title: "hamur migrate has no source it reads",
    messages: ["hamur migrate needs a source: <sources>", 'Unknown source "<from>"; hamur migrate reads <sources>'],
    usage: true,
    cause:
      "`hamur migrate` takes the framework the app comes from as its first argument, and it was missing or is not one the command reads.",
    fix: "Run `hamur migrate nuxt [dir]`, `hamur migrate next [dir]`, `hamur migrate sveltekit [dir]`, `hamur migrate astro [dir]` or `hamur migrate qwik-city [dir]`.",
  },
  HAMUR_E0200: {
    title: "The directory given to hamur migrate does not exist",
    messages: ["Directory not found: <dir>"],
    cause: "The `dir` argument of `hamur migrate` is not a directory.",
    fix: "Pass the app's folder, or run the command from it without `dir`.",
  },
  HAMUR_E0201: {
    title: "hamur migrate does not recognise the app",
    messages: [
      '<dir> has no <config>.* and no "<package>" in package.json; is it a <name> app?',
      '<dir> has no "@qwik.dev/router" in package.json; is it a Qwik Router app?',
      "<dir> is a Qwik 1 app (@builder.io/qwik-city); move it to Qwik 2 first with bunx @qwik.dev/core@2.0.0-rc.6 migrate-v2, then run hamur migrate qwik-city again",
    ],
    cause:
      "The folder has neither the source framework's config file nor its package in `dependencies` or `devDependencies`, so it is not taken for an app of that framework; for `qwik-city` it has no `@qwik.dev/router`, or it has `@builder.io/qwik-city`, which is Qwik 1.",
    fix: "Point `dir` at the app's root, the folder that holds `nuxt.config.ts`, `next.config.ts` or `package.json`; a Qwik 1 app runs `bunx @qwik.dev/core@2.0.0-rc.6 migrate-v2` first.",
  },
  HAMUR_E0202: {
    title: "vue-tsc or svelte-check meets TypeScript 7",
    messages: [
      'hamur typecheck: <checker> cannot run with typescript <version> (it loads typescript/lib/tsc.js, which TypeScript 7 does not ship); set "typescript": "~6.0.3" in devDependencies and run bun install',
    ],
    cause:
      "The app's `typescript` is version 7 or later, and `vue-tsc` and `svelte-check` load `typescript/lib/tsc.js`, which TypeScript 7 does not ship.",
    fix: 'Set `"typescript": "~6.0.3"` in `devDependencies` and run `bun install`.',
  },
  HAMUR_E0203: {
    title: "hamur migrate got --force without --write",
    messages: ["--force needs --write"],
    usage: true,
    cause:
      "`--force` skips the clean work tree check of `--write`, and the command was run without `--write`, so there was nothing to skip.",
    fix: "Add `--write`, or drop `--force` to write the report only.",
  },
  HAMUR_E0204: {
    title: "hamur migrate --write would write outside the app",
    messages: ["Refusing to write <path>: it is outside <dir>"],
    cause:
      "A file `--write` would move or create resolves outside the app's folder, through `..` or a symbolic link of a folder on its way. Nothing was written.",
    fix: "Replace the symbolic link with a real folder, or move the file by hand; a path from the migration table itself is a bug to report.",
  },
  HAMUR_E0205: {
    title: "hamur migrate --write found uncommitted changes",
    messages: ["<dir> has uncommitted changes; commit them first, or pass --force"],
    cause:
      "The app is in a git work tree and `git status` lists changes under it, so the rewrite could not be told apart from them or undone with git.",
    fix: "Commit or stash the changes and run the command again, or pass `--force` to rewrite anyway.",
  },
  HAMUR_E0206: {
    title: "A file rewritten by hamur migrate does not parse",
    messages: ["<file>: the rewrite does not parse (<message>); nothing was written"],
    cause:
      "A script `--write` rewrote fails Bun's parser, so one of the migration table's rewrites wrote broken code. Nothing was written.",
    fix: "Report the file and the message as a bug of the migration table; until it is fixed, rewrite the file by hand and run the command again.",
  },
  HAMUR_E0207: {
    title: "A file changed while hamur migrate wrote",
    messages: [
      "<file> changed while hamur migrate ran; stopped after <n> of <m> files, run it again",
      "<file> changed while hamur upgrade ran; stopped after <n> of <m> files, run it again",
    ],
    cause:
      "A file `--write` read was changed, or a file it was to create appeared, before the command wrote it. The files before it are written, the rest are not.",
    fix: "Run the command again; it reads the files as they are now.",
  },
  HAMUR_E0208: {
    title: "Two rewrites of hamur migrate overlap",
    messages: ["edits overlap at <file>:<line>; this is a bug in the <from> table"],
    cause: "Two rows of the migration table rewrite the same characters of a file, so neither can be made safely.",
    fix: "Report the file and line, with the code around them, as a bug of the migration table.",
  },
  HAMUR_E0209: {
    title: "hamur dev --background is combined with --inspect-brk",
    messages: ["--background cannot be combined with --inspect-brk"],
    usage: true,
    cause:
      "`--inspect-brk` stops the server on its first line until a debugger attaches, so a detached start would never serve.",
    fix: "Use `--inspect` with `--background`, or run `hamur dev --inspect-brk` in a terminal.",
  },
  HAMUR_E0210: {
    title: "hamur dev --background ended before it served",
    messages: ["hamur dev exited with <code>; see <log>"],
    cause:
      "The dev server that `hamur dev --background` started ended before it served; the lines printed above are the end of its log.",
    fix: "Fix the error the log shows and start it again.",
  },
  HAMUR_E0211: {
    title: "hamur dev --background did not start in time",
    messages: ["hamur dev did not start within <seconds> s; see <log>"],
    cause: "The dev server that `hamur dev --background` started did not serve within 60 s, so it was stopped.",
    fix: "Read the log for what it was waiting on, or run `hamur dev` in a terminal.",
  },
  HAMUR_E0212: {
    title: "hamur dev logs finds no log",
    messages: ["No dev log at <log>; start the server with hamur dev --background"],
    cause: "Only a dev server started with `hamur dev --background` writes `<buildDir>/dev.log`.",
    fix: "Start the server with `hamur dev --background`.",
  },
  HAMUR_E0213: {
    title: "hamur dev logs -n is not a positive integer",
    messages: ['-n must be a positive integer (got "<value>")'],
    usage: true,
    cause: "`-n` (`--lines`) of `hamur dev logs` is the number of lines to print.",
    fix: "Pass a whole number of 1 or more, as `-n 100`.",
  },
  HAMUR_E0214: {
    title: "hamur upgrade --fix is combined with a version option",
    messages: [
      "--fix cannot be combined with --to, --major or --no-install; run hamur upgrade, then hamur upgrade --fix",
    ],
    usage: true,
    cause:
      "`--fix` rewrites the app's uses of deprecated APIs and moves no version, reads no registry and installs nothing, so the options of a version move have nothing to act on.",
    fix: "Run `hamur upgrade` with the options, then `hamur upgrade --fix` on its own.",
  },
  HAMUR_W0215: {
    title: "hamur upgrade --fix cannot load the config and reads the default directories",
    messages: ["Config not loaded (<error>); fixing app, server, shared and modules"],
    cause:
      "The config does not load, so `srcDir` and `serverDir` are not known; `hamur upgrade --fix` reads `app`, `server`, `shared` and `modules` of the app's folder.",
    fix: "Fix the config error the message shows; a moved `srcDir` or `serverDir` is read only once the config loads.",
  },
  HAMUR_E0216: {
    title: "hamur upgrade got --force without --fix",
    messages: ["--force needs --fix"],
    usage: true,
    cause:
      "`--force` skips the clean work tree check of `--fix`, and the command was run without `--fix`, so there was nothing to skip.",
    fix: "Add `--fix`, or drop `--force`.",
  },
  HAMUR_E0217: {
    title: "AGENTS.md has a hamur begin line without an end line",
    messages: ["AGENTS.md has <!-- hamur:begin --> without <!-- hamur:end -->; fix it by hand"],
    cause:
      "`hamur agents` found the line that starts the agent rules block and no line that ends it, so it cannot tell which text is the block.",
    fix: "Add the `<!-- hamur:end -->` line after the block, or delete the begin line, and run `hamur agents` again.",
  },
  HAMUR_E0218: {
    title: "AGENTS.md has a hamur end line before the begin line",
    messages: ["AGENTS.md has <!-- hamur:end --> before <!-- hamur:begin -->; fix it by hand"],
    cause:
      "`hamur agents` found the line that ends the agent rules block before the line that starts it, or an end line and no begin line.",
    fix: "Put `<!-- hamur:begin -->` above `<!-- hamur:end -->`, or delete the stray line, and run `hamur agents` again.",
  },
  HAMUR_E0219: {
    title: "AGENTS.md has more than one hamur block",
    messages: ["AGENTS.md has more than one hamur block; keep one"],
    cause: "`AGENTS.md` has two `<!-- hamur:begin -->` lines, and `hamur agents` writes one block.",
    fix: "Delete all but one block, and run `hamur agents` again.",
  },
  HAMUR_E0220: {
    title: "A modules entry is a string",
    messages: [
      'modules[<index>] is "<specifier>", a string; import the module and list it: import <name> from "<specifier>"',
    ],
    cause:
      "An entry of `modules`, or the first item of a `[module, options]` pair, is a module specifier written as a string. `modules` takes the imported module, so TypeScript checks it in the editor and types its options.",
    fix: 'Import the module at the top of `hamur.config.ts` with the line the message shows, and list the imported name in `modules` in place of the string, as in `modules: [db, [sitemap, { hostname: "https://example.com" }]]`.',
  },
  HAMUR_E0221: {
    title: "An extends entry is a remote layer",
    messages: [
      'extends[<index>] "<display>" is a remote layer, which was removed; add it as a dependency (bun add <display>) and extend its package name',
    ],
    cause:
      "An entry of `extends` starts with `github:`, `gh:`, `gitlab:` or `https:`. Hamur no longer downloads layers while the config loads: a layer from git or a tarball is a package dependency, installed and locked by the package manager.",
    fix: 'Add the layer as a dependency with the command the message shows, for example `bun add github:acme/base#v2`, and list its package name in `extends`, as in `extends: ["@acme/base"]`. A private repository authenticates through `.npmrc` or `bunfig.toml`.',
  },
  HAMUR_E0222: {
    title: "An extends entry is not a string",
    messages: [
      "extends[<index>] takes a path or a package name; [entry, options] was removed",
      "extends[<index>] takes a path or a package name",
    ],
    cause:
      "An entry of `extends` is not a string. An entry is a folder relative to the config or an installed package's name; the `[entry, { auth, install }]` form of remote layers was removed.",
    fix: "Write the entry as a string. For a layer from git or a tarball, add it as a dependency and list its package name.",
  },
  HAMUR_E0223: {
    title: "hamur down or hamur up without server.maintenance",
    messages: [
      "hamur down needs server.maintenance in hamur.config.ts; the built server does not read the flag otherwise",
      "hamur up needs server.maintenance in hamur.config.ts; the built server does not read the flag otherwise",
    ],
    cause:
      "`hamur down` or `hamur up` runs for an app whose config does not set `server.maintenance`. The built server does not read the flag then, so it would change nothing.",
    fix: "Set `server.maintenance: true` in `hamur.config.ts` and deploy before running the command.",
  },
  HAMUR_E0224: {
    title: "hamur down --secret is not a valid secret",
    messages: ["hamur down --secret must be 16 to 128 characters of A-Z, a-z, 0-9, - and _"],
    usage: true,
    cause: "The secret of `--secret` is shorter than 16 or longer than 128 characters, or holds another character.",
    fix: "Pass a secret of 16 to 128 characters of `A-Z a-z 0-9 - _`.",
  },
  HAMUR_E0225: {
    title: "hamur down or hamur up --url cannot call the task endpoint",
    messages: [
      'hamur down --url needs the token: tasks.http.token reads env "<name>", which is not set here',
      "hamur down --url needs tasks.http in hamur.config.ts; the deployed server serves the task endpoint only with it",
    ],
    cause:
      "`--url` runs the task through `tasks.http` of the deployed app, which needs the bearer token. The config has no `tasks.http`, or the env variable its token reads is not set in this shell.",
    fix: 'Set `tasks.http.token` to `env("NAME")` in the config, and export the same variable here.',
  },
  HAMUR_E0226: {
    title: "A hamur down option is invalid",
    messages: [
      "hamur down --retry-after must be a positive whole number of seconds",
      'hamur down --allow must be an IP address or a CIDR range (got "<value>")',
      "hamur down --allow must be a list of addresses",
      "hamur down --message must be text",
    ],
    usage: true,
    cause:
      "`--retry-after` is not a positive whole number, or an `--allow` value is not an IP address or a CIDR range.",
    fix: "Pass seconds as digits, and addresses such as `203.0.113.7` or `10.0.0.0/8`.",
  },
  HAMUR_E0227: {
    title: "hamur down or hamur up in process with a mount that is not shared",
    messages: [
      'hamur down needs a shared storage mount: storage "<name>" is in memory, so the running server would not see the flag; set storage.<name> to a shared driver or pass --url',
    ],
    cause:
      "`hamur down` or `hamur up` without `--url` writes the flag in its own process. The mount of `server.maintenance` is in memory, so the running server never reads it.",
    fix: "Set the mount to a shared driver such as `fs`, `redis` or `cloudflareKV`, or pass `--url` to run the task on the deployed server.",
  },
  HAMUR_E0228: {
    title: "hamur task failed or retry runs without the db queue",
    messages: ['hamur task <command> needs tasks.queue: { driver: "db" } in hamur.config.ts'],
    cause:
      '`hamur task failed` and `hamur task retry` read the table of the durable queue, and `tasks.queue` is not `{ driver: "db" }`.',
    fix: 'Set `tasks: { queue: { driver: "db" } }` in `hamur.config.ts`, with `@hamur/db` in `modules`.',
  },
  HAMUR_E0229: {
    title: "hamur task retry has no run id",
    messages: ["hamur task retry needs the id of a failed run (hamur task failed lists them)"],
    usage: true,
    cause: "`hamur task retry` is run without the id of a failed queue row.",
    fix: "Run `hamur task failed`, then pass one of the ids it prints.",
  },
  HAMUR_E0230: {
    title: "hamur upgrade finds @hamur packages without hamur",
    messages: [
      "No hamur in <file>; hamur upgrade picks the @hamur/* versions that accept a hamur version, so add hamur first",
    ],
    cause:
      "`package.json` lists `@hamur/*` packages but not `hamur`. Each `@hamur/*` package has a version of its own, and `hamur upgrade` picks the one whose `hamur` peer accepts the `hamur` it moves to.",
    fix: "Add `hamur` to `package.json`, then run `hamur upgrade` again.",
  },
  HAMUR_E0231: {
    title: "No version of an @hamur package accepts the target hamur",
    messages: ["No version of <name> accepts hamur <target>"],
    cause:
      "The registry has no version of the package that is not deprecated, is no prerelease (unless the target is one) and has a `hamur` peer range that holds the target.",
    fix: "Move `hamur` to a version the package supports with `--to`, or remove the package.",
  },
  HAMUR_E0232: {
    title: "Two @hamur packages picked by hamur upgrade do not fit",
    messages: ["<name> <version> needs <peer> <range>, and hamur <target> takes <peer> <other>"],
    cause:
      "The newest version of one `@hamur/*` package of the app names another one as a peer, and the version `hamur upgrade` picked for that other package is outside the range.",
    fix: "Move `hamur` with `--to` to a version both support, or change one of the two packages by hand.",
  },
  HAMUR_E0233: {
    title: "Hamur has no such command",
    messages: ['Unknown command "<name>"; run hamur --help for the commands'],
    usage: true,
    cause: "The first argument is not a command of `hamur`.",
    fix: "Check the spelling, or run `hamur --help`.",
  },
  HAMUR_E0234: {
    title: "A command does not take a flag",
    messages: [
      "Unknown option <flag> for hamur <command>; run hamur <command> --help for its flags",
      "Unknown option <flag>; run hamur --help",
    ],
    usage: true,
    cause: "A flag is not one the command takes.",
    fix: "Remove the flag, or use the one `--help` lists.",
  },
  HAMUR_E0235: {
    title: "A flag that takes no value is given one",
    messages: ['<flag> takes no value (got "<value>")'],
    usage: true,
    cause: "A switch such as `--force` is written `--force=yes`.",
    fix: "Write the flag alone.",
  },
  HAMUR_E0236: {
    title: "--format names no output format",
    messages: ['--format must be one of text, agent, json, jsonl, github (got "<value>")'],
    usage: true,
    cause: "`--format` has a value Hamur does not print.",
    fix: "Pass one of the five formats.",
  },
  HAMUR_W0237: {
    title: "HAMUR_FORMAT names no output format",
    messages: ['HAMUR_FORMAT "<value>" is not a format; use text, agent, json, jsonl or github'],
    cause: "The environment sets `HAMUR_FORMAT` to a value Hamur does not print, so the reader decides the format.",
    fix: "Set it to one of the five formats, or unset it.",
  },
  HAMUR_E0238: {
    title: "--json is replaced by --format json",
    messages: [
      "--json is replaced by --format json",
      "--json is replaced by --format json; every build writes .output/report.json",
    ],
    usage: true,
    cause: "A script or an old guide passes `--json`, which Hamur no longer has.",
    fix: "Pass `--format json`; for the route report, read `.output/report.json`.",
  },
  HAMUR_E0239: {
    title: "A command that runs until stopped is given --format json",
    messages: ["hamur <command> runs until it is stopped and has no JSON document; use --format jsonl"],
    usage: true,
    cause: "`dev`, `preview`, `--watch` and `dev logs -f` never end, so there is no moment to write one document.",
    fix: "Pass `--format jsonl` to read records as they happen.",
  },
  HAMUR_W0240: {
    title: "A prerendered page has no title",
    messages: ["<path> has no <title>"],
    cause: "The page's HTML has no `<title>`, or an empty one.",
    fix: "Give the page a title with `useHead({ title })`, or a default with `app.head.title` in `hamur.config.ts`.",
  },
  HAMUR_W0241: {
    title: "A prerendered page has no meta description",
    messages: ["<path> has no meta description"],
    cause: 'The page\'s HTML has no `<meta name="description">` with content.',
    fix: 'Add one with `useHead({ meta: [{ name: "description", content }] })`.',
  },
  HAMUR_W0242: {
    title: "Two prerendered pages share a title",
    messages: ['duplicate title "<title>" on <paths>'],
    cause: "Search results cannot tell the pages apart when their titles are the same.",
    fix: "Give each page its own title.",
  },
  HAMUR_W0243: {
    title: "Two prerendered pages share a description",
    messages: ['duplicate description "<description>" on <paths>'],
    cause: "The pages show the same text under their titles in search results.",
    fix: "Write a description for each page.",
  },
  HAMUR_W0244: {
    title: "A meta description is too short or too long",
    messages: ["<path> description is <n> characters; keep it between 50 and 160"],
    cause: "Search engines cut a description over 160 characters and may replace one under 50.",
    fix: "Write a description of 50 to 160 characters.",
  },
  HAMUR_W0245: {
    title: "A prerendered page has no html lang",
    messages: ["<path> has no <html lang>"],
    cause: "The `<html>` element has no `lang`, so screen readers and translators guess the language.",
    fix: "Set it with `useHead({ htmlAttrs: { lang } })`, or `app.head.htmlAttrs.lang` in `hamur.config.ts`.",
  },
  HAMUR_W0246: {
    title: "A prerendered page has no canonical link",
    messages: ["<path> has no canonical link"],
    cause: 'Without `<link rel="canonical">` a page reached by several URLs is indexed more than once.',
    fix: "Set `site.url` in `hamur.config.ts`; every page then gets its canonical link.",
  },
  HAMUR_W0247: {
    title: "An image has no alt text",
    messages: ['<path>: <img src="<src>"> has no alt'],
    cause: "An `<img>` has no `alt` attribute, so a screen reader reads its file name.",
    fix: 'Give the image an `alt` that says what it shows, or `alt=""` when it is decoration.',
  },
  HAMUR_W0248: {
    title: "A page does not have one h1",
    messages: ["<path> has <n> <h1> elements; a page has one"],
    cause: "The page has no `<h1>`, or more than one, so its main heading is not clear.",
    fix: "Keep one `<h1>` per page and use `<h2>` and lower for the rest.",
  },
  HAMUR_W0249: {
    title: "A noindex page is listed in the sitemap",
    messages: ["<path> is noindex and listed in sitemap.xml"],
    cause: "The robots meta says `noindex` and `sitemap.xml` asks search engines to index the page.",
    fix: "Remove the page from the sitemap, or remove `noindex`.",
  },
  HAMUR_W0250: {
    title: "npm search is unavailable",
    messages: ["npm search unavailable: <reason>"],
    cause: "`hamur module search` could not read the registry's search; the first-party list is still printed.",
    fix: "Check the network and the registry in `.npmrc`, then run it again.",
  },
  HAMUR_E0251: {
    title: "Bun is older than Hamur supports",
    messages: ["Hamur needs Bun <minimum> or newer; this is Bun <version>. Run bun upgrade"],
    cause:
      "`hamur` runs under a Bun older than the minimum. An older Bun lacks APIs Hamur calls, and would fail on the first of them with that API's own message.",
    fix: "Run `bun upgrade`, or install a newer Bun, then run the command again.",
  },
  HAMUR_E0252: {
    title: "An option of server.graphql has the wrong type",
    messages: [
      "server.graphql must be true, false or an object",
      "server.graphql.<option> must be a boolean",
      "server.graphql.limits must be an object",
      "server.graphql.cost must be an object of schema coordinate to cost",
      "server.graphql.cache must be an object",
    ],
    cause: "`server.graphql`, or one of its options, is not the type the option takes.",
    fix: "Give the option the type the message names in `hamur.config.ts`.",
  },
  HAMUR_E0253: {
    title: "server.graphql.path is not a path",
    messages: ['server.graphql.path must start with "/", hold no "?" or "#"; got <value>'],
    cause: "`server.graphql.path` does not start with `/`, or holds a `?` or `#`, so it cannot name a route.",
    fix: 'Write the path as `"/graphql"` does: a `/`, then the segments.',
  },
  HAMUR_E0254: {
    title: "The GraphQL and OpenAPI endpoints share a path",
    messages: ["server.graphql.path and server.openapi.path are both <path>; they must differ"],
    cause: "`server.graphql.path` and `server.openapi.path` are the same, so one route would answer both.",
    fix: "Give one of the two options another path.",
  },
  HAMUR_E0255: {
    title: "A value of server.graphql is out of range",
    messages: [
      'server.graphql.documents must be "any" or "trusted"; got <value>',
      "server.graphql.limits.<limit> must be a positive integer or false; got <value>",
      "server.graphql.limits.<limit> must be a positive integer; got <value>",
      "server.graphql.cost[<coordinate>] must be a number of 0 or more; got <value>",
      "server.graphql.cache.documents must be an integer of 0 or more; got <value>",
      "server.graphql.heartbeat must be false or an integer from 0 to 2147483647 milliseconds; got <value>",
    ],
    cause:
      "The type is right but the value is not one the option takes: an unknown `documents` mode, a limit that is not a positive integer, a negative cost, a bad cache size or heartbeat.",
    fix: "Change the value to one the message allows.",
  },
  HAMUR_E0256: {
    title: "The GraphQL document limit is above the body limit",
    messages: ["server.graphql.limits.documentBytes (<bytes>) is above server.maxBodySize (<bytes>)"],
    cause:
      "`server.graphql.limits.documentBytes` is larger than `server.maxBodySize`, so a body that passes the first limit would be refused by the second.",
    fix: "Lower `documentBytes`, or raise `server.maxBodySize`.",
  },
  HAMUR_E0257: {
    title: "A GraphQL cost key is not a schema coordinate",
    messages: ['server.graphql.cost key <key> is not a schema coordinate; use "Type" or "Type.field"'],
    cause: "A key of `server.graphql.cost` is not a type name or a `Type.field` pair of the schema.",
    fix: 'Write each key as `"Type"` or `"Type.field"`.',
  },
  HAMUR_E0258: {
    title: "A package added with hamur module add has no default export",
    messages: [
      "<package> has no default export, so it is not a module and hamur.config.ts is unchanged",
      "<package> has no default export, so it is not a module and hamur.config.ts is unchanged; it is installed, remove it with your package manager if you do not need it",
    ],
    cause:
      "`hamur module add` lists a package in `modules` as its default export, and this package has none. It has only named exports or subpath exports.",
    fix: "Import what the package exports where you use it. Add a local file or a package that has a default module export to `modules`.",
  },
  HAMUR_E1001: {
    title: "A page file has the name of a metadata file",
    messages: [
      '"<name>" is the name of a metadata file; <METADATA_NAMES> is a .png, .jpg, .jpeg or .gif file, and a generated one comes from @hamur/og-image or a handler route',
    ],
    cause:
      "A file in `app/pages/` is named like a metadata file (`icon`, `favicon`, `apple-icon` and the like), which Hamur serves as an image, not as a page.",
    fix: "Rename the page, or make the metadata file a `.png`, `.jpg`, `.jpeg` or `.gif`. A generated one comes from `@hamur/og-image` or a handler route.",
  },
  HAMUR_E1002: {
    title: "A param has an invalid name",
    messages: ['Invalid param name "<name>" in <file>: names must match <PARAM_NAME>'],
    cause: "A `[param]` in a page file name is not a valid param name.",
    fix: "Rename the param so it matches the pattern the message names.",
  },
  HAMUR_E1003: {
    title: "A page file name holds a reserved character",
    messages: [
      'Reserved character "<reserved>" in segment "<segment>" of <file>: it is route syntax and cannot appear in a page file name; write [x+<hex>] for it',
    ],
    cause: "A segment of a page file name holds a character that is route syntax.",
    fix: "Write the character as `[x+HH]`, with its hex code.",
  },
  HAMUR_E1004: {
    title: "A page file name holds a malformed escape",
    messages: ['Bad escape "<token>" in <file>: write [x+HH] with two hex digits or [u+HHHH] with four'],
    cause: "A bracket escape in a page file name is not `[x+HH]` with two hex digits or `[u+HHHH]` with four.",
    fix: "Fix the escape.",
  },
  HAMUR_E1005: {
    title: "An escape in a page file name stands for /",
    messages: ['"<token>" in <file> stands for "/", which separates path segments'],
    cause: "An escape in a page file name stands for `/`, which separates path segments.",
    fix: "Use a folder to make a segment, and do not escape `/`.",
  },
  HAMUR_E1006: {
    title: "An escape in a page file name stands for a control character",
    messages: ['"<token>" in <file> stands for a control character'],
    cause:
      "A `[x+HH]` or `[u+HHHH]` escape in a page file name gives a code point below `0x20` or from `0x7f` to `0x9f`, which a URL path cannot hold.",
    fix: "Use a printable character.",
  },
  HAMUR_E1007: {
    title: "An escape in a page file name stands for a surrogate",
    messages: ['"<token>" in <file> is a surrogate, not a character'],
    cause: "An escape in a page file name is a surrogate half, not a character.",
    fix: "Write the whole character with `[u+HHHH]` of a code point that is not a surrogate.",
  },
  HAMUR_E1008: {
    title: "A page file name has unbalanced brackets",
    messages: ['Unbalanced brackets in segment "<segment>" of <file>'],
    cause: "A segment of a page file name has an opening bracket without its closing bracket, or the other way round.",
    fix: "Balance the brackets.",
  },
  HAMUR_E1009: {
    title: "A catch-all param shares its segment",
    messages: ["A catch-all param takes its whole segment: <file>"],
    cause: "A catch-all param (`[...slug]`) shares its segment with other text or params.",
    fix: "Give the catch-all param its own segment.",
  },
  HAMUR_E1010: {
    title: "An optional param shares its segment",
    messages: ["A segment holds one optional param and no other param: <file>"],
    cause: "An optional param (`[[id]]`) shares its segment with other text or params.",
    fix: "Give the optional param its own segment.",
  },
  HAMUR_E1011: {
    title: "A catch-all or optional param is not the last segment",
    messages: ["<closed> param must be the last segment of the path: <file>"],
    cause: "A catch-all or optional param is not in the last segment of the path.",
    fix: "Move it to the last segment.",
  },
  HAMUR_E1012: {
    title: "A param is used twice in one path",
    messages: ['Param "<param>" is used twice in <file>'],
    cause: "A path uses one param name twice.",
    fix: "Rename one of the params.",
  },
  HAMUR_E1013: {
    title: "A slot holds a slot",
    messages: ["a slot holds no slot"],
    cause: "A slot folder (`@name`) holds another slot folder.",
    fix: "Put the inner slot beside the outer slot, in the folder of the page.",
  },
  HAMUR_E1014: {
    title: "A slot at the root has no page",
    messages: [
      "a slot belongs to the page beside its folder, and <shown> has none; put the pages in a group with a layout, <shown>.<ext> and <shown>/",
    ],
    cause: "A slot at the root of the pages folder has no page it can belong to.",
    fix: "Put the pages in a group with a layout, as the message shows.",
  },
  HAMUR_E1015: {
    title: "A slot belongs to a page that does not exist",
    messages: ["a slot belongs to the page <shown>.<ext>, which does not exist"],
    cause: "A slot folder sits beside a page file that does not exist. A slot renders next to its page.",
    fix: "Add the page, or move the slot.",
  },
  HAMUR_E1016: {
    title: "An intercepting folder is outside a slot",
    messages: ["an intercepting folder goes inside a slot folder (@<name>/)"],
    cause: "An intercepting folder (`(.)`, `(..)`, `(...)`) is not inside a slot folder.",
    fix: "Move it into a slot folder (`@name/`).",
  },
  HAMUR_E1017: {
    title: "(..) goes above the root",
    messages: ["(..) goes above /"],
    cause: "An intercepting folder written with `(..)` goes up a level above the URL root.",
    fix: "Remove a `(..)`, or use `(...)` to start from the root.",
  },
  HAMUR_E1018: {
    title: "A named view is not in a slot folder",
    messages: [
      "a named view is a slot; move it to <base>/index<extension> (its page) or <base>/default<extension> (every URL)",
    ],
    cause: "A named view is declared outside a slot folder.",
    fix: "Move it to the `index` file of its slot (for its page) or to `default` (for every URL), as the message says.",
  },
  HAMUR_E1019: {
    title: "A meta path or alias is an invalid pattern",
    messages: ['meta.<key> "<pattern>" in <file>: <reason the pattern is invalid>'],
    cause: "A `meta.path` or `meta.alias` of a page is not a valid route pattern. The message ends with the reason.",
    fix: "Fix the pattern.",
  },
  HAMUR_E1020: {
    title: "A server-only page has child routes",
    messages: [
      "meta.serverOnly in <shown>: a page with child routes renders them in its markup, which never hydrates; set it on the child pages",
    ],
    cause:
      "A page with child routes sets `meta.serverOnly`. It renders the children in its markup, which never hydrates.",
    fix: "Set `meta.serverOnly` on the child pages.",
  },
  HAMUR_E1021: {
    title: "A server-only page is in a slot or an intercepting folder",
    messages: [
      "meta.serverOnly in <shown>: a page in a slot or an intercepting folder cannot be server-only, since a navigation takes only the main page's markup from its document",
    ],
    cause:
      "A page in a slot or an intercepting folder sets `meta.serverOnly`. A navigation takes only the main page's markup from the document.",
    fix: "Remove `meta.serverOnly` from that page.",
  },
  HAMUR_E1022: {
    title: "meta.path is set on a page with child routes",
    messages: ["meta.path in <shown>: a page with child routes keeps its file path"],
    cause: "A page with child routes sets `meta.path`.",
    fix: "Remove `meta.path`; the page keeps its file path. Set it on the child pages if you need.",
  },
  HAMUR_E1023: {
    title: "meta.path lacks the param of a matcher",
    messages: ['meta.path "<literals>" in <shown> has no param "<param>" for the matcher "<matcher>"'],
    cause: "A `meta.path` is missing a param the page's matcher needs.",
    fix: "Add the param to `meta.path`.",
  },
  HAMUR_E1024: {
    title: "meta.alias has other params than its page",
    messages: ['meta.alias "<alias>" in <shown> must have the params of <page> (<own>)'],
    cause: "A `meta.alias` does not have the same params as its page.",
    fix: "Give the alias exactly the params the page has.",
  },
  HAMUR_E1025: {
    title: "searchKeys is not an array of string literals",
    messages: ["searchKeys must be an array of string literals"],
    cause: "`searchKeys` of a page is not an array of string literals. The build reads it without running the file.",
    fix: 'Write `searchKeys` as `["q", "page"]`.',
  },
  HAMUR_E1026: {
    title: "dynamicParams is not a literal boolean",
    messages: ["dynamicParams in <shown> must be the literal true or false"],
    cause: "`dynamicParams` is not the literal `true` or `false`. The build reads it without running the file.",
    fix: "Write the literal.",
  },
  HAMUR_E1027: {
    title: "blocking is not the literal false",
    messages: ["blocking in <shown> must be the literal false"],
    cause: "`blocking` is not the literal `false`. The build reads it without running the file.",
    fix: "Write `blocking = false`, or remove it.",
  },
  HAMUR_E1028: {
    title: "A page file exports a name that never runs in it",
    messages: ["<shown> exports <name>, which never runs and reaches the browser: <name>"],
    cause: "A page file exports a name that never runs there, and its code would reach the browser.",
    fix: "Move the export to the page's `.load.ts` file, as the message names.",
  },
  HAMUR_E1029: {
    title: "A load file has a .tsx or .jsx extension",
    messages: ["a load file ends in .ts, .mts, .js or .mjs"],
    cause: "A load file ends in `.tsx` or `.jsx`.",
    fix: "Rename it to `.ts`, `.mts`, `.js` or `.mjs`.",
  },
  HAMUR_E1030: {
    title: "A file name looks like a misspelled special file",
    messages: [
      "Page file <shown> looks like a misspelled <shown>: rename it",
      "<shown> looks like a misspelled <shown>: rename it",
    ],
    cause:
      "A file name is close to the name of a special file, such as a layout or a boundary, and is probably misspelled.",
    fix: "Rename the file to the special name, or to a name that is not close to one.",
  },
  HAMUR_E1031: {
    title: "A file exports a load that nothing reads",
    messages: ["<shown> exports load, which nothing reads: load goes in a <page>.load.ts file beside its page"],
    cause: "A page file exports `load`, which nothing reads.",
    fix: "Move `load` to `<page>.load.ts` beside the page.",
  },
  HAMUR_E1032: {
    title: "A page exports entries in place of its load file",
    messages: ["<shown> exports <entries>, which the build reads from <rel>.load.ts"],
    cause: "A page file exports `entries`. The build reads them from the page's load file.",
    fix: "Move `entries` to `<page>.load.ts`.",
  },
  HAMUR_E1033: {
    title: "A boundary file has no page",
    messages: ["<shown> is the <SINGULAR> of <shown>, which is not a page; add the page, or serve <path> from <shown>"],
    cause: "A boundary file (`.error`, `.pending`, `.not-found`) has no page beside it.",
    fix: "Add the page, or serve the path from the shown folder.",
  },
  HAMUR_E1034: {
    title: "One page or folder has two boundary files of one kind",
    messages: [
      "Two <BOUNDARY_KINDS> for <shown>: <shown> and <shown>",
      "Two <BOUNDARY_KINDS> for the folder <shown>: <shown> and <shown>",
    ],
    cause: "A page or folder has two boundary files of the same kind.",
    fix: "Keep one.",
  },
  HAMUR_E1035: {
    title: "One folder has two route templates",
    messages: ["Two route templates for the folder <shown>: <shown> and <shown>"],
    cause: "A folder has two route template files.",
    fix: "Keep one.",
  },
  HAMUR_E1036: {
    title: "A folder config has a wrong extension",
    messages: ["a folder config ends in <LOAD_EXTENSIONS> or <LOAD_EXTENSIONS>"],
    cause: "A folder config file has an extension other than the load extensions.",
    fix: "Rename it to one of the extensions the message lists.",
  },
  HAMUR_E1037: {
    title: "One folder has two folder configs",
    messages: ["Two folder configs for the folder <shown>: <shown> and <shown>"],
    cause: "A folder has two folder config files.",
    fix: "Keep one.",
  },
  HAMUR_E1038: {
    title: "A folder's pending component is named loading",
    messages: ["a folder's pending component is <shown>"],
    cause: "A folder's pending component has the name `loading`, which Hamur does not read.",
    fix: "Rename it as the message shows.",
  },
  HAMUR_E1039: {
    title: "A folder layout file stands in for its parent page",
    messages: ["a folder's layout is its parent page <shown><extension><group>"],
    cause: "A file in a folder, named like the folder's layout, is the page of the parent.",
    fix: "Rename the file as the message shows.",
  },
  HAMUR_E1040: {
    title: "A route's path is an invalid pattern",
    messages: ["<reason the pattern is invalid> (<file>)"],
    cause: "The path of a route is not a valid pattern. The message names the reason and the route's file.",
    fix: "Fix the file name or `meta.path`.",
  },
  HAMUR_E1041: {
    title: "A page names an unknown param matcher",
    messages: ['Unknown param matcher "<matcher>" in <shown> (no <shown>)'],
    cause: "A page param names a matcher (`[id=integer]`) that is not in `app/params/`.",
    fix: "Add the matcher file `app/params/<name>.ts`, or fix the name.",
  },
  HAMUR_E1042: {
    title: "A layout file has no folder",
    messages: ["<shown> is the layout of <shown>/, which does not exist"],
    cause: "A layout file is named for a folder that does not exist.",
    fix: "Add the folder, or rename the layout.",
  },
  HAMUR_E1043: {
    title: "Two pages serve one route",
    messages: ["Duplicate route <a>: <shown> and <shown>", "Duplicate route <a>: <named> and <named>"],
    cause: "Two page files give the same route.",
    fix: "Keep one, or change the path of one of them.",
  },
  HAMUR_E1044: {
    title: "An intercepting page intercepts a URL no page serves",
    messages: ["<shown> intercepts <page>, which no page serves"],
    cause: "An intercepting page intercepts a URL that no page serves.",
    fix: "Add the page it intercepts, or fix the intercepting folder's path.",
  },
  HAMUR_E1045: {
    title: "A slot page serves a URL no page serves",
    messages: ["<shown> serves <page>, which no page serves; a slot renders only beside a page of the same URL"],
    cause: "A slot page serves a URL that no page serves. A slot renders only beside a page of the same URL.",
    fix: "Add the page, or move the slot page.",
  },
  HAMUR_E1046: {
    title: "Two routes have one name",
    messages: [
      'Duplicate route name "<record>": <clash> and <record>',
      'Duplicate route name "<name>": <clash> and <page>',
    ],
    cause: "Two routes have the same name.",
    fix: "Rename one of them.",
  },
  HAMUR_E1047: {
    title: "An index page sets meta.parents: false",
    messages: [
      "<shownFile> sets meta.parents: false, but it is the index of <shown>, which would then answer <page> as well (<shown> and <shownFile>); an index page cannot break out of the page it is the index of",
    ],
    cause: "An `index` page sets `meta.parents: false`, which would make its parent page answer the same URL.",
    fix: "Remove `meta.parents: false` from the index page.",
  },
  HAMUR_E1048: {
    title: "A load file exports entries for a path without params",
    messages: ["<rootDir> exports entries, but <page> has no params and no searchKeys"],
    cause:
      "A load file exports `entries`, but its page has no params and the file declares no `searchKeys`, so there is nothing to list.",
    fix: "Remove `entries`, add a param to the page's path, or export `searchKeys` and list query values in `entries`.",
  },
  HAMUR_E1049: {
    title: "meta.parents is not a literal boolean",
    messages: ["meta.parents in <shown> must be the literal true or false"],
    cause: "`meta.parents` is not the literal `true` or `false`.",
    fix: "Write the literal.",
  },
  HAMUR_E1050: {
    title: "meta.rules is not a literal",
    messages: ["meta.rules in <file> must be a literal object", "meta.rules.<path> in <file> must be a literal"],
    cause: "`meta.rules`, or a value under it, is not a literal. The build reads it without running the file.",
    fix: "Write the object as a literal.",
  },
  HAMUR_E1051: {
    title: "A route rule is set as a page meta key",
    messages: [
      "meta.prerender in <shown> is not a page meta key; write meta.rules: { prerender: <value> }",
      "meta.speculation in <shown> is not a page meta key; write meta.rules: { speculation: false }",
      "meta.ensureStatic in <shown> is not a page meta key; write meta.rules: { ensureStatic: true }",
    ],
    cause: "`prerender`, `speculation` or `ensureStatic` is written directly in `meta`. These are route rule keys.",
    fix: "Write them under `meta.rules`, as the message shows.",
  },
  HAMUR_E1052: {
    title: "meta.path is not a literal string",
    messages: ["meta.path in <shown> must be a literal string"],
    cause:
      "The build reads `meta.path` without running the page, so it must be a string written in place, not a variable, call or template.",
    fix: "Write a string literal.",
  },
  HAMUR_E1053: {
    title: "meta.alias is not a literal string or string array",
    messages: ["meta.alias in <shown> must be a literal string or string array"],
    cause: "`meta.alias` is not a literal string or array of strings.",
    fix: "Write a string literal, or an array of them.",
  },
  HAMUR_E1054: {
    title: "meta.redirect has a status that is not a redirect status",
    messages: ["meta.redirect in <shown> has status <status>; use 301, 302, 303, 307 or 308"],
    cause: "`meta.redirect` has a `status` that is not 301, 302, 303, 307 or 308.",
    fix: "Use one of those.",
  },
  HAMUR_E1055: {
    title: "meta.redirect is not a literal",
    messages: ["meta.redirect in <file> must be a string literal or { to: string, status?: number } as a literal"],
    cause: "`meta.redirect` is neither a string literal nor `{ to, status? }` as a literal.",
    fix: 'Write `meta.redirect` as `"/target"` or `{ to: "/target", status: 301 }`.',
  },
  HAMUR_E1056: {
    title: "meta.rules sets layout or middleware",
    messages: ["meta.rules of <shown> sets <key>; set meta.layout or meta.middleware on the page"],
    cause:
      "`meta.rules` takes the route rule keys of the page's path, and the layout and middleware of a page are set on `meta` itself.",
    fix: "Set `meta.layout` or `meta.middleware` on the page.",
  },
  HAMUR_E1057: {
    title: "meta.serverOnly is not the literal true",
    messages: ["meta.serverOnly in <shown> must be the literal true"],
    cause:
      "The build reads `meta.serverOnly` without running the page, and `true` is the only value that changes anything.",
    fix: "Write `serverOnly: true`, or remove it.",
  },
  HAMUR_E1058: {
    title: "meta.hydrate is neither full nor islands",
    messages: ['meta.hydrate in <shown> must be the literal "full" or "islands"'],
    cause: '`meta.hydrate` is not the literal `"full"` or `"islands"`.',
    fix: "Write one of the two.",
  },
  HAMUR_E1059: {
    title: "An island page has ssr off",
    messages: [
      'meta.hydrate: "islands" in <shown> needs ssr, but ssr is "<hamur>"',
      'meta.hydrate: "islands" in <shown> needs ssr, but a route rule sets ssr: "<ssr>" on <route>',
      'meta.hydrate: "islands" in <shown> needs ssr, but <off> is <off>',
    ],
    cause:
      'A page sets `meta.hydrate: "islands"`, and `ssr` is off in the config or by a route rule. Islands need the server render.',
    fix: "Turn `ssr` on for the page, or remove `meta.hydrate`.",
  },
  HAMUR_E1060: {
    title: "A page sets both meta.serverOnly and island hydration",
    messages: [
      '<shown> sets meta.serverOnly and meta.hydrate: "islands"; an island page already renders on the server only',
    ],
    cause:
      'A page sets `meta.serverOnly` and `meta.hydrate: "islands"`. An island page already renders on the server only.',
    fix: "Remove one of them.",
  },
  HAMUR_E1061: {
    title: "A page sets meta.redirect and meta.rules.redirect",
    messages: ["<shown> sets meta.redirect and meta.rules.redirect; set one of them"],
    cause: "Both keys set the page's redirect, so Hamur cannot tell which one the page means.",
    fix: "Set one of them.",
  },
  HAMUR_E1062: {
    title: "A page sets meta.scripts and meta.rules.scripts",
    messages: ["<shown> sets meta.scripts and meta.rules.scripts; set one of them"],
    cause: "Both keys set the scripts of the page, so Hamur cannot tell which list the page means.",
    fix: "Set one of them.",
  },
  HAMUR_E1063: {
    title: "A server-only page exports more than its component and meta",
    messages: [
      "<shown> is a server-only page and exports <extra>; a server-only page exports only its component and meta",
    ],
    cause: "A server-only page exports names other than its component and `meta`.",
    fix: "Remove the extra exports, or move them to the page's load file.",
  },
  HAMUR_E1064: {
    title: "A server-only page's meta is not a literal",
    messages: [
      "meta of the server-only page <file> must be a literal object; the client build holds it as written",
      "meta.middleware of the server-only page <file> must be a literal; the client build holds its meta as written, so put the page's middleware in a _meta.ts of its folder",
    ],
    cause: "The `meta` of a server-only page is not a literal. The client build holds the meta as written.",
    fix: "Write `meta` as a literal object. Route middleware are imported functions, so a server-only page takes them from a `_meta.ts` in its folder.",
  },
  HAMUR_E1065: {
    title: "A server-only page has ssr off",
    messages: [
      '<shown> sets meta.serverOnly, but ssr is "<hamur>"; a server-only page is its server render',
      '<shown> sets meta.serverOnly, but a route rule sets ssr: "<ssr>" on <route>; a server-only page is its server render',
      '<shown> sets meta.serverOnly and <key>: "<value>"; a server-only page is its server render',
    ],
    cause: "A server-only page's server render is the page. `ssr` is off for it, by the config or a route rule.",
    fix: "Turn `ssr` on for the page, or remove `meta.serverOnly`.",
  },
  HAMUR_E1066: {
    title: "A route rule path mixes text and a param in a segment",
    messages: [
      "<key> in <shown>: the path <pattern> has a segment mixing text and a param, which a route rule cannot match; use whole-segment params",
    ],
    cause:
      "A route rule path has a segment that mixes text and a param, such as `/a-[id]`. A route rule cannot match it.",
    fix: "Use whole-segment params in the page's path.",
  },
  HAMUR_E1067: {
    title: "A page has a .server file",
    messages: ["app/ holds no server code; put it in a handler and call it from <load>"],
    cause: "A page has a `.server` file beside it, the name of an old layout. The `app/` folder holds no server code.",
    fix: "Put the server code in a handler and call it from the page's `.load.ts` file.",
  },
  HAMUR_E1068: {
    title: "A page has a .client file",
    messages: ["a page has no client file; read browser-only data with useAsyncData(key, handler, { server: false })"],
    cause: "A page has a `.client` file beside it.",
    fix: "Read browser-only data with `useAsyncData(key, handler, { server: false })`.",
  },
  HAMUR_E1069: {
    title: "A page module file has an old name",
    messages: ["rename it <load>"],
    cause: "A page module file has a name Hamur used before.",
    fix: "Rename it as the message says.",
  },
  HAMUR_E1070: {
    title: "A page has two load files",
    messages: ["Two load files for page <base>: <found>"],
    cause: "A page has two load files, with different extensions.",
    fix: "Keep one.",
  },
  HAMUR_E1071: {
    title: "A load file has no page",
    messages: ["Load file <shown> has no page with the same base name"],
    cause: "A `.load.ts` file has no page with the same base name.",
    fix: "Rename it to match its page, or add the page.",
  },
  HAMUR_E1072: {
    title: "A load file exports generateStaticParams",
    messages: ["<shown> exports generateStaticParams; Hamur reads entries"],
    cause: "A load file exports `generateStaticParams`, a name from other frameworks.",
    fix: "Export `entries` instead.",
  },
  HAMUR_E1073: {
    title: "A load file exports dynamicParams without entries",
    messages: ["<shown> exports dynamicParams without entries"],
    cause: "A load file exports `dynamicParams` but not `entries`.",
    fix: "Export `entries`, or remove `dynamicParams`.",
  },
  HAMUR_E1074: {
    title: "A non-blocking load file exports headers",
    messages: [
      "<shown> exports headers and blocking = false; the answer's headers are sent before such a load's data exists",
    ],
    cause:
      "A load file exports `headers` and sets `blocking = false`. The answer's headers are sent before such a load's data exists.",
    fix: "Remove one of them.",
  },
  HAMUR_E1075: {
    title: "A load file exports no load, head or entries",
    messages: ["<shown> exports no load, head or entries"],
    cause: "A load file exports none of `load`, `head` or `entries`.",
    fix: "Export one of them, or delete the file.",
  },
  HAMUR_E1076: {
    title: "A load file exports a form action",
    messages: ["<shown> exports <action>; a form calls a handler: Form action={fn}"],
    cause: "A load file exports a form action. A form calls a handler.",
    fix: "Write a handler and pass it to `<Form action={fn}>`.",
  },
  HAMUR_E1077: {
    title: "A tool's exposedTo entry is not an origin",
    messages: ['exposedTo[<index>] "<token>" must be an origin such as "https://agent.example"'],
    cause: "An `exposedTo` entry of a tool is not an origin.",
    fix: 'Write an origin such as `"https://agent.example"`.',
  },
  HAMUR_E1078: {
    title: "A tool's annotations hold an unknown key",
    messages: ['annotations has no key "<token>"; it takes <TOOL_ANNOTATION_KEYS>'],
    cause: "A tool's `annotations` has a key the tool format does not have.",
    fix: "Use one of the keys the message lists.",
  },
  HAMUR_E1079: {
    title: "A tool file does not parse",
    cause: "A tool file cannot be parsed. The message is the parser's.",
    fix: "Fix the syntax of the file.",
  },
  HAMUR_E1080: {
    title: "A tool file does not default-export defineTool",
    messages: ["<label> must export default defineTool({ … })"],
    cause: "A tool file does not export `defineTool({ … })` as default.",
    fix: "Write `export default defineTool({ … })`.",
  },
  HAMUR_E1081: {
    title: "A tool's name is not a string literal",
    messages: ["name must be a string literal"],
    cause: "The `name` of a tool is not a string literal. The build reads it without running the file.",
    fix: "Write the name as a string literal.",
  },
  HAMUR_E1082: {
    title: "A tool file has a wrong extension",
    messages: ["<label> must be a .ts, .js or .mjs file"],
    cause: "A tool file does not end in `.ts`, `.js` or `.mjs`.",
    fix: "Rename the file.",
  },
  HAMUR_E1083: {
    title: "A tool file has a .server or .client suffix",
    messages: ["tools run in the browser only; drop the <match> suffix"],
    cause: "A tool file has a `.server` or `.client` suffix. Tools run in the browser only.",
    fix: "Remove the suffix.",
  },
  HAMUR_E1084: {
    title: "A tool name is invalid",
    messages: ['tool name "<name>" must be 1 to 128 characters of A-Z, a-z, 0-9, "_", "-", "."'],
    cause: "A tool name is not 1 to 128 characters of `A-Z a-z 0-9 _ - .`.",
    fix: "Rename the tool.",
  },
  HAMUR_E1085: {
    title: "Two tools have one name",
    messages: ['Two tools named "<name>": <clash> and <path>'],
    cause: "Two tool files give one tool name.",
    fix: "Rename one.",
  },
  HAMUR_E1086: {
    title: "Two layouts have one name",
    messages: ['Two layouts named "<name>": <existing> and <file>'],
    cause: "Two layout files give one layout name.",
    fix: "Rename one.",
  },
  HAMUR_E1087: {
    title: "A layout load file has no layout",
    messages: ["Load file <shownFile> has no layout with the same base name"],
    cause: "A layout's load file has no layout with the same base name.",
    fix: "Rename the file or add the layout.",
  },
  HAMUR_E1088: {
    title: "A layout has two load files",
    messages: ["Two loaders for layout <layout>: <layout> and <file>"],
    cause: "A layout has two load files, with different extensions.",
    fix: "Keep one.",
  },
  HAMUR_E1089: {
    title: "A layout load file exports no load or head",
    messages: ["<shownFile> exports no load or head"],
    cause: "A layout's load file exports neither `load` nor `head`.",
    fix: "Export one, or delete the file.",
  },
  HAMUR_E1090: {
    title: "A task file does not default-export defineTask",
    messages: ["<shown> must default-export defineTask({ ... })"],
    cause: "A task file does not export `defineTask({ … })` as default.",
    fix: "Write `export default defineTask({ … })`.",
  },
  HAMUR_E1091: {
    title: "defineTask has no object literal",
    messages: ["defineTask needs an object literal"],
    cause: "The argument of `defineTask` is not an object literal.",
    fix: "Write an object literal.",
  },
  HAMUR_E1092: {
    title: "The options of defineTask are spread",
    messages: ["the options of defineTask are written out, not spread"],
    cause: "The options of `defineTask` are spread (`...options`). The build reads them without running the file.",
    fix: "Write the options out.",
  },
  HAMUR_E1093: {
    title: "A task description is not a string literal",
    messages: ["description must be a string literal; the build reads it"],
    cause: "A task's `description` is not a string literal. The build reads it.",
    fix: "Write a string literal.",
  },
  HAMUR_E1094: {
    title: "A task name segment holds invalid characters",
    messages: ['a task name segment holds A-Z, a-z, 0-9, _ and - (got "<bad>")'],
    cause: "A segment of a task name has a character other than `A-Z a-z 0-9 _ -`.",
    fix: "Rename the task file or the name.",
  },
  HAMUR_E1095: {
    title: "Two tasks have one name",
    messages: ['Task "<name>" is defined twice: <shownTaskFile> and <shown>'],
    cause: "Two task files, or a task file and a module's task, give one task name.",
    fix: "Rename one.",
  },
  HAMUR_E1096: {
    title: "addTask names a file that does not exist",
    messages: ["addTask(<q>) names a file that does not exist"],
    cause: "`addTask` is called with a file that does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E1097: {
    title: "scheduledTasks is not an object",
    messages: ["scheduledTasks must be an object of cron expressions to task names (got <show>)"],
    cause: "`scheduledTasks` in the config is not an object.",
    fix: "Write an object of cron expressions to task names.",
  },
  HAMUR_E1098: {
    title: "scheduledTasks or tasks.runOnStart is invalid",
    messages: [
      'scheduledTasks["<cron>"]: no task named "<name>" (tasks: <names>)',
      'tasks.runOnStart: no task named "<name>" (tasks: <names>)',
    ],
    cause: "`scheduledTasks` or `tasks.runOnStart` names a task that does not exist. Each line is one problem.",
    fix: "Fix the names. The message lists the tasks.",
  },
  HAMUR_E1099: {
    title: "A route middleware has a .server suffix",
    messages: [
      "a route middleware runs in the browser on every client navigation, so a server-only one guards only the first load; check the request in server middleware (server/index.ts) or in the handler, or drop .server to run it on both sides",
    ],
    cause:
      "A route middleware file has a `.server` suffix. A route middleware runs in the browser on every client navigation, so a server-only one guards only the first load.",
    fix: "Check the request in server middleware or in the handler, or drop `.server` to run it on both sides.",
    retired: true,
  },
  HAMUR_E1100: {
    title: "Two route middleware have one name",
    messages: ['Two middleware named "<entry>": <clash> and <entry>'],
    cause: "Two route middleware files give one name.",
    fix: "Rename one.",
    retired: true,
  },
  HAMUR_E1101: {
    title: "A middleware alias is the name of another middleware",
    messages: ['Middleware "<alias>" is both the name of <clash> and an alias of <entry>'],
    cause: "A middleware alias has the name of another middleware.",
    fix: "Rename the alias or the middleware.",
    retired: true,
  },
  HAMUR_E1102: {
    title: "Two server-only components have one name",
    messages: ["Server-only component <name> is defined twice: <relative> and <relative>"],
    cause: "Two server-only component files give one component name.",
    fix: "Rename one.",
  },
  HAMUR_E1103: {
    title: "Two components have one name",
    messages: [
      "Component <name> is defined twice: <relative> and <relative>",
      'Two components named "<name>": <relative> and <rel> in <componentsDir>',
    ],
    cause: "Two component files give one component name.",
    fix: "Rename one.",
  },
  HAMUR_E1104: {
    title: "A server island is used without experimental.islands",
    messages: ["<relative> needs experimental.islands"],
    cause: "A server island component is used and `experimental.islands` is not set.",
    fix: "Set `experimental.islands`, or rename the file so it is not a server island.",
  },
  HAMUR_E1105: {
    title: "A server island name is too long",
    messages: ["the server island name <name> has <name> characters; the limit is <MAX_ISLAND_NAME>"],
    cause: "The name of a server island is longer than the limit.",
    fix: "Shorten the file name.",
  },
  HAMUR_E1106: {
    title: "Two server islands have one name",
    messages: ["Server island <name> is defined twice: <relative> and <relative>"],
    cause: "Two files give one server island name.",
    fix: "Rename one.",
  },
  HAMUR_E1107: {
    title: "An island path holds invalid characters",
    messages: ['an island\'s path may hold only letters, digits, "_" and "-"'],
    cause: "An island's path has a character other than letters, digits, `_` and `-`.",
    fix: "Rename the file or folder.",
  },
  HAMUR_E1108: {
    title: "Two islands have one name",
    messages: ["Island <name> is defined twice: <relative> and <relative>"],
    cause: "Two files give one island name.",
    fix: "Rename one.",
  },
  HAMUR_E1109: {
    title: "A param matcher name is invalid",
    messages: ["a matcher name must match <MATCHER_NAME>"],
    cause: "The file name of a param matcher in `app/params/` is not a valid matcher name.",
    fix: "Rename the file.",
  },
  HAMUR_E1110: {
    title: "Two param matchers have one name",
    messages: ['Two param matchers named "<name>": <shown> and <shown>'],
    cause: "Two param matcher files give one matcher name.",
    fix: "Rename one.",
  },
  HAMUR_E1111: {
    title: "A param matcher file exports no match",
    messages: ["<shown> exports no match"],
    cause: "A param matcher file does not export `match`.",
    fix: "Export a function named `match`.",
  },
  HAMUR_E1112: {
    title: "A document name is invalid",
    messages: ["a document name must match <DOCUMENT_NAME>"],
    cause: "The file name of a document in `app/documents/` is not a valid document name.",
    fix: "Rename the file.",
  },
  HAMUR_E1113: {
    title: "A document template lacks its head or body marker",
    messages: ["<shown> needs <!--hamur-head--> and <!--hamur-body-->"],
    cause: "A document template does not contain both `<!--hamur-head-->` and `<!--hamur-body-->`.",
    fix: "Add the two markers where the head and the body go.",
  },
  HAMUR_E1114: {
    title: "A Markdown page's frontmatter meta is not a mapping",
    messages: ["frontmatter meta must be a mapping (got <kindOf>)"],
    cause: "The `meta` of a Markdown page's frontmatter is not a mapping.",
    fix: "Write `meta` as a YAML mapping of keys and values.",
  },
  HAMUR_E1115: {
    title: "A Markdown page sets its title or description twice",
    messages: [
      "set the title in frontmatter title or in meta.head.title, not both",
      "set the description in frontmatter description or in meta.head.meta, not both",
    ],
    cause:
      "A Markdown page sets its title in frontmatter `title` and in `meta.head.title`, or its description in frontmatter `description` and in a `meta.head.meta` entry named `description`.",
    fix: "Set the title or the description in one place.",
  },
  HAMUR_E1116: {
    title: "Markdown pages need an adapter with markdownComponent",
    messages: ["Markdown pages need an adapter with markdownComponent; <label> has none"],
    cause: "The app has Markdown pages and its adapter has no `markdownComponent`.",
    fix: "Use an adapter that renders Markdown pages, or remove the pages.",
  },
  HAMUR_E1117: {
    title: "A folder config has a default export",
    messages: [
      "<shown> has a default export; a folder config exports meta: export const meta = { … } satisfies PageMeta",
    ],
    cause: "A folder config file has a default export.",
    fix: "Write `export const meta = { … } satisfies PageMeta`.",
  },
  HAMUR_E1118: {
    title: "A folder config exports no meta",
    messages: ["<shown> exports no meta"],
    cause: "A folder config file does not export `meta`.",
    fix: "Export `meta`.",
  },
  HAMUR_E1119: {
    title: "A folder config sets a per-page meta key",
    messages: ["<shown> sets meta.<literal>, which is read per page; a folder config holds run-time keys only"],
    cause:
      "A folder config sets a page meta key that Hamur reads per page. A folder config holds the keys that apply at run time only.",
    fix: "Move the key to the page, or to `routeRules`.",
  },
  HAMUR_E1120: {
    title: "A page tool has the name of an app tool",
    messages: ['page tool "<name>" has the name of <relative>'],
    cause: "A page tool has the name of a tool in `app/tools/`.",
    fix: "Rename one of the two.",
  },
  HAMUR_E1121: {
    title: "Two page tools have one name",
    messages: ['two page tools named "<name>"'],
    cause: "Two page tools of one page have one name.",
    fix: "Rename one.",
  },
  HAMUR_E1122: {
    title: "Two forms on one route have one tool name",
    messages: ['Two forms with toolname "<occurrence>" on <route>: <shown> and <shown>'],
    cause: "Two forms on one route have the same `toolname`.",
    fix: "Give each form its own `toolname`.",
  },
  HAMUR_E1123: {
    title: "A server route pattern is invalid",
    messages: ['Server route "<route>" (<file>): <reason the pattern is invalid>'],
    cause: "A server route file name is not a valid route pattern. The message gives the reason.",
    fix: "Fix the file name.",
  },
  HAMUR_E1124: {
    title: "Two server routes differ only in param names",
    messages: ["<clash>: they match the same URLs with different param names"],
    cause: "Two server route files match the same URLs and differ only in the names of their params.",
    fix: "Keep one, or give the params one name.",
  },
  HAMUR_E1125: {
    title: "Two server routes have one path and method",
    messages: ["<clash>: duplicate <a><a>"],
    cause: "Two server route files have the same path and method.",
    fix: "Keep one.",
  },
  HAMUR_E1126: {
    title: "A server-only page needs an adapter that renders server-only components",
    messages: [
      "meta.serverOnly in <relative> needs server-only components, which the <adapter> adapter does not render yet",
    ],
    cause: "A page sets `meta.serverOnly`, and the adapter does not render server-only components.",
    fix: "Remove `meta.serverOnly`, or use an adapter that renders them.",
  },
  HAMUR_E1127: {
    title: "meta.hydrate is set without experimental.islands",
    messages: ["meta.hydrate in <shown> needs experimental.islands"],
    cause: "A page sets `meta.hydrate` and `experimental.islands` is not set.",
    fix: "Set `experimental.islands`, or remove `meta.hydrate`.",
  },
  HAMUR_E1128: {
    title: "An island page needs an adapter that renders islands",
    messages: ['meta.hydrate: "islands" in <shown> needs islands, which the <adapter> adapter does not render yet'],
    cause: 'A page sets `meta.hydrate: "islands"` and the adapter does not render islands.',
    fix: "Remove `meta.hydrate`, or use an adapter that renders islands.",
  },
  HAMUR_E1129: {
    title: "app/routes.ts returns a malformed route record",
    messages: ["a route record needs a string name, path and file and a children array (got <show>)"],
    cause: "A record returned by `app/routes.ts` is missing a string `name`, `path` or `file`, or a `children` array.",
    fix: "Return records with those fields.",
  },
  HAMUR_E1130: {
    title: "app/routes.ts fails to load",
    messages: ["Cannot load <shown>: <replaceAll>"],
    cause: "`app/routes.ts` threw while it loaded. The message ends with the error.",
    fix: "Fix the error.",
  },
  HAMUR_E1131: {
    title: "app/routes.ts default-exports no function",
    messages: ["<shown> must default-export a function (scanned: RouteRecord[]) => RouteRecord[] (got <show>)"],
    cause: "`app/routes.ts` has no function as its default export.",
    fix: "Write `export default (scanned) => scanned`, a function from the scanned records to the records.",
  },
  HAMUR_E1132: {
    title: "app/routes.ts returns no array",
    messages: ["<shown> must return an array of route records (got <show>)"],
    cause: "The function in `app/routes.ts` returned something that is not an array.",
    fix: "Return an array of route records.",
  },
  HAMUR_E1133: {
    title: "A route record renders a file that does not exist",
    messages: ["the route <record> renders <shownPath>, which does not exist"],
    cause: "A route record's `file` points at a file that does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E1134: {
    title: "A Markdown element is not a component name",
    messages: [
      '"<tag>" is not a Markdown element; a Markdown component is named in kebab case in Markdown and in PascalCase here (<match><extname>)',
    ],
    cause:
      "A Markdown page uses an element name for a component that has the wrong form. A component is written in kebab case in Markdown, and in PascalCase in its file name.",
    fix: "Rename the component file to the PascalCase of the tag.",
  },
  HAMUR_E1135: {
    title: "An app/env.ts flag is not true or false",
    messages: ["<key> of <name> must be true or false"],
    cause: "A flag of an `app/env.ts` entry (`public`, `static`) is not `true` or `false`.",
    fix: "Write `true` or `false`.",
  },
  HAMUR_E1136: {
    title: "app/env.ts does not default-export defineEnv with an object literal",
    messages: ["<shown> must default-export defineEnv({ ... }) with an object literal"],
    cause:
      "The build reads the declared names of `app/env.ts` without running it, so the default export must be a `defineEnv` call with the object written in place.",
    fix: "Write `export default defineEnv({ … })`.",
  },
  HAMUR_E1137: {
    title: "An app/env.ts entry is not an object literal",
    messages: ["<bare> must be an object literal", "<name> must be an object literal"],
    cause: "An entry of `app/env.ts` is not an object literal.",
    fix: "Write the entry as an object literal.",
  },
  HAMUR_E1138: {
    title: "An app/env.ts variable name is invalid",
    messages: ["<name> is not a valid variable name"],
    cause: "A variable name in `app/env.ts` is not a valid environment variable name.",
    fix: "Rename it.",
  },
  HAMUR_E1139: {
    title: "An app/env.ts variable name starts with HAMUR_",
    messages: ["<name> is reserved for Hamur's own settings"],
    cause: "A variable name in `app/env.ts` starts with `HAMUR_`. These names belong to Hamur's own settings.",
    fix: "Rename it.",
  },
  HAMUR_E1140: {
    title: "app/env.ts declares NODE_ENV",
    messages: ["NODE_ENV is set by hamur dev and hamur build"],
    cause: "`app/env.ts` declares `NODE_ENV`, which `hamur dev` and `hamur build` set.",
    fix: "Remove it.",
  },
  HAMUR_E1141: {
    title: "app/env.ts declares a variable twice",
    messages: ["<name> is declared twice"],
    cause: "`app/env.ts` declares one variable twice.",
    fix: "Keep one.",
  },
  HAMUR_E1142: {
    title: "A static app/env.ts variable is not public",
    messages: [
      "<name> has static without public: a static value is written into the bundles, so only a public one may be",
    ],
    cause:
      "A variable in `app/env.ts` has `static` and not `public`. A static value is written into the client bundles.",
    fix: "Add `public: true`, or remove `static`.",
  },
  HAMUR_E1143: {
    title: "A static app/env.ts variable has a name the build sets",
    messages: ["<name> is set by the build as import.meta.env.<name>"],
    cause: "A `static` variable has a name the build sets as `import.meta.env.<name>`.",
    fix: "Rename it.",
  },
  HAMUR_E1144: {
    title: "app/env.ts fails to load",
    messages: ["Cannot load <shown>: <error>"],
    cause: "`app/env.ts` threw while it loaded.",
    fix: "Fix the error the message shows.",
  },
  HAMUR_E1145: {
    title: "Public runtime config expands a private variable",
    messages: ["<path> uses ${<name>}, which app/env.ts declares private; a public value is sent to the browser"],
    cause:
      "`experimental.envExpansion` is on, and a value of `runtimeConfig.public` uses `${NAME}` of a variable that `app/env.ts` declares private. A public value is sent to the browser.",
    fix: "Declare the variable public, or do not use it in `runtimeConfig.public`.",
    retired: true,
  },
  HAMUR_E1146: {
    title: "A static app/env.ts value is not JSON-serializable",
    messages: ["<name>: a static value must be JSON-serializable (got <found>)"],
    cause: "The value of a `static` variable cannot be written as JSON.",
    fix: "Use a value of a type JSON has.",
  },
  HAMUR_E1147: {
    title: "A door export is not defined with its define call",
    messages: [
      'export "<name>" is not defined with <DEFINE>: the build reads `const <local> = <DEFINE>({ … })` at its definition and runs nothing',
    ],
    cause:
      "An export of a door file (`server/index.ts`, `#server`) is not defined as `const name = defineHandler({ … })` or another define call. The build reads the definition without running the file.",
    fix: "Write the definition with its define call at the place it is exported.",
  },
  HAMUR_E1148: {
    title: "A door re-exports from a package",
    messages: ["export from <q>: the door follows relative paths and #server/<name>; a package joins with addServer"],
    cause: "A door re-exports from a package. A door follows relative paths and `#server/<name>`.",
    fix: "Re-export from a file of the app, or add the package with `addServer`.",
  },
  HAMUR_E1149: {
    title: "A door imports a file that does not exist",
    messages: ["export from <q>: no such file", "import from <q>: no such file"],
    cause: "A door or a function file imports a path that does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E1150: {
    title: "A door re-exports from an unknown layer or module",
    messages: ["export from <q>: no such layer or module"],
    cause: "A door re-exports from a layer or module name that is not loaded.",
    fix: "Fix the name, or add the layer or module.",
  },
  HAMUR_E1151: {
    title: "A door re-exports a name the other door lacks",
    messages: ["export <q> from <q>: that door does not export it"],
    cause: "A door re-exports a name from another door, and the other door does not export it.",
    fix: "Fix the name.",
  },
  HAMUR_E1152: {
    title: "A door re-exports a default export",
    messages: ["export <q> is a default export; a definition is a named const"],
    cause: "A door re-exports a default export. A definition is a named `const`.",
    fix: "Export a named `const`.",
  },
  HAMUR_E1153: {
    title: "A door re-exports a name the file lacks",
    messages: ["export <q> from <q>: that file does not export it"],
    cause: "A door re-exports a name that its file does not export.",
    fix: "Fix the name.",
  },
  HAMUR_E1154: {
    title: "A door re-exports a namespace",
    messages: ["export * as <namespace>: the door holds names, not namespaces; list them"],
    cause: "A door has `export * as name from …`. A door holds names, not namespaces.",
    fix: "List the names.",
  },
  HAMUR_E1155: {
    title: "A door re-exports one name from two places",
    messages: [
      "export <q> comes from both <other> and <specifier>; JavaScript would drop it. Name one: export { <name> } from <q>",
    ],
    cause: "A door gets one name from two `export *` places.",
    fix: 'Name one, with `export { name } from "…"`.',
  },
  HAMUR_E1156: {
    title: "A server entry default-exports no defineServer",
    messages: ["export default must be defineServer({ … }); the named exports are the functions"],
    cause: "The server entry has a default export that is not `defineServer({ … })`.",
    fix: "Write `export default defineServer({ … })`. The named exports are the functions.",
  },
  HAMUR_E1157: {
    title: "A server entry holds code besides imports and defineServer",
    messages: [
      "this file is split by the build; it holds imports, re-exports and export default defineServer(…); move other code to a file it imports",
    ],
    cause:
      "The server entry holds code other than imports, re-exports and `export default defineServer(…)`. The build splits the file.",
    fix: "Move the other code to a file the entry imports.",
  },
  HAMUR_E1158: {
    title: "defineServer exports is not an object literal of imported names",
    messages: ["exports must be an object literal of imported names; the build reads it"],
    cause: "`exports` of `defineServer` is not an object literal of imported names.",
    fix: "Write it as an object literal of names you imported.",
  },
  HAMUR_E1159: {
    title: "A defineServer export collides with an entry export",
    messages: ["exports.<name> collides with an entry export of the built server; rename it"],
    cause: "A name in `exports` of `defineServer` is also an export of the built server.",
    fix: "Rename it.",
  },
  HAMUR_E1160: {
    title: "A server function's route is not a string literal",
    messages: ["<name>.route must be a string literal"],
    cause: "The `route` of a server function is not a string literal.",
    fix: "Write a string literal.",
  },
  HAMUR_E1161: {
    title: "A server function's route is invalid",
    cause: "The `route` of a server function is not a valid route pattern. The message is the reason.",
    fix: "Fix the route.",
  },
  HAMUR_E1162: {
    title: "defineServer has no object literal",
    messages: ["defineServer needs an object literal"],
    cause: "`defineServer` is called without an object literal.",
    fix: "Pass an object literal.",
  },
  HAMUR_E1163: {
    title: "The options of defineServer are spread",
    messages: ["the options of defineServer are written out, not spread"],
    cause: "The options of `defineServer` are spread. The build reads them without running the file.",
    fix: "Write the options out.",
  },
  HAMUR_E1164: {
    title: "defineServer has an unknown option",
    messages: ["defineServer has no <q>; it takes <ROOT_FIELDS>"],
    cause: "`defineServer` has an option it does not know.",
    fix: "Use one of the options the message lists.",
  },
  HAMUR_E1165: {
    title: "A defineServer list is not an array literal",
    messages: ["<name> must be an array literal; the build reads it"],
    cause: "A list option of `defineServer` is not an array literal.",
    fix: "Write an array literal.",
  },
  HAMUR_E1166: {
    title: "A handler middleware is not an imported name",
    messages: ["handlerMiddleware <q> is not an imported name; the client build reads this list"],
    cause: "An entry of `handlerMiddleware` is not a name imported into the file.",
    fix: "Import the middleware and list its name.",
  },
  HAMUR_E1167: {
    title: "A door defines a function in place",
    messages: ["export <q> is defined here; define it in a file and re-export it"],
    cause:
      "The door is never bundled, so the build reads its exports without running it and can only follow a re-export to the file that defines it.",
    fix: "Define it in a file of its own, and re-export it from the door.",
  },
  HAMUR_E1168: {
    title: "Two layers have one name",
    messages: ["Two layers are named <q>: <shownPath> and <shownPath>; set name in one"],
    cause: "Two layers have the same name.",
    fix: "Set `name` in one of them.",
  },
  HAMUR_E1169: {
    title: "A layer and a module have one name",
    messages: ["Layer <q> and module <q> have one door specifier; set name in the layer"],
    cause: "A layer and a module have the same door specifier.",
    fix: "Set `name` in the layer.",
  },
  HAMUR_E1170: {
    title: "A server function file is not written as the build reads it",
    messages: ['export "*" is not defined with defineHandler'],
    cause:
      "A file in the server folder exports a handler or server function in a form the build cannot read. The message names what is wrong, for example an `export *`, or an export that is not `const name = defineHandler({ … })`.",
    fix: "Write each export as `export const name = defineHandler({ … })` with the options as literals.",
  },
  HAMUR_E1171: {
    title: "A server function's mcp key is used without experimental.mcp",
    messages: ["the mcp key needs experimental.mcp: true"],
    cause: "A server function has an `mcp` key and `experimental.mcp` is not on.",
    fix: "Set `experimental.mcp: true`, or remove the key.",
  },
  HAMUR_E1172: {
    title: "A server function's mcp literal is not written as the build reads it",
    cause: "The `mcp` key of a server function is not written as the build reads it. The message names the problem.",
    fix: "Write `mcp` as a literal, as the message says.",
  },
  HAMUR_E1173: {
    title: "A middleware is declared in a handler file",
    messages: [
      'export "<owner>": middleware "<declared>" is declared in a handler file; declare it in a file that holds only imports and defineMiddleware',
    ],
    cause: "A handler file declares a middleware with `defineMiddleware`.",
    fix: "Declare the middleware in a file that holds only imports and `defineMiddleware`.",
  },
  HAMUR_E1174: {
    title: "Two server functions have one id",
    messages: ["Two server functions have the id <entry>: <twin> and <shown>#<entry>"],
    cause:
      "A server function's id is a hash of its file and export name, and the client calls it at `/_hamur/fn/<id>`; two functions with one id would share that URL.",
    fix: "Rename one.",
  },
  HAMUR_E1175: {
    title: "Two doors export one name in defineServer exports",
    messages: ["exports <q> is exported by <label> and by <label>"],
    cause: "Two doors export the same name under `exports` of `defineServer`.",
    fix: "Rename one.",
  },
  HAMUR_E1176: {
    title: "A dev server handler default-exports no function",
    messages: ["devServer.handlers[<index>].handler <shown> has no default export function"],
    cause: "A file named in `devServer.handlers` has no default export that is a function.",
    fix: "Export the handler function as default.",
  },
  HAMUR_E1177: {
    title: "A file imports a name its door does not export",
    cause:
      "A file imports a name from `#server` (or another door) that the door does not export, or exports as raw. The message names the file and the name.",
    fix: "Export the name from the door, or import something else.",
  },
  HAMUR_E1178: {
    title: "A bundle fails to build",
    cause:
      "A bundle of the build (the server, a worker or another entry) failed. The message holds the bundler's errors, each with a file and line.",
    fix: "Fix the errors the message lists.",
  },
  HAMUR_E1179: {
    title: "Client code reads process.env",
    messages: ["The client build failed:\n<envReads>"],
    cause:
      "A file in the client bundle reads `process.env`. The message lists each read with its file, line and column.",
    fix: "Use `useRuntimeConfig().public`, `import.meta.env` or `#hamur/env/public`.",
  },
  HAMUR_E1180: {
    title: "The app's wrangler config does not parse",
    messages: ["Cannot parse <name>: <error>"],
    cause: "The app's `wrangler.json`, `wrangler.jsonc` or `wrangler.toml` cannot be parsed.",
    fix: "Fix the file. The message ends with the parser's reason.",
  },
  HAMUR_E1181: {
    title: "The app's wrangler config is not an object or table",
    messages: ["<name> must contain a <name>"],
    cause: "The app's `wrangler` config is not an object (a table in TOML).",
    fix: "Make the file one object.",
  },
  HAMUR_E1182: {
    title: "cloudflare.env names no env of the app's wrangler config",
    messages: ['cloudflare.env "<name>" is not in wrangler.json (envs: <Object>)'],
    cause: "`cloudflare.env` names an environment that the app's wrangler config does not have.",
    fix: "Fix the name, or add the environment to the wrangler config. The message lists the ones it has.",
  },
  HAMUR_W1183: {
    title: "An installed package's peer range is not met",
    messages: ["<name> <version> needs <peer> <range>; found <found>"],
    cause: "A package in `node_modules` lists a peer dependency, and the installed version is outside its range.",
    fix: "Install a version in the range.",
  },
  HAMUR_W1184: {
    title: "An @hamur package is out of step with hamur",
    messages: ["<name> <version> and hamur <core> are out of step (it accepts hamur <range>); run hamur upgrade"],
    cause:
      "The `hamur` peer range of an installed `@hamur/*` package does not hold the installed `hamur`. A package that uses only public API accepts `hamur` from the version it was released with up to the next minor below 1.0 (`>=0.0.9 <0.1.0`); one that imports an internal entry accepts exactly the `hamur` it was released with. The UI kit's packages (`@hamur/react`, `@hamur/vue` and the rest) have their own versions and are not checked.",
    fix: "Run `hamur upgrade`, which moves each `@hamur/*` package to its newest version that accepts `hamur`.",
  },
  HAMUR_W1185: {
    title: "A dotfile in public/ is not published",
    messages: ["public/<path> is not published (dotfiles are skipped; only public/.well-known/ is)"],
    cause: "A file in `public/` that starts with `.` is not published. Only `public/.well-known/` is.",
    fix: "Rename the file, or put it in `public/.well-known/`.",
  },
  HAMUR_W1186: {
    title: "A server function export has no endpoint",
    messages: ["<file> exports <name>, which no client code reaches and which has no route: it has no endpoint"],
    cause: "An export of the server door has no route and no client code calls it, so it has no endpoint.",
    fix: "Call it from client code, or give it a `route`, or remove it.",
  },
  HAMUR_W1187: {
    title: "Server assets come close to the Workers size limit",
    messages: ["server assets add <size> MiB to the worker; Workers allow 64 MiB uncompressed"],
    cause:
      "The preset is `cloudflare` and the server assets add more than the warning limit to the worker. Workers allow 64 MiB uncompressed.",
    fix: "Serve large files from `public/` or a bucket, not from server assets.",
  },
  HAMUR_W1188: {
    title: "build.extractAsyncDataHandlers is set on a preset other than static",
    messages: ["build.extractAsyncDataHandlers applies to the static preset only"],
    cause: "`build.extractAsyncDataHandlers` is set with a preset other than `static`.",
    fix: "Use the `static` preset, or remove the option.",
  },
  HAMUR_W1189: {
    title: "The app has no pages",
    messages: ["No pages in <pagesLabel>; the build serves server routes only"],
    cause: "The pages folder has no pages. The build serves server routes only.",
    fix: "Add a page, or ignore the warning for an API-only app.",
  },
  HAMUR_W1190: {
    title: "A page names a layout that is not in app/layouts",
    messages: ['Page <file> uses layout "<name>", which is not in app/layouts'],
    cause:
      'The page source writes `layout: "<name>"`, and no file in `app/layouts/` of the app or its layers has that name.',
    fix: "Add the layout or fix the name.",
  },
  HAMUR_W1191: {
    title: "A page names a document that is not in app/documents",
    messages: ['Page <file> uses document "<name>", which is not in app/documents'],
    cause:
      'The page source writes `document: "<name>"`, and no file in `app/documents/` of the app or its layers has that name.',
    fix: "Add the document or fix the name.",
  },
  HAMUR_W1192: {
    title: "server/graphql has .graphql files while server.graphql is off",
    messages: ["server/graphql has <count> .graphql file(s) but server.graphql is off"],
    cause: "`server/graphql` has `.graphql` files and `server.graphql` is off.",
    fix: "Turn `server.graphql` on, or remove the files.",
  },
  HAMUR_W1193: {
    title: "A client plugin never runs because the app ships no client",
    messages: ["Plugin <file> never runs: app.scripts is false and the app ships no client"],
    cause: "A client plugin never runs, because `app.scripts` is `false` and the app ships no client.",
    fix: "Set `app.scripts` to `true`, or remove the plugin.",
  },
  HAMUR_W1194: {
    title: "A server route and a page share a path",
    messages: [
      "Server route <file> and page <file> share the path <path>: GET requests accepting text/html render the page",
    ],
    cause: "A server route and a page have the same path. A GET request that accepts `text/html` renders the page.",
    fix: "Change one path if you want the server route to answer browsers.",
  },
  HAMUR_W1195: {
    title: "A definition's route is not exported by its door",
    messages: ['<file>#<name> has route "<route>", but <door> does not export it, so the route does not exist'],
    cause: "A definition has a `route` and no door exports it, so the route does not exist.",
    fix: "Export the definition from the door.",
  },
  HAMUR_W1196: {
    title: "A server function has meta but no route",
    messages: [
      "<file>#<name> has meta but no route, so no OpenAPI operation lists it; give it a route, or list it in the tools of an mcp endpoint",
    ],
    cause: "A server function has `meta` and no `route`, so no OpenAPI operation lists it.",
    fix: "Give it a route, or list it in the `tools` of an `mcp` endpoint.",
  },
  HAMUR_W1197: {
    title: "A HAMUR_PUBLIC_ variable is both inlined and read at run time",
    messages: [
      "HAMUR_PUBLIC_<KEY> is inlined by import.meta.env and also overrides runtimeConfig.public.<key> at run time; the two values can differ per deploy",
    ],
    cause:
      "A `HAMUR_PUBLIC_<KEY>` variable is inlined by `import.meta.env`, and it also overrides `runtimeConfig.public.<key>` at run time. The two values can differ per deploy.",
    fix: "Use one of the two.",
    retired: true,
  },
  HAMUR_W1198: {
    title: "build.serverBundles names no page",
    messages: ["build.serverBundles.<id> names no page"],
    cause: "A key of `build.serverBundles` names no page.",
    fix: "Fix the key.",
  },
  HAMUR_W1199: {
    title: "Prerendered paths render on demand for a tenant host",
    messages: [
      "site.tenants: <servedFiles> prerendered <servedFiles> on demand for a tenant host; the prerendered files carry the base site",
    ],
    cause:
      "`site.tenants` is set and prerendered paths render on demand for a tenant host. The prerendered files carry the base site only.",
    fix: "Do not prerender paths that differ per tenant.",
  },
  HAMUR_W1200: {
    title: "The output of --routes is not for deployment",
    messages: ["--routes: this output serves <routeFilter> of <routeFilter> pages and is not for deployment"],
    cause: "The build ran with `--routes`, so the output holds some of the pages only.",
    fix: "Build again without `--routes` before you deploy.",
  },
  HAMUR_W1201: {
    title: "The link checker finds broken links",
    cause:
      "The build's link checker found links to paths or ids that do not exist in the prerendered pages. Each finding names the page and the link.",
    fix: "Fix the links the message lists, or set the checker's options to ignore them.",
  },
  HAMUR_W1202: {
    title: "A client chunk is larger than build.chunkSizeWarningLimit",
    messages: [
      "<large> <noun> larger than <limit> KiB after minification: <parts>; split them with import() or raise build.chunkSizeWarningLimit",
    ],
    cause: "One or more client chunks are larger than `build.chunkSizeWarningLimit` after minification.",
    fix: "Split the code with `import()`, or raise `build.chunkSizeWarningLimit`.",
  },
  HAMUR_W1203: {
    title: "A form toolname has the name of a WebMCP tool",
    messages: [
      'Form toolname "<name>" (<file>:<line>) has the name of the WebMCP tool <file>; the browser keeps whichever registers first',
    ],
    cause:
      "A form's `toolname` is the name of a WebMCP tool of the app. The browser keeps the one that registers first.",
    fix: "Rename the form's `toolname` or the tool.",
  },
  HAMUR_W1204: {
    title: "prerender.errorPages is set on a preset other than static",
    messages: [
      "prerender.errorPages is read by the static preset; on the <options> preset the server renders error pages",
    ],
    cause: "`prerender.errorPages` is set on a preset other than `static`. Only the static preset reads it.",
    fix: "Remove it, or use the `static` preset.",
  },
  HAMUR_W1205: {
    title: "A route rule's ensureStatic has no effect",
    messages: ['routeRules["<key>"].ensureStatic has no effect: the path is not prerendered'],
    cause: "A route rule sets `ensureStatic`, and the path is not prerendered.",
    fix: "Prerender the path, or remove `ensureStatic`.",
  },
  HAMUR_W1206: {
    title: "A route marked for prerender gets no path",
    messages: [
      'Prerender wrote no path for routes marked for prerender: <paths>; give them entries, link to them, or set prerender.onUnseenRoutes: "ignore"',
    ],
    cause: "A page is marked for prerender, and the prerender wrote no path for it.",
    fix: 'Give the page `entries`, link to it from a prerendered page, or set `prerender.onUnseenRoutes: "ignore"`.',
  },
  HAMUR_W1207: {
    title: "Two routes produce one prerendered path",
    messages: ["Prerender: <path> is produced by <file> and <file>; kept <file>"],
    cause: 'Two routes write one prerendered file, and `prerender.conflict` is not `"ignore"`. The first is kept.',
    fix: "Change one of the routes.",
  },
  HAMUR_W1208: {
    title: "A server function that is not GET runs while prerendering",
    messages: [
      'Prerender: <fn> ran while prerendering <recorded>, but it is a <fn> handler and a static site has no server: the page renders, and a refresh or a new input fails. Declare it method: "GET".',
    ],
    cause:
      "A server function that is not a `GET` ran while a page prerendered. A static site has no server, so a refresh or a new input fails.",
    fix: 'Declare it `method: "GET"`.',
  },
  HAMUR_W1209: {
    title: "The prerender skips a server function call that answers an error",
    messages: [
      "Prerender skipped <fn>(<input>): the call answered <kind> (<response>), which is not written; the static page gets a 404 for it",
    ],
    cause:
      "A server function called while a page prerendered answered an error. The call is not written, and the static page gets a 404 for it.",
    fix: "Make the call answer without an error, or load the data another way.",
  },
  HAMUR_W1210: {
    title: "The prerender skips a path that route middleware redirects",
    messages: [
      "Prerender skipped <path> (route middleware redirects it to <target>; middleware depends on the request). Give the route ssr: false to ship it as a client-rendered page.",
    ],
    cause:
      "Route middleware redirects a path, and middleware depends on the request, so the prerender does not write the path.",
    fix: "Give the route `ssr: false` to ship it as a client-rendered page.",
  },
  HAMUR_W1211: {
    title: "A page sets a cookie while prerendering",
    messages: [
      "<path> set a cookie while prerendering; a static page cannot set it, so a token rendered into it is the same for every visitor",
    ],
    cause:
      "A page set a cookie while it prerendered. A static page cannot set it, so any token rendered into it is the same for every visitor.",
    fix: "Do not render per-visitor tokens in a prerendered page.",
  },
  HAMUR_W1212: {
    title: "server.csp.reportOnly does not reach prerendered pages",
    messages: ["server.csp.reportOnly: prerendered pages carry no policy, since a <meta> policy cannot be report-only"],
    cause:
      "`server.csp.reportOnly` is set and the page is prerendered. A prerendered page carries its policy in a `<meta>` element, which cannot be report-only.",
    fix: "Serve the policy as a header, or do not prerender the page.",
  },
  HAMUR_W1213: {
    title: "The prerender fails for some routes",
    messages: ["Prerender failed for <n> route(s): <route and reason, one on each line>"],
    cause:
      "The prerender failed for one or more routes and `prerender.failOnError` is `false`. The message lists them.",
    fix: "Fix the pages that failed, or leave them out with `prerender.ignore`.",
  },
  HAMUR_W1214: {
    title: "prerender.errorPages lists a status that is not an error",
    cause: "`prerender.errorPages` lists a status that is not an error status.",
    fix: "List statuses from 400 to 599.",
  },
  HAMUR_W1215: {
    title: "A prerendered link names an id the target page lacks",
    messages: ['<page> links to <target>#<id>, but <target> has no element with id "<id>"'],
    cause: "A prerendered link has a `#id` fragment, and the target page has no element with the id.",
    fix: "Fix the id, or the link. Set `prerender.onMissingId` to change what happens.",
  },
  HAMUR_W1216: {
    title: "A useAsyncData handler is not extracted",
    messages: ['useAsyncData("<key>") handler is not extracted: <reason>'],
    cause:
      "A `useAsyncData` call's handler cannot be moved out of the page by `build.extractAsyncDataHandlers`, so it stays in the page's code. The message gives the reason.",
    fix: "Change the handler as the reason says, or leave it.",
  },
  HAMUR_W1217: {
    title: "A new URL(…, import.meta.url) is left as written",
    messages: ["new URL(<first>, <BASE>): <message>"],
    cause:
      "A `new URL(path, import.meta.url)` call that the build cannot follow is left as written. The message gives the reason.",
    fix: "Write the first argument as a string literal, or accept that the URL is read at run time.",
  },
  HAMUR_W1218: {
    title: "An import() with a computed specifier is not bundled",
    messages: ["import() with a computed specifier is not bundled; it loads at run time from the page's URL"],
    cause:
      "An `import()` has a specifier that is computed, so the build cannot bundle it. It loads at run time from the page's URL.",
    fix: "Write the specifier as a string literal if you want it bundled.",
  },
  HAMUR_W1219: {
    title: "An OpenAPI document of typescript.openapi is not fetched yet",
    messages: ["typescript.openapi.<name>: <entry> is not fetched yet; run hamur typegen"],
    cause: "A document under `typescript.openapi` has not been fetched yet.",
    fix: "Run `hamur typegen`.",
  },
  HAMUR_W1220: {
    title: "An OpenAPI schema keyword is typed as unknown",
    messages: ["typescript.openapi.<this> <pointer>: <q> is typed as unknown"],
    cause: "A keyword of an OpenAPI schema is not one Hamur types. It is typed `unknown` there.",
    fix: "Nothing needs to change unless you need the type; then write the type by hand.",
  },
  HAMUR_W1221: {
    title: "og:image needs site.url for an absolute URL",
    messages: ["og:image needs site.url for an absolute URL; the path is written"],
    cause: "A metadata image sets `og:image` and `site.url` is not set, so the URL is written as a path.",
    fix: "Set `site.url`.",
  },
  HAMUR_W1222: {
    title: "A metadata image is over the size limit of its kind",
    messages: ["<shownPath> is <image> MB, over the <LIMITS> MB limit of <image> images"],
    cause: "A metadata image file is larger than the limit for its kind.",
    fix: "Make the file smaller.",
  },
  HAMUR_W1223: {
    title: "A Markdown page names a component that app/components/content does not have",
    messages: ['no component for "<name>" (<shownPath>.<ext>)'],
    cause: "A Markdown page uses a component that `app/components/content` does not have.",
    fix: "Add the component file, or fix the name.",
  },
  HAMUR_W1224: {
    title: "A bundled package has no license file",
    messages: ["<name>@<version> has no license file"],
    cause:
      "`build.license` is on, and a package the build bundles has no license file, so its text is missing from the license file.",
    fix: "Add the license text for the package to the file by hand, or use a package that ships its license.",
  },
  HAMUR_W1225: {
    title: "A traced external is not found in node_modules",
    messages: ['traced external "<name>" was not found in node_modules from <from>; it is not copied'],
    cause: "A package in the trace list of `build.traceExternals` is not found in `node_modules`, so it is not copied.",
    fix: "Install the package, or remove it from the list.",
  },
  HAMUR_W1226: {
    title: "A traced external exists in two versions",
    messages: ['traced external "<name>" exists in two versions; the copy at <relative> is kept'],
    cause: "A traced external exists in two versions in `node_modules`. The first copy is kept.",
    fix: "Deduplicate the install so only one version remains.",
  },
  HAMUR_W1227: {
    title: "A layout is never used",
    cause: "A layout in `app/layouts` is not used by any page or rule.",
    fix: "Use the layout, or delete the file.",
  },
  HAMUR_W1228: {
    title: "The dev server refuses a host that devServer.allowedHosts does not list",
    messages: [
      'Blocked request. This host ("<host>") is not allowed. Add it to devServer.allowedHosts in hamur.config.ts',
    ],
    cause: "The dev server answered 403 for a request whose host is not in `devServer.allowedHosts`.",
    fix: "Add the host to `devServer.allowedHosts` in `hamur.config.ts`.",
  },
  HAMUR_W1229: {
    title: "Cloudflare bindings are not available in dev",
    messages: ["Cloudflare bindings are not available in dev; install wrangler in the app to use them"],
    cause:
      "The app's wrangler config has bindings and `wrangler` is not installed, so the dev server cannot provide them.",
    fix: "Install `wrangler` in the app.",
  },
  HAMUR_W1230: {
    title: "A binding of the wrangler config is not in event.runtime.env in dev",
    messages: [
      "Cloudflare binding <names> of the wrangler config is not in event.runtime.env in dev: remote bindings are off and dev never reaches your Cloudflare account",
    ],
    cause:
      "A binding of the wrangler config is not in `event.runtime.env` in dev. Remote bindings are off, and dev never reaches your Cloudflare account.",
    fix: "Use a local binding, or test the code against a build.",
  },
  HAMUR_W1231: {
    title: "The dev certificate leaves out a host that is not a valid host name",
    messages: ['The dev certificate leaves out "<name>": it is not a valid host name'],
    cause: "A host listed for the dev certificate is not a valid host name, so the certificate leaves it out.",
    fix: "Fix the host name.",
  },
  HAMUR_W1232: {
    title: "A module's WebMCP tool is shadowed by another tool of the same name",
    messages: ['WebMCP tool "<name>" from module "<added>" is shadowed by <winner>'],
    cause: "A module adds a WebMCP tool with a name that another tool already has. The other tool wins.",
    fix: "Rename the tool.",
  },
  HAMUR_W1233: {
    title: "A routeRules entry overrides a page's meta.rules",
    messages: ['routeRules["<pattern>"] overrides meta.rules of <shown>'],
    cause: "A `routeRules` entry in the config has the same pattern as a page's `meta.rules`, and overrides it.",
    fix: "Keep the rule in one place.",
  },
  HAMUR_W1234: {
    title: "A module needs a version of another module that is not installed",
    messages: [
      'Module "<loaded>" needs "<key>" <dep>; "<key>" has no meta.version or package version',
      'Module "<loaded>" needs "<key>" <dep>; found <target>',
    ],
    cause: "A module lists another module in its `requires`, and the other has no version, or one outside the range.",
    fix: "Install a version of the other module that is in the range.",
  },
  HAMUR_W1235: {
    title: "A module needs a version of hamur that is not installed",
    messages: ['Module "<loaded>" needs hamur <wants>; this is <pkg>'],
    cause: "A module needs a version of `hamur` the app does not have.",
    fix: "Run `hamur upgrade`, or use an older version of the module.",
  },
  HAMUR_W1236: {
    title: "A module's setup is slow",
    messages: ['Module "<loaded>" setup took <entryInfo> s'],
    cause: "A module's `setup` took longer than the limit for a setup.",
    fix: "Make the setup faster.",
  },
  HAMUR_W1237: {
    title: "The wrangler config binds a kind Hamur does not type",
    messages: [
      'the wrangler config binds "<kind>", which Hamur does not type; its bindings are typed unknown on event.runtime.env',
    ],
    cause:
      "The wrangler config has a binding of a kind Hamur does not type. Its bindings are typed `unknown` on `event.runtime.env`.",
    fix: "Write the type by hand.",
  },
  HAMUR_W1238: {
    title: "A parent route renders no Outlet",
    messages: ['Route "<parent>" rendered no Outlet; "<child>" is not shown'],
    cause:
      "A parent route renders no `Outlet`, so its child page is not shown. A page beside a folder of pages is that folder's parent, and the build warns when the page and the files it imports never render an `Outlet`.",
    fix: "Render the `Outlet` in the parent page or layout, or move the page to `index` inside its folder.",
  },
  HAMUR_W1239: {
    title: "A loader, middleware, plugin or async data call is still running",
    cause:
      "A loader, middleware, plugin or `useAsyncData` call is still running after `devServer.slowWarning` milliseconds.",
    fix: "Make the call faster, or raise `devServer.slowWarning`, or set it to `false`.",
  },
  HAMUR_W1240: {
    title: "A navigation to an instant page blocks",
    messages: ["<path> blocked <ms> ms on <file>"],
    cause: "A client navigation to a page with `instant` waited for more than 200 ms.",
    fix: "Make the data the page waits for load faster.",
  },
  HAMUR_W1241: {
    title: "A page has a hydration mismatch",
    messages: ["hydration mismatch in <component> at <path> (<route>)"],
    cause:
      "React, Vue or another library reported a hydration mismatch: the browser's first render differs from the server's HTML. The message names the component and its path.",
    fix: "Make the component render the same on the server and in the browser.",
  },
  HAMUR_W1242: {
    title: "A load file has an export Hamur does not read",
    messages: ['Unknown export "<name>" in <file> (did you mean "<known>"?)', 'Unknown export "<name>" in <file>'],
    cause:
      "An `x.load.ts` exports a value that is not `load`, `head`, `headers`, `entries`, `dynamicParams`, `blocking`, `searchKeys` or `serialization`, so Hamur ignores it. Often a misspelling. A type-only export is not checked.",
    fix: "Rename the export to the name the message suggests, or remove it.",
  },
  HAMUR_W1243: {
    title: "The mode makes every page noindex",
    messages: [
      'site.env is "<env>" (from --mode), so every page is noindex unless HAMUR_SITE_ENV changes it at run time; set site.env: "production" or HAMUR_SITE_ENV=production for a production deploy',
    ],
    cause:
      "`hamur build --mode <name>` with `site.url` set and neither `site.env` nor `site.indexable` in the config: `site.env` defaults to the mode, so `site.indexable` is false and every page carries `noindex, nofollow`. A mode that only picks a preset through `$env.<name>` does not make the build production.",
    fix: 'For a production deploy, set `site.env: "production"` in the config or `HAMUR_SITE_ENV=production` where the server runs. For a staging deploy that should stay out of search, set `site.env` to the mode name, which silences the warning.',
  },
  HAMUR_E1244: {
    title: "An env reference names an entry it may not read",
    messages: [
      '<path> reads env "<name>", which app/env.ts does not declare',
      '<path> reads env "<name>", which is private; mark it public: true in app/env.ts or move the key out of public',
      '<path> reads env "<name>", which is static; read import.meta.env.<name>',
      '<path> reads env "<name>", which is bundled into the client; read the value from runtimeConfig.public',
    ],
    cause:
      'A config value is `env("NAME")` and `NAME` is not an `app/env.ts` entry, or the value is under `runtimeConfig.public` and the entry is private or static, or it is under `app`, which the client bundle holds as written.',
    fix: "Declare the variable in `app/env.ts`, mark it `public: true` for a key of `runtimeConfig.public`, or read a static entry from `import.meta.env`.",
  },
  HAMUR_E1245: {
    title: "An app/app.config file is in the app",
    messages: ["<file>: the app config was removed; move its keys under runtimeConfig.public in hamur.config.ts"],
    cause:
      "The app or a layer has `app/app.config.ts`, `.js` or `.mjs`. The app config is `runtimeConfig.public` now, read with `useRuntimeConfig().public`.",
    fix: "Move the file's keys under `runtimeConfig.public` in `hamur.config.ts`, read them with `useRuntimeConfig().public`, and delete the file.",
  },
  HAMUR_E1246: {
    title: "A route middleware file name says global, a side or an order",
    messages: [
      "<file>: a file name no longer makes a route middleware global; import it in <pages>/_meta.ts, whose middleware runs on every route",
      "<file>: a file name no longer limits a route middleware to the browser; drop .client and start the middleware with if (import.meta.server) return",
      "<file>: a file name no longer limits a route middleware to the server, and a route middleware runs in the browser on client navigations; drop .server and check the request in server middleware (server/index.ts) or in the handler",
      "<file>: a number prefix no longer orders route middleware; drop it and write the middleware in meta.middleware in the order it runs",
    ],
    cause:
      "A file in `app/middleware/` of the app or a layer ends in `.global`, `.client` or `.server`, or starts with a number. Route middleware are functions a page imports, so nothing reads scope, side or order from a file name, and the file would not run.",
    fix: "Rename the file without the suffix or prefix and import it where it runs: `app/pages/_meta.ts` for every route, in the order it runs; return early with `if (import.meta.server) return` for the browser only.",
  },
  HAMUR_E1247: {
    title: "An app plugin file name starts with a number",
    messages: [
      "<file>: a plugin is ordered by order or dependsOn in definePlugin, not by a number in its file name; rename it <name>",
    ],
    cause:
      "A file in `app/plugins/` of the app or a layer starts with digits and a dot (`01.auth.ts`). Plugins are ordered by `order` and `dependsOn` only, and the prefix would become part of the plugin's name.",
    fix: 'Rename the file without the prefix (`auth.ts`) and write the order in the plugin: `dependsOn: ["auth"]` for one that needs another, or `order`.',
  },
  HAMUR_E1248: {
    title: "server/events.ts does not default-export defineAppEvents",
    messages: ["<shown> must default-export defineAppEvents({ ... })"],
    cause: "An `events.ts` of `server/` does not export `defineAppEvents({ … })` with an object literal as default.",
    fix: 'Write `export default defineAppEvents({ "user.registered": schema })`.',
  },
  HAMUR_E1249: {
    title: "App event names are not written out",
    messages: ["event names are written out (the build reads them)"],
    cause:
      "The object of `defineAppEvents` has a spread or a computed key. The build reads the names without running the file.",
    fix: "Write each event name as a key of the object.",
  },
  HAMUR_E1250: {
    title: "An app event name is invalid",
    messages: ['"<name>" is not an app event name (lower case, dot-separated)'],
    cause: "A key of `defineAppEvents` does not match `/^[a-z][a-z0-9-]*(\\.[a-z][a-z0-9-]*)*$/`.",
    fix: "Rename the event, for example `user.registered`.",
  },
  HAMUR_E1251: {
    title: "A listener names an event that does not exist",
    messages: ['on "<name>" is not an app event (did you mean "<known>"?)', 'on "<name>" is not an app event'],
    cause: "The `on` of a listener is not a key of any `defineAppEvents` of `server/events.ts`.",
    fix: "Fix the name, or declare the event in `server/events.ts`.",
  },
  HAMUR_E1252: {
    title: "A listener's on or queue is not a literal",
    messages: ["on must be a string literal", "queue must be true or false"],
    cause:
      "The `on` of a listener is not a string literal or its `queue` is not `true` or `false`. The build reads them.",
    fix: "Write the value out.",
  },
  HAMUR_E1253: {
    title: "A listener file does not default-export defineListener",
    messages: [
      "<shown> must default-export defineListener({ ... })",
      "the options of defineListener are written out, not spread",
    ],
    cause:
      "A file of `server/listeners/` does not export `defineListener({ … })` with an object literal as default, or spreads its options.",
    fix: 'Write `export default defineListener({ on: "user.registered", run })`.',
  },
  HAMUR_E1254: {
    title: "A task name starts with hamur:",
    messages: ['task names starting "hamur:" are Hamur\'s own'],
    cause:
      "A file of `server/tasks/hamur/` or a task a module adds has a name that starts with `hamur:`, which Hamur reserves.",
    fix: "Rename the task.",
  },
  HAMUR_E1255: {
    title: "A Cedar policy or schema file does not parse",
    cause:
      "A `.cedar` or `.cedarschema` file of `server/policies/` (of the app or a layer) breaks Cedar's grammar. The message gives the file, line and column and what was expected there.",
    fix: "Fix the text at that position. `cedar format` of Cedar's own CLI reads the same files and can point at the same error.",
  },
  HAMUR_E1256: {
    title: "The authorization schema is invalid",
    cause:
      "The `.cedarschema` files of `server/policies/`, read together, declare a name twice, name a type or action that is not declared, make the action groups a cycle, or give an action a context that is not a record.",
    fix: "Fix the declaration the message points at; a declaration made twice names the other file and line.",
  },
  HAMUR_E1257: {
    title: "A Cedar policy does not validate against the authorization schema",
    cause:
      "A policy reads an attribute, compares values or uses an entity type or action in a way the schema does not allow. Hamur validates every policy in Cedar's strict mode at build time.",
    fix: "Fix the policy, or declare the attribute, type or action in the schema.",
  },
  HAMUR_E1258: {
    title: "Cedar policies without an authorization schema",
    messages: ["server/policies has policies and no schema; write server/policies/schema.cedarschema"],
    cause:
      "`server/policies/` of the app or a layer has `.cedar` policies, and no `.cedarschema` file declares the entity types and actions they use.",
    fix: "Write `server/policies/schema.cedarschema` with the entity types and actions of the policies.",
  },
  HAMUR_E1259: {
    title: "A Cedar policy id is used twice",
    messages: ['Cedar policy id "<id>" is used twice: <first> and <second>'],
    cause:
      'Two policies have the same id, from `@id("…")` or from their file and line. The id names a policy in logs, explanations and test results, so it is unique.',
    fix: 'Give one of them another `@id("…")`.',
  },
  HAMUR_E1260: {
    title: "server/policies/entities.ts does not default-export defineEntities",
    messages: [
      "<shown> must default-export defineEntities({ ... })",
      "the sources of defineEntities are written out, not spread",
    ],
    cause:
      "`server/policies/entities.ts` does not export `defineEntities({ … })` with an object literal as default, or its `sources` are not an object literal with written-out keys. The build reads them.",
    fix: "Write `export default defineEntities({ principal, sources: { … } })` with one key per entity type.",
  },
  HAMUR_E1261: {
    title: "An entity source names an entity type that does not exist",
    messages: [
      'sources.<type> is not an entity type of the schema (did you mean "<known>"?)',
      "sources.<type> is not an entity type of the schema",
    ],
    cause: "A key of `sources` in `server/policies/entities.ts` is not an entity type of the authorization schema.",
    fix: "Fix the name, or declare the entity type in the schema.",
  },
  HAMUR_E1262: {
    title: "An entity type has no source",
    messages: [
      '<shown> has no source for "<type>", an entity type of the schema with attributes or parents; add sources.<type>',
    ],
    cause:
      "The authorization schema declares an entity type with attributes, parents or tags, and `sources` in `server/policies/entities.ts` has no key for it, so its entities cannot be loaded.",
    fix: "Add the source: a function from ids to entities.",
  },
  HAMUR_E1263: {
    title: "Cedar policies without entities.ts",
    messages: [
      "server/policies has policies and no entities.ts; write server/policies/entities.ts with defineEntities({ principal, sources })",
    ],
    cause:
      "`server/policies/` of the app or a layer has `.cedar` policies, and no `entities.ts` says who a request acts as and where the entities come from.",
    fix: "Write `server/policies/entities.ts` with `defineEntities({ principal, sources })`.",
  },
  HAMUR_E1264: {
    title: "A policy of an authorizedWhere call has no SQL form",
    messages: [
      'authorizedWhere("<action>", "<type>"): Cedar policy "<id>" (<source>) uses <expression>, which has no SQL form; list with canEach instead',
    ],
    cause:
      "A server file calls `authorizedWhere` with a literal action and resource type, and a policy that can apply to them reads the resource in a way SQL cannot answer exactly.",
    fix: "Load the rows and filter them with `canEach`, or rewrite the policy without the expression the message names.",
  },
  HAMUR_E1265: {
    title: "An MDX page with an adapter that cannot render it",
    messages: ["MDX needs an adapter that renders JSX; <label> does not"],
    cause:
      "The app has an `.mdx` page and its adapter has no `mdx`. React, Preact, Vue and Solid set it; Svelte, Angular and html have no JSX runtime for MDX's output.",
    fix: "Write the page as Markdown (`.md`), with MDC components for the JSX, or use an adapter that sets `mdx`.",
  },
  HAMUR_E1266: {
    title: "An MDX page exports meta",
    messages: ["an MDX page takes its meta from frontmatter, not export const meta"],
    cause:
      "An `.mdx` page has a line `export const meta`. The build writes an MDX page's `meta` from its frontmatter, as for a Markdown page.",
    fix: "Move `layout` and the keys of `meta` into the frontmatter (`layout: wide`, `meta:` with the keys under it) and remove the export.",
  },
  HAMUR_E1267: {
    title: "A kit function is called outside a module",
    messages: ["hamur/kit used outside a module"],
    cause:
      "A function of `hamur/kit` runs where no module or hook is running, for example at the top level of a file or in a callback after `setup` returned.",
    fix: "Call it in a module's `setup` or in a hook, or keep the context with `useHamur()` in `setup` and run the work through it.",
  },
  HAMUR_E1268: {
    title: "A kit function is called after the server routes were read",
    messages: [
      'hamur/kit: <function>() was called in the "<hook>" hook, after server routes were read; call it in setup or in modules:done',
    ],
    cause:
      "A kit function that adds server routes, rules or files runs in a hook that comes after the build read them, so its addition would be lost.",
    fix: "Call it in `setup` or in the `modules:done` hook.",
  },
  HAMUR_E1269: {
    title: "A kit function is called after the public files were written",
    messages: [
      'hamur/kit: <function>() was called in the "<hook>" hook, after the public files were written; call it by prerender:done',
    ],
    cause:
      "`emitPublicAsset` or `emitFile` runs in `build:done`, `dev:ready` or `close`, after the public files were written, so the file would be lost.",
    fix: "Call it by the `prerender:done` hook.",
  },
  HAMUR_E1270: {
    title: "A kit function is called after the config is frozen",
    messages: ["hamur/kit: <function>() needs the config unfrozen; call it in setup"],
    cause:
      "`addAdapter`, `updateRuntimeConfig`, `setGlobalHead` or `installModule` runs in a hook after `setup`, when the config is frozen.",
    fix: "Call it in the module's `setup`.",
  },
  HAMUR_E1271: {
    title: "A dev-only kit function is called outside hamur dev",
    messages: ["hamur/kit: <function> works in hamur dev only"],
    cause:
      "`setDevRuntimeConfig` or `resetDevRuntimeConfig` runs in a build, a preview or a test, where no dev server holds the runtime config.",
    fix: "Call it only when `hamur.options.dev` is true.",
  },
  HAMUR_E1272: {
    title: "A kit function is given a name of the wrong form",
    messages: ["hamur/kit: <function> name <name> must match <pattern>"],
    cause:
      "A name a kit function registers (a tool, transform, server assets, island directive, task, devtools entry, dev process, adapter or highlight language) is empty or not in the form that function takes.",
    fix: "Write the name in the form the message gives.",
  },
  HAMUR_E1273: {
    title: "A kit function is given a name the core reserves",
    messages: ["hamur/kit: <function> name <name> is reserved"],
    cause:
      "The name is one the core uses itself: the `hamur:` prefix of a transform, `server` for server assets, a built-in island directive, a reserved devtools function prefix or the module name `authz`.",
    fix: "Choose another name.",
  },
  HAMUR_E1274: {
    title: "A kit name is registered twice",
    messages: [
      "hamur/kit: <function> <name> is added twice",
      "hamur/kit: <function> name <name> is already registered by <module>",
    ],
    cause: "Two calls, or two modules, register the same name with the same kit function. A name stands for one entry.",
    fix: "Register the name once, or give each entry its own name.",
  },
  HAMUR_E1275: {
    title: "A kit function is given a path of the wrong kind",
    messages: ["hamur/kit: <function> <argument> must be an absolute .ts path"],
    cause:
      "A file a kit function takes (a tool, task, door or GraphQL file) is not an absolute path, or has an extension the function does not read.",
    fix: "Pass an absolute path with the extension the message names, for example one made with `createResolver(import.meta.url).resolve(...)`.",
  },
  HAMUR_E1276: {
    title: "A kit function is given an entry that is neither an absolute path nor a package specifier",
    messages: ["hamur/kit: <function> <argument> must be an absolute path or a package specifier"],
    cause: "A log sink, adapter or island directive entry is a relative path or an empty string.",
    fix: "Pass an absolute path, or a package specifier the app can resolve.",
  },
  HAMUR_E1277: {
    title: "A kit entry cannot be resolved",
    messages: [
      "hamur/kit: resolvePath(<id>) from <dir>: <error>",
      "Island directive <name>: entry <entry> does not resolve from <rootDir>",
    ],
    cause: "A path or specifier a kit function takes does not resolve from the app's root or the resolver's directory.",
    fix: "Fix the path, or install the package the specifier names.",
  },
  HAMUR_E1278: {
    title: "A directory a kit function names does not exist",
    messages: ["hamur/kit: <function> dir <dir> does not exist"],
    cause:
      "The `dir` given to `addPublicAssets` or `addServerAssets` is not a directory, counting from the app's root.",
    fix: "Create the directory, or fix the path.",
  },
  HAMUR_E1279: {
    title: "A kit function is given an option of the wrong type or value",
    messages: ["hamur/kit: <function> <option> must be <what> (got <value>)"],
    cause:
      "An option of a kit function has a type or a value the function does not take. The message names the function, the option and what it takes.",
    fix: "Pass the value the message names.",
  },
  HAMUR_E1280: {
    title: "addAdapter names a first-party adapter",
    messages: ["hamur/kit: addAdapter name <name> is a first-party adapter; install @hamur/adapter-<name>"],
    cause: "A module registers an adapter under the name of one Hamur ships.",
    fix: "Install the first-party adapter, or give the adapter another name.",
  },
  HAMUR_E1281: {
    title: "addRouteMiddleware is given an entry it does not take",
    messages: [
      "hamur/kit: addRouteMiddleware takes { path, global: true }; export a middleware for some pages from the module's package and import it in the page",
    ],
    cause:
      "`addRouteMiddleware` is called without `global: true`. A module's middleware for some pages is not registered by the kit.",
    fix: "Pass `{ path, global: true }`, or export the middleware from the module's package and import it in the page.",
  },
  HAMUR_E1282: {
    title: "A setting that holds one value is set twice",
    messages: [
      "hamur/kit: a style preprocessor is already set by <module>",
      "hamur/kit: setLogSink: the log sink is set twice, by module <a> (<file>) and module <b> (<file>)",
    ],
    cause:
      "Two modules, or the config and a module, set the style preprocessor or the log sink. The build uses one of each.",
    fix: "Set it from one place.",
  },
  HAMUR_E1283: {
    title: "A public file is emitted twice with different bytes",
    messages: ["hamur/kit: <function> <path> was emitted twice with different bytes"],
    cause: "`emitPublicAsset` or `emitFile` writes the same path twice, and the data differs.",
    fix: "Emit the file once, or give the two files different names.",
  },
  HAMUR_E1284: {
    title: "A public file comes from two sources",
    messages: ["public file <path> comes from <source> and from <source>"],
    cause: "The same public path is written by two of `public/`, an `addPublicAssets` directory and an emitted file.",
    fix: "Remove one source or rename its file.",
  },
  HAMUR_E1285: {
    title: "setGlobalHead is given a titleTemplate function",
    messages: [
      "hamur/kit: setGlobalHead: app.head.titleTemplate must be a string in hamur.config.ts; use useHead({ titleTemplate }) for a function",
    ],
    cause: "`setGlobalHead` receives `titleTemplate` as a function. The config holds a string only.",
    fix: "Pass a string, or call `useHead({ titleTemplate })` in a component for a function.",
  },
  HAMUR_E1286: {
    title: "A route rule a module or a page sets is not valid",
    messages: ["hamur/kit: addRouteRules: <problem>", "<problem> (from meta.rules of <file>)"],
    cause:
      "A rule given to `addRouteRules`, or the `meta.rules` of a page, is not one the build reads. The message names the pattern and the problem.",
    fix: "Fix the rule as the message says.",
  },
  HAMUR_E1287: {
    title: "A route key holds an entry list that replaces another rule",
    messages: [
      "routeRules[<pattern>] is an entry list in <file>, which replaces the <key> that <file> sets on the same key; a list does not merge, so put the conditional entries under a method key",
    ],
    cause:
      "One source writes the rules of a pattern as a list of entries and another sets an access key on the same pattern. A list does not merge with an object.",
    fix: "Put the conditional entries under a method key such as `GET /path`.",
  },
  HAMUR_E1288: {
    title: "A dev event has a bad name or data that is not JSON",
    messages: ["hamur/kit: <problem>", "hamur/kit: useDevChannel().send(<event>): data is not JSON (<problem>)"],
    cause:
      "The name of an event of `useDevChannel()` does not have the form `<module>:<event>` or starts with `hamur:`, `bun:` or `vite:`, or the data of `send` or `setDevRuntimeConfig` cannot be written as JSON.",
    fix: "Name the event `<module>:<event>` and send data that `JSON.stringify` keeps whole.",
  },
  HAMUR_E1289: {
    title: "A dev runtime config edit holds an unsafe key",
    messages: [
      "hamur/kit: setDevRuntimeConfig path <path> may not hold the key <key>",
      "hamur/kit: setDevRuntimeConfig(<path>): value may not hold the key <key>",
    ],
    cause: "The path or the value of `setDevRuntimeConfig` holds `__proto__`, `constructor` or `prototype`.",
    fix: "Rename the key.",
  },
  HAMUR_E1290: {
    title: "A modules entry is not a module",
    messages: [
      "Module <label> must be defineModule({ ... }) or a setup function",
      "Module <name> is a string; import the module and pass it",
    ],
    cause:
      "An entry of `modules` is a string, or an object that is neither `defineModule({ \u2026 })` nor a `setup` function.",
    fix: "Import the module and pass the value, or wrap a setup function with `defineModule`.",
  },
  HAMUR_E1291: {
    title: "A module is exported by no file",
    messages: [
      "<path>[<index>] is a module no file exports; export it from a file of its own for a build in another process",
    ],
    cause:
      "A module in `modules` is defined inline in a file that does not export it, so a build in another process cannot import it again.",
    fix: "Export the module from a file of its own and import it in the config.",
  },
  HAMUR_E1292: {
    title: "A module needs a module that is not listed",
    messages: ["Module <name> needs <key>; add it to modules in hamur.config.ts"],
    cause:
      "A module lists a dependency in `moduleDependencies` that has no `module` to install and is not in `modules`.",
    fix: "Add the dependency to `modules` in `hamur.config.ts`, or have the dependency give its `module`.",
  },
  HAMUR_E1293: {
    title: "Modules depend on each other",
    messages: ["Modules depend on each other: <a> \u2192 <b> \u2192 <a>"],
    cause: "The `moduleDependencies` of two or more modules form a cycle.",
    fix: "Remove one of the dependencies in the cycle.",
  },
  HAMUR_E1294: {
    title: "A module does not support the app's framework or preset",
    messages: [
      "Module <name> supports <frameworks>; this app uses <framework>",
      "Module <name> supports the <presets> preset; this build uses <preset>",
    ],
    cause: "The `compatibility` of the module does not list the app's `framework`, or the build's `preset`.",
    fix: "Remove the module, or build with a framework and preset it supports.",
  },
  HAMUR_E1295: {
    title: "A module's onInstall or onUpgrade fails",
    messages: ["Module <name> onInstall failed: <error>", "Module <name> onUpgrade failed: <error>"],
    cause:
      "The `onInstall` or `onUpgrade` hook of a module threw while `hamur dev` ran it. The message ends with the error.",
    fix: "Fix the error the message ends with.",
  },
  HAMUR_E1296: {
    title: "A module's options do not pass its schema",
    messages: ["Invalid options for module <name>: <path>: <issue>"],
    cause: "The options in the config, inline or from a dependent do not pass the `schema` of the module.",
    fix: "Fix the option at the path the message names.",
  },
  HAMUR_E1297: {
    title: "A log sink file does not default-export defineLogSink",
    messages: [
      "hamur/kit: setLogSink: cannot load <file>: <error>",
      "<file> must default-export defineLogSink(\u2026)",
    ],
    cause:
      "The file given to `setLogSink` cannot be imported, or its default export is not the function `defineLogSink(\u2026)` returns.",
    fix: "Make the file default-export `defineLogSink(\u2026)`.",
  },
  HAMUR_E1298: {
    title: "A highlight language's tokens do not join to the code",
    messages: [
      "addHighlightLanguage: the tokens of <name> must join, with a newline between lines, to the code of the block",
    ],
    cause:
      "The `tokenize` function of a language returned tokens whose text, with a newline between lines, differs from the code it was given.",
    fix: "Return every character of the code in a token.",
  },
  HAMUR_E1299: {
    title: "addServer is called by a module without a name",
    messages: ["addServer(file) needs meta.name in defineModule"],
    cause: "A module calls `addServer` and its `defineModule` has no `meta.name`, which names the door.",
    fix: "Set `meta.name` in `defineModule`.",
  },
  HAMUR_E1300: {
    title: "Markdown nests too deep",
    messages: ["Markdown nests more than 1000 elements deep"],
    cause:
      "A Markdown document nests lists, quotes or other elements more than 1000 deep, which `parseMarkdown` refuses so the tree it reads stays within the stack.",
    fix: "Nest the document less deep. Markdown from users can be cut or refused before it is parsed.",
  },
  HAMUR_E1301: {
    title: "A Markdown frontmatter is not valid YAML",
    messages: ["frontmatter: <message>"],
    cause:
      "The block between the two `---` lines at the top of a Markdown document does not parse as YAML. The message names the line after the longest part of it that parses; a frontmatter too long to search that way names the file alone.",
    fix: "Fix the YAML on the line the message names, or the line just before it.",
  },
  HAMUR_E1302: {
    title: "An adapter cannot be found",
    messages: [
      'Cannot find the adapter "<specifier>" from <directory>. Install it with: bun add @hamur/adapter-<framework>',
      'Cannot find the adapter "<specifier>" from <directory>, which addAdapter registered for framework "<framework>"',
    ],
    cause:
      "The adapter package of `framework`, or the one a module registered with `addAdapter`, does not resolve from the app.",
    fix: "Install the package the message names, or fix the specifier the module passes to `addAdapter`.",
  },
  HAMUR_E1303: {
    title: "An adapter has another contract than this Hamur",
    messages: [
      "<adapter> (<file>) sets no contract; this hamur supports adapter contract <contract>",
      "Adapter <name> (<file>) implements contract <contract>; this hamur supports <contract>",
    ],
    cause:
      "The adapter was written for another version of the adapter contract than the one this Hamur reads, or sets none.",
    fix: "Install the adapter version that matches this Hamur, or update Hamur to the version the adapter needs.",
  },
  HAMUR_E1304: {
    title: "An adapter does not export what defineAdapter returns",
    messages: [
      "<specifier> (<file>) must default-export the object returned by defineAdapter()",
      "<specifier> (<file>) <problem with its hooks>",
    ],
    cause:
      "The module's default export is not the object `defineAdapter()` returns, or its `hooks` are not the shape the contract takes.",
    fix: "Export the result of `defineAdapter()` as the default export and give it hooks as the message says.",
  },
  HAMUR_E1305: {
    title: "An adapter is not the one the config selects",
    messages: ['<specifier> declares name "<name>" but the config selects framework "<framework>"'],
    cause: "The adapter that loads under `framework` declares another `name`.",
    fix: "Set `framework` to the adapter's name, or point it at the adapter of that framework.",
  },
  HAMUR_E1306: {
    title: "The packages an adapter needs are not installed",
    messages: [
      "<adapter> needs packages that are not installed in <directory>: <packages>. Install them with: bun add <packages>",
    ],
    cause: "The adapter lists peer packages (the UI library and its compiler) that do not resolve from the app.",
    fix: "Install the packages the message lists.",
  },
  HAMUR_E1307: {
    title: "experimental.islandLibraries lists a library that cannot render islands",
    messages: [
      "@hamur/adapter-<library> is not installed; experimental.islandLibraries lists <library>",
      "experimental.islandLibraries lists <library>, whose adapter renders no islands",
    ],
    cause:
      "A library of `experimental.islandLibraries` has no adapter installed, or has an adapter without `islandEntry`.",
    fix: "Remove the library from the list, or install an adapter that renders islands.",
  },
  HAMUR_E1308: {
    title: "Two island libraries compile the same file extension",
    messages: [
      "experimental.islands.libraries lists <library> and <library>, which both compile <extension>; an island file could be either",
    ],
    cause:
      "Two libraries of `experimental.islands.libraries` shared a file extension, so Hamur could not tell which one an island file belonged to. The folder `app/islands/<library>/` now names the library.",
    fix: "Move each library's islands to `app/islands/<library>/` and list the libraries in `experimental.islandLibraries`.",
    retired: true,
  },
  HAMUR_E1309: {
    title: "The wrangler binding proxy cannot start",
    messages: ["<wrangler> does not export getPlatformProxy", "wrangler's getPlatformProxy failed under Bun: <reason>"],
    cause:
      "`hamur dev` reads the Cloudflare bindings through wrangler's `getPlatformProxy`, and the installed wrangler lacks it or the call failed.",
    fix: "Install a wrangler version that exports `getPlatformProxy`, and fix the reason the message gives.",
  },
  HAMUR_E1310: {
    title: "The dev certificate is being written by another process",
    messages: ["Another hamur dev is writing the dev certificate (<file>); remove the file if none runs"],
    cause:
      "A lock file next to the dev certificate exists, left by a `hamur dev` that is writing it, or by one that stopped before it finished.",
    fix: "Wait for the other `hamur dev`, or remove the file the message names when none runs.",
  },
  HAMUR_E1311: {
    title: "A dev handler returned something that is not a response",
    messages: ["it returned neither a Response nor undefined"],
    cause: "A handler a module added for `hamur dev` returned a value other than a `Response` or `undefined`.",
    fix: "Return a `Response`, or `undefined` to let the next handler answer.",
  },
  HAMUR_E1312: {
    title: "The --qr code cannot be made",
    messages: [
      '--qr needs a wildcard host; pass --host or set devServer.host to "0.0.0.0"',
      "--qr found no network address to encode",
    ],
    cause:
      "`--qr` encodes the address of the dev server on the local network, and the server listens on one host only, or the machine has no network address.",
    fix: 'Start `hamur dev` with `--host`, or set `devServer.host` to `"0.0.0.0"`, and connect the machine to a network.',
  },
  HAMUR_E1313: {
    title: "The inspector port is in use",
    messages: ["Inspector port <port> is in use; pass --inspect=<port>"],
    cause: "Another process listens on the port `--inspect` asked for.",
    fix: "Pass `--inspect=<port>` with a free port.",
  },
  HAMUR_E1314: {
    title: "createDevMiddleware did not start under the generated config",
    messages: ["createDevMiddleware needs Bun to start with the generated config: run bun --config=<file> <file>"],
    cause:
      "`createDevMiddleware` needs the bundler plugins of the generated `bunfig`, and Bun was started without them.",
    fix: "Start the process with `bun --config=<file>`, as the message gives it.",
  },
  HAMUR_E1315: {
    title: "devServer.https is not a certificate setting",
    messages: [
      "devServer.https must be a boolean or { key, cert, ca?, passphrase? }",
      "devServer.https.<name> must be PEM text or a file path",
    ],
    cause:
      "`devServer.https` is neither a boolean nor an object with `key` and `cert`, or one of its fields is neither PEM text nor a file path.",
    fix: "Set `devServer.https` to `true`, or give `key` and `cert` as PEM text or file paths.",
  },
  HAMUR_E1316: {
    title: "A dev event cannot be sent to the page",
    messages: [
      "hamur/kit: <problem with the event name>",
      "hamur/kit: client.send(<name>): data is not JSON (<problem>)",
    ],
    cause:
      "The handler of a dev event called `client.send` with a name the dev channel does not accept, or with data that is not JSON.",
    fix: "Send a name of the allowed form, and data that `JSON.stringify` keeps whole.",
  },
  HAMUR_E1317: {
    title: "A page's frontmatter cannot be read",
    messages: [
      "frontmatter is not closed by a --- line",
      "frontmatter: <YAML problem>",
      "frontmatter must be a mapping (got <type>)",
      "frontmatter: alias *<name> makes a cycle; the value must be JSON",
    ],
    cause:
      "The block between the two `---` lines of a Markdown page is not closed, is not valid YAML, is not a mapping, or holds an alias that points at itself.",
    fix: "Fix the frontmatter as the message says.",
  },
  HAMUR_E1318: {
    title: "The markdown:highlight hook returned a value Hamur cannot place",
    messages: ["markdown:highlight returned <type>; return a Markdown AST node, an HTML string or undefined"],
    cause: "A `markdown:highlight` hook returned `null`, an array or another type for a code block.",
    fix: "Return a Markdown AST node, an HTML string or `undefined`.",
  },
  HAMUR_E1319: {
    title: "markdown.highlight.theme is not a theme",
    messages: ["markdown.highlight.theme: <name> is not a theme (have: <names>)"],
    cause: "`markdown.highlight.theme` names a light or dark theme the highlighter does not ship.",
    fix: "Use one of the theme names the message lists.",
  },
  HAMUR_E1320: {
    title: "parseMarkdown runs where Bun's Markdown parser is missing",
    messages: ["parseMarkdown runs at build or on the bun preset"],
    cause: "`parseMarkdown` needs `Bun.markdown` and `Bun.YAML`, which only the build and the `bun` preset run on.",
    fix: "Parse the Markdown at build time, or run on the `bun` preset.",
  },
  HAMUR_E1321: {
    title: "A Markdown plugin left a node the Markdown AST has no form for",
    messages: ["<plugin> left a <type> node, which the Markdown AST has no form for"],
    cause: "A remark or rehype plugin put a node of a type Hamur does not read into the tree.",
    fix: "Make the plugin produce only standard Markdown or HTML nodes.",
  },
  HAMUR_E1322: {
    title: "A component in a Markdown page is written wrongly",
    messages: [
      '<name>: "<name>" is a Markdown element; give the component another name',
      "<attributes> is not closed by }",
      "<colons> closes no component",
      "{% /<name> %} closes no component",
      "{% /<name> %} closes {% <name> %}",
      "#<name> is a slot and needs an enclosing component",
      "<problem with the attributes>",
      "components and spans nest more than 64 levels deep",
    ],
    cause:
      "A component, a slot or an attribute list in a Markdown page breaks the syntax Hamur reads, or a component takes the name of a Markdown element. The message names the line.",
    fix: "Fix the component as the message says.",
  },
  HAMUR_E1323: {
    title: "The props of a component in a Markdown page are not a mapping",
    messages: ["<component> props: <YAML problem>", "<component> props must be a mapping (got <type>)"],
    cause: "The YAML props of a component in a Markdown page are not valid YAML, or are an array or a scalar.",
    fix: "Write the props as a YAML mapping of names to values.",
  },
  HAMUR_E1324: {
    title: "A code fence's line list is not numbers and ranges",
    messages: ["fence {<list>}: a line list holds numbers and ranges (got <part>)"],
    cause:
      "The `{...}` of a code fence names a line that is not a number, a range of two numbers, or a range that runs backwards.",
    fix: "Write the list as numbers and ranges, such as `{1,3-5}`.",
  },
  HAMUR_E1325: {
    title: "A server file's method is not an HTTP method",
    messages: [
      "<field> is an empty list; give at least one method or leave it out to answer every method",
      "<field> <name> is not a method; use <methods>",
    ],
    cause: "The `method` a server file exports is an empty list, or names something that is not an HTTP method.",
    fix: "Give one or more of the HTTP methods the message lists, or leave `method` out.",
  },
  HAMUR_E1326: {
    title: "A server file's route is not a route",
    messages: [
      '<field> must start with "/" (got <route>)',
      '<field> <route> uses "<segment>"; name the segment (":id") or end the route with "/**"',
      "<field>: <problem with the pattern>",
    ],
    cause:
      "The `route` a server file exports does not start with `/`, has an unnamed wildcard segment or is not a valid pattern.",
    fix: 'Write the route from `/`, with named segments (`":id"`) and `"/**"` at the end for the rest of the path.',
  },
  HAMUR_E1327: {
    title: "A hamur/test function runs before the test app is ready",
    messages: [
      "hamur/test: <function> ran before setup finished; call it inside a test or a hook",
      "hamur/test: <function>() found no test app; call setup() at the top of this file",
    ],
    cause:
      "A helper of `hamur/test` runs at the top level of the test file, before `setup()` finished, or in a file that never called `setup()`.",
    fix: "Call `setup()` at the top of the file and use the helper inside a test or a hook.",
  },
  HAMUR_E1328: {
    title: "setup is called twice in one test file",
    messages: ["hamur/test: setup was called twice in this file; use buildModuleFixture for a second app"],
    cause: "A test file holds one test app, and `setup()` ran a second time in it.",
    fix: "Call `setup()` once per file, and use `buildModuleFixture` for a second app.",
  },
  HAMUR_E1329: {
    title: "A test app function does not fit the server mode",
    messages: [
      'hamur/test: url() needs a port; call setup({ browser: true }) or use server "bun" or "node"',
      'hamur/test: getServerLogs() reads a server process; with server "in-process" the server logs to this process',
    ],
    cause:
      'With `server: "in-process"` the app has no port and no server process of its own, which `url()` and `getServerLogs()` need.',
    fix: 'Use `server: "bun"` or `"node"`, or `setup({ browser: true })`, or read the logs of this process.',
  },
  HAMUR_E1330: {
    title: "A hamur/test function needs bun test",
    messages: [
      "@hamur/test-utils: mockComponent needs bun test",
      "hamur/test: <function> needs bun test",
      'hamur/test: server "in-process" needs bun test; use "node" or "bun"',
    ],
    cause:
      "The function replaces modules or runs the app in this process, which only `bun test` can do, and the tests run under another runner.",
    fix: 'Run the tests with `bun test`, or use `server: "node"` or `"bun"` where the function allows it.',
  },
  HAMUR_E1331: {
    title: "vitest runs hamur/test without globals",
    messages: [
      "hamur/test: setup under vitest needs globals: true in the vitest config",
      "hamur/test: forEachAdapter under vitest needs globals: true in the vitest config",
    ],
    cause:
      "`hamur/test` registers its hooks on the global `beforeAll` and `afterAll`, which vitest only defines with `globals: true`.",
    fix: "Set `globals: true` in the vitest config.",
  },
  HAMUR_E1332: {
    title: "A browser backend cannot be used",
    messages: [
      'hamur/test: backend must be "chrome", "webkit" or "cdp" (got <value>)',
      'hamur/test: backend "webkit" runs on macOS only',
      'hamur/test: backend "chrome" needs Bun.WebView; use backend "cdp" outside bun',
      'hamur/test: page.requests needs backend "chrome" or "cdp"',
    ],
    cause:
      "The `backend` asked for is not one of the three, does not run on this platform or runtime, or lacks the feature that was called.",
    fix: 'Choose a `backend` of `"chrome"`, `"webkit"` or `"cdp"` that the platform runs, as the message says.',
  },
  HAMUR_E1333: {
    title: "No browser is installed for the browser tests",
    messages: ["hamur/test: no browser found; set BUN_CHROME_PATH or install Chrome"],
    cause: "The browser tests found no Chrome or Chromium on the machine.",
    fix: "Install Chrome, or set `BUN_CHROME_PATH` to its binary.",
  },
  HAMUR_E1334: {
    title: "The browser did not start",
    messages: [
      "Chrome exited with <code> before printing its DevTools URL:\n<output>",
      "Chrome did not print its DevTools URL within <ms> ms:\n<output>",
    ],
    cause:
      "The Chrome process the CDP client started exited, or printed no DevTools address in time. Its output follows in the message.",
    fix: "Read the output in the message; install a Chrome that starts on this machine, or set `BUN_CHROME_PATH`.",
  },
  HAMUR_E1335: {
    title: "A step in the browser failed or timed out",
    messages: [
      "<url>: <error>",
      "<selector> left the document before the click",
      "hamur/test: <page> did not hydrate within <ms> ms (readyState <state>, history.state has no hamurKey)",
      "hamur/test: <page> did not load within <ms> ms",
      "hamur/test: <function>() did not leave <url> within <ms> ms",
      "hamur/test: <function>(<selector>) found no element within <ms> ms",
      "hamur/test: <path> did not load: <reason>",
      "hamur/test: evaluate(<script>) threw: <reason>",
    ],
    cause:
      "A page of the test app did not load, hydrate, leave its URL or show an element in time, an element vanished before a click, or a script run in the page threw.",
    fix: "Read the message: fix the page, the selector or the script, or wait for a state the page reaches.",
  },
  HAMUR_E1336: {
    title: "A page is used after it was closed",
    messages: ["hamur/test: the page is closed"],
    cause: "A test calls a method of a page after the page or the test app closed.",
    fix: "Open a new page, or finish the calls before the test ends.",
  },
  HAMUR_E1337: {
    title: "A setup option of hamur/test is not valid",
    messages: [
      "hamur/test: dev: true runs hamur dev in a child process; leave server unset",
      'hamur/test: server must be "in-process", "bun" or "node" (got <value>)',
      "hamur/test: setup builds into a temp dir; remove overrides.<key>",
      "hamur/test: dotenv must be true, false or a file path (got <value>)",
      'hamur/test: storage must be "app" or "memory" (got <value>)',
      "hamur/test: overrides must be JSON for a build in another process; <problem>",
      'hamur/test: HAMUR_TEST_TARGET must be "server" or "client" (got <value>)',
    ],
    cause:
      "An option of `setup()`, or the `HAMUR_TEST_TARGET` variable, holds a value `hamur/test` does not take, or two options contradict.",
    fix: "Change the option as the message says.",
  },
  HAMUR_E1338: {
    title: "The preset cannot serve the test app",
    messages: [
      'hamur/test: preset <name> builds no server; use server "in-process"',
      'hamur/test: server "node" runs .output/server/index.mjs with node; build it with preset "node" (got <name>)',
    ],
    cause: "The `preset` of the test app writes no server, or no Node server, for the `server` the test asked for.",
    fix: 'Use `server: "in-process"`, or build with the `node` preset for `server: "node"`.',
  },
  HAMUR_E1339: {
    title: "The test app's process failed",
    messages: [
      "hamur/test: <label> exited with <code>:\n<output>",
      "hamur/test: the test app did not answer on <origin> within <ms> ms:\n<output>",
      "hamur/test: the test app was closed before it started",
      "hamur/test: the test build failed:\n<output>",
    ],
    cause:
      "The process that builds or serves the test app exited, did not answer in time, was closed during start, or its build failed. The output follows in the message.",
    fix: "Read the output in the message and fix the build or the server it reports.",
  },
  HAMUR_E1340: {
    title: "An argument of registerEndpoint, mockEvent or callHandler is not valid",
    messages: [
      'hamur/test: registerEndpoint needs a route pattern such as "/api/x" (got <value>)',
      "hamur/test: registerEndpoint needs a function of the event or { handler } (got <value>)",
      'hamur/test: mockEvent needs a path such as "/api/x" or a Request (got <value>)',
      "hamur/test: mockEvent cannot send a body with GET",
      "hamur/test: callHandler needs a handler made by defineHandler (got a server function stub with no definition here)",
      "hamur/test: callHandler cannot call the websocket handler <route>; test it against setup with a WebSocket",
      "hamur/test: callHandler needs a handler of defineHandler or a function of the event (got <value>)",
    ],
    cause:
      "The route, handler, path or body given to one of these helpers is not the form it takes, or the handler is a kind it cannot call.",
    fix: "Pass the argument the message names.",
  },
  HAMUR_E1341: {
    title: "A component or route path does not resolve",
    messages: [
      "@hamur/test-utils: mockComponent <path> does not resolve from <directory>",
      "@hamur/test-utils: mockComponent <path> replacement <path> does not resolve from <directory>",
      "hamur/test: mountSuspended <path> does not resolve from <directory>",
      "hamur/test: renderComponent <path> does not resolve from <directory>",
    ],
    cause: "The module path given to a mock, `mountSuspended` or `renderComponent` names no file under the app.",
    fix: "Give a path that resolves from the app's root directory.",
  },
  HAMUR_E1342: {
    title: "A test route does not start with a slash",
    messages: [
      'hamur/test: mountSuspended route must be a path starting with "/" (got <value>)',
      'hamur/test: renderComponent route must be a path starting with "/" (got <value>)',
      'hamur/test: createRouteStub route path must start with "/" (got <value>)',
    ],
    cause: "The `route` given to `mountSuspended`, `renderComponent` or `createRouteStub` is not a path.",
    fix: 'Write the route as a path that starts with `"/"`.',
  },
  HAMUR_E1343: {
    title: "A route stub is not valid",
    messages: [
      "hamur/test: createRouteStub has the path <path> twice",
      "hamur/test: createRouteStub route <path> needs a component",
      "hamur/test: createRouteStub initialURL <url> matches no route",
      "hamur/test: createRouteStub <id> is not known to this process",
    ],
    cause:
      "The records of `createRouteStub` repeat a path, lack a component, or the stub or its start URL matches none of them.",
    fix: "Give each route a different path and a component, and start at a URL one of them matches.",
  },
  HAMUR_E1344: {
    title: "A render helper is called with something it cannot render",
    messages: [
      'hamur/test: <function> renders on the server; unset HAMUR_TEST_TARGET or set it to "server"',
      "hamur/test: renderComponent params.<name> is not a segment of route <route>",
      "hamur/test: renderPage data replaces the loader of a page; <path> has no load",
      "hamur/test: renderComponent component must be a module path, a component or a route stub (got <type>)",
      "hamur/test: this route table renders only inside renderComponent",
    ],
    cause:
      "A render helper got a `params` key the route does not have, `data` for a page with no loader, a value that is no component, or runs under the client target.",
    fix: "Pass the arguments the message names.",
  },
  HAMUR_E1345: {
    title: "The test preload serves another app",
    messages: [
      "hamur/test: the test preload serves <directory>; run the tests of <directory> in their own bun test run",
    ],
    cause: "One `bun test` process loads the preload for two apps, and the preload serves only the first.",
    fix: "Run the tests of each app in their own `bun test` run.",
  },
  HAMUR_E1346: {
    title: "A module fixture cannot be built",
    messages: [
      "hamur/test: buildModuleFixture rootDir <directory> does not exist",
      "hamur/test: forEachAdapter found no library directory in <directory>; expected react, vue, preact, svelte, solid or html",
    ],
    cause:
      "The `rootDir` of `buildModuleFixture` is missing, or `forEachAdapter` found no library folder under the fixture.",
    fix: "Create the directory, or give the fixture a folder for each library.",
  },
  HAMUR_E1347: {
    title: "The fake clock cannot be used here",
    messages: [
      'hamur/test: useFakeTime moves the clock of this process; the test app runs in a "<server>" process, use server "in-process"',
      "hamur/test: useFakeTime is already active; call restore() first",
      "hamur/test: advance needs milliseconds of 0 or more (got <value>)",
    ],
    cause:
      "`useFakeTime` was called while it is active or for an app in another process, or `advance` got a negative or non-numeric value.",
    fix: 'Call `restore()` before starting it again, use `server: "in-process"`, and advance by a number of 0 or more.',
  },
  HAMUR_E1348: {
    title: "A Markdown page holds a character Hamur reserves",
    messages: ["U+<code point> is reserved by Hamur's Markdown pre-pass"],
    cause:
      "The page contains one of the noncharacters U+FDD0 to U+FDD2, which the Markdown pre-pass uses as its own markers.",
    fix: "Remove the character from the page.",
  },
  HAMUR_E1349: {
    title: "A CSS url() names no file of public/",
    messages: [
      "url(<path>) names no file of public/; put the file at public<path>, or write a path relative to the stylesheet",
    ],
    cause:
      "A stylesheet's `url()` starts with one `/`, so it names a file served from `public/`, a layer's `public/` or a `publicAssets` entry, and no such file is at that path.",
    fix: "Put the file at that path in `public/`, or write the path relative to the stylesheet.",
  },
  HAMUR_E1350: {
    title: "An adapter's renderImports() returned the wrong shape",
    messages: ["<adapter> renderImports() must return an object of string arrays (got <kind>)"],
    cause:
      "The adapter's `renderImports` returned something other than a plain object, or one of its values is not an array of strings.",
    fix: "Return an object whose keys are modules of the client build and whose values are arrays of the modules each one's render imports. The adapter's author fixes this; update the adapter.",
  },
  HAMUR_E1351: {
    title: "An adapter's renderImports() names a module the client build does not have",
    messages: ['<adapter> renderImports(): "<module>" is not a module of the client build'],
    cause:
      "A key or a value of what the adapter's `renderImports` returned is not an `inputs` key of the client build's metafile.",
    fix: "Name modules as the metafile's `inputs` keys, and only modules of the client build. The adapter's author fixes this; update the adapter.",
  },
  HAMUR_E1352: {
    title: "A folder of app/islands/ is named after a library the app does not list",
    messages: [
      "app/islands/<library>/ holds <library> islands, but experimental.islandLibraries does not list <library>",
    ],
    cause:
      "A top-level folder of `app/islands/` is named after a UI library that is neither the app's framework nor in `experimental.islandLibraries`, so no adapter compiles its files.",
    fix: "Add the library to `experimental.islandLibraries`, or rename the folder.",
  },
  HAMUR_E1353: {
    title: "A library folder holds a file its library does not compile",
    messages: [
      "app/islands/<library>/<file> is a <extension> file in the <library> folder; <library> does not compile <extension>",
    ],
    cause:
      "A file of `app/islands/<library>/` has an extension the library's compiler does not take, such as a `.tsx` file in the vue folder.",
    fix: "Move the file to the folder of the library it is written for, or give it the library's extension.",
  },
  HAMUR_E1354: {
    title: "A file imports a module of a library folder that is not an island",
    messages: [
      "<file> imports <module>, which is not an island; from outside app/islands/<library>/ only its islands are imported",
    ],
    cause:
      "A file outside `app/islands/<library>/` imports a file of that folder that is not one of its islands, such as a `_` file, which only the folder's own islands may import.",
    fix: "Import the island instead, or move the shared code out of the library folder.",
  },
  HAMUR_E1355: {
    title: "An island of another library is imported by a relative path or with an extension",
    messages: [
      'app/<file> imports app/islands/<library>/<island> as "<specifier>"; import an island of another library as "#app/islands/<library>/<island>", without an extension',
      'app/<file> imports app/islands/<library>/<island> as "<specifier>"; add "#app/*": "./app/*" to imports in package.json and import it as "#app/islands/<library>/<island>"',
    ],
    cause:
      "A file imports an island of a library folder by a relative path or a specifier with an extension, so TypeScript would read the island with the importer's JSX instead of its own library's.",
    fix: "Import the island by the `package.json` `imports` specifier of `app/`, without an extension, as the message shows.",
  },
  HAMUR_E1356: {
    title: "A file of a library folder imports an app file of another library",
    messages: [
      "app/islands/<library>/<file> imports <module>, a <library> file; a <library> island imports its own folder, packages and files of no library",
    ],
    cause:
      "A file of `app/islands/<library>/` imports a component file of the app that another library compiles, such as a React component of `app/components/`.",
    fix: "Import the other library's island by its specifier, or move a component of this library into the folder.",
  },
  HAMUR_E1357: {
    title: "A package's JSX file could belong to two libraries",
    messages: [
      "<file>: <package> depends on <library> and <library>, so Hamur cannot tell which library compiles its .tsx files",
    ],
    cause:
      "A package's `.tsx` or `.jsx` file outside a folder named `react`, `preact` or `solid` is imported, and its `package.json` names two of react, preact and solid-js that the app uses, so Hamur cannot pick the compiler.",
    fix: "Put each library's files of the package in a folder named after it (`react/Button.tsx`, `solid/Button.tsx`), import the package's built JavaScript instead, or split the package by library.",
  },
  HAMUR_W1358: {
    title: "The root tsconfig.json does not reference an island library's project",
    messages: [
      'tsconfig.json does not reference .hamur/tsconfig.islands-<library>.json; add { "path": "./.hamur/tsconfig.islands-<library>.json" } to its references, so the editor checks app/islands/<library>/ as <Library>',
    ],
    cause:
      "The app's solution `tsconfig.json` (`\"files\": []`) has `references` but lists no project of an island library, so the editor reads the library folder with the framework's types.",
    fix: "Add the project the message names to the references of `tsconfig.json`. A `tsconfig.json` that lists files of its own cannot reference it (the project is not composite); leave it out, `hamur typecheck` checks it anyway.",
  },
  HAMUR_W1359: {
    title: "A stream rule matches a page that holds a foreign island",
    messages: [
      "<route> renders islands of another library (<library>), so it is buffered; routeRules[<pattern>].stream: true does not apply to it",
    ],
    cause:
      "A route rule sets `stream: true` on a page that renders islands of another library; such a page is sent whole, since its islands' heads, stylesheets and chunks are known only when the render ends.",
    fix: "Remove `stream: true` from the rule, or narrow the rule's pattern so it does not match the page.",
  },
  HAMUR_W1360: {
    title: "A query returns a row other than the one it names",
    messages: [
      'the query does not select <columns>, which <type> names; name the row it returns: Pick<Row<"<table>">, "<columns>">',
      "the query returns <column> as <type>, but <type> says <type>",
      "the query selects <columns>, which the named row does not have",
      "the row the query returns differs from the type it names",
    ],
    cause:
      "The type argument of `sql<T>` or `first<T>` names a row that the query's select list contradicts: a column the query does not select, one it selects that the type lacks, or one of another type. Typegen reads the text of the query and the migrations, and `hamur typecheck` holds the named type to what it read.",
    fix: 'Name the row the query returns, such as `Pick<Row<"todos">, "id" | "title">`, or change the query. A query typegen cannot read is skipped, and `.hamur/types/queries.check.ts` says why.',
  },
  HAMUR_E1361: {
    title: "A searchKeys key is also a param of the page",
    messages: ['<rootDir>: "<key>" is a param of <page> and a key of searchKeys; entries cannot list it as a query'],
    cause:
      "A load file exports `entries` and `searchKeys`, and a key of `searchKeys` has the name of a param of the page's path, so an entry that names it could be either.",
    fix: "Rename the query key or the param.",
  },
  HAMUR_E2001: {
    title: "A preset breaks the preset contract",
    messages: ['Preset "<name>" <the problem found>'],
    cause:
      "A preset (`definePreset`, or a preset module named in `preset`) lacks a field the preset contract needs, or a field has the wrong type. The message names the problem, for example that it has no entry.",
    fix: "Fix the preset as the message says.",
  },
  HAMUR_E2002: {
    title: "A preset module fails to load",
    messages: ['Preset "<spec>" failed to load: <error>'],
    cause:
      "The module named in `preset` threw when it was imported, or does not exist. The message ends with the error.",
    fix: "Fix the path of the module, or the error it throws.",
  },
  HAMUR_E2003: {
    title: "A custom preset has the name of a built-in preset",
    messages: ['Preset "<spec>" is named "<preset>", which a built-in preset has; give it another name'],
    cause: "A preset module has the name of a built-in preset.",
    fix: "Give the preset another `name`.",
  },
  HAMUR_E2004: {
    title: "Environment variables fail app/env.ts validation",
    messages: ["Invalid environment variables:\n<one line for each variable: its name and what is wrong>"],
    cause:
      "An environment variable is missing or invalid against the schema of `app/env.ts`, at the start of the server, in the build or while it prerenders. Each line names a variable and the reason.",
    fix: "Set or fix the variables the message lists.",
  },
  HAMUR_W2005: {
    title: "A CORS origin pattern with credentials also matches http origins",
    messages: ['routeRules["<pattern>"].cors: <looseOriginWarning>'],
    cause: "A `routeRules` entry has `cors` with credentials and an origin pattern that also matches `http:` origins.",
    fix: "Write the origins with `https://`, or match fewer origins.",
  },
  HAMUR_W2006: {
    title: "A runtimeConfig value names an environment variable that is not set",
    messages: ["<path> uses ${<name>}, which is not set"],
    cause: "A `runtimeConfig` value uses `${NAME}`, and the environment variable `NAME` is not set.",
    fix: "Set the variable, or remove the reference.",
    retired: true,
  },
  HAMUR_W2007: {
    title: "HAMUR_LOG_LEVEL or HAMUR_LOG_FORMAT has an invalid value",
    messages: [
      'HAMUR_LOG_LEVEL "<env>" is not a level; use <LEVEL_NAMES>',
      'HAMUR_LOG_FORMAT "<env>" is not a format; use json, pretty or false',
    ],
    cause:
      "`HAMUR_LOG_LEVEL` is not a log level, or `HAMUR_LOG_FORMAT` is not `json`, `pretty` or `false`. Hamur ignores it.",
    fix: "Set the variable to one of the values the message lists.",
  },
  HAMUR_W2008: {
    title: "The server makes an app key for this process",
    messages: ["HAMUR_KEY is not set; using a key for this process: sealed values do not survive a restart"],
    cause:
      "`HAMUR_KEY` is not set, so Hamur makes a key for this process. Sealed values (sessions, signed cookies) do not survive a restart.",
    fix: "Set `HAMUR_KEY` to a secret of your own.",
  },
  HAMUR_W2009: {
    title: "A set-cookie arrives after the response was sent",
    messages: ["set-cookie from <method> <url> arrived after the response was sent; it was dropped"],
    cause:
      "A server-side request made while the page rendered returned a `set-cookie` after the response was sent. The cookie is dropped.",
    fix: "Set the cookie before the response starts, or in a request of the browser.",
  },
  HAMUR_W2010: {
    title: "Several loaders prime one key",
    cause: "In dev, two loaders primed one `useAsyncData` key. The message names the key.",
    fix: "Prime a key in one loader.",
  },
  HAMUR_W2011: {
    title: "The payload holds a private runtime config value",
    messages: ["the payload of <path> holds the value of <key>: load returns what the browser may see"],
    cause: "In dev, the payload of a page holds the value of a private `runtimeConfig` key. The browser can see it.",
    fix: "Do not return the value from `load`. Keep secrets in the private part of `runtimeConfig`.",
  },
  HAMUR_W2012: {
    title: "A signed cookie is read after the response started streaming",
    messages: [
      'useCookie("<name>", { signed: true }) was read after the response started streaming on <url>; its value is not in the payload, so the client reads it as absent',
    ],
    cause:
      "`useCookie(name, { signed: true })` was read after the response started to stream. Its value is not in the payload, so the client reads it as absent.",
    fix: "Read the cookie before the first chunk, in the loader or a plugin.",
  },
  HAMUR_W2013: {
    title: "A status or header is set after the response headers are final",
    messages: ["<message> on <url>; ignored"],
    cause:
      "In dev, a component set the response status or a response header after the document's headers were final. It is ignored.",
    fix: "Set the status or header in the loader or in middleware.",
  },
  HAMUR_W2014: {
    title: "A parallel route slot has no page for the path and no default",
    messages: ["slot @<name> of <page> has no page for <path> and no default.<ext>; it renders nothing"],
    cause: "In dev, a slot has no page for the URL and no `default` file, so it renders nothing.",
    fix: "Add a page for the slot, or a `default.<ext>` file.",
  },
  HAMUR_W2015: {
    title: "A page's meta.ssr is looser than a parent's",
    cause:
      "In dev, a page sets `meta.ssr` to a looser value than a parent page does, so the page renders in the mode of the parent. The message names both.",
    fix: "Set the same or a stricter mode on the child.",
  },
  HAMUR_W2016: {
    title: "A data-only page sits on a page without scripts",
    messages: [
      '<pageNameOf> is "data-only" on the script-free page <url>, where no client renders it; it renders in full',
    ],
    cause: 'A page is `"data-only"` and its page has no scripts. No client renders it, so it renders in full.',
    fix: "Remove the data-only mode from the page, or turn scripts on for it.",
  },
  HAMUR_W2017: {
    title: "A partial name is used twice on one page",
    cause: "In dev, a partial name is used twice on one page.",
    fix: "Give each partial its own name.",
  },
  HAMUR_W2018: {
    title: "useAsyncData redirects after the response started streaming",
    messages: [
      'redirect("<redirected>") from useAsyncData after the response started streaming on <url>; the browser follows it after hydration',
    ],
    cause:
      "A `useAsyncData` handler redirected after the response had started streaming. The browser follows the redirect after hydration.",
    fix: "Redirect before the response starts, in `load` or in middleware.",
  },
  HAMUR_W2019: {
    title: "Island pages do not hydrate under hamur dev",
    messages: ["island pages do not hydrate under hamur dev yet; <url> shows its islands' server HTML"],
    cause: "Under `hamur dev`, an island page does not hydrate, and shows the islands' server HTML.",
    fix: "Use `hamur build` and `hamur preview` to test the islands.",
  },
  HAMUR_W2020: {
    title: "A load with blocking = false redirects or sets the status",
    messages: ["load of <loadFileOf> has blocking = false and cannot redirect or set the status"],
    cause: "A load with `blocking = false` redirected or set the status. The response was already sent.",
    fix: "Use a blocking load for a redirect or a status.",
  },
  HAMUR_W2021: {
    title: "A static page reads the request",
    cause:
      "A page that is prerendered (or static) reads the request: a cookie, a header, the session or the client address. A static page cannot read the request.",
    fix: "Read it on a page that is not static, or in a handler.",
  },
  HAMUR_W2022: {
    title: "A page has an inline script that the hash policy does not allow",
    messages: [
      "<policy> has an inline <script> that the hash policy does not allow (Hamur and the adapter did not write it); move it to a file or into useHead",
    ],
    cause:
      "A page has an inline `<script>` that the hash policy of `server.csp` does not allow. Hamur and the adapter did not write it.",
    fix: "Move the script to a file, or into `useHead`.",
  },
  HAMUR_W2023: {
    title: "defineServer fetch never calls a stage the app configures",
    messages: ["defineServer fetch never calls <stage>(); <what the stage does is ignored>"],
    cause:
      "`defineServer`'s `fetch` takes control of the app and does not call a stage the app configures, such as `routeRules()` or `pages()`, so the stage does nothing.",
    fix: "Call the stage from `fetch`, or remove what configures it.",
  },
  HAMUR_W2024: {
    title: "Cache tags pass the platform's limit",
    messages: ["Cache tags of <appPath> pass the <runtime> limit of <limit>; the last <cut> are not sent"],
    cause: "The cache tags of a page pass the limit of the platform. The last ones are not sent.",
    fix: "Use fewer tags.",
  },
  HAMUR_W2025: {
    title: "A route rule's cache-control is ignored on a page with a CSP nonce",
    messages: [
      "Route rule headers.cache-control is ignored on <pathname>: the page carries a CSP nonce and answers cache-control: no-store",
    ],
    cause:
      "A route rule sets `headers.cache-control` for a page that carries a CSP nonce. The page answers `cache-control: no-store` and the rule is ignored.",
    fix: "Remove the header from the rule, or serve the page without a nonce.",
  },
  HAMUR_W2026: {
    title: "rateLimit sees a request without a client address",
    messages: ['rateLimit: a request has no client address; counting it under "unknown" (set server.requestIP)'],
    cause: '`rateLimit` got a request with no client address, and counts it under `"unknown"`.',
    fix: "Set `server.requestIP`, as the message says.",
  },
  HAMUR_W2027: {
    title: "ipRestriction cannot read a request's client address",
    messages: [
      "ipRestriction: a request has no readable client address; refusing it (set server.requestIP)",
      'ipRestriction: the client address "<address>" does not parse; refusing it',
    ],
    cause:
      "`ipRestriction` could not read the client address of the request, or could not parse it, so it refuses the request.",
    fix: "Set `server.requestIP` so the client address is read.",
  },
  HAMUR_W2028: {
    title: "cacheTag() or cacheLife() runs outside a cached answer",
    cause: "`cacheTag()` or `cacheLife()` ran outside a cached answer, so it does nothing.",
    fix: "Call it inside a handler that is cached.",
  },
  HAMUR_W2029: {
    title: "A schema gives the OpenAPI document no JSON Schema",
    messages: [
      "<label> <part> schema has no ~standard.jsonSchema; documented as {}",
      "<label> <part> schema ~standard.jsonSchema.<direction> returned no object; documented as {}",
      "<label> <part> schema ~standard.jsonSchema.<direction> threw (<error>); documented as {}",
    ],
    cause:
      "The OpenAPI document needs a JSON Schema for a schema of a handler, and the schema library gives none (`~standard.jsonSchema` is missing, returns no object, or throws). The part is documented as `{}`.",
    fix: "Use a schema library that supports `~standard.jsonSchema`.",
  },
  HAMUR_W2030: {
    title: "An operationId is used more than once",
    messages: ['operationId "<id>" is used more than once; <method> <variant> gets "<id>_<count>"'],
    cause: "Two operations have the same `operationId`. The later ones get a number.",
    fix: "Give each operation its own `operationId`.",
  },
  HAMUR_W2031: {
    title: "A route documented in OpenAPI answers every method",
    messages: ["<documentPath> answers every method; documented as get, give it a method"],
    cause: "A route in the OpenAPI document answers every method, and the document lists it as `get`.",
    fix: "Give the route a `method`.",
  },
  HAMUR_W2032: {
    title: "A storage driver's increment is not atomic across instances",
    messages: ["increment on <names> is not atomic across instances"],
    cause:
      "The driver has no atomic increment, so Hamur reads, adds and writes the value in this process; two server instances can lose a count between them.",
    fix: "Use a driver that is atomic, or accept the limit.",
  },
  HAMUR_W2033: {
    title: "A storage mount is in memory on a preset that does not keep it",
    messages: ['storage "<name>" is in memory on <preset>; configure storage.<name>'],
    cause: "A storage mount is in memory on a preset that does not keep memory between requests.",
    fix: "Configure the mount in `storage.<name>`.",
  },
  HAMUR_W2034: {
    title: "event.context.nonce is not a valid nonce",
    messages: ["event.context.nonce is not a base64 string of at least 22 characters; no nonce is written"],
    cause: "`event.context.nonce` is not a base64 string of at least 22 characters, so no nonce is written.",
    fix: "Set a longer base64 nonce, or leave the nonce to Hamur.",
  },
  HAMUR_W2035: {
    title: "CSRF protection runs on plain http",
    messages: ["CSRF protection on plain http: a sibling subdomain can plant the cookie; use https"],
    cause: "CSRF protection runs on plain `http`, where a sibling subdomain can plant the cookie.",
    fix: "Use `https`.",
  },
  HAMUR_W2036: {
    title: "server.syncedState has no syncedState:access hook",
    messages: ["server.syncedState has no syncedState:access hook: every client may read and write every room"],
    cause:
      "`server.syncedState` is on and no `syncedState:access` hook is registered, so every client may read and write every room.",
    fix: "Add a hook for `syncedState:access`.",
  },
  HAMUR_W2037: {
    title: "server.logOtlp has no endpoint",
    messages: ["server.logOtlp has no endpoint; set server.logOtlp.endpoint or OTEL_EXPORTER_OTLP_LOGS_ENDPOINT"],
    cause: "`server.logOtlp` is on, and no endpoint is set.",
    fix: "Set `server.logOtlp.endpoint` or `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT`.",
  },
  HAMUR_W2038: {
    title: "An OTLP protocol other than http/json is set",
    messages: ['<signal>: OTLP protocol "<protocol>" is not supported; Hamur sends http/json'],
    cause: "An OTLP protocol other than `http/json` is set. Hamur sends `http/json`.",
    fix: "Use `http/json`.",
  },
  HAMUR_W2039: {
    title: "An OTLP header is not valid",
    messages: ['<signal>: OTLP header "<name>" is not valid and was left out'],
    cause: "An OTLP header name or value is not valid and is left out.",
    fix: "Fix the header.",
  },
  HAMUR_W2040: {
    title: "The Prometheus metrics endpoint has no token",
    messages: [
      "metrics: the Prometheus endpoint <path> answers 404 until it has a token; set server.metrics.prometheus.token or HAMUR_METRICS_TOKEN, or token: false to make it public",
    ],
    cause: "The Prometheus metrics endpoint has no token, so it answers 404.",
    fix: "Set `server.metrics.prometheus.token` or `HAMUR_METRICS_TOKEN`, or set `token: false` to make it public.",
  },
  HAMUR_W2041: {
    title: "A WebSocket peer context is above Cloudflare's attachment size",
    messages: [
      "peer context of <whole> is above Cloudflare's 2048-byte socket attachment; it is not kept across hibernation",
    ],
    cause:
      "A WebSocket peer's context is larger than Cloudflare's 2048-byte socket attachment, so it is not kept across hibernation.",
    fix: "Keep less data in the peer's context.",
  },
  HAMUR_W2042: {
    title: "Vercel Deployment Protection blocks the ISR revalidation",
    messages: [
      "the ISR revalidation of <url> answered 401: Vercel Deployment Protection blocks VERCEL_URL; enable Protection Bypass for Automation so Vercel sets VERCEL_AUTOMATION_BYPASS_SECRET",
    ],
    cause: "The ISR revalidation request answered 401 because Vercel Deployment Protection blocks `VERCEL_URL`.",
    fix: "Enable Protection Bypass for Automation, so Vercel sets `VERCEL_AUTOMATION_BYPASS_SECRET`.",
  },
  HAMUR_W2043: {
    title: "revalidatePath needs server.cdnPurge.vercel to reach Vercel's ISR cache",
    messages: ['revalidatePath("<target>", "<target>") reaches Vercel\'s ISR cache only with server.cdnPurge.vercel'],
    cause:
      "`revalidatePath` is called on the Vercel preset and `server.cdnPurge.vercel` is not set, so it does not reach Vercel's ISR cache.",
    fix: "Set `server.cdnPurge.vercel`.",
  },
  HAMUR_W2044: {
    title: "A route rule's basicAuth password is a literal in the config",
    messages: [
      'Route rule "<pattern>" basicAuth.password is a literal in the config file, which ends up in the repository; use env("NAME")',
    ],
    cause: "A route rule's `basicAuth.password` is a string in the config file, which ends up in the repository.",
    fix: 'Declare the variable in `app/env.ts`, write `env("NAME")` and set the secret in the environment.',
  },
  HAMUR_W2045: {
    title: "A route rule does not protect files the platform serves itself",
    messages: ['Route rule "<pattern>" <key> does not protect files the <platform> platform serves itself'],
    cause: "A route rule with `basicAuth` or `ipRestriction` does not protect the files the platform serves itself.",
    fix: "Serve the files through the app, or protect them on the platform.",
  },
  HAMUR_W2046: {
    title: "A route rule's rateLimit is ignored on the static preset",
    messages: ['Route rule "<pattern>" rateLimit is ignored on the static preset'],
    cause: "A route rule sets `rateLimit` and the preset is `static`, which has no server.",
    fix: "Remove the rule, or use a server preset.",
  },
  HAMUR_W2047: {
    title: "A route rule's function is ignored on the preset",
    messages: ['Route rule "<pattern>" function is ignored on the <preset> preset'],
    cause: "A route rule sets `function` and the preset does not read it.",
    fix: "Remove it, or use a preset that reads it.",
  },
  HAMUR_W2048: {
    title: "rateLimit counts in memory on a platform with many instances",
    messages: [
      "rateLimit counts in memory on the <platform> preset: <alone>; mount storage.ratelimit on a shared driver",
    ],
    cause: "`rateLimit` counts in memory on a platform that runs many instances, so each counts alone.",
    fix: "Mount `storage.ratelimit` on a shared driver.",
  },
  HAMUR_W2049: {
    title: "A route rule's bodyLimit is above Vercel's request body limit",
    messages: ['bodyLimit on "<pattern>" is above Vercel\'s 4.5 MB request body limit'],
    cause: "A route rule's `bodyLimit` is above Vercel's 4.5 MB request body limit.",
    fix: "Use a limit of 4.5 MB or less.",
  },
  HAMUR_W2050: {
    title: "A route rule's timeout is at or above the platform's function duration",
    messages: [
      'Route rule "<pattern>" timeout <rule> is at or above the <platform> function\'s <duration> s duration; the platform ends the function first',
    ],
    cause:
      "A route rule's `timeout` is at or above the duration of the platform's function. The platform ends the function first.",
    fix: "Use a shorter `timeout`.",
  },
  HAMUR_W2051: {
    title: "A websocket option is not an object literal the build can read",
    messages: [
      "websocket of <path> (<label>) is not an object literal the build can read; connectWebSocket treats it as raw frames: write schema in the literal",
    ],
    cause:
      "The `websocket` option of a handler is not an object literal the build can read, so `connectWebSocket` treats the handler as raw frames.",
    fix: "Write `websocket` as an object literal with `schema`.",
  },
  HAMUR_W2052: {
    title: "websocket options are ignored on the cloudflare preset",
    messages: ["websocket <set> of <path> (<label>) <set> ignored on the cloudflare preset: workerd decides <set>"],
    cause: "Options of `websocket` are ignored on the `cloudflare` preset, where workerd decides them.",
    fix: "Remove the options.",
  },
  HAMUR_W2053: {
    title: "HAMUR_ISR_BYPASS_TOKEN is not set",
    messages: [
      "HAMUR_ISR_BYPASS_TOKEN is not set; this build generated one, so only its own functions can revalidate its ISR pages",
    ],
    cause:
      "`HAMUR_ISR_BYPASS_TOKEN` is not set. The build made one, so only its own functions can revalidate its ISR pages.",
    fix: "Set `HAMUR_ISR_BYPASS_TOKEN`.",
  },
  HAMUR_W2054: {
    title: "The static preset drops ISR paths",
    cause: "The app has `isr` paths and the preset is `static`. The static preset drops them.",
    fix: "Use a server preset, or prerender the paths.",
  },
  HAMUR_W2055: {
    title: "The static preset drops useDraftMode",
    messages: ["useDraftMode needs a server preset; the static preset supports preview mode only"],
    cause: "The app uses `useDraftMode` and the preset is `static`.",
    fix: "Use a server preset. The static preset supports preview mode only.",
  },
  HAMUR_W2056: {
    title: "The static preset drops site.tenants",
    messages: ["site.tenants needs a server preset; the static preset serves every host with site.url"],
    cause: "`site.tenants` is set and the preset is `static`.",
    fix: "Use a server preset.",
  },
  HAMUR_W2057: {
    title: "The static preset drops what only a server answers",
    messages: ["The static preset serves files only; these are dropped:\n  <one line for each part that is dropped>"],
    cause:
      "The preset is `static`, and the app has server routes, middleware or rules only a server applies. The static preset serves files only and drops them.",
    fix: "Use a server preset, or remove what is dropped.",
  },
  HAMUR_W2058: {
    title: "compatibility_date is older than Hamur's minimum",
    messages: [
      "compatibility_date <given> is older than Hamur's minimum <COMPATIBILITY_DATE>; using <COMPATIBILITY_DATE>",
    ],
    cause: "`compatibility_date` in the wrangler config is older than Hamur's minimum, so Hamur uses the minimum.",
    fix: "Raise `compatibility_date`.",
  },
  HAMUR_W2059: {
    title: "A storage mount's Cloudflare binding has no id",
    messages: [
      'storage mount "<mount>" uses the <config> binding "<binding>", which has no id and is not in the app\'s wrangler config; set cloudflare.bindings.<binding>.id or env <variable>, or add a <resource> entry with binding "<binding>"',
    ],
    cause: "A storage mount uses a Cloudflare binding that has no id, and is not in the app's wrangler config.",
    fix: "Set `cloudflare.bindings.<binding>.id` or its environment variable, or add the resource to the wrangler config.",
  },
  HAMUR_W2060: {
    title: "The cloudflare preset replaces assets keys of the app's wrangler config",
    messages: [
      'assets.not_found_handling "<handling>" is replaced by "none": Hamur answers a miss itself',
      'assets.base_path "<path>" is left out: the public files are already below app.baseURL "<base>"',
    ],
    cause:
      "The app's wrangler config sets an `assets` key that the `cloudflare` preset replaces, for example `assets.not_found_handling`. Hamur answers a miss itself.",
    fix: "Remove the key from the wrangler config.",
  },
  HAMUR_W2061: {
    title: "run_worker_first cannot hold what the route rules need",
    cause: "`run_worker_first` cannot hold what the route rules need. The message says which rules.",
    fix: "Reduce the rules, or set `run_worker_first` by hand.",
  },
  HAMUR_W2062: {
    title: "_routes.json cannot hold every rule",
    cause: "`_routes.json` cannot hold every rule of the route rules.",
    fix: "Reduce the rules.",
  },
  HAMUR_W2063: {
    title: "A route rule's rewrite is not written on vercel-static",
    messages: ['Route rule "<key>" rewrite is not written: the vercel-static preset has no function to answer it'],
    cause: "A route rule's `rewrite` is not written on `vercel-static`, which has no function to answer it.",
    fix: "Use a server preset, or remove the rewrite.",
  },
  HAMUR_W2064: {
    title: "A route rule's redirect cannot be written as a Vercel route",
    messages: ['Route rule "<key>" redirect is not written: a Vercel route cannot fill a :param in "<redirect>"'],
    cause: "A route rule's `redirect` has a `:param` Vercel's route format cannot fill.",
    fix: "Write the redirect without a param.",
  },
  HAMUR_W2065: {
    title: "The redirects file is not written on vercel-static",
    messages: [
      "The redirects file is not written to config.json: the vercel-static preset has no function to answer it",
    ],
    cause: "The redirects file is not written to `config.json`, since `vercel-static` has no function to answer it.",
    fix: "Use a server preset, or write the redirects in `vercel.json` yourself.",
  },
  HAMUR_W2066: {
    title: "Vercel Queues is a beta feature",
    messages: ["Vercel Queues is a beta feature"],
    cause: "The app uses Vercel Queues, which is a beta feature.",
    fix: "Nothing to change. Expect the feature to change.",
  },
  HAMUR_W2067: {
    title: "The platform's files cannot change a security header as a route rule says",
    cause:
      "A route rule sets a security header that the platform's header file (`_headers`) cannot change as the rule says.",
    fix: "Change the rule, or set the header on the platform.",
  },
  HAMUR_W2068: {
    title: "A route rule's headers are applied by the function alone",
    cause: "On EdgeOne, a route rule's headers are applied by the function alone.",
    fix: "Serve the path through the function.",
  },
  HAMUR_W2069: {
    title: "_redirects leaves out redirects that access rules may cover",
    messages: [
      "_redirects leaves out the redirects that basicAuth or ipRestriction may cover, since the <hamur> platform answers _redirects before the function checks access; the function answers them: <held>",
    ],
    cause:
      "`_redirects` leaves out redirects that `basicAuth` or `ipRestriction` rules may cover, since the platform answers `_redirects` before the function checks access. The function answers those.",
    fix: "Nothing to change, or remove the access rule.",
  },
  HAMUR_W2070: {
    title: "_headers or _redirects passes Cloudflare's limits",
    cause: "The `_headers` or `_redirects` file passes Cloudflare's limits.",
    fix: "Reduce the rules.",
  },
  HAMUR_W2071: {
    title: 'function.runtime "edge" is set on the netlify preset',
    messages: [
      'function.runtime "edge" is not read on the netlify preset (route rules <patterns>); use --preset netlify-edge',
    ],
    cause: '`function.runtime: "edge"` is set on the `netlify` preset, which does not read it.',
    fix: "Use `--preset netlify-edge`.",
  },
  HAMUR_W2072: {
    title: "function.maxDuration is set on the netlify preset",
    messages: ['function.maxDuration is not read on the netlify preset (route rule "<pattern>")'],
    cause: "`function.maxDuration` is set in a route rule on the `netlify` preset, which does not read it.",
    fix: "Remove it.",
  },
  HAMUR_W2073: {
    title: "The Netlify Edge Function's excluded paths are collapsed",
    cause: "The paths excluded from the Netlify Edge Function are collapsed.",
    fix: "Reduce the number of excluded paths.",
  },
  HAMUR_W2074: {
    title: "The app's web.config keeps an entry Hamur would write",
    cause: "The app's `web.config` has an entry that Hamur would write. The app's entry is kept.",
    fix: "Remove the entry from the app's file, or leave it.",
  },
  HAMUR_W2075: {
    title: "Azure Static Web Apps runs the API on Node 22",
    messages: [
      "Azure Static Web Apps runs the API on Node 22, below Hamur's Node 24; the build targets Node 22 APIs only",
    ],
    cause: "Azure Static Web Apps runs the API on Node 22, below Hamur's Node 24.",
    fix: "Use Node 22 APIs only.",
  },
  HAMUR_W2076: {
    title: "tasks.queue is set on a preset that does not read it",
    messages: [
      "tasks.queue is used on the cloudflare and vercel presets only",
      "tasks.queue.binding is read on the cloudflare preset only",
    ],
    cause:
      "`tasks.queue` is set on a preset that does not read it. Only `cloudflare` and `vercel` do, and `binding` is read on `cloudflare` only.",
    fix: "Use one of those presets, or remove the option.",
  },
  HAMUR_W2077: {
    title: "server.cdnPurge names a host other than the preset's",
    messages: ["server.cdnPurge.<host> is read by the <host> preset only"],
    cause:
      "Each preset reads only the `server.cdnPurge` entry of its own host, so an entry for another host is never used by this build.",
    fix: "Set the host of the preset.",
  },
  HAMUR_W2078: {
    title: "A server.cdnPurge token is a literal string",
    messages: [
      'server.cdnPurge.<host>.token is a literal string, which the build writes into the server output; use env("NAME") to read it at server start',
    ],
    cause:
      "`server.cdnPurge.<host>.token` is a literal string in the config, which the build writes into the server output.",
    fix: 'Declare the variable in `app/env.ts` and write `env("NAME")`, so the token is read at server start.',
  },
  HAMUR_W2079: {
    title: "A feature the app uses is experimental or not supported on the preset",
    cause: "The app uses a feature that is experimental, or not supported on this preset. The message names it.",
    fix: "Use a preset that supports it, or remove the feature.",
  },
  HAMUR_W2080: {
    title: "A server or node option is set on a preset that does not read it",
    messages: [
      "server.<key> is read by the bun and node presets only",
      "server.http2 is read by the bun preset only",
      "node.cluster is read by the node preset only",
    ],
    cause:
      "Options such as `server.port`, `server.http3` and `node.cluster` configure the server that the `bun` and `node` presets start; other presets run on a platform that starts its own.",
    fix: "Use the preset that reads it (`bun` or `node`), or remove the option.",
  },
  HAMUR_W2081: {
    title: "A route rule cannot be written to staticwebapp.config.json",
    cause:
      "`staticwebapp.config.json` cannot express a wildcard in the middle of a route, a constraint, an optional segment or a redirect target with params, so the function applies that rule to the requests it answers.",
    fix: "Change the rule.",
  },
  HAMUR_W2082: {
    title: "A Trusted Types violation in dev",
    cause: "A Trusted Types violation occurred in dev.",
    fix: "Use a policy for the code the message names.",
  },
  HAMUR_W2083: {
    title: "server.http3 is on and the build finds no TLS",
    messages: [
      "server.http3 needs TLS and server.https is not set; the server starts only with HAMUR_SSL_KEY and HAMUR_SSL_CERT set",
    ],
    cause:
      "`server.http3` is `true`, `server.https` is not set, and the build's environment does not hold both `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT`. The host of the server may still supply them.",
    fix: "Set `server.https`, or set `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` where the server runs.",
  },
  HAMUR_E2084: {
    title: "HTTP/3 is on and the server has no TLS",
    messages: ["HTTP/3 needs TLS; set server.https, or HAMUR_SSL_KEY and HAMUR_SSL_CERT"],
    cause:
      "`server.http3` or `HAMUR_HTTP3` turns HTTP/3 on for the `bun` or `bun-compile` server, which serves QUIC only over TLS, and neither `server.https` nor the `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` pair is set.",
    fix: "Set `server.https`, or `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT`, or turn HTTP/3 off.",
  },
  HAMUR_E2085: {
    title: "HTTP/3 is on and the server listens on a Unix socket",
    messages: [
      "HTTP/3 listens on UDP and cannot serve a Unix socket; remove HAMUR_UNIX_SOCKET and server.unix, or turn HTTP/3 off",
    ],
    cause: "`server.http3` or `HAMUR_HTTP3` turns HTTP/3 on and `HAMUR_UNIX_SOCKET` is set; HTTP/3 needs a UDP port.",
    fix: "Remove `HAMUR_UNIX_SOCKET`, or turn HTTP/3 off.",
  },
  HAMUR_E2086: {
    title: "Node is older than the server supports",
    messages: ["This server needs Node <major> or newer; this is Node <version>"],
    cause:
      "The server a node build wrote runs under a Node older than the minimum. The server exits before it listens.",
    fix: "Run the server with Node 24 or newer, or build with a preset for the platform the server runs on.",
  },
  HAMUR_W2087: {
    title: "The server output is larger than the preset's platform takes",
    messages: ["The server output is <size>; <preset> takes at most <limit> (<source>). Largest files: <five>"],
    cause:
      "The files the build wrote for the server, measured as the platform measures them (the file sizes, or their gzip sizes), add up to more than the preset's platform deploys. The message names the limit, the page that states it and the five largest files.",
    fix: "Make the largest files smaller: split or drop a dependency, leave out assets the server reads, or turn off source maps. Or deploy on a preset whose platform takes more.",
  },
  HAMUR_W2088: {
    title: "A cached render reads what the cache fork drops",
    messages: [
      '<route> read <what> in a cached render, which drops it; list it in routeRules["<pattern>"].cache.varies or read it outside the cached render',
    ],
    cause:
      "A route rule that caches its answers (`cache`, `swr` or `isr`) renders on a fork of the request that carries only the headers `cache.varies` lists, so a read of the cookie, another header, the session, the client address, the user agent or the geolocation answers nothing and every visitor gets the same answer.",
    fix: "List the header in `cache.varies`, or read it outside the cached render.",
  },
  HAMUR_E2089: {
    title: "A middleware list holds something defineMiddleware did not make",
    messages: [
      "middleware[<index>] of a server function must be defineMiddleware(…)",
      "middleware[<index>] of <file> must be defineMiddleware(…) or { route, handler }",
      "handlerMiddleware[<index>] of <file> must be defineMiddleware(…)",
      "handlerMiddleware must hold only defineMiddleware(…)",
    ],
    cause:
      "An entry of `middleware` of a handler or of `defineServer`, or of a `handlerMiddleware` list, is not the value `defineMiddleware` returns.",
    fix: "Make each entry with `defineMiddleware`, or with `{ route, handler }` in the `middleware` of `defineServer`.",
  },
  HAMUR_E2090: {
    title: "An option that takes a schema is given something that is not a Standard Schema",
    messages: [
      "output must be a Standard Schema",
      "errors[<status>] must be a Standard Schema",
      "propsSchema of <component> must be a Standard Schema",
    ],
    cause:
      "`output` or an entry of `errors` of `defineHandler`, or the `propsSchema` of a server component, has no `~standard.validate` function.",
    fix: "Pass a schema from a library that implements Standard Schema, such as Valibot, Zod or ArkType.",
  },
  HAMUR_E2091: {
    title: "A handler option needs a method the handler does not have",
    messages: [
      'cache needs method "GET"',
      'prerender needs method "GET"',
      'batch needs method "POST"',
      'jsonRpc needs method "POST"',
      'live needs method "GET"',
      'websocket needs method "GET"',
    ],
    cause:
      "`cache`, `prerender`, `batch`, `jsonRpc`, `live` or `websocket` is set on a handler whose `method` is not the one that option answers.",
    fix: "Set `method` to the one the message names, or remove the option.",
  },
  HAMUR_E2092: {
    title: "Two options of a handler cannot be used together",
    messages: [
      "authorize cannot be used with cache or prerender: a stored answer is not checked",
      "raw cannot be used with cache: a raw answer is not stored",
      "route cannot be used with batch: a route answers one call",
      "events cannot be used with output: a route has one success body",
      "jsonRpc cannot be used with handler, input, output, raw, status, events, cache, prerender, batch or live: its methods answer",
      "jsonRpc method <name> cannot have route, raw, websocket, batch, live or jsonRpc",
      "websocket message cannot be used with jsonRpc: the methods answer each message",
      "websocket cannot be used with input, output, events, raw or status: a socket has hooks, not an answer",
      "websocket cannot be used with handler: a socket has hooks, not an answer",
      "live cannot be used with route, raw, websocket, jsonRpc, batch, cache, prerender, output or form: a live handler answers its own stream",
    ],
    cause:
      "A `defineHandler` call sets two options that exclude each other, because one of them stores, checks or answers what the other would produce. The message names the pair and why.",
    fix: "Remove one of the two options.",
  },
  HAMUR_E2093: {
    title: "A handler option needs a route",
    messages: ["status needs route", "events needs route", "jsonRpc needs a route", "websocket needs a route"],
    cause: "`status`, `events`, `jsonRpc` or `websocket` is set on a handler that has no `route`.",
    fix: "Give the handler a `route`, or remove the option.",
  },
  HAMUR_E2094: {
    title: "A handler's timeout is not a number of seconds",
    messages: ["timeout must be a number of seconds above 0 and at most 86400"],
    cause: "The `timeout` of a handler is not a number above 0 and at most 86400 (one day).",
    fix: "Set `timeout` to a number of seconds from just above 0 to 86400.",
  },
  HAMUR_E2095: {
    title: "A handler's status is not a success status",
    messages: ["status must be an integer from 200 to 299"],
    cause: "The `status` of a handler with a `route` is not an integer from 200 to 299.",
    fix: "Set `status` to a 2xx status. A handler answers an error by throwing `createError`.",
  },
  HAMUR_E2096: {
    title: "A handler's errors option is not an object of statuses to schemas",
    messages: [
      "errors must be an object of statuses to Standard Schemas",
      "errors key <key> must be a status from 400 to 599",
    ],
    cause:
      "`errors` of a handler is not an object, or a key of it is not an integer status from 400 to 599 written without a sign, a leading zero or an exponent.",
    fix: "Write `errors` as an object whose keys are error statuses and whose values are Standard Schemas.",
  },
  HAMUR_E2097: {
    title: "A handler is called outside a request",
    messages: [
      "<handler> was called in task <task>, which runs outside a request; move the shared code into a function both import",
      "<handler> called on the server outside a request; pass { event }",
    ],
    cause:
      "Code on the server called a handler where no request is running, such as module scope, a timer or a task, and passed no `event`.",
    fix: "Call the handler inside a request, or pass `{ event }`. In a task, move the shared code into a function both import.",
  },
  HAMUR_E2098: {
    title: "The methods of jsonRpc are not handlers",
    messages: [
      "jsonRpc needs methods: an object of handlers made with defineHandler",
      "jsonRpc method <name> must be a handler made with defineHandler",
    ],
    cause: "`jsonRpc.methods` is not an object, or one of its values is not a handler made with `defineHandler`.",
    fix: "Make `jsonRpc.methods` an object whose values are made with `defineHandler`.",
  },
  HAMUR_E2099: {
    title: "The maxBatchSize of jsonRpc is not a positive integer",
    messages: ["jsonRpc maxBatchSize must be a positive integer (got <value>)"],
    cause: "`jsonRpc.maxBatchSize` is set to something other than a positive integer.",
    fix: "Set `maxBatchSize` to a positive integer, or remove it for the default.",
  },
  HAMUR_E2100: {
    title: "A live handler is not an async generator function",
    messages: ["live needs handler to be an async generator function (async function*)"],
    cause: "A handler with `live` has a `handler` that is not an `async function*`.",
    fix: "Write the handler as `async function*` and `yield` each value.",
  },
  HAMUR_E2101: {
    title: "A handler has no endpoint to give",
    messages: [
      "<handler> has no endpoint: nothing in the client build reaches it. Import it from client code or give it a route",
    ],
    cause:
      "Code reads the `url` of a handler that no client code imports and that has no `route`, so the build wrote no endpoint for it.",
    fix: "Import the handler from client code, or give it a `route`.",
  },
  HAMUR_E2102: {
    title: "A handler returned a value its output schema refuses",
    messages: ["<handler> returned a value its output schema refuses: <issue> at <path>"],
    cause:
      "The value a handler returned does not pass its `output` schema. The caller sees a plain 500 and the log has the message.",
    fix: "Return a value the `output` schema accepts, or change the schema.",
  },
  HAMUR_E2103: {
    title: "A middleware calls next() more than once",
    messages: ["next() called more than once"],
    cause: "A middleware of a handler or of `defineServer` called `next()` a second time for one request.",
    fix: "Call `next()` once, and return or await its answer.",
  },
  HAMUR_E2104: {
    title: "A batch handler returned the wrong number of results",
    messages: ["Batch function <handler> returned <count> results for <count> inputs"],
    cause: "A handler with `batch` returned something other than an array with one result for each input it was given.",
    fix: "Return an array of the same length as its inputs, in the same order.",
  },
  HAMUR_E2105: {
    title: "A server handler file does not export a defineHandler value",
    messages: ["<handler> is not defined with defineHandler", "<file> is not defined with defineHandler"],
    cause:
      "The server loaded the module of a handler or server route and what it exports is not a value made with `defineHandler`.",
    fix: "Export the handler as `export const name = defineHandler({ … })`, or as the default export of a route file.",
  },
  HAMUR_E2106: {
    title: "The adapter cannot render an island",
    messages: [
      "The <adapter> adapter exports no renderComponent from its server entry, which island pages need",
      "The app's adapter exports no renderComponent from its server entry, which an island's children need",
    ],
    cause:
      "The app has an island page, or a foreign island with children, and its adapter's server entry does not export `renderComponent`.",
    fix: "Use an adapter that renders islands, or make the page without islands.",
  },
  HAMUR_E2107: {
    title: "A headers function sets a cookie",
    messages: ["headers() of <file> returned set-cookie; set a cookie with setCookie in the handler"],
    cause: "The `headers` export of a page, layout or error page returned a `set-cookie` header.",
    fix: "Remove `set-cookie` from `headers`; set the cookie with `setCookie` in a handler or a load.",
  },
  HAMUR_E2108: {
    title: "A static page reads the request and the prerender fails",
    messages: ["<file> reads <what>; a static page cannot read the request (at <function> <file>:<line>)"],
    cause:
      "A page with `ensureStatic` reads a cookie, a header, the session or the client address while the prerender runs its load, where no visitor's request exists.",
    fix: "Move the read to a page that is rendered per request, or remove `ensureStatic` from the route rule.",
  },
  HAMUR_E2109: {
    title: "A rewrite points outside the app's base URL",
    messages: ["rewrite target <path> resolves outside app.baseURL <baseURL>"],
    cause:
      "The `rewrite` of a route rule, or the path a rewrite hands to the server, resolves to another origin or to a path outside `app.baseURL`.",
    fix: "Rewrite to a path under `app.baseURL`; to send the visitor elsewhere, use a redirect.",
  },
  HAMUR_E2110: {
    title: "A stage of the pipeline ran twice for one request",
    messages: ["<stage>() ran twice for one request"],
    cause: "The `fetch` of `defineServer` called one stage of the default pipeline a second time for one request.",
    fix: "Call each stage at most once.",
  },
  HAMUR_E2111: {
    title: "The fetch of defineServer did not answer a Response",
    messages: ["defineServer fetch must answer a Response (got <type>)"],
    cause: "The `fetch` function of `defineServer` returned something other than a `Response`.",
    fix: "Return a `Response`, or the answer of a stage of the pipeline.",
  },
  HAMUR_E2112: {
    title: "A plugins entry of defineServer is not a plugin",
    messages: ["plugins[<index>] of <file> must be a function from definePlugin (got <type>)"],
    cause: "An entry of `plugins` of `defineServer` is not the function `definePlugin` returns.",
    fix: "Make each entry with `definePlugin`.",
  },
  HAMUR_E2113: {
    title: "A middleware with a client part is listed in middleware of defineServer",
    messages: [
      "<file>: middleware[<index>] has a client part, which a request list never runs; list it in handlerMiddleware",
    ],
    cause:
      "An entry of `middleware` of `defineServer` was made with a `client` part, which only a handler's call from the browser runs.",
    fix: "List the middleware in `handlerMiddleware`, or remove its `client` part.",
  },
  HAMUR_E2114: {
    title: "The error, render or fetch of defineServer is not a function",
    messages: [
      "error of <file> must be a function from defineErrorHandler (got <type>)",
      "render of <file> must be a function from defineRenderHandler (got <type>)",
      "fetch of <file> must be a function of (request, ctx) such as pipeline(…) (got <type>)",
    ],
    cause: "`error`, `render` or `fetch` of `defineServer` is set to a value that is not a function.",
    fix: "Make `error` with `defineErrorHandler`, `render` with `defineRenderHandler`, and `fetch` with `pipeline(…)` or a function of `(request, ctx)`.",
  },
  HAMUR_E2115: {
    title: "A new URL() asset has no file for its name",
    messages: ["Unknown asset for new URL(): <key>"],
    cause:
      "A `new URL()` whose path is built from a variable is given a name that no file the path can match has, so the build wrote no asset for it.",
    fix: "Use a name of a file the pattern matches, or add the file.",
  },
  HAMUR_E2116: {
    title: "The page has no root element for the app",
    messages: ["Hamur root element #<id> not found; check app.rootId"],
    cause:
      "The HTML the client runs on has no element with the id `app.rootId`, because a custom document, a proxy or a script removed or renamed it.",
    fix: "Keep an element with the id `app.rootId` in the document, or set `app.rootId` to the id it has.",
  },
  HAMUR_E2117: {
    title: "refresh() is called with a handler that is not a GET",
    messages: ["refresh() takes a GET handler; <handler> is <method>"],
    cause: "`refresh` primes the answer of a read, and the handler it was given has another method.",
    fix: "Pass a handler whose `method` is `GET`.",
  },
  HAMUR_E2118: {
    title: "A page's meta.ssr is not a rendering mode",
    messages: [
      'meta.ssr of <page> must be true, false, "data-only" or a function (got <value>)',
      'meta.ssr of <page> must return true, false or "data-only" (got <value>)',
    ],
    cause:
      '`meta.ssr` of a page is a value other than `true`, `false`, `"data-only"` or a function, or the function returned one of those other values or a promise.',
    fix: 'Set `meta.ssr` to `true`, `false` or `"data-only"`, or to a function that returns one of them synchronously.',
  },
  HAMUR_E2119: {
    title: "HAMUR_APP_BASE_URL is not a path",
    messages: ['HAMUR_APP_BASE_URL must be a path such as "/docs/" (got <value>)'],
    cause:
      "`HAMUR_APP_BASE_URL` is set when `experimental.runtimeBaseURL` is on and is not an absolute path: it has no leading `/`, starts with `//`, or holds `?`, `#` or `\\`.",
    fix: 'Set it to a path such as `"/docs/"`, or unset it to use `app.baseURL`.',
  },
  HAMUR_E2120: {
    title: "HAMUR_ORIGIN is not an origin",
    messages: ['HAMUR_ORIGIN must be an origin such as "https://example.com" (got <value>)'],
    cause:
      "`HAMUR_ORIGIN` is set to something that is not a scheme and host, such as a path or a value without `https://`.",
    fix: 'Set it to an origin such as `"https://example.com"`, or unset it to use `app.origin`.',
  },
  HAMUR_E2121: {
    title: "HAMUR_APP_CDN_URL is not an absolute URL",
    messages: ['HAMUR_APP_CDN_URL must be an absolute URL such as "https://cdn.example.com/" (got <value>)'],
    cause: "`HAMUR_APP_CDN_URL` is set to something that is not an absolute `http` or `https` URL.",
    fix: 'Set it to a URL such as `"https://cdn.example.com/"`, set it to an empty string for no CDN, or unset it to use `app.cdnURL`.',
  },
  HAMUR_E2122: {
    title: "A prerendered page's file is missing beside a server bundle that left the page out",
    messages: [
      "<path> is a prerendered page whose file this server could not read; its code is not in this server bundle. Deploy .output/public with .output/server",
    ],
    cause:
      "The build served this page as its prerendered file only, so the server bundle holds no code to render it, and the server found no file for its URL: `.output/public` and `.output/server` come from different builds, or the public files were not deployed.",
    fix: "Deploy `.output/public` and `.output/server` of the same build together.",
  },
  HAMUR_W2123: {
    title: "The server's source maps are larger than Cloudflare takes",
    messages: [
      'The server source maps are <size>, over the <limit> Cloudflare takes (<source>); wrangler.json sets upload_source_maps to false so the deploy is not refused. The maps hold the sources of your files: set build.sourcemap.serverSources to false (the default) to write them without, set build.sourcemap.server to "none" to stop writing them, or set upload_source_maps in your wrangler config to decide yourself',
      'The server source maps are <size>, over the <limit> Cloudflare takes (<source>); wrangler.json sets upload_source_maps to false so the deploy is not refused. The maps hold the sources of your files, which the string form of build.sourcemap writes: use the object form, { server: "linked" }, to write them without, or { server: "none" } to stop writing them, or set upload_source_maps in your wrangler config to decide yourself',
      'The server source maps are <size>, over the <limit> Cloudflare takes (<source>); wrangler.json sets upload_source_maps to false so the deploy is not refused. Set build.sourcemap.server to "none" to stop writing them, or set upload_source_maps in your wrangler config to decide yourself',
    ],
    cause:
      "Wrangler uploads the source maps of the Worker beside it, and Cloudflare refuses a version whose maps are over 60 MiB encoded or 15 MiB gzipped. The server build wrote maps past that, so the cloudflare preset writes `upload_source_maps: false` into `.output/wrangler.json`; the Worker deploys and an uncaught exception names the bundle instead of the source. Maps written with `build.sourcemap.serverSources` set to `true` hold the full text of every source file, about three quarters of their size.",
    fix: 'Set `build.sourcemap.serverSources` to `false` (the default) to write the maps without the sources, set `build.sourcemap.server` to `"none"`, make the server bundle smaller, or set `upload_source_maps` in your own wrangler config, which the build keeps as written.',
  },
  HAMUR_W2124: {
    title: "Server source maps are asked for on a preset that deploys none",
    messages: [
      "<setting> is <value>, but the <preset> preset deploys no server source maps; none are written",
      'build.sourcemap.server is "linked", but the Edge Function of a routeRules function: { runtime: "edge" } rule deploys no server source maps; none are written',
    ],
    cause:
      "`build.sourcemap.server` (or `serverSources`, or a `build.sourcemap` string) asks for server source maps, and the preset's deployed output cannot hold them: its copy of the server leaves them out, or it deploys no server. The build writes none.",
    fix: 'Remove `build.sourcemap.server` for this preset, or set it to `"none"`. To publish the client maps alone, set `build.sourcemap` to `{ client: "linked" }`.',
  },
  HAMUR_E2125: {
    title: "A length or limit of a std schema is not a number it takes",
    messages: [
      "std.<builder> <option> must be a whole number of 0 or more (got <value>)",
      "std.<builder> <option> must be a finite number (got <value>)",
    ],
    cause:
      "The `min` or `max` of `std.string` or `std.array` is not a whole number of 0 or more, or the `min` or `max` of `std.number` or `std.integer` is not a finite number.",
    fix: "Give a whole number of 0 or more for a length or an item count, and a finite number for `std.number` and `std.integer`.",
  },
  HAMUR_E2126: {
    title: "The pattern of std.string cannot be used",
    messages: ["std.string pattern must be a RegExp", "std.string pattern must not use the g or y flag"],
    cause:
      "The `pattern` of `std.string` is not a `RegExp`, or it has the `g` or `y` flag: a stateful `RegExp` would answer differently on each call.",
    fix: "Give a `RegExp` without the `g` and `y` flags.",
  },
  HAMUR_E2127: {
    title: "std.literal or std.enum is given a value it does not take",
    messages: [
      "std.literal takes a string, number, boolean or null",
      "std.enum needs at least one value",
      "std.enum takes strings or numbers",
    ],
    cause:
      "`std.literal` takes a string, a finite number, a boolean or `null`; `std.enum` takes a non-empty list of strings or finite numbers.",
    fix: "Give `std.literal` one of those values and `std.enum` a list of strings or numbers with at least one value.",
  },
  HAMUR_E2128: {
    title: "std.object, std.array, std.optional or std.nullable is given something that is not a Standard Schema",
    messages: [
      "std.object takes an object of Standard Schemas",
      'std.object member "<key>" is not a Standard Schema',
      "std.array item is not a Standard Schema",
      "std.optional takes a Standard Schema",
      "std.nullable takes a Standard Schema",
    ],
    cause:
      "The shape of `std.object` is not an object, a member of it is not a Standard Schema, or the schema given to `std.array`, `std.optional` or `std.nullable` is not one.",
    fix: "Pass an object of schemas to `std.object`, and a schema built by `std` or by another Standard Schema library to the others.",
  },
  HAMUR_E2129: {
    title: "A std schema is asked for a JSON Schema target it does not write",
    messages: ['std: JSON Schema target "<target>" is not supported; use "draft-2020-12"'],
    cause:
      "`jsonSchema.input` or `jsonSchema.output` of a `std` schema was called with a target other than `draft-2020-12`.",
    fix: 'Call it with `{ target: "draft-2020-12" }`.',
  },
  HAMUR_W3001: {
    title: "A page's transition meta is not a value Hamur reads",
    messages: [
      "meta.<key> of <to> is not false or { name, … }; ignored",
      'meta.viewTransition of <to> is not true, false, "always" or { enabled, types? }; ignored',
    ],
    cause:
      'A page\'s `meta.pageTransition` or `meta.layoutTransition` is not `false` or `{ name, … }`, or `meta.viewTransition` is not `true`, `false`, `"always"` or `{ enabled, types? }`. It is ignored.',
    fix: "Write a value of one of those forms.",
  },
  HAMUR_W3002: {
    title: "A page or layout transition finds no element to animate",
    messages: ["<plan>Transition on <route> needs an element: the update added or removed none"],
    cause: "A page or layout transition ran and the update added or removed no element to animate.",
    fix: "Make the transition's element change, or turn the transition off.",
  },
  HAMUR_W3003: {
    title: "A link target's scheme is not in app.linkProtocols",
    messages: ['Link target "<scheme>:…" blocked by app.linkProtocols'],
    cause: "A `Link`, or `navigateTo`, got a target whose scheme is not in `app.linkProtocols`. The target is blocked.",
    fix: "Add the scheme to `app.linkProtocols`, or use another target.",
  },
  HAMUR_W3004: {
    title: "RouteAnnouncer is rendered more than once",
    messages: ["RouteAnnouncer is rendered more than once; only the first announces"],
    cause: "`RouteAnnouncer` is rendered more than once on a page. Only the first announces.",
    fix: "Render it once, in the app's root.",
  },
  HAMUR_W3005: {
    title: "A structured head entry lacks its root",
    messages: ["<name> without <root> in the same head entry is ignored"],
    cause:
      "A structured head entry has a part without its root, for example a `meta` name without the entry it belongs to. The part is ignored.",
    fix: "Add the root to the same head entry.",
  },
  HAMUR_W3006: {
    title: "useHeadSafe drops part of an entry",
    messages: ["useHeadSafe dropped <where>: <reason>"],
    cause:
      "`useHeadSafe` dropped part of an entry, because it holds only safe values. The message says which part and why.",
    fix: "Use `useHead` if the part is yours to trust.",
  },
  HAMUR_W3007: {
    title: "Async data is used inside and outside a never-hydrated component",
    messages: ['async data "<key>" is used inside a never-hydrated component and outside one; it stays in the payload'],
    cause:
      "A `useAsyncData` key is used in a component that never hydrates, and in one that does. The data stays in the payload.",
    fix: "Use another key in each.",
  },
  HAMUR_W3008: {
    title: "A payload type has no reviver",
    messages: ['payload type "<name>" has no reviver; the value stays plain data'],
    cause: "A payload value has a type name for which no reviver is registered. The value stays plain data.",
    fix: "Register a reviver for the type.",
  },
  HAMUR_W3009: {
    title: "A middleware name resolves through an alias",
    messages: ['middleware "<name>" resolves to <aliased>'],
    cause: "A middleware name resolves to another middleware through an alias.",
    fix: "Use the name of the middleware itself.",
    retired: true,
  },
  HAMUR_W3010: {
    title: "A Link receives a prop that was removed",
    messages: [
      "Link received href; write to",
      "Link received noPrefetch; write prefetch={false}",
      'Link received prefetch="hover"; write prefetch={false} or prefetchOn',
    ],
    cause:
      "A `Link` has `href`, `noPrefetch` or a string `prefetch`. Each has one name now (`to`, `prefetch={false}`, `prefetchOn`), so the prop is ignored.",
    fix: "Write `to` for `href`, `prefetch={false}` for `noPrefetch`, and `prefetch={false}` or `prefetchOn` for a `prefetch` string; `hamur migrate nuxt` rewrites a Nuxt app's `NuxtLink`.",
  },
  HAMUR_W3011: {
    title: "setPageLayout() runs during the server render",
    messages: [
      "setPageLayout() during the server render changes nothing: the layout has rendered; call it in route middleware",
    ],
    cause: "`setPageLayout()` ran during the server render, after the layout rendered. It changes nothing.",
    fix: "Call it in route middleware.",
  },
  HAMUR_W3012: {
    title: "disableScrollHandling() is called outside a navigation",
    messages: ["disableScrollHandling() was called outside a navigation"],
    cause: "`disableScrollHandling()` was called when no navigation was in progress.",
    fix: "Call it during a navigation.",
  },
  HAMUR_W3013: {
    title: "navigateTo() open is used on the server",
    messages: ["navigateTo() open is ignored on the server"],
    cause: "`navigateTo()` was called with `open` on the server. It is ignored there.",
    fix: "Call it in the browser, or leave out `open`.",
  },
  HAMUR_W3014: {
    title: "A link matches no page or server route",
    messages: ['Link to "<path>" matches no page or server route<file>'],
    cause: "A `Link` target matches no page and no server route.",
    fix: "Fix the path, or add the route.",
  },
  HAMUR_E3015: {
    title: "A navigation target's scheme is not in app.linkProtocols",
    messages: ['Link target "<scheme>:…" blocked by app.linkProtocols'],
    cause:
      "A `Link`, `navigateTo` or redirect got a target with a scheme that `app.linkProtocols` does not list. Hamur throws a `HamurError` with status 400, so the error carries the code and the dev overlay links to this page.",
    fix: "Add the scheme to `app.linkProtocols`, or use an allowed target.",
  },
  HAMUR_W3016: {
    title: "setPageLayout() runs after its route middleware ended",
    messages: [
      "setPageLayout() after its route middleware ended changes nothing: the navigation has chosen its layout; await the call in the middleware",
    ],
    cause:
      "`setPageLayout(name, ctx)` ran after the middleware run of `ctx` had ended, usually from a promise the middleware did not await. That navigation has already chosen its layout, so the call changes nothing.",
    fix: "Await the work that calls it inside the middleware, so the call happens while the middleware runs.",
  },
  HAMUR_W3017: {
    title: "createError() receives an option that was removed",
    messages: ["createError received statusCode; write status", "createError received statusMessage; write statusText"],
    cause:
      "`createError` has `statusCode` or `statusMessage`. They are the names of Nuxt's and h3's options; Hamur's are `status` and `statusText`, so the key is ignored and the error answers 500.",
    fix: "Write `status` for `statusCode` and `statusText` for `statusMessage`; `hamur migrate nuxt` rewrites them.",
  },
  HAMUR_E3018: {
    title: "fail() is given a status outside 400–499",
    messages: ["fail() status must be 400–499 (got <status>)"],
    cause: "`fail(status, data)` of an action got a status that is not an integer from 400 to 499.",
    fix: "Pass a client-error status, or throw `createError` for a server error.",
  },
  HAMUR_E3019: {
    title: "A function needs the app context on the server",
    messages: [
      'useCookie("<name>") needs the app context on the server',
      "setPageLayout() needs { app } on the server; in route middleware pass ctx",
      "addRouteMiddleware() needs { app } on the server; pass the plugin's app",
    ],
    cause:
      "`useCookie`, `setPageLayout` or `addRouteMiddleware` ran on the server where no app context is active, such as in a plugin setup or at module level.",
    fix: "Pass the app, `{ app }`, that the plugin or middleware receives, or call the function while a request renders.",
  },
  HAMUR_E3020: {
    title: "A readonly cookie is set",
    messages: ['useCookie("<name>") is readonly'],
    cause: "`set` was called on a `useCookie` ref made with `readonly: true`.",
    fix: "Remove `readonly`, or do not write the cookie.",
  },
  HAMUR_E3021: {
    title: "A signed cookie is set in the browser",
    messages: ["signed cookies are written on the server only"],
    cause: "A cookie with `signed: true` was set in the browser, which holds no signing secret.",
    fix: "Set the signed cookie in a handler or on the server render.",
  },
  HAMUR_E3022: {
    title: "A dev event has a name or data Hamur cannot send",
    messages: [
      'dev event "<event>" is reserved',
      'dev event "<event>" must be named "<module>:<event>"',
      'sendDevEvent("<event>"): data is not JSON (<problem>)',
    ],
    cause:
      "`onDevEvent` or `sendDevEvent` got a name that is reserved or not `<module>:<event>`, or `sendDevEvent` got data that `JSON.stringify` cannot write.",
    fix: "Name the event `<module>:<event>` with a prefix of your own, and send JSON data.",
  },
  HAMUR_E3023: {
    title: "createError() is given a statusText with a line break",
    messages: ["statusText must not contain CR or LF"],
    cause:
      "The `statusText` of `createError` holds a carriage return or a line feed, which cannot be written to a response line.",
    fix: "Write the text on one line, or put the detail in `message`.",
  },
  HAMUR_E3024: {
    title: "form.for() is given an empty key",
    messages: ["form.for() key must not be empty"],
    cause: "`form.for(key)` got an empty string, so it cannot name the fields of the instance.",
    fix: "Pass a key that is not empty.",
  },
  HAMUR_E3025: {
    title: "A GraphQL mutation or subscription is sent with GET",
    messages: ["$graphql: the <kind> <operation> cannot be sent with GET"],
    cause: '`$graphql` got `method: "GET"` for a document that is not a query.',
    fix: "Send the operation with `POST`, which is the default.",
  },
  HAMUR_E3026: {
    title: "A head attribute has an invalid name",
    messages: ['Invalid head attribute name "<name>"'],
    cause:
      "A head tag got an attribute whose name is not made of letters, digits and `-_:.`; in production the attribute is dropped.",
    fix: "Rename the attribute.",
  },
  HAMUR_E3027: {
    title: "head.apply() has no document",
    messages: ["head.apply() needs a document: pass createHead({ document })"],
    cause: "`head.apply()` ran on a head made without a `document`.",
    fix: "Pass `createHead({ document })`.",
  },
  HAMUR_E3028: {
    title: "A time option is not a number of milliseconds",
    messages: [
      "defineLazyHydrationComponent: time must be a number of milliseconds (got <value>)",
      "Island <name>: time must be a number of milliseconds (got <value>)",
    ],
    cause:
      "The `time` of a hydration trigger, or of the `on` option of an `Island`, is not a finite number of zero or more.",
    fix: "Pass a number of milliseconds.",
  },
  HAMUR_E3029: {
    title: "A useHydration key is used twice",
    messages: ['useHydration key "<key>" is already used'],
    cause: "Two `useHydration` calls of one app use the same key, so their values would overwrite each other.",
    fix: "Give each call its own key.",
  },
  HAMUR_E3030: {
    title: "An island's props or options cannot be serialized",
    messages: [
      'Island prop "<key>" of <name> cannot be serialized',
      "Island props of <name> cannot be serialized",
      "Island <name>: the options of on.<key> cannot be serialized",
    ],
    cause:
      "A prop of an `Island`, or the options of its `on` trigger, holds a value that the payload serializer cannot write, such as a function or a class instance.",
    fix: "Pass data the payload can hold, and keep functions inside the island's component.",
  },
  HAMUR_E3031: {
    title: "An island's on is not a directive Hamur has",
    messages: [
      'Island <name> has on="never", which ships no code; render the component without Island',
      "Island <name> has on=<value>, which no module adds",
      'Island <name> has on="<key>", which no module adds',
      "Island <name> has on=<value>; use load, idle, visible, interaction, only, { media } or { time }",
    ],
    cause:
      "The `on` of an `Island` is `never`, a name that no module added, or a value that is not one of the triggers.",
    fix: "Use `load`, `idle`, `visible`, `interaction`, `only`, `{ media }` or `{ time }`, or render the component without `Island`.",
  },
  HAMUR_E3032: {
    title: "An island's media is not a media query string",
    messages: ["Island <name>: media must be a media query string (got <value>)"],
    cause: "The `media` of the `on` option of an `Island` is not a string.",
    fix: "Pass a media query string, such as `(min-width: 800px)`.",
  },
  HAMUR_E3033: {
    title: "An island's persist options are not valid",
    messages: [
      "Island <name> has persistProps but no persist id",
      "Island <name>: persist must be a non-empty string (got <value>)",
    ],
    cause: "An `Island` has `persistProps` without `persist`, or a `persist` that is not a non-empty string.",
    fix: "Give `persist` a non-empty string id, and use `persistProps` only with it.",
  },
  HAMUR_E3034: {
    title: "An island is rendered on a fully hydrated page",
    messages: [
      'Island <name> on a fully hydrated page: use defineLazyHydrationComponent for a component that hydrates later, or set meta.hydrate: "islands"',
    ],
    cause:
      "An `Island` is rendered on a page whose `meta.hydrate` is not `islands`, so the whole page hydrates and there is no island to ship.",
    fix: 'Set `meta.hydrate: "islands"` on the page, or use `defineLazyHydrationComponent` for a component that hydrates later.',
  },
  HAMUR_E3035: {
    title: "An island component is outside app/islands/",
    messages: [
      "Island component of <file> is not in app/islands/; move it there",
      "Island <name> is not in app/islands/; move it there",
    ],
    cause: "The component of an `Island` is not a file of `app/islands/`, so the build has no entry for it.",
    fix: "Move the component into `app/islands/`.",
  },
  HAMUR_E3036: {
    title: 'An island with children has on="only"',
    messages: [
      'Island <name> has children and on="only"; children need the island\'s server HTML, so give it another directive',
    ],
    cause: 'An `Island` with children uses `on="only"`, which renders no server HTML for the children to stay in.',
    fix: "Use another trigger, or pass the content as props.",
  },
  HAMUR_E3037: {
    title: "Two islands of a page share a persist id",
    messages: ['Island persist id "<id>" is used twice'],
    cause:
      "Two `Island`s of one page have the same `persist` id, so the browser cannot tell which one keeps its state.",
    fix: "Give each island its own `persist` id.",
  },
  HAMUR_E3038: {
    title: "An island's library is not in experimental.islandLibraries",
    messages: ["Island <name> is a <library> island, but experimental.islandLibraries does not list <library>"],
    cause:
      "An `Island` is a component of a UI library other than the page's, and `experimental.islandLibraries` does not name that library.",
    fix: "Add the library to `experimental.islandLibraries`.",
  },
  HAMUR_E3039: {
    title: "A page's serialization export is not a mode",
    messages: ['serialization of route "<name>" must be "always", "never" or "auto", got <value>'],
    cause: "A page module exports `serialization` with a value other than `always`, `never` or `auto`.",
    fix: "Export one of the three modes, or remove the export.",
  },
  HAMUR_E3040: {
    title: "A navigation names a route that does not exist",
    messages: ['No route named "<name>"'],
    cause: "A `{ name }` location, from `navigateTo`, `Link` or a router call, names a route that no page has.",
    fix: "Use the name of a page, as `hamur typegen` lists the routes.",
  },
  HAMUR_E3041: {
    title: "A route middleware is not a function",
    messages: [
      "addRouteMiddleware() takes the middleware function",
      "Middleware <name> does not export a default function",
    ],
    cause:
      "`addRouteMiddleware` got a value that is not a function, or a file of `app/middleware/` has no default export that is one.",
    fix: "Pass the function, or export it as the file's default.",
  },
  HAMUR_E3042: {
    title: "The history state cannot be kept",
    messages: [
      "The history state is not serializable: <reason>",
      "The history state is <size> characters serialized; at most <limit> are kept",
    ],
    cause:
      "The state that a navigation writes to the history entry cannot be cloned, or is larger than the limit Hamur keeps.",
    fix: "Keep the state small and made of plain data, and store anything else outside the history.",
  },
  HAMUR_E3043: {
    title: "A viewTransition option is not a boolean or { types }",
    messages: [
      'navigate viewTransition must be a boolean or { types } of non-empty strings without whitespace, not "false" (got <value>)',
      'viewTransition types must be non-empty strings without whitespace, not "false" (got <value>)',
    ],
    cause:
      "The `viewTransition` of `navigate` or `Link` is not a boolean, or its `types` are not non-empty strings without whitespace.",
    fix: 'Pass `true`, `false`, or `{ types: ["name"] }`.',
  },
  HAMUR_E3044: {
    title: "usePoll() is given an interval it cannot run",
    messages: ["usePoll() needs at least <minimum> ms (got <value>)"],
    cause: "The interval of `usePoll` is not a number of at least 1000 milliseconds.",
    fix: "Pass 1000 or more.",
  },
  HAMUR_E3045: {
    title: "A param matcher does not return a boolean",
    messages: ["<file>: match must return a boolean (got <type>)"],
    cause: "The `match` function of a file in `app/params/` returned something other than `true` or `false`.",
    fix: "Return a boolean.",
  },
  HAMUR_E3046: {
    title: "A param names a matcher that is not registered",
    messages: ['Unknown param matcher "<name>" for the param "<param>": #hamur/params did not register it'],
    cause: "A route param uses `<name>` as a matcher, and no file `app/params/<name>.ts` registered it.",
    fix: "Add the matcher file, or fix the name in the page's path.",
  },
  HAMUR_E3047: {
    title: "A payload type name is already registered",
    messages: ['payload type "<name>" is already registered'],
    cause:
      "`definePayloadReducer` or `definePayloadReviver` got a name that the app, or Hamur's own types, already use.",
    fix: "Choose another name.",
  },
  HAMUR_E3048: {
    title: "A payload type is registered without a function",
    messages: ['payload type "<name>" needs a function'],
    cause:
      "`definePayloadReducer` or `definePayloadReviver` got something other than a function as its second argument.",
    fix: "Pass the function.",
  },
  HAMUR_E3049: {
    title: "An app plugin does not export a plugin",
    messages: ['The default export of app plugin "<name>" is not a plugin; wrap it in definePlugin()'],
    cause:
      "A file of `app/plugins/` has a default export that is neither a function nor an object made with `definePlugin`.",
    fix: "Wrap the plugin in `definePlugin`, or export a function.",
  },
  HAMUR_E3050: {
    title: "Two app plugins have one name",
    messages: ['Two app plugins are named "<name>": <first> and <second>'],
    cause: "Two plugins register under one name, so `dependsOn` and `provide` cannot tell them apart.",
    fix: "Rename one of them.",
  },
  HAMUR_E3051: {
    title: "An app plugin depends on a plugin that is not registered",
    messages: ['App plugin "<name>" depends on "<dependency>", which is not registered'],
    cause: "The `dependsOn` of a plugin names a plugin that no file of `app/plugins/` and no module adds.",
    fix: "Add the plugin, or remove the name from `dependsOn`.",
  },
  HAMUR_E3052: {
    title: "App plugins depend on each other",
    messages: ["App plugins depend on each other: <cycle>"],
    cause: "The `dependsOn` lists of several plugins form a loop, so none of them can run first.",
    fix: "Break the loop by removing a `dependsOn` entry.",
  },
  HAMUR_E3053: {
    title: "An app plugin provides a key the app context already has",
    messages: ['App plugin "<name>" provides "<key>", which the app context already has'],
    cause: "The `provide` of a plugin names a key that Hamur or another plugin already put on the app context.",
    fix: "Provide under another key.",
  },
  HAMUR_E3054: {
    title: "A function that runs in the browser only is called on the server",
    messages: ["reloadApp() runs in the browser only", "connectWebSocket runs in the browser only"],
    cause:
      "`reloadApp` or `connectWebSocket` ran during the server render or in a runtime without `location` or `WebSocket`.",
    fix: "Call it from an event handler or an effect that runs in the browser.",
  },
  HAMUR_E3055: {
    title: "A serverOnly or clientOnly function is called on the other side",
    messages: ["serverOnly() function called in the browser", "clientOnly() function called on the server"],
    cause: "A function wrapped in `serverOnly` ran in the browser, or one wrapped in `clientOnly` ran on the server.",
    fix: "Call it only on its own side, behind `import.meta.server` or an effect.",
  },
  HAMUR_E3056: {
    title: "A set-cookie response header is removed",
    messages: [
      'useResponseHeader("set-cookie").set(undefined) cannot remove cookies set earlier; use useCookie(name).set(undefined) to delete one',
    ],
    cause:
      '`useResponseHeader("set-cookie").set(undefined)` was called; a cookie set earlier cannot be taken back by clearing the header.',
    fix: "Delete a cookie with `useCookie(name).set(undefined)`.",
  },
  HAMUR_E3057: {
    title: "A route context is created twice",
    messages: ['Route context "<name>" is created twice'],
    cause: "Two files call `createRouteContext` with one name, so they would share one key.",
    fix: "Give each route context its own name.",
  },
  HAMUR_E3058: {
    title: "A route context has no value",
    messages: ['No value for route context "<name>"'],
    cause: "A route context was read before a middleware or page set it, and it has no default.",
    fix: "Set it earlier in the chain, or give it a default.",
  },
  HAMUR_E3059: {
    title: "navigate({ query }) is called with no page on screen",
    messages: ["navigate({ query }) needs a page on screen"],
    cause: "`navigate` got a `query` function before any page was rendered, so there is no search to update.",
    fix: "Call it after the first page rendered, or pass the full target.",
  },
  HAMUR_E3060: {
    title: "A page, layout, template or not-found module has no default export",
    messages: [
      "The page <name> has no default export; export its component as default",
      "The <kind> of <name> has no default export; export its component as default",
      "The route template of <name> has no default export; export its component as default",
      "The not-found component of <name> has no default export; export its component as default",
    ],
    cause:
      "A file of `app/pages/`, `app/layouts/`, `app/templates/` or the not-found component loaded without a default export.",
    fix: "Export the component as the file's default.",
  },
  HAMUR_E3061: {
    title: "A page's params or search export is not a Standard Schema",
    messages: [
      "The page <name> has meta.params, which is not an object of Standard Schemas",
      "The page <name> has meta.params.<param>, which is not a Standard Schema: ~standard.validate must be a function",
      "The page <name> exports search, which is not a Standard Schema: ~standard.validate must be a function",
    ],
    cause:
      "`meta.params` of a page is not an object of schemas, or one of its entries, or the `search` export, has no `~standard.validate` function.",
    fix: "Pass a schema from a library that implements Standard Schema, such as Valibot, Zod or ArkType.",
  },
  HAMUR_E3062: {
    title: "A page's search schema does not output an object",
    messages: ["The search schema of the page <name> must output an object"],
    cause: "The schema in the `search` export of a page returned a value that is not an object.",
    fix: "Make the schema output an object of the query's fields.",
  },
  HAMUR_E3063: {
    title: "A page's meta.validate is not a function or returns the wrong type",
    messages: [
      "meta.validate of <name> must be a function",
      "meta.validate of <name> must return a boolean or a HamurError (got <type>)",
    ],
    cause:
      "`meta.validate` of a page is not a function, or it returned something other than a boolean or a `HamurError`.",
    fix: "Make it a function that returns `true`, `false` or an error from `createError`.",
  },
  HAMUR_E3064: {
    title: "defineSearchCodec is given something that is not a codec",
    messages: ["defineSearchCodec needs { parse(search), stringify(value) }"],
    cause: "The object passed to `defineSearchCodec` lacks a `parse` or a `stringify` function.",
    fix: "Pass `{ parse, stringify }`.",
  },
  HAMUR_E3065: {
    title: "A server component is given children",
    messages: ["<name>.server takes no children; pass data as props"],
    cause: "A `.server` component was rendered with children or a default slot, which cannot reach the server.",
    fix: "Pass the data as props.",
  },
  HAMUR_E3066: {
    title: "A function that takes a handler or a key is given neither",
    messages: ['<name>() needs a key when its first argument is not a handler: <name>("name", fn)'],
    cause:
      "`useAsyncData` or `useLazyAsyncData` got a getter or function as its first argument without a key before it.",
    fix: 'Pass a key first, as `useAsyncData("name", fn)`, or pass a handler.',
  },
  HAMUR_E3067: {
    title: "A Form action is not a POST handler",
    messages: [
      "Form action takes a POST handler; <handler> is GET",
      "Form posts through a handler: Form action={fn}; use a plain <form> for another URL",
    ],
    cause: "`Form` got the handler of a GET function as `action`, or got a `method` other than GET without a handler.",
    fix: "Pass a handler with a POST method, or use a plain `<form>` for another URL.",
  },
  HAMUR_E3068: {
    title: "A sendContext is larger than the limit",
    messages: ["sendContext of <handler> is larger than <limit> bytes"],
    cause: "The `sendContext` of a server function call is more than the header Hamur sends can hold.",
    fix: "Send less, or pass the data as the call's input.",
  },
  HAMUR_E3069: {
    title: "A server island is rendered that the page does not list",
    messages: ["Unknown server island <name>"],
    cause: "A server island was asked for by a name that is not one of the server islands the page was built with.",
    fix: "Use the name of a server island the page lists.",
  },
  HAMUR_E3070: {
    title: "useState() is called without a key",
    messages: ['useState() needs a key: useState("name", init) or useState(defineState("name", init))'],
    cause: "`useState` got no string key and no key made with `defineState`.",
    fix: "Pass a key.",
  },
  HAMUR_E3071: {
    title: "Time is given a date it cannot read",
    messages: ["Time: datetime <value> is not a valid date"],
    cause: "The `datetime` of `Time` is not a date, a number of milliseconds or a string that `Date` parses.",
    fix: "Pass a `Date`, a number or an ISO 8601 string.",
  },
  HAMUR_E3072: {
    title: "Time is given a relativeInterval it cannot use",
    messages: ["Time: relativeInterval <value> must be a positive number of milliseconds"],
    cause: "The `relativeInterval` of `Time` is not a finite number above zero.",
    fix: "Pass a number of milliseconds above zero.",
  },
  HAMUR_E3073: {
    title: "transitionName() is given something that is not a CSS identifier",
    messages: ["transitionName(<name>) is not a CSS identifier"],
    cause: "The name has a character a CSS `<custom-ident>` cannot hold, or is a reserved keyword such as `none`.",
    fix: "Use letters, digits, `-` and `_`, starting with a letter or `_`.",
  },
  HAMUR_E3074: {
    title: "A WebMCP tool's inputSchema has no JSON Schema",
    messages: ["<label>: inputSchema has no ~standard.jsonSchema"],
    cause:
      "The `inputSchema` of `defineTool` is a Standard Schema without `~standard.jsonSchema`, so Hamur cannot tell the browser the tool's input.",
    fix: "Use a schema library that implements Standard JSON Schema, or write the JSON Schema by hand.",
  },
  HAMUR_E3075: {
    title: 'An island the server bundle holds only for on="only" is rendered otherwise',
    messages: [
      'Island <name> has no code in the server bundle, because every use of it the build read has on="only"; it was rendered with on="<trigger>". Render it with on="only", or import it in the file that renders it with another directive',
      'Island <name> has no code in the server bundle, because every use of it the build read has on="only"; it was rendered as a component. Render it with on="only", or import it in the file that renders it with another directive',
    ],
    cause:
      'Every use of the island in the files that import it has the literal `on="only"`, so the server bundle holds its key and library, not its code. A value that reached `Island` another way, such as a wrapper that renders the component it is given, asked the server to render it.',
    fix: 'Render the island with `on="only"`, or import it in the file that renders it with another directive, so the build keeps its code.',
  },
  HAMUR_E4001: {
    title: "A React hook or component of Hamur is used outside a Hamur app",
    messages: [
      "<name>() must be called inside a Hamur app",
      "Island must be rendered inside a Hamur app",
      "ServerIsland must be rendered inside a Hamur app",
      'Link to the route "<name>" must be rendered inside a Hamur app',
    ],
    cause:
      "A hook (`useRoute`, `useData`, `useHead`, \u2026) of `@hamur/adapter-react`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a React tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there.",
    fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4002: {
    title: "A React Link to a named route is rendered in an island",
    messages: ['Link to the route "<name>" cannot render in an island; give it a path'],
    cause:
      "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
  HAMUR_E4101: {
    title: "A Vue <style> block has a lang the adapter does not support",
    messages: ['<style lang="<lang>"> is not supported (<SUPPORTED_LANGS>)'],
    cause: "A `<style>` block of a Vue component has a `lang` that the adapter does not compile.",
    fix: "Use one of `css`, `postcss`, `scss`, `sass`, `less`, `styl` or `stylus`.",
  },
  HAMUR_E4102: {
    title: "A Vue <style> block needs the @hamur/css module",
    messages: [
      '<style lang="<lang>"> needs the @hamur/css module: install @hamur/css and <PREPROCESSED> and add "@hamur/css" to modules',
    ],
    cause: 'A Vue `<style lang="…">` needs a preprocessor, and `@hamur/css` is not in `modules`.',
    fix: 'Install `@hamur/css` and the preprocessor the message names, and add `"@hamur/css"` to `modules`.',
  },
  HAMUR_E4103: {
    title: "A Vue <style src> file is not found",
    messages: ['<style src="<style>"> was not found (looked for <file>)'],
    cause:
      'A `<style src="…">` of a Vue component names a file that does not exist. The message names the path it looked for.',
    fix: "Fix the path, or create the file.",
  },
  HAMUR_E4104: {
    title: "A Vue hook or component of Hamur is used outside a Hamur app",
    messages: [
      "<name>() must be called inside a Hamur app",
      "Island must be rendered inside a Hamur app",
      "ServerIsland must be rendered inside a Hamur app",
      'Link to the route "<name>" must be rendered inside a Hamur app',
    ],
    cause:
      "A composable (`useRoute`, `useData`, `useHead`, \u2026) of `@hamur/adapter-vue`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Vue tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there.",
    fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4105: {
    title: "A Vue Link to a named route is rendered in an island",
    messages: ['Link to the route "<name>" cannot render in an island; give it a path'],
    cause:
      "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
  HAMUR_E4201: {
    title: "A Svelte <style> block needs the @hamur/css module",
    messages: [
      '<style lang="<lang>"> needs the @hamur/css module: install @hamur/css and <PREPROCESSED> and add "@hamur/css" to modules',
    ],
    cause: 'A Svelte `<style lang="…">` needs a preprocessor, and `@hamur/css` is not in `modules`.',
    fix: 'Install `@hamur/css` and the preprocessor the message names, and add `"@hamur/css"` to `modules`.',
  },
  HAMUR_E4202: {
    title: "A Svelte hook or component of Hamur is used outside a Hamur app",
    messages: [
      "<name>() must be called inside a Hamur app",
      "Outlet must be rendered inside a Hamur app",
      "Island must be rendered inside a Hamur app",
      "ServerIsland must be rendered inside a Hamur app",
      'Link to the route "<name>" must be rendered inside a Hamur app',
    ],
    cause:
      "A function (`useRoute`, `useData`, `useId`, \u2026) or the `Outlet` of `@hamur/adapter-svelte`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Svelte tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there.",
    fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4203: {
    title: "A Svelte Link to a named route is rendered in an island",
    messages: ['Link to the route "<name>" cannot render in an island; give it a path'],
    cause:
      "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
  HAMUR_E4301: {
    title: "The installed Solid is not Solid 2",
    messages: [
      "@hamur/adapter-solid supports Solid 2 only: solid-js <version> is installed in <rootDir>. Install it with: bun add solid-js@latest @solidjs/web@latest @solidjs/babel-plugin@latest",
    ],
    cause: "The app has a `solid-js` of another major than 2, and the adapter compiles only Solid 2.",
    fix: "Run the `bun add` command of the message.",
  },
  HAMUR_E4302: {
    title: "A Solid hook or component of Hamur is used outside a Hamur app",
    messages: [
      "<name>() must be called inside a Hamur app",
      "Outlet must be rendered inside a Hamur app",
      "Island must be rendered inside a Hamur app",
      "ServerIsland must be rendered inside a Hamur app",
      'Link to the route "<name>" must be rendered inside a Hamur app',
    ],
    cause:
      "A hook (`useRoute`, `useData`, `useHead`, \u2026) or the `Outlet` of `@hamur/adapter-solid`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Solid tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there.",
    fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4303: {
    title: "A Solid Link to a named route is rendered in an island",
    messages: ['Link to the route "<name>" cannot render in an island; give it a path'],
    cause:
      "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
  HAMUR_E4304: {
    title: "A Solid Portal's children wait for data on the server",
    messages: [
      "A Portal's children render synchronously on the server: put what they wait for in a Loading boundary inside the Portal's own component",
    ],
    cause:
      "On the server a `Portal` writes its children at once, and something inside them waits for data, so the markup it would write is not complete.",
    fix: "Wrap what they wait for in a `Loading` boundary inside the component the `Portal` renders.",
  },
  HAMUR_E4401: {
    title: "A Preact hook or component of Hamur is used outside a Hamur app",
    messages: [
      "<name>() must be called inside a Hamur app",
      "Island must be rendered inside a Hamur app",
      "ServerIsland must be rendered inside a Hamur app",
      'Link to the route "<name>" must be rendered inside a Hamur app',
    ],
    cause:
      "A hook (`useRoute`, `useData`, `useHead`, \u2026) of `@hamur/adapter-preact`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Preact tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there.",
    fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4402: {
    title: "A Preact Link to a named route is rendered in an island",
    messages: ['Link to the route "<name>" cannot render in an island; give it a path'],
    cause:
      "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
  HAMUR_E4501: {
    title: "An html function of Hamur is called outside a Hamur app",
    messages: [
      "<name>() must be called inside a Hamur app",
      "<name>.server must be rendered inside a Hamur app",
      'Link to the route "<name>" must be rendered inside a Hamur app',
    ],
    cause:
      "A function of `@hamur/adapter-html` (`useRoute`, `useData`, `useState`, \u2026), a `.server` component or a `Link` to a named route runs outside the render of the app's pages, such as at a module's top level, in an event handler or in a component rendered alone, so the app's context is not there.",
    fix: "Call it while a page, layout or component of the app renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4502: {
    title: "An html component does not return a string",
    messages: [
      '"<name>" must return a string',
      "renderComponent of the html adapter: the component must return a string",
    ],
    cause:
      "A page, layout or component of an html app returned something other than a string, and the html adapter writes only strings.",
    fix: "Return the component's markup as a string.",
  },
  HAMUR_E4503: {
    title: "The html adapter is asked to render a value that is not a component",
    messages: [
      "renderComponent of the html adapter takes a function returning a string, or an object with a render function",
    ],
    cause:
      "A component rendered alone, such as a mail template or a component of `renderComponent` in a test, is neither a function nor an object with a `render` function.",
    fix: "Default-export a function that returns the markup as a string, or an object whose `render` is one.",
  },
  HAMUR_E4601: {
    title: "An Angular other than major 22 is installed",
    messages: [
      "@hamur/adapter-angular supports Angular 22: @angular/core <version> is installed in <rootDir>. Install it with: bun add <packages>",
    ],
    cause: "The app has an `@angular/core` of another major than 22, and the adapter compiles only Angular 22.",
    fix: "Install the packages the message lists with `bun add`.",
  },
  HAMUR_E4602: {
    title: "The @angular packages are at different versions",
    messages: [
      "@hamur/adapter-angular needs every @angular package at one version; found @angular/core <version> and <name> <version> in <rootDir>",
    ],
    cause: "One of the `@angular/*` packages the adapter lists is installed at another version than `@angular/core`.",
    fix: "Install every `@angular/*` package at the version of `@angular/core`.",
  },
  HAMUR_E4603: {
    title: "The installed typescript is outside the Angular compiler's range",
    messages: [
      '@hamur/adapter-angular needs typescript 6.0 for the Angular compiler (its range is "<range>"); typescript <version> is installed in <rootDir>. Install it with: bun add -d typescript@~6.0.3',
    ],
    cause:
      "The `typescript` the Angular compiler resolves does not satisfy the range that `@angular/compiler-cli` declares as its peer.",
    fix: "Run `bun add -d typescript@~6.0.3`.",
  },
  HAMUR_E4604: {
    title: "An Angular styleUrl needs the @hamur/css module",
    messages: [
      '<file>: styleUrl "<styleUrl>" needs the @hamur/css module: install @hamur/css and <preprocessor> and add "@hamur/css" to modules',
    ],
    cause:
      "A component's `styleUrl` is a Sass, Less or Stylus file, which needs a preprocessor, and `@hamur/css` is not in `modules`.",
    fix: 'Install `@hamur/css` and the preprocessor the message names, and add `"@hamur/css"` to `modules`.',
  },
  HAMUR_E4605: {
    title: "The Angular compiler reports problems in the app's components",
    messages: ["<file>(<line>,<column>): error <code>: <text>"],
    cause:
      "The Angular compiler found an error in a component, a template or a program file, and the message lists each problem with its file and line.",
    fix: "Fix each problem the message lists.",
  },
  HAMUR_E4606: {
    title: "A tsconfig file cannot be read",
    messages: ["<file>: <text>"],
    cause: "A `tsconfig.json` the Angular compiler reads has a syntax error or an unreadable `extends`.",
    fix: "Fix the file the message names.",
  },
  HAMUR_E4607: {
    title: "A client or server component has no file",
    messages: ["<name>.<kind>: there is no app/components/**/<name>.<kind>.ts file"],
    cause:
      "A `.client` or `.server` component is used, and `app/components/` has no file of that name with that suffix.",
    fix: "Create `app/components/<name>.<kind>.ts`, or fix the name.",
  },
  HAMUR_E4608: {
    title: "A client or server component does not export a @Component class",
    messages: ["<file>: a .<kind> component must default-export a class with @Component"],
    cause: "The file of a `.client` or `.server` component has no default export that is a class with `@Component`.",
    fix: "Default-export the component class from the file.",
  },
  HAMUR_E4609: {
    title: "A component with a :not() selector cannot be a client or server wrapper",
    messages: ["a selector with :not() cannot be a wrapper: <selectors>"],
    cause:
      "A `.client` or `.server` component's selector uses `:not()`, which the wrapper component the adapter generates cannot copy.",
    fix: "Write the selector as an element name, attributes and classes.",
  },
  HAMUR_E4610: {
    title: "An Angular inject function or component of Hamur is used outside a Hamur app",
    messages: [
      "<name>() must be called inside a Hamur app",
      "Island must be rendered inside a Hamur app",
      "ServerIsland must be rendered inside a Hamur app",
      'Link to the route "<name>" must be rendered inside a Hamur app',
    ],
    cause:
      "An inject function of `@hamur/adapter-angular` (`injectRoute`, `injectData`, \u2026), an `Island`, a `ServerIsland` or a `Link` to a named route runs in an injector or a component tree that Hamur did not create, so the app's providers are not there.",
    fix: "Call it in a page, layout or component that Hamur renders, in its constructor or a field initializer; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4611: {
    title: "A Angular Link to a named route is rendered in an island",
    messages: ['Link to the route "<name>" cannot render in an island; give it a path'],
    cause:
      "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
  HAMUR_E4612: {
    title: "An Angular package in the workspace is not compiled ahead of time",
    messages: [
      "<package>: <file> has Angular decorators but is not compiled ahead of time; list @angular/core in the dependencies or peerDependencies of <package.json>",
    ],
    cause:
      "A source package of the workspace has a component, directive, pipe, module or service, but its `package.json` names `@angular/core` only in `devDependencies` or not at all, so the adapter does not compile its files and the browser would run them without Angular's compiler.",
    fix: "Add `@angular/core` to the `peerDependencies` of that package.",
  },
  HAMUR_E4701: {
    title: "The installed Qwik is outside the supported range",
    messages: [
      "@hamur/adapter-qwik supports @qwik.dev/core <range>: <version> is installed in <rootDir>. Install it with: bun add @qwik.dev/core@<range>",
    ],
    cause: "The `@qwik.dev/core` in the app is of a version the adapter does not support.",
    fix: "Run the `bun add` command of the message.",
  },
  HAMUR_E4702: {
    title: "The app lists @builder.io/qwik, which is Qwik 1",
    messages: [
      "@hamur/adapter-qwik supports Qwik 2 (@qwik.dev/core); @builder.io/qwik is Qwik 1. Move the components with bunx @qwik.dev/core@<range> migrate-v2 and remove @builder.io/qwik",
    ],
    cause: "The app's `dependencies` or `devDependencies` hold `@builder.io/qwik`, the package of Qwik 1.",
    fix: "Run `bunx @qwik.dev/core@<range> migrate-v2` as the message says, then remove `@builder.io/qwik`.",
  },
  HAMUR_E4703: {
    title: "The Qwik optimizer reports errors in a file",
    messages: ["<file>:<line>:<column>: <message>"],
    cause: "The Qwik optimizer found an error in a component file, as a value a `$` function cannot capture.",
    fix: "Fix each error the message lists.",
  },
  HAMUR_E4704: {
    title: "A Qwik client file uses server$",
    messages: ["<file>: server$ is Qwik Router's; call a handler through #server instead"],
    cause:
      "A file that goes to the browser calls `server$`, which belongs to Qwik Router and which Hamur does not provide.",
    fix: "Move the work into a handler under `server/` and call it through `#server`.",
  },
  HAMUR_E4705: {
    title: "The default export of a Qwik page, layout or error page is not a component$",
    messages: ["<file>: the default export of a Qwik <kind> must be a component$ (found: <found>)"],
    cause:
      "A page, layout or error page of a Qwik app default-exports something other than the result of `component$`.",
    fix: "Wrap the default export in `component$`.",
  },
  HAMUR_E4706: {
    title: "A Qwik app builds with a single or inline client bundle",
    messages: [
      '@hamur/adapter-qwik: build.clientBundle <value> cannot build a Qwik app: each segment is a chunk of its own, loaded on its first event. Set build.clientBundle to "split"',
    ],
    cause: '`build.clientBundle` is `"single"` or `"inline"`, which join the chunks that Qwik loads one by one.',
    fix: 'Set `build.clientBundle` to `"split"`.',
  },
  HAMUR_E4707: {
    title: "A Qwik hook of Hamur is used outside a Hamur app",
    messages: ["<name>() must be called inside a Hamur app"],
    cause:
      "A hook of `@hamur/adapter-qwik` (`useRoute`, `useData`, `useHead`, \u2026) runs in a `component$` that Hamur did not render, so the app's context is not there.",
    fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4708: {
    title: "A Qwik Link to a named route is rendered where the app has no route table",
    messages: ['@hamur/adapter-qwik: the route "<name>" cannot be linked to where the app has no route table'],
    cause:
      "A `Link` with `{ name, params }` renders in an island or in a component rendered alone, which has no route table to turn the name into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
  HAMUR_E4709: {
    title: "A Qwik useHead() receives a titleTemplate that is a function",
    messages: [
      "@hamur/adapter-qwik: useHead({ titleTemplate }) got a function, which the page cannot carry to the browser; use a string with %s",
    ],
    cause:
      "Qwik resumes the page in the browser from what the server wrote into it, and a function cannot be written there, so the browser would have no `titleTemplate`.",
    fix: 'Write `titleTemplate` as a string with `%s` where the page\'s title goes, such as `"%s \u00b7 Site"`.',
  },
  HAMUR_E4710: {
    title: "@hamur/adapter-qwik/manifest is imported outside a Hamur build",
    messages: [
      "@hamur/adapter-qwik/manifest is written by the adapter's build plugin; import it only from code that Hamur builds",
    ],
    cause:
      "The module stands in for the client build's map of Qwik symbols to chunks, which the adapter's build plugin writes; code that runs without that build, such as a script run with `bun`, gets the stand-in.",
    fix: "Import it only from code that `hamur build` or `hamur dev` builds.",
  },
  HAMUR_E4711: {
    title: "Qwik's Catch or Pending is used in a render that sends no script",
    messages: [
      "Qwik's Catch or Pending on the script-free page <path> needs its inline script, which the page does not send; use ErrorBoundary or Await of @hamur/adapter-qwik",
      "Qwik's Catch or Pending in a component rendered alone needs its inline script, which such output does not send; use ErrorBoundary or Await of @hamur/adapter-qwik",
    ],
    cause:
      "A page with `meta.scripts: false`, or a component rendered alone such as a mail template, sends no `<script>`, and Qwik's own `Catch` and `Pending` show what they caught or waited for only through an inline script.",
    fix: "Use `ErrorBoundary` or `Await` of `@hamur/adapter-qwik`, which render in place.",
  },
  HAMUR_E4712: {
    title: "A Qwik page's data holds a value Qwik cannot serialize",
    messages: [
      "@hamur/adapter-qwik: the data of <pathname> holds <kind> at <path>, which Qwik cannot serialize into the page; return plain objects, arrays, primitives, Date, URL, Map or Set from the loader",
    ],
    cause:
      "Qwik writes the page's data into the HTML to resume it in the browser, and the loader returned a class instance, a function or a symbol, which Qwik cannot write.",
    fix: "Return plain objects, arrays, primitives, `Date`, `URL`, `Map` or `Set` from the loader.",
  },
  HAMUR_E5001: {
    title: "alpine.entrypoint is not a string",
    messages: ["alpine.entrypoint must be a string (got <show>)"],
    cause: "`alpine.entrypoint` is set to something that is not a string.",
    fix: "Set it to the path of a file, or remove it.",
  },
  HAMUR_E5002: {
    title: "alpine.entrypoint names a file that does not exist",
    messages: ["alpine.entrypoint <show> does not exist"],
    cause:
      "`@hamur/alpine` imports the file of `alpine.entrypoint` in the client when the app mounts, and no file is at that path.",
    fix: "Fix the path, or create the file.",
  },
  HAMUR_E5101: {
    title: "An auth option has an invalid value",
    cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5102: {
    title: "auth.session.storage names a storage that is not mounted",
    messages: ['auth.session.storage "<name>" has no mount on the <preset> preset; set storage.<name>'],
    cause: "`auth.session.storage` names a storage mount that does not exist on the preset.",
    fix: "Mount the storage the message names under `storage`. On Cloudflare, add a `kv_namespaces` entry with binding `SESSION`, or set `storage.session`.",
  },
  HAMUR_E5103: {
    title: "A single-use token store cannot run in this build",
    messages: [
      '@hamur/auth: single-use <challenges or tokens> need an atomic increment; the "session" mount uses <driver> on the <preset> preset',
    ],
    cause:
      "A feature of `@hamur/auth` counts single use (passkey challenges, tokens), and the `session` storage mount cannot count atomically on this preset. The mount is missing, encrypted, or its driver is not atomic.",
    fix: "Mount `storage.session` with a driver that counts atomically, without `encrypt`, as the message says.",
  },
  HAMUR_W5104: {
    title: "auth.session.password is a literal in the config",
    messages: [
      'auth.session.password is a literal in the config file, which ends up in the repository; use env("NAME")',
    ],
    cause: "`auth.session.password` is a string in the config file, which ends up in the repository.",
    fix: 'Declare the variable in `app/env.ts`, write `env("NAME")` and set the secret in the environment.',
  },
  HAMUR_W5105: {
    title: ".env holds HAMUR_KEY and is not ignored by git",
    messages: [".env holds HAMUR_KEY and is not ignored by git; add .env to .gitignore"],
    cause: "`.env` holds `HAMUR_KEY` and git does not ignore the file.",
    fix: "Add `.env` to `.gitignore`.",
  },
  HAMUR_W5106: {
    title: "The single-use token store keeps tokens in one process",
    messages: [
      '@hamur/auth: single-use tokens and challenges count on the "session" mount (<driver>) in this process only; run one process, or <fix>',
    ],
    cause:
      "Single-use tokens and challenges count on the `session` mount in one process only (the driver is `memory` or `fs`). With several processes, a token could be used twice.",
    fix: "Run one process, or mount `storage.session` with a driver that counts atomically.",
  },
  HAMUR_E5107: {
    title: "sendAuthLink is used without @hamur/mail",
    messages: ["@hamur/auth: sendAuthLink needs @hamur/mail in modules"],
    cause:
      "A server file imports `sendAuthLink` from `@hamur/auth/server`, which sends through `@hamur/mail`, and `@hamur/mail` is not in `modules`.",
    fix: "Install `@hamur/mail`, add it to `modules` and set `mail`, or mail a `createAuthToken` link with your own mailer.",
  },
  HAMUR_E5108: {
    title: "auth.accessTokens is set without @hamur/db",
    messages: ["@hamur/auth: auth.accessTokens needs @hamur/db in modules"],
    cause: "Access tokens are rows of the app's table `access_tokens`, and `@hamur/db` is not in `modules`.",
    fix: "Install `@hamur/db` and add it to `modules`, or remove `auth.accessTokens`.",
  },
  HAMUR_E5109: {
    title: "The access_tokens table is missing or lacks a column",
    messages: [
      '@hamur/auth: table "access_tokens" has no column "<column>"',
      '@hamur/auth: no migration of "default" creates table "access_tokens"',
    ],
    cause:
      "`auth.accessTokens` is set, and the migrations of the `default` connection do not give the app the table that access tokens are stored in.",
    fix: "Add a migration that creates `access_tokens` with the columns the `@hamur/auth` reference lists.",
  },
  HAMUR_E5110: {
    title: "A function of @hamur/auth got an invalid argument",
    cause:
      "A function or handler of `@hamur/auth` (`createAccessToken`, `createTotp`, `verifyTotp`, `createAuthToken`, `sendAuthLink`, `oauthHandler`, `webAuthnRegister` and the others) got a value it does not accept. The message names the function, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5111: {
    title: "A function of @hamur/auth needs an option that is not set",
    cause:
      "A handler of `@hamur/auth` needs another option or callback, such as `onSuccess`, `getCredential`, `validateUser`, `pkce` or `clientSecret`, and the app did not give it. The message names the option.",
    fix: "Give the option the message names.",
  },
  HAMUR_E5112: {
    title: "A callback of a @hamur/auth handler returned the wrong shape",
    cause:
      "A callback the app gave to a WebAuthn handler (`excludeCredentials`, `allowCredentials`, `getUserHandle`) returned a value of another shape than the handler reads.",
    fix: "Return what the message asks for from the callback.",
  },
  HAMUR_E5113: {
    title: "oauthHandler with form_post runs under hamur dev without https",
    messages: [
      '@hamur/auth: oauthHandler with responseMode "form_post" needs https under hamur dev: its flow cookie is SameSite=None, which a browser drops without Secure; set devServer.https',
    ],
    cause:
      "The `form_post` response mode sets its flow cookie with `SameSite=None`, which a browser drops without `Secure`, and `hamur dev` serves plain http.",
    fix: "Set `devServer.https`, or use the `query` response mode.",
  },
  HAMUR_E5114: {
    title: "oauthHandler with form_post has no origin check that allows the provider",
    cause:
      "With the `form_post` response mode the provider posts to the callback route from its own origin, and the route's `originCheck.allow` does not list it, so the post is refused.",
    fix: "Add the provider's origin to `originCheck.allow` of the callback route in `routeRules`.",
  },
  HAMUR_E5115: {
    title: "requireAccessToken is used without auth.accessTokens.user",
    messages: ["@hamur/auth: access tokens need auth.accessTokens.user in hamur.config.ts"],
    cause: "Access tokens belong to a user, and `auth.accessTokens.user` is not set in the config.",
    fix: "Set `auth.accessTokens.user` to the file that reads the user, or remove the access tokens.",
  },
  HAMUR_E5116: {
    title: "The session user has no id an access token can use",
    messages: ["@hamur/auth: access tokens need the session user's id, a non-empty string or a number"],
    cause:
      "`createAccessToken` stores the token for the session user's `id`, and the user the app put in the session has none that is a non-empty string or a number.",
    fix: "Put a non-empty string or a number in `id` of the session user.",
  },
  HAMUR_E5117: {
    title: "requireAccessToken is used on a cached or prerendered route",
    messages: [
      "@hamur/auth: requireAccessToken cannot be used with cache or prerender: a stored answer is not checked",
    ],
    cause:
      "A cached or prerendered answer is stored once and sent without checking the token of the request that asks for it.",
    fix: "Remove the cache or prerender rule of the route, or do not require an access token there.",
  },
  HAMUR_E5118: {
    title: "The user session is written in a request with an access token",
    messages: ["@hamur/auth: a request with an access token has no user session to write"],
    cause: "A request with an access token has no user session, so there is nothing to write.",
    fix: "Write the session in a request that has one, or leave the access-token request without a write.",
  },
  HAMUR_E5119: {
    title: "The user session is written in a WebSocket hook",
    messages: ["@hamur/auth: the user session is read-only in WebSocket hooks; write it in an HTTP request"],
    cause: "A browser cannot set a cookie from a WebSocket hook, so the session is read-only there.",
    fix: "Write the session in an HTTP request.",
  },
  HAMUR_E5120: {
    title: "WebAuthn has no rpID in production",
    messages: ["@hamur/auth: webauthn needs auth.webauthn.rpID or server.allowedHosts in production"],
    cause:
      "A passkey is bound to a relying party id, and in production neither `auth.webauthn.rpID` nor `server.allowedHosts` gives one.",
    fix: "Set `auth.webauthn.rpID`, or list the host in `server.allowedHosts`.",
  },
  HAMUR_E5121: {
    title: "HAMUR_KEY is not set",
    messages: ["@hamur/auth needs HAMUR_KEY (run hamur create-key --env, or set it in the deployment)"],
    cause: "`@hamur/auth` seals its cookies and tokens with `HAMUR_KEY`, and the run has none.",
    fix: "Run `hamur create-key --env` for development, or set `HAMUR_KEY` in the deployment.",
  },
  HAMUR_E5201: {
    title: "A blob option has an invalid value",
    cause: "A `blob` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5202: {
    title: "blob.binding is already a binding of the wrangler config",
    messages: [
      'blob.binding "<binding>" is already the <taken> binding of the app\'s wrangler config; set blob.binding to another name',
    ],
    cause: "`blob.binding` is the name of a binding the app's wrangler config already has.",
    fix: "Set `blob.binding` to another name.",
  },
  HAMUR_E5203: {
    title: "The preset has a file system that does not keep files, and blob.driver is not set",
    messages: ['@hamur/blob needs blob.driver on the <preset> preset: its file system does not keep files; use "s3"'],
    cause: "The preset's file system does not keep files (Vercel, Netlify and the like) and `blob.driver` is not set.",
    fix: 'Set `blob.driver` to `"s3"`.',
  },
  HAMUR_E5204: {
    title: "The cloudflare-r2 blob driver is used under hamur dev",
    messages: [
      '@hamur/blob: the "cloudflare-r2" driver cannot run under hamur dev (it runs on: cloudflare); set blob.dev',
    ],
    cause: '`blob.driver` is `"cloudflare-r2"` and the app runs under `hamur dev`, where it cannot run.',
    fix: "Set `blob.dev` to a driver that runs in dev.",
  },
  HAMUR_E5205: {
    title: "A blob driver cannot run on the preset",
    messages: ['@hamur/blob: the "<main>" driver cannot run on the "<preset>" preset (it runs on: <presets>)'],
    cause: "The blob driver cannot run on the preset. The message lists the presets it runs on.",
    fix: "Use another driver, or a preset the message lists.",
  },
  HAMUR_E5206: {
    title: "The wrangler config does not declare the R2 binding of the blob driver",
    messages: [
      'blob uses the cloudflare-r2 binding "<main>", which the app\'s wrangler config does not declare; add an r2_buckets entry with binding "<main>"',
    ],
    cause: "The blob driver is `cloudflare-r2` and the wrangler config has no `r2_buckets` entry for its binding.",
    fix: "Add an `r2_buckets` entry with that `binding`.",
  },
  HAMUR_E5207: {
    title: "A blob function got an invalid argument",
    cause:
      "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5208: {
    title: "The s3 blob driver has no setting",
    cause:
      "The `s3` driver needs a bucket, an endpoint and keys, and one of them is in neither `blob` nor the environment.",
    fix: "Set the option the message names under `blob`, or its `S3_` or `AWS_` variable.",
  },
  HAMUR_E5209: {
    title: "The R2 binding of the blob driver is not in env",
    cause: "The `cloudflare-r2` driver found no value for its binding in the Worker's `env`.",
    fix: "Declare the binding in `r2_buckets` of the wrangler config, and set `blob.binding` to its name.",
  },
  HAMUR_E5210: {
    title: "handleMultipartUpload needs direct: true on this preset",
    cause: "The preset limits a request body, so a part of 5 MiB or more cannot pass through the server.",
    fix: "Set `direct: true` and use the `s3` driver, so the browser sends the parts to the bucket.",
  },
  HAMUR_E5211: {
    title: "handleMultipartUpload with direct: true needs the s3 driver",
    cause: "Direct uploads are presigned requests to the bucket, and only the `s3` driver signs them.",
    fix: 'Set `blob.driver` to `"s3"`, or remove `direct: true`.',
  },
  HAMUR_E5212: {
    title: "The preset has no blob driver and blob.driver is not set",
    cause: "`@hamur/blob` picks a driver for the preset, and this preset has no default.",
    fix: "Set `blob.driver`.",
  },
  HAMUR_E5213: {
    title: "The cloudflare-r2 blob driver is used in the prerender",
    cause: "The prerender runs outside Cloudflare, where the `cloudflare-r2` driver cannot run.",
    fix: "Set `blob.dev` to a driver that runs in the prerender.",
  },
  HAMUR_E5301: {
    title: "content.config.ts is missing",
    messages: ["@hamur/content needs content.config.ts in <rootDir>"],
    cause: "`@hamur/content` is in `modules` and the app has no `content.config.ts`.",
    fix: "Create `content.config.ts` in the root of the app.",
  },
  HAMUR_E5302: {
    title: "content.config.ts has no default export of defineContentConfig",
    messages: ["content.config.ts must default-export defineContentConfig({ collections: { … } })"],
    cause: "`content.config.ts` has no default export made by `defineContentConfig`.",
    fix: "Write `export default defineContentConfig({ collections: { … } })`.",
  },
  HAMUR_E5303: {
    title: "A collection name is not a valid name",
    messages: ['content.config.ts: collection name "<name>" must match [a-z][A-Za-z0-9]*'],
    cause: "A collection name does not start with a lowercase letter or has a character other than letters and digits.",
    fix: "Rename it to match `[a-z][A-Za-z0-9]*`.",
  },
  HAMUR_E5304: {
    title: "A collection sets both source and loader",
    messages: ['content.config.ts: collection "<name>" sets source and loader; set one'],
    cause:
      "`source` reads files through the built-in loaders and `loader` replaces them, so a collection takes one way of reading its entries.",
    fix: "Set one.",
  },
  HAMUR_E5305: {
    title: "A collection sets neither source nor loader",
    messages: ['content.config.ts: collection "<name>" sets neither source nor loader'],
    cause: "A collection needs `source` (files to read) or `loader` (a custom loader) to have any entries.",
    fix: "Set one.",
  },
  HAMUR_E5306: {
    title: "A collection loader has the wrong shape",
    messages: ['content.config.ts: collection "<name>": loader must be { name: string, load(ctx) }'],
    cause: "A collection's `loader` is not `{ name: string, load(ctx) }`.",
    fix: "Write the loader in that shape.",
  },
  HAMUR_E5307: {
    title: "A collection type is neither page nor data",
    messages: ['content.config.ts: collection "<name>": type must be "page" or "data" (got "<collection>")'],
    cause: 'A collection\'s `type` is neither `"page"` nor `"data"`.',
    fix: "Use one of the two.",
  },
  HAMUR_E5308: {
    title: "A live collection loader has the wrong shape",
    messages: [
      'content.config.ts: live collection "<name>": loader must be { name?: string, loadCollection(filter), loadEntry(filter) }',
    ],
    cause: "A live collection's loader is not `{ name?, loadCollection(filter), loadEntry(filter) }`.",
    fix: "Write the loader in that shape.",
  },
  HAMUR_E5309: {
    title: "A live collection uses fromComponent",
    messages: [
      'content.config.ts: live collection "<name>": fromComponent is build-time only; pass the component\'s propsSchema itself',
    ],
    cause: "A live collection's schema comes from `fromComponent`, which reads at build time only.",
    fix: "Pass the component's `propsSchema` itself.",
  },
  HAMUR_E5310: {
    title: "A live collection schema is not a Standard Schema",
    messages: ['content.config.ts: live collection "<name>": schema must be a Standard Schema'],
    cause: "A live collection's `schema` is not a Standard Schema.",
    fix: "Use a schema library that implements Standard Schema.",
  },
  HAMUR_E5311: {
    title: "content transformers is not an array",
    messages: ["content.config.ts: transformers must be an array of defineTransformer({ … })"],
    cause: "`transformers` in the content config is not an array.",
    fix: "Write an array of `defineTransformer({ … })`.",
  },
  HAMUR_E5312: {
    title: "A transformer name is not a non-empty string",
    messages: ["<at>: name must be a non-empty string"],
    cause: "A transformer's `name` is not a non-empty string.",
    fix: "Give the transformer a name.",
  },
  HAMUR_E5313: {
    title: "Two transformers have one name",
    messages: ['<at>: name "<item>" is listed twice'],
    cause: "Two transformers have the same `name`.",
    fix: "Rename one.",
  },
  HAMUR_E5314: {
    title: "A transformer extensions is not an array of dotted extensions",
    messages: ['<at> "<item>": extensions must be an array of extensions with a dot, like [".adoc"]'],
    cause: "A transformer's `extensions` is not an array of strings that start with a dot.",
    fix: 'Write `extensions: [".adoc"]`.',
  },
  HAMUR_E5315: {
    title: "A transformer hook is not a function",
    messages: ['<at> "<item>": <key> must be a function'],
    cause: "A hook of a transformer (such as `parse` or `transform`) is not a function.",
    fix: "Make it a function.",
  },
  HAMUR_E5316: {
    title: "A transformer claims a built-in content format",
    messages: ['<at> "<item>": <extension> is a built-in content format'],
    cause: "A transformer lists an extension of a built-in content format (`.md`, `.yml`, `.json`, …).",
    fix: "Remove the extension from the transformer.",
  },
  HAMUR_E5317: {
    title: "Two transformers parse one extension",
    messages: ['<at> "<item>": <extension> is already parsed by transformer "<other>"'],
    cause: "Two transformers list the same extension.",
    fix: "Keep it in one.",
  },
  HAMUR_E5318: {
    title: "fromComponent gets an empty path",
    messages: ["fromComponent: the component path must be a non-empty string"],
    cause: "`fromComponent` got an empty or non-string path.",
    fix: "Pass the path of a component file.",
  },
  HAMUR_E5319: {
    title: "fromComponent is read outside content.config.ts",
    messages: ["fromComponent: <path> is read only through content.config.ts"],
    cause: "`fromComponent` runs in a file other than `content.config.ts`.",
    fix: "Call it in `content.config.ts`.",
  },
  HAMUR_E5320: {
    title: "A fromComponent component cannot be imported at build",
    messages: [
      "fromComponent: <path> is not importable at build; export propsSchema from <path>.props.ts",
      "fromComponent: <path><sibling> is not importable at build; export propsSchema from <path>.props.ts",
    ],
    cause:
      "The component named in `fromComponent` cannot be imported at build time, as it is a component of a library that needs a compiler.",
    fix: "Export `propsSchema` from a `<component>.props.ts` file beside it.",
  },
  HAMUR_E5321: {
    title: "A fromComponent component is not found",
    messages: ["fromComponent: <path> not found"],
    cause: "The path given to `fromComponent` does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E5322: {
    title: "A fromComponent component exports no propsSchema",
    messages: ["fromComponent: <path> exports no propsSchema"],
    cause: "The component given to `fromComponent` does not export `propsSchema`.",
    fix: "Export `propsSchema`.",
  },
  HAMUR_E5323: {
    title: "content.search is not false or { collections }",
    messages: ["content.search must be false or { collections: string[] }"],
    cause: "`content.search` is not `false` or `{ collections: string[] }`.",
    fix: "Write one of the two.",
  },
  HAMUR_E5324: {
    title: "content.search names a collection that does not exist",
    messages: ["<at> is not a collection of content.config.ts"],
    cause: "`content.search.collections` names a collection that is not in `content.config.ts`.",
    fix: "Fix the name.",
  },
  HAMUR_E5325: {
    title: "content.search names a collection that is not exposed",
    messages: ["<at> is not exposed to the client (expose: false); the search index is served to the browser"],
    cause:
      "`content.search.collections` names a collection with `expose: false`. The search index is served to the browser.",
    fix: "Expose the collection, or remove it from the search.",
  },
  HAMUR_E5326: {
    title: "content.search names a data collection",
    messages: ["<at> is not a page collection; only pages have sections"],
    cause: "`content.search.collections` names a data collection. Only page collections have sections.",
    fix: "Remove it from the search.",
  },
  HAMUR_E5327: {
    title: 'content.raw is not a boolean or "body"',
    messages: ['content.raw must be a boolean or "body" (got <shown>)'],
    cause:
      '`content.raw` turns on serving each page entry\'s source at `<path>.md` and takes only `true`, `false` or `"body"`.',
    fix: 'Use `true`, `false` or `"body"`.',
  },
  HAMUR_E5328: {
    title: "content.llms has the wrong shape",
    messages: [
      "<at> must be { title: string, collection: string, where? }",
      "<at>.where must be a condition { field, operator, value? } or an array of them",
    ],
    cause:
      "`content.llms` is not `true`, `false` or an object of the shape the module reads. The message names the key.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5329: {
    title: "content.llms is set without site.url",
    messages: ["content.llms needs site.url for absolute page URLs"],
    cause: "`content.llms` is on and `site.url` is not set, so the page URLs cannot be absolute.",
    fix: "Set `site.url`.",
  },
  HAMUR_E5330: {
    title: "A content.llms section names a collection that does not exist",
    messages: ["<at>.collection <shown> is not a collection of content.config.ts"],
    cause: "A section of `content.llms` names a collection that is not in `content.config.ts`.",
    fix: "Fix the name.",
  },
  HAMUR_E5331: {
    title: "A content.llms section names a data collection",
    messages: ["<at>.collection <shown> is not a page collection"],
    cause: "A section of `content.llms` names a data collection.",
    fix: "Name a page collection.",
  },
  HAMUR_E5332: {
    title: "content.clientQuery is neither api nor local",
    messages: ['content.clientQuery must be "api" or "local" (got "<value>")'],
    cause:
      '`content.clientQuery` chooses how `queryCollection` runs in the browser: `"api"` posts to the server, `"local"` fetches the collection once; nothing else is read.',
    fix: "Use one of the two.",
  },
  HAMUR_E5333: {
    title: "content.clientQuery api is set with a static preset",
    messages: ['content.clientQuery "api" needs a server; the static preset uses "local"'],
    cause: '`content.clientQuery` is `"api"` and the preset is `static`, which has no server.',
    fix: 'Use `"local"`.',
  },
  HAMUR_E5334: {
    title: "content.prerender is not a boolean",
    messages: ['content.prerender must be a boolean (got "<value>")'],
    cause:
      "`content.prerender` adds the path of every page entry to the prerendered routes and takes only `true` or `false`.",
    fix: "Use `true` or `false`.",
  },
  HAMUR_E5335: {
    title: "A content.api option has an invalid value",
    messages: [
      "content.api must be { rest?: boolean, graphql?: boolean } (got <shown>)",
      "content.api has no key <shown>; it takes rest and graphql",
      "content.api.<key> must be a boolean (got <shown>)",
    ],
    cause: "`content.api` is not `{ rest?, graphql? }` of booleans.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5336: {
    title: "content.api.rest is on with a static preset",
    messages: ["content.api.rest needs a server; the static preset serves no route"],
    cause: "`content.api.rest` is on and the preset is `static`, which has no server route.",
    fix: "Turn it off, or use a server preset.",
  },
  HAMUR_E5337: {
    title: "content.api.graphql is on without server.graphql",
    messages: ["content.api.graphql needs server.graphql on"],
    cause: "`content.api.graphql` is on and `server.graphql` is off.",
    fix: "Turn `server.graphql` on.",
  },
  HAMUR_E5338: {
    title: "content.chunkSize is not a positive integer",
    messages: ['content.chunkSize must be a positive integer (got "<value>")'],
    cause:
      "`content.chunkSize` is the number of entries per chunk of a collection in the server bundle, so it must be a whole number of 1 or more.",
    fix: "Use a positive integer.",
  },
  HAMUR_E5339: {
    title: "Two generated GraphQL types have one name",
    messages: ['content.api.graphql: two generated types are named "<name>"; rename a collection or a field'],
    cause: "Two types generated for the GraphQL API of the content have one name.",
    fix: "Rename a collection or a field.",
  },
  HAMUR_E5340: {
    title: "Two collections have one GraphQL Query field",
    messages: [
      'content.api.graphql: Query.<field> of collection "<name>" is also Query.<field> of collection "<other>"; rename one',
    ],
    cause: "Two collections give the same `Query` field in the generated GraphQL schema.",
    fix: "Rename one of the collections.",
  },
  HAMUR_E5341: {
    title: "A generated GraphQL type has the name of a collection's type",
    messages: [
      'content.api.graphql: the generated type "<shared>" has the name of a collection\'s type; rename the collection',
    ],
    cause: "A type the content module generates has the name of a type of one of your collections.",
    fix: "Rename the collection.",
  },
  HAMUR_E5342: {
    title: "A content.csv option has an invalid value",
    messages: [
      "content.csv must be { delimiter?: string; header?: boolean }",
      'content.csv.delimiter must be one character other than a quote or a line break (got "<delimiter>")',
      'content.csv.header must be a boolean (got "<header>")',
    ],
    cause:
      "`content.csv` sets how the loaders read `.csv` files; its delimiter must be one character and its header a boolean.",
    fix: "Use `{ delimiter?: string, header?: boolean }` with a one-character delimiter that is not a quote or a line break.",
  },
  HAMUR_E5343: {
    title: "A schema output is not JSON",
    messages: ["<at>a schema output must be JSON (got <kind>)"],
    cause: "The output of a collection schema is not JSON.",
    fix: "Make the schema output plain JSON values.",
  },
  HAMUR_E5344: {
    title: "A content entry fails its collection schema",
    cause: "A content entry does not pass its collection's schema. The message gives the schema's issues.",
    fix: "Fix the entry, or the schema.",
  },
  HAMUR_E5345: {
    title: "A schema output is not an object",
    messages: ["<at>a schema output must be an object"],
    cause: "The output of a collection schema is not an object.",
    fix: "Make the schema output an object.",
  },
  HAMUR_E5346: {
    title: "A content field name is reserved",
    messages: ['<shown>: <kind> field "<field>" is reserved'],
    cause: "A content entry has a field with a name Hamur reserves for its own.",
    fix: "Rename the field.",
  },
  HAMUR_E5347: {
    title: "A content transformer fails",
    messages: ['<shown>: transformer "<transformer>" failed: <error>'],
    cause: "A content transformer threw. The message names the file and the transformer.",
    fix: "Fix the transformer, or the file it failed on.",
  },
  HAMUR_E5348: {
    title: "A content transformer returns no object",
    messages: [
      '<shown>: transformer "<transformer>" must return an object from transform',
      '<shown>: transformer "<transformer>" must return an object from parse',
    ],
    cause: "A transformer's `transform` or `parse` returned something that is not an object.",
    fix: "Return an object.",
  },
  HAMUR_E5349: {
    title: "A content:file:afterParse hook fails",
    messages: ["<shown>: content:file:afterParse failed: <error>"],
    cause: "A `content:file:afterParse` hook threw.",
    fix: "Fix the hook, or the file it failed on.",
  },
  HAMUR_E5350: {
    title: "A data entry is not an object",
    messages: [
      "<at>a data entry is an object",
      "<shown>: <label>a data entry is an object",
      "<shown>: <id>: a data entry is an object",
    ],
    cause: "A file in a data collection holds a value that is not an object.",
    fix: "Write each entry as an object.",
  },
  HAMUR_E5351: {
    title: "A content:file:beforeParse hook fails",
    messages: ["<file>: content:file:beforeParse failed: <error>"],
    cause: "A `content:file:beforeParse` hook threw.",
    fix: "Fix the hook, or the file it failed on.",
  },
  HAMUR_E5352: {
    title: "A content:file:beforeParse hook leaves a body that is not a string",
    messages: ["<file>: content:file:beforeParse must leave file.body a string"],
    cause: "A `content:file:beforeParse` hook left `file.body` as a value that is not a string.",
    fix: "Leave a string.",
  },
  HAMUR_E5353: {
    title: "A content loader fails",
    messages: ['content: loader "<loader>" failed: <as>'],
    cause: "A collection loader threw. The message names the loader and the error.",
    fix: "Fix the loader.",
  },
  HAMUR_E5354: {
    title: "Two content files have one path",
    messages: ["content: <other> and <shown> both have path <path>"],
    cause: "Two content files give one `path`.",
    fix: "Rename one, or give one another path.",
  },
  HAMUR_E5355: {
    title: "A content file has a format that is not supported",
    messages: [
      "<shown>: .<file> is not a content format (md, yml, yaml, json, json5, toml, csv)",
      "<shown>: .<extension> is not a data file (<DATA_FORMATS>)",
    ],
    cause: "A content file has an extension that the collection does not read.",
    fix: "Use `md`, `yml`, `yaml`, `json`, `json5`, `toml` or `csv`, or add a transformer.",
  },
  HAMUR_E5356: {
    title: "A page collection file holds several documents",
    messages: ["<shown>: a page collection entry is one document; move the file to a data collection"],
    cause: "A file in a page collection holds more than one document. A page entry is one document.",
    fix: "Move the file to a data collection.",
  },
  HAMUR_E5357: {
    title: "A content file holds the wrong kind of value",
    messages: [
      "<shown>: a <name> file holds an object",
      "<shown>: a page file holds an object",
      "<shown>: expected an array or an object of entries",
    ],
    cause: "A file holds a kind of value that its collection does not take, for example an array in a page file.",
    fix: "Write the value the message names.",
  },
  HAMUR_E5358: {
    title: "A data file is not found",
    messages: ["<shown>: file not found"],
    cause: "A data file named in a collection does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E5359: {
    title: "A content data file has a syntax error",
    cause: "A content data file (YAML, JSON, TOML, CSV) has a syntax error. The message is the parser's.",
    fix: "Fix the file.",
  },
  HAMUR_E5360: {
    title: "A csv row has another field count than its header",
    messages: ["row has <fields> <fields>, the header has <names>"],
    cause: "A row of a CSV file has a number of fields other than its header.",
    fix: "Give every row as many fields as the header.",
  },
  HAMUR_E5361: {
    title: "A content source repository is not a GitHub or GitLab URL",
    messages: ["content: <shownOf> is not a GitHub or GitLab repository URL"],
    cause: "A git source's repository is not a GitHub or GitLab URL.",
    fix: "Use the URL of a repository on one of them.",
  },
  HAMUR_E5362: {
    title: "A repository archive is larger than its limit",
    messages: [
      "content: cannot read the archive of <shown> (larger than <maxUnpacked> bytes unpacked)",
      "content: cannot fetch <shown> (the archive is larger than <maxBytes> bytes)",
    ],
    cause: "A repository archive is larger than the limit, downloaded or unpacked.",
    fix: "Use a smaller repository, or a subfolder of it.",
  },
  HAMUR_E5363: {
    title: "A repository archive cannot be read",
    messages: ["content: cannot read the archive of <shown> (<error>)"],
    cause: "The archive of a repository could not be read. The message ends with the reason.",
    fix: "Check the repository and the network, then build again.",
  },
  HAMUR_E5364: {
    title: "A repository archive entry leaves the repository",
    messages: ['content: <shown>: archive entry "<name>" leaves the repository'],
    cause: "An entry of the repository archive has a path that leaves the repository. The archive is refused.",
    fix: "Use another source.",
  },
  HAMUR_E5365: {
    title: "A git source sets both branch and tag",
    messages: ["content: <shown>: set branch or tag, not both"],
    cause: "A branch and a tag each name a commit to download, so a git source with both has two refs to choose from.",
    fix: "Set one.",
  },
  HAMUR_E5366: {
    title: "A repository cannot be fetched and has no cached copy",
    messages: ["content: cannot fetch <shown> and no cached copy exists (<redact>)"],
    cause: "A repository cannot be fetched, and there is no cached copy.",
    fix: "Check the network and the repository's access, then build again.",
  },
  HAMUR_E5367: {
    title: "A repository archive cannot be fetched",
    messages: ["content: cannot fetch <shown> (<response>)"],
    cause: "The repository archive could not be fetched. The message ends with the reason.",
    fix: "Check the URL, the branch or tag, and the token.",
  },
  HAMUR_E5368: {
    title: "The cached copy of a repository is missing",
    messages: ["content: the cached copy of <entry> at <cwd> is missing"],
    cause: "The cached copy of a repository is missing from its cache folder.",
    fix: "Build again so the repository is fetched.",
  },
  HAMUR_W5369: {
    title: "A collection schema has no JSON Schema for the editor",
    messages: [
      "<name>: schema has no JSON Schema; no editor schema written",
      "<name>: schema has no JSON Schema (<error>); no editor schema written",
    ],
    cause: "A collection's schema gives no JSON Schema, so no editor schema is written for the collection.",
    fix: "Use a schema library that supports `~standard.jsonSchema`, if you want editor support.",
  },
  HAMUR_E5370: {
    title: "A collection matches an .mdx file",
    messages: [
      'content.config.ts: collection "<name>" matched <file>; MDX is code, not data: make it a page or import it',
    ],
    cause:
      "A collection's `source` matches an `.mdx` file. Collections hold Markdown and data files; MDX is compiled to code.",
    fix: "Move the file under `app/pages/` or import it from a component, or narrow the collection's `include` so it no longer matches.",
  },
  HAMUR_E5401: {
    title: "cssCompilers names a compiler Hamur does not know",
    messages: ["cssCompilers.<key> is not a compiler; use sass, less, stylus or postcss"],
    cause: "`cssCompilers` has a key that is not `sass`, `less`, `stylus` or `postcss`.",
    fix: "Use one of those keys.",
  },
  HAMUR_E5402: {
    title: "A cssCompilers language entry is not an object",
    messages: ["cssCompilers.<name> must be { additionalData?, loadPaths? } (got <shown>)"],
    cause: "A language entry of `cssCompilers` is not an object.",
    fix: "Write `{ additionalData?, loadPaths? }`.",
  },
  HAMUR_E5403: {
    title: "cssCompilers additionalData is not a string or a function",
    messages: ["cssCompilers.<name>.additionalData must be a string or a function (got <shown>)"],
    cause: "`cssCompilers.<name>.additionalData` is not a string or a function.",
    fix: "Use a string or a function.",
  },
  HAMUR_E5404: {
    title: "cssCompilers loadPaths is not an array of strings",
    messages: ["cssCompilers.<name>.loadPaths must be an array of strings (got <shown>)"],
    cause: "`cssCompilers.<name>.loadPaths` is not an array of strings.",
    fix: "Write an array of paths.",
  },
  HAMUR_E5405: {
    title: "cssCompilers.postcss is not a boolean or an object",
    messages: ["cssCompilers.postcss must be a boolean or { config?, plugins? } (got <shown>)"],
    cause: "`cssCompilers.postcss` is not a boolean or `{ config?, plugins? }`.",
    fix: "Write one of those forms.",
  },
  HAMUR_E5406: {
    title: "cssCompilers.postcss.config is not a string",
    messages: ["cssCompilers.postcss.config must be a string (got <shown>)"],
    cause: "`cssCompilers.postcss.config` is the path of a PostCSS config file, and the value given is not a string.",
    fix: "Write the path of a PostCSS config file.",
  },
  HAMUR_E5407: {
    title: "cssCompilers.postcss.plugins is not an array",
    messages: ["cssCompilers.postcss.plugins must be an array (got <shown>)"],
    cause: "`cssCompilers.postcss.plugins` is the list of PostCSS plugins to run, and the value given is not a list.",
    fix: "Write an array of plugins.",
  },
  HAMUR_E5408: {
    title: "The PostCSS config file cannot be found",
    messages: ["cannot find the PostCSS config file"],
    cause: "`cssCompilers.postcss.config` is set and the file does not exist.",
    fix: "Fix the path, or create the file.",
  },
  HAMUR_E5409: {
    title: "A style compiler is not installed in the app",
    messages: ['@hamur/css needs "sass" or "sass-embedded" installed in the app'],
    cause:
      "A stylesheet needs a compiler (`sass`, `less`, `stylus`, `postcss`) and the app does not have it installed. The message names the package.",
    fix: "Install the package in the app.",
  },
  HAMUR_E5410: {
    title: "A PostCSS config plugin is not installed in the app",
    messages: ['plugin "<name>" is not installed in the app'],
    cause: "A plugin of the PostCSS config is not installed in the app.",
    fix: "Install the plugin.",
  },
  HAMUR_W5411: {
    title: "cssCompilers.postcss is on without plugins",
    messages: ["cssCompilers.postcss is on and has no plugins: add postcss.config.mjs or cssCompilers.postcss.plugins"],
    cause: "`cssCompilers.postcss` is on and no plugin is given.",
    fix: "Add `postcss.config.mjs` or `cssCompilers.postcss.plugins`, or turn `postcss` off.",
  },
  HAMUR_W5412: {
    title: "A PostCSS plugin does what Bun's CSS bundler already does",
    messages: ['postcss plugin "<name>" is not needed: Bun\'s CSS bundler already prefixes'],
    cause: "A PostCSS plugin does what Bun's CSS bundler already does, such as autoprefixing.",
    fix: "Remove the plugin.",
  },
  HAMUR_E5501: {
    title: "hamur db runs in an app without @hamur/db in modules",
    messages: ["hamur db needs @hamur/db (bun add @hamur/db, then add it to modules)"],
    cause: "`hamur db` is run, and `@hamur/db` is not in the app's `modules`.",
    fix: "Install `@hamur/db` and add it to `modules`.",
  },
  HAMUR_E5502: {
    title: "hamur db names a connection the config does not set",
    messages: [
      'No database "<connection>": set db.connections.<connection> in hamur.config.ts',
      'No database "<target>": set db.connections.<target> in hamur.config.ts',
    ],
    cause: "A `hamur db` command names a connection that is not in `db.connections`.",
    fix: "Set `db.connections.<name>` in `hamur.config.ts`, or use a name that is.",
  },
  HAMUR_E5503: {
    title: "hamur db new has no migration name",
    messages: ["hamur db new needs a migration name (hamur db new add_users)"],
    cause: "`hamur db new` is run without a name.",
    fix: "Pass a name, for example `hamur db new add_users`.",
  },
  HAMUR_E5504: {
    title: "A migration name holds characters other than a-z, 0-9 and _",
    messages: ['Migration name "<name>" may hold only a-z, 0-9 and _'],
    cause: "A migration name has a character other than `a-z`, `0-9` and `_`.",
    fix: "Use only those.",
  },
  HAMUR_E5505: {
    title: "A db option has an invalid value",
    cause: "A `db` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5506: {
    title: "A migration file is not named <number>_<name>.sql",
    messages: ["<shown>: a migration is named <number>_<name>.sql (0001_init.sql)"],
    cause: "A file in a migration folder is not named `<number>_<name>.sql`.",
    fix: "Rename it, for example `0001_init.sql`.",
  },
  HAMUR_E5507: {
    title: "A migration is in two migration directories",
    messages: ["Migration <file> is in both <shown> and <shown>"],
    cause: "One migration file name is in two migration folders.",
    fix: "Keep it in one.",
  },
  HAMUR_E5508: {
    title: "Two migrations share a number",
    messages: ["Migrations <a> and <b> share the number <a>"],
    cause: "Two migrations have the same number.",
    fix: "Give one a new number.",
  },
  HAMUR_E5509: {
    title: "A db connection binding is already a binding of the wrangler config",
    messages: [
      'db.connections.<name>.binding "<binding>" is already the <taken> binding of the app\'s wrangler config; set db.connections.<name>.binding to another name',
    ],
    cause: "A `db.connections.<name>.binding` is the name of a binding the wrangler config already has.",
    fix: "Set it to another name.",
  },
  HAMUR_E5510: {
    title: "A d1 connection is set with db.migrate build or start",
    messages: [
      "db.connections.<d1> uses d1, whose migrations wrangler applies; build writes them to .output/migrations/<d1>",
    ],
    cause:
      'A connection uses `d1`, whose migrations are applied by wrangler, and `db.migrate` is `"build"` or `"start"`.',
    fix: "Apply the migrations from `.output/migrations/<name>` with wrangler, as the message says.",
  },
  HAMUR_E5511: {
    title: "db.migrate start is set on a preset without a server start",
    messages: [
      'db.migrate "start" needs a server start, which the "<preset>" preset has not; use "build" or run hamur db migrate --prod in the deploy step',
    ],
    cause: '`db.migrate: "start"` is set and the preset has no server start.',
    fix: 'Use `"build"`, or run `hamur db migrate --prod` in the deploy step.',
  },
  HAMUR_E5512: {
    title: "The wrangler config cannot be parsed",
    messages: ["Cannot parse <name>: <error>"],
    cause:
      "`@hamur/db` reads the D1 bindings from `wrangler.json` or `wrangler.jsonc`, and the file has a syntax error.",
    fix: "Fix the file.",
  },
  HAMUR_E5513: {
    title: "The wrangler config is not a JSON object",
    messages: ["<name> must contain a JSON object"],
    cause:
      "`@hamur/db` reads the D1 bindings from the top level of the wrangler file, and its top level is an array, a string or another value.",
    fix: "Make the file one object.",
  },
  HAMUR_E5514: {
    title: "cloudflare.env is not an environment of wrangler.json",
    messages: ['cloudflare.env "<env>" is not in wrangler.json (envs: <Object>)'],
    cause: "`cloudflare.env` names an environment that the wrangler config does not have.",
    fix: "Fix the name, or add the environment.",
  },
  HAMUR_E5515: {
    title: "A db connection names a client file that cannot be found",
    cause: "A `client` of a db connection does not name a file that exists.",
    fix: "Fix the path.",
  },
  HAMUR_E5516: {
    title: "A db storage mount names a connection that db.connections does not have",
    cause: "A storage mount uses the `db` driver with a connection that `db.connections` does not have.",
    fix: "Fix the `connection` of the mount, or add the connection.",
  },
  HAMUR_E5517: {
    title: "A db connection does not fit the preset",
    cause:
      "A connection uses a connector the preset cannot run, or a D1 binding that the wrangler config does not declare. Each line is one problem.",
    fix: "Use another connector or preset, or add a `d1_databases` entry with the binding.",
  },
  HAMUR_E5518: {
    title: "A database client cannot be built",
    messages: ["Cannot build database client <relative>:\n<result>"],
    cause: "A database client file cannot be built. The message holds the bundler's errors.",
    fix: "Fix the errors.",
  },
  HAMUR_W5519: {
    title: "A schema statement is not read for the Row types",
    messages: ['db "<name>": <warning>'],
    cause: "A statement of the migrations is not read for the `Row` types, so its tables may be typed wrongly.",
    fix: "Use statements the reader knows, or write the type by hand.",
  },
  HAMUR_W5520: {
    title: "A db connection URL holds a password",
    messages: ['db.connections.<name>.url holds a password; read it from the env with env("NAME")'],
    cause: "A `db.connections.<name>.url` holds a password.",
    fix: 'Declare the variable in `app/env.ts` and write `env("NAME")`.',
  },
  HAMUR_E5521: {
    title: "The db queue names a connection that db.connections does not have",
    messages: [
      'tasks.queue.connection "<connection>" is not in db.connections; set db.connections.<connection> in hamur.config.ts',
    ],
    cause:
      '`tasks.queue: { driver: "db" }` names a `connection` (default `"default"`) that `db.connections` does not have.',
    fix: "Fix `tasks.queue.connection`, or add the connection to `db.connections`.",
  },
  HAMUR_E5522: {
    title: "The db queue is set without @hamur/db",
    messages: ['tasks.queue.driver "db" needs @hamur/db in modules'],
    cause: '`tasks.queue: { driver: "db" }` keeps its rows through `@hamur/db`, which is not in the app\'s `modules`.',
    fix: "Add `@hamur/db` to `modules`.",
  },
  HAMUR_E5523: {
    title: "hamur task retry names no failed run",
    messages: ['No failed task run "<id>" in <table>'],
    cause: "`hamur task retry` got an id that no failed row of the queue table has.",
    fix: "Pass an id that `hamur task failed` prints.",
  },
  HAMUR_E5524: {
    title: "hamur task retry names a run that still holds its lock",
    messages: ['Task run "<id>" is still locked by a run until <time>; retry it after that'],
    cause:
      "`hamur task retry` got a failed row whose lock a worker still holds, so a run of it may still write the row.",
    fix: "Run `hamur task retry` again after the time the message gives.",
  },
  HAMUR_E5525: {
    title: "A db factory file does not fit the migrations",
    messages: [
      '<file>: db "<connection>" has no table "<table>" (did you mean "<known>"?)',
      '<file>: db "<connection>" has no table "<table>"',
      '<file>: db.connections has no connection "<connection>"',
      '<first> and <second> both write the factory of "<table>"',
    ],
    cause:
      "A file of `server/db/factories` is named for a table that the connection's migrations do not create, sits in a folder that is not a connection, or has the same name as another file of its folder. Each line is one problem.",
    fix: "Rename the file to the table, move it to the folder of its connection, or add the migration that creates the table.",
  },
  HAMUR_E5526: {
    title: "A db function got an invalid argument",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5527: {
    title: "A db connector needs an option that is not set",
    cause: "A connector needs a `path`, a `binding` or a client file, and `db.connections.<name>` gives none.",
    fix: "Set the option the message names under the connection.",
  },
  HAMUR_E5528: {
    title: "A db connection url reads an env variable that is not set",
    messages: ['db.connections.<name>.url reads env "<NAME>", which is not set'],
    cause: '`db.connections.<name>.url` is `env("NAME")`, and the run has no `NAME`.',
    fix: "Set the variable in the environment.",
  },
  HAMUR_E5529: {
    title: "The app names a database that db.connections does not have",
    messages: ['No database "<name>": set db.connections.<name> in hamur.config.ts'],
    cause: "A call asks for a database by a name that is not a key of `db.connections`.",
    fix: "Set `db.connections.<name>` in `hamur.config.ts`, or use a name it has.",
  },
  HAMUR_E5530: {
    title: "A database client file does not fit the connector",
    cause:
      "The file of a `client` connection does not default-export `defineDatabaseClient(...)`, its `query()` returns no `rows` array, or it has no `reserve()` where the call needs one.",
    fix: "Fix the client as the message says.",
  },
  HAMUR_E5531: {
    title: "A db connection's dialect and url differ",
    cause: "`db.connections.<name>.dialect` names one dialect and the url's scheme belongs to another.",
    fix: "Set `dialect` to the one the url's scheme means, or fix the url.",
  },
  HAMUR_E5532: {
    title: "A d1 connection is opened under hamur dev",
    cause: "`hamur dev` reaches D1 only through the app's wrangler, which it does not run.",
    fix: "Set `db.connections.<name>.dev` to a `bun-sqlite` connection.",
  },
  HAMUR_E5533: {
    title: "The D1 binding of a connection is not in env",
    cause: "The `d1` connector found no value for its binding in the Worker's `env`.",
    fix: "Declare the binding in `d1_databases` of the wrangler config, and set `db.connections.<name>.binding` to its name.",
  },
  HAMUR_E5534: {
    title: "Migrations of a d1 connection are run by the app",
    messages: ["db.connections.<name> uses d1; run wrangler d1 migrations apply or list"],
    cause: "D1 migrations are applied by wrangler, so the app does not run them.",
    fix: "Run `wrangler d1 migrations apply`.",
  },
  HAMUR_E5535: {
    title: "db.transaction is used on d1",
    messages: [
      "transaction is not available on the d1 connector: D1 has no interactive transactions; use batch([...])",
    ],
    cause: "D1 has no interactive transactions.",
    fix: "Use `batch([...])`.",
  },
  HAMUR_E5536: {
    title: "A db call is made where its transaction does not allow it",
    cause:
      "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction.",
    fix: "Use the `tx` argument inside the transaction function, and await every query in it.",
  },
  HAMUR_E5537: {
    title: "A database is used after it was closed",
    messages: ['Database "<name>" is closed'],
    cause: "A call reached a `Database` whose `close()` already ran.",
    fix: "Do not use the database after `close()`.",
  },
  HAMUR_E5538: {
    title: "An applied migration was renamed or a new one is numbered below it",
    cause:
      "The migrations table holds a file under another name, or a new file is numbered below one that was applied.",
    fix: "Give the file its old name back, or renumber the new file above the applied ones.",
  },
  HAMUR_E5539: {
    title: "A migration failed",
    cause: "A statement of a migration was refused by the database, and the migration was rolled back.",
    fix: "Fix the statement the message shows, then run the migrations again.",
  },
  HAMUR_E5540: {
    title: "A db table has no factory",
    cause: '`factory("<table>")` was called and its file in `server/db/factories` does not exist.',
    fix: "Write the file the message names, `server/db/factories/<table>.ts` or `<connection>/<table>.ts`.",
  },
  HAMUR_E5541: {
    title: "A db factory file does not export defineFactory",
    cause: "The factory file has no default export made by `defineFactory(...)`.",
    fix: "Export `defineFactory(...)` as the default.",
  },
  HAMUR_E5601: {
    title: "devtools.enabled is not a boolean",
    messages: ["devtools.enabled must be a boolean (got <show>)"],
    cause: "`devtools.enabled` turns the dev panel on or off and takes only `true` or `false`.",
    fix: "Use `true` or `false`.",
  },
  HAMUR_E5602: {
    title: "devtools.shortcut is not a key combination",
    messages: ['devtools.shortcut must be a key combination such as "shift+alt+d", or false (got <show>)'],
    cause: "`devtools.shortcut` is not a key combination or `false`.",
    fix: 'Write a combination such as `"shift+alt+d"`, or `false`.',
  },
  HAMUR_E5603: {
    title: "devtools.placement is not a known placement",
    messages: ["devtools.placement must be one of <PLACEMENTS> (got <show>)"],
    cause: "`devtools.placement` is not one of the placements the message lists.",
    fix: "Use one of them.",
  },
  HAMUR_E5701: {
    title: "A fonts option has an invalid value",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5702: {
    title: "A font provider cannot be reached and no cached copy exists",
    messages: ['[fonts] cannot reach <host> and no cached copy of "<written>" exists'],
    cause: "A font provider cannot be reached and the font is not in the cache.",
    fix: "Check the network, or build once with the network so the font is cached.",
  },
  HAMUR_E5703: {
    title: "A font problem is an error under fonts.throwOnError",
    cause: "`fonts.throwOnError` is on and a font problem occurred. The message gives the problem.",
    fix: "Fix the problem, or turn `fonts.throwOnError` off.",
  },
  HAMUR_W5704: {
    title: "A font problem is a warning",
    cause: "A font problem occurred and `fonts.throwOnError` is off. The message gives the problem.",
    fix: "Fix the problem the message names.",
  },
  HAMUR_E5801: {
    title: "hamur i18n runs in an app without @hamur/i18n",
    messages: ["hamur i18n needs @hamur/i18n (bun add @hamur/i18n, then add it to modules)"],
    cause: "`hamur i18n` is run and `@hamur/i18n` is not in `modules`.",
    fix: "Install `@hamur/i18n` and add it to `modules`.",
  },
  HAMUR_E5802: {
    title: "A locale domain is set with a static preset",
    messages: ["i18n: locales[].domain needs a server preset (static serves one host)"],
    cause: "A locale has a `domain` and the preset is `static`, which serves one host.",
    fix: "Use a server preset, or remove the domains.",
  },
  HAMUR_E5803: {
    title: "A locale domain is set with app.origin",
    messages: ["i18n: locales[].domain cannot be used with app.origin, which gives every request one host"],
    cause: "A locale has a `domain` and `app.origin` is set. `app.origin` gives every request one host.",
    fix: "Remove one of them.",
  },
  HAMUR_E5804: {
    title: "A locale domain is set with an isr route rule",
    messages: [
      'i18n: locales[].domain cannot be used with an isr route rule on the <preset> preset ("<pattern>"); its ISR cache keys on the path, not the host',
    ],
    cause:
      "A locale has a `domain` and an `isr` route rule is set on a preset whose ISR cache keys on the path, not the host.",
    fix: "Remove the `isr` rule, or the domains.",
  },
  HAMUR_E5805: {
    title: "i18n.catalog is set with a static preset",
    messages: ["i18n.catalog needs a server preset (static has no server to load the catalog)"],
    cause: "`i18n.catalog` is set and the preset is `static`, which has no server to load it.",
    fix: "Use a server preset, or remove `i18n.catalog`.",
  },
  HAMUR_E5806: {
    title: "An i18n option has an invalid value",
    cause: "An `i18n` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5807: {
    title: "A locale message has a syntax error",
    cause: "A locale message has a syntax error. The message is the parser's.",
    fix: "Fix the message.",
  },
  HAMUR_E5808: {
    title: "A message argument is used as two types",
    messages: ["argument <q> is used as both <known> and <kind>"],
    cause: "A message uses an argument as two types, for example as a number and as a date.",
    fix: "Use one type for the argument.",
  },
  HAMUR_E5809: {
    title: "A locale file key is empty or contains a dot",
    messages: [
      'key "<key>" must not be empty or contain "."',
      'key "<key>" contains "."; "." nests keys ({ "a": { "b": … } } is "a.b"), so use a key without it and put the text in the value: "Type to search": "Type to search..."',
    ],
    cause:
      "A key of a locale file is empty or has a `.` in it. A dot separates the levels of the keys, so a sentence that ends in `...` cannot be a key.",
    fix: 'Use a short key without a dot and put the text in the value: `"Type to search": "Type to search..."`.',
  },
  HAMUR_E5810: {
    title: "A locale file value is neither a string nor an object",
    messages: ['"<key>" must be a string or an object'],
    cause: "A value of a locale file is neither a string nor an object.",
    fix: "Make it a message string or a group of messages.",
  },
  HAMUR_E5811: {
    title: "A locale file is not a JSON object",
    messages: ["must be a JSON object"],
    cause:
      "A locale file holds the messages of one locale as keys and values, and its top level is an array, a string or another value.",
    fix: "Make the file an object.",
  },
  HAMUR_E5812: {
    title: "A locale file is not valid JSON",
    messages: ["invalid JSON (<as>)"],
    cause: "`@hamur/i18n` parses each locale file as JSON at build, and the file has a syntax error.",
    fix: "Fix the file.",
  },
  HAMUR_E5813: {
    title: "A locale file defines a key twice",
    messages: ['"<twice>" is defined twice'],
    cause: "A locale file defines one key twice.",
    fix: "Keep one.",
  },
  HAMUR_E5814: {
    title: "The i18n.catalog file does not exist",
    cause: "The file named by `i18n.catalog` does not exist.",
    fix: "Fix the path, or create the file.",
  },
  HAMUR_E5815: {
    title: "The i18n.catalog file does not export defineCatalog",
    messages: ["<relative> must export default defineCatalog({ … })"],
    cause: "The `i18n.catalog` file has no `export default defineCatalog({ … })`.",
    fix: "Export the catalog as default.",
  },
  HAMUR_E5816: {
    title: "A route name contains the route-copy separator",
    messages: ['i18n: route name "<record>" (<shown>) contains "___", which route copies use'],
    cause: "A route name has `___`, which the localized copies of routes use.",
    fix: "Rename the route.",
  },
  HAMUR_E5817: {
    title: "i18n.pages names a route that does not exist",
    messages: ['i18n.pages: no route named "<name>"'],
    cause: "Each key of `i18n.pages` is the name of a page route, and no route of the app has that name.",
    fix: "Fix the route name.",
  },
  HAMUR_E5818: {
    title: "i18n.pages names a locale that is not in i18n.locales",
    messages: ['i18n.pages.<name>: "<code>" is not in i18n.locales'],
    cause: "`i18n.pages.<route>` has a locale code that is not in `i18n.locales`.",
    fix: "Fix the code, or add the locale.",
  },
  HAMUR_E5819: {
    title: "An i18n.pages path is not a route path",
    messages: ['i18n.pages.<name>.<code> "<path>" must be a route path starting with "/"'],
    cause: "An `i18n.pages` path does not start with `/`.",
    fix: "Write a route path with a leading `/`.",
  },
  HAMUR_E5820: {
    title: "An i18n.pages path does not keep the params of its route",
    messages: ['i18n.pages.<name>.<code> "<path>" must keep the params of "<record>" (<names>)'],
    cause: "A localized path answers for the same page, so it must have the same dynamic params as the route's path.",
    fix: "Keep every param of the route in the path.",
  },
  HAMUR_E5821: {
    title: "Two localized route copies have one path",
    messages: ['i18n: route copy "<entry>" (<entry>) clashes with "<other>" (<other>, <shown>)'],
    cause: "Two localized copies of routes have the same path.",
    fix: "Give one another path.",
  },
  HAMUR_E5822: {
    title: "A message key has an empty segment",
    messages: ['key "<key>" must not have an empty segment'],
    cause: "A message key has an empty segment, for example `a..b`.",
    fix: "Fix the key.",
  },
  HAMUR_E5823: {
    title: "A message key is added under a message",
    messages: ['"<parts>" is a message, so "<key>" cannot be added'],
    cause: "`hamur i18n extract` would add a key below a key that is a message.",
    fix: "Rename one of the keys.",
  },
  HAMUR_E5824: {
    title: "A message key is added over a group of messages",
    messages: ['"<key>" is a group of messages, not a message'],
    cause: "`hamur i18n extract` would add a message at a key that is a group of messages.",
    fix: "Rename one of the keys.",
  },
  HAMUR_E5825: {
    title: "hamur i18n extract gets --check and --prune together",
    messages: ["--check and --prune cannot be used together"],
    cause: "`hamur i18n extract` is run with `--check` and `--prune` both.",
    fix: "Use one of them.",
  },
  HAMUR_E5826: {
    title: "hamur i18n extract --prune finds dynamic keys",
    messages: ["--prune needs every key to be static; fix the dynamic keys above"],
    cause:
      "`hamur i18n extract --prune` found a key that is not a string literal, so it cannot tell which keys are used.",
    fix: "Make the keys static, as the lines above the message show.",
  },
  HAMUR_E5827: {
    title: "A locale message has a tag the default locale's message lacks",
    messages: ['<where> "<key>": tag <<tag>> is not in the default locale\'s message'],
    cause: "A message of a locale has a tag that the message of the default locale does not have.",
    fix: "Make the messages use the same tags.",
  },
  HAMUR_E5828: {
    title: "A locale message has an argument the default locale's message lacks",
    messages: ['<where> "<key>": argument "<name>" is not in the default locale\'s message'],
    cause: "A message of a locale has an argument that the message of the default locale does not have.",
    fix: "Make the messages use the same arguments.",
  },
  HAMUR_E5829: {
    title: "A locale message argument has another type than the default locale's",
    messages: ['<where> "<key>": argument "<name>" is <kind>, the default locale\'s message has <expected>'],
    cause: "An argument of a message has another type than in the default locale's message.",
    fix: "Use the same type.",
  },
  HAMUR_W5830: {
    title: "A locale file's keys differ from the default locale's",
    messages: ["i18n: <text>"],
    cause: "A locale file has keys that the default locale's file lacks, or lacks keys it has. The message names them.",
    fix: "Add or remove the keys so the files match.",
  },
  HAMUR_W5831: {
    title: "The i18n build finds a locale file or message key it cannot use fully",
    messages: ["i18n: <text>"],
    cause: "The i18n build found a locale file or key it cannot use fully. The message names it.",
    fix: "Fix the file or key.",
  },
  HAMUR_W5832: {
    title: 'The root path is prerendered, so detect.redirect "root" never runs',
    messages: ['i18n: "/" is prerendered, so detect.redirect "root" never runs for it'],
    cause: '`/` is prerendered, so `detect.redirect: "root"` never runs for it.',
    fix: "Do not prerender `/`, or remove the option.",
  },
  HAMUR_W5833: {
    title: "site.url is not set, so i18n writes no hreflang or canonical links",
    messages: ["[hamur] site.url is not set; hreflang and canonical links are not written"],
    cause: "`site.url` is not set, so no `hreflang` or canonical links are written.",
    fix: "Set `site.url`.",
  },
  HAMUR_W5834: {
    title: "no_prefix prerenders only the default locale",
    cause: "The strategy is `no_prefix` and prerender is on, so only the default locale is prerendered.",
    fix: "Use a prefix strategy if you want every locale prerendered.",
  },
  HAMUR_E5901: {
    title: "An icon option has an invalid value",
    cause: "An `icon` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5902: {
    title: "An icon:collections entry is not Iconify JSON",
    messages: ['icon:collections: collections["<prefix>"] must be Iconify JSON, { prefix, icons }'],
    cause: "An entry of the `icon:collections` hook is not Iconify JSON.",
    fix: "Pass `{ prefix, icons }`.",
  },
  HAMUR_E5903: {
    title: "appConfig.icon.customize is a function",
    messages: [
      "appConfig.icon.customize is a function, and the app config is sent to the browser as data; pass customize as a prop of Icon",
    ],
    cause: "`appConfig.icon.customize` is a function. The app config is sent to the browser as data.",
    fix: "Pass `customize` as a prop of `Icon`.",
    retired: true,
  },
  HAMUR_E5904: {
    title: "The client icon bundle is over its size limit",
    cause: "The icons bundled into the client are over the size limit.",
    fix: "Bundle fewer icons, or raise the limit. The message says by how much.",
  },
  HAMUR_E5905: {
    title: "A custom icon file is not an SVG",
    messages: ["not an SVG file (no <svg> element)"],
    cause: "A custom icon file has no `<svg>` element.",
    fix: "Use an SVG file.",
  },
  HAMUR_E5906: {
    title: "A custom icon name is not a valid name",
    messages: ['icon name "<name>" must match <NAME_PATTERN>'],
    cause: "A custom icon name does not match the allowed pattern.",
    fix: "Rename the file.",
  },
  HAMUR_E5907: {
    title: "Two custom icons have one name",
    messages: ['icon name "<name>" is also the name of <origin>'],
    cause: "Two custom icon files give one icon name.",
    fix: "Rename one.",
  },
  HAMUR_E6001: {
    title: "An image option has an invalid value",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6002: {
    title: "image.sources.blob is set without @hamur/blob",
    messages: ['image.sources.blob needs "@hamur/blob" in modules'],
    cause: "`image.sources.blob` is set and `@hamur/blob` is not in `modules`.",
    fix: "Install `@hamur/blob` and add it to `modules`.",
  },
  HAMUR_E6003: {
    title: "An image.prerender source is not found",
    messages: ['image: image.prerender "<entry>": source "<entry>" not found'],
    cause: "A source listed in `image.prerender` is not found.",
    fix: "Fix the source, or add the file.",
  },
  HAMUR_E6004: {
    title: "A prerendered image variant fails to build",
    cause: "A prerendered image variant failed to build. The message gives the failure.",
    fix: "Fix the source image or the option the message names.",
  },
  HAMUR_W6005: {
    title: "image.sources.blob is set on a preset that transforms at build",
    messages: [
      "image.sources.blob needs run-time transforms; the <hamur> preset transforms at build, so blob sources are served untransformed",
    ],
    cause:
      "`image.sources.blob` is set on a preset that transforms images at build, so blob sources are served untransformed.",
    fix: "Use a preset that transforms at run time, or remove the source.",
  },
  HAMUR_W6006: {
    title: 'image.format "avif" is set with the hamur provider',
    messages: ['the hamur provider makes no AVIF; image.format "avif" is used by the other providers only'],
    cause: '`image.format: "avif"` is set with the `hamur` provider, which makes no AVIF.',
    fix: "Use another provider, or another format.",
  },
  HAMUR_W6007: {
    title: "A file in an image source directory is not an image source",
    messages: [
      '<key> is not an image source: a path with ":" cannot be a storage key',
      "<key> is not an image source: <replace>",
    ],
    cause: "A file in an image source folder cannot be used as an image source.",
    fix: "Rename it, as the message says, or move it out of the folder.",
  },
  HAMUR_E6008: {
    title: "An image under an access rule would be public once optimized",
    messages: [
      'Route rule "<found>" <key> does not protect the variants of <source> (in <url>), which are public files; use the "none" provider for this image',
      'Route rule "<found>" <key> does not protect <path>, which the <service> image service reads itself; move the image out of public/ or set image.provider to "none"',
    ],
    cause:
      "An image has a `basicAuth` or `ipRestriction` route rule, and this preset serves its optimized form where the rule does not run.",
    fix: "Use the `none` provider for the image, or a preset that transforms at run time.",
  },
  HAMUR_E6101: {
    title: "An og-image option has an invalid value",
    cause: "An `ogImage` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6102: {
    title: "An og-image template file name does not start with an upper-case letter",
    messages: ["og-image: <path>: a template name starts with an upper-case letter"],
    cause: "The name of a template file in `app/og/` does not start with an upper-case letter.",
    fix: "Rename the file.",
  },
  HAMUR_E6103: {
    title: "Two og-image templates have one name",
    messages: ['og-image: two templates named "<name>": <earlier>, <path>'],
    cause: "Two template files in `app/og/` give one template name.",
    fix: "Rename one.",
  },
  HAMUR_E6104: {
    title: "An og-image template file exports no template",
    messages: [
      "og-image: <path> must export default defineOgTemplate(…)",
      "og-image: <path> must export a default component",
    ],
    cause:
      "A template file does not have a default export: `defineOgTemplate(…)` in a `.ts` file, a component in the other files.",
    fix: "Export the template as default.",
  },
  HAMUR_E6105: {
    title: "ogImage.template is not a template in app/og/",
    messages: ['ogImage.template "<options>" is not a template in app/og/ (have: <templates>)'],
    cause: "`ogImage.template` names a template that is not in `app/og/`.",
    fix: "Use one of the templates the message lists.",
  },
  HAMUR_E6106: {
    title: "A runtimeConfig key reads the og-image signing secret",
    messages: ["runtimeConfig.<key> reads <SECRET_NAME>, which signs the og-image URLs; rename the key"],
    cause: "A `runtimeConfig` key reads the environment variable that holds the secret signing og-image URLs.",
    fix: "Rename the key.",
    retired: true,
  },
  HAMUR_E6107: {
    title: "The built wrangler.json lacks the Browser Rendering binding of og-image",
    cause: "The built `wrangler.json` has no Browser Rendering binding, and `ogImage.runtime.cloudflare` names one.",
    fix: "Add the binding to the wrangler config.",
  },
  HAMUR_E6108: {
    title: "An og-image font cannot be downloaded",
    messages: ['og-image: font "<entry>": could not download <url>: <response>'],
    cause: "A font of `ogImage.fonts` cannot be downloaded.",
    fix: "Check the network, or put the file in `public/fonts/`.",
  },
  HAMUR_E6109: {
    title: "An og-image font is found in no provider",
    messages: ['og-image: font "<name>" not found in @hamur/fonts providers or public/fonts/'],
    cause: "A font of `ogImage.fonts` is neither in the providers of `@hamur/fonts` nor in `public/fonts/`.",
    fix: "Fix the name, or add the file to `public/fonts/`.",
  },
  HAMUR_W6110: {
    title: "ogImage.runtime has no effect on the preset",
    cause: "`ogImage.runtime` has no effect on the preset. The message says why.",
    fix: "Remove the option, or use a preset it applies to.",
  },
  HAMUR_E6201: {
    title: "A pwa option has an invalid value",
    cause: "A `pwa` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6202: {
    title: "A pwa icon source file does not exist",
    messages: ["<at> does not exist"],
    cause: "The source file of a pwa icon does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E6203: {
    title: "A pwa icon source is not a PNG, JPEG or WebP file",
    messages: ["<at> is not a PNG, JPEG or WebP file"],
    cause: "The source file of a pwa icon is not a PNG, JPEG or WebP image.",
    fix: "Use one of those.",
  },
  HAMUR_E6204: {
    title: "A pwa icon source is not square",
    messages: ["<at> is <size>x<size>; an app icon is square"],
    cause: "The source of a pwa icon is not square.",
    fix: "Use a square image.",
  },
  HAMUR_E6205: {
    title: "A pwa icon source is smaller than its largest size",
    messages: ["<at> is <size>x<size>; the largest size, <largest>, needs a source at least that large"],
    cause: "The source of a pwa icon is smaller than the largest icon size.",
    fix: "Use a larger image.",
  },
  HAMUR_E6301: {
    title: "A scripts option has an invalid value",
    messages: [
      "<path> must be an object (got <shown>)",
      "<path>.<key> is not a flag; cookie and authorization are always removed",
      "<path>.<key> is not a flag; use <PRIVACY_FLAGS>",
    ],
    cause: "A `scripts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6302: {
    title: "Two scripts entries load one script",
    messages: [
      'scripts.globals.<name> loads "<key>", as scripts.globals.<first> does; a script is loaded once, under one name',
      'scripts.globals.<global> loads "<src>", as scripts.registry.<name> does; a script is loaded once, under one name',
    ],
    cause: "Two entries of `scripts` load one script. A script is loaded once, under one name.",
    fix: "Keep one entry.",
  },
  HAMUR_E6303: {
    title: "A scripts.globals name is also a scripts.registry name",
    messages: ["<path> is also a scripts.registry name; a name loads one script"],
    cause: "A name in `scripts.globals` is also a name in `scripts.registry`.",
    fix: "Rename one.",
  },
  HAMUR_E6304: {
    title: "Two scripts.globals names are overridden by one environment variable",
    messages: ["scripts.globals.<other> and scripts.globals.<name> are both overridden by <variable>; rename one"],
    cause: "Two names in `scripts.globals` are overridden by the same environment variable.",
    fix: "Rename one name.",
    retired: true,
  },
  HAMUR_E6305: {
    title: "A scripts.bundle URL cannot be downloaded",
    messages: ['scripts.bundle "<url>": could not download (<result>)'],
    cause: "A URL in `scripts.bundle` cannot be downloaded.",
    fix: "Check the URL and the network.",
  },
  HAMUR_E6306: {
    title: "A bundled script does not match its integrity pin",
    messages: ['scripts.bundle "<url>": the downloaded file does not match the integrity "<pin>"'],
    cause: "The file downloaded for `scripts.bundle` does not match the integrity value given for it.",
    fix: "Fix the integrity value, or the URL.",
  },
  HAMUR_E6307: {
    title: "A script proxy entry has an invalid vendor or upstream",
    messages: [
      'scripts: <name>.proxy.vendor "<vendor>" must match /^[a-z0-9][a-z0-9-]*$/',
      "scripts: <name>.proxy.upstream must be a list of https URLs",
    ],
    cause:
      "A script proxy entry has a `vendor` that is not lowercase letters, digits and `-`, or an `upstream` that is not a list of https URLs.",
    fix: "Fix the entry.",
  },
  HAMUR_E6308: {
    title: "Two script entries proxy one vendor",
    messages: ['scripts: <other> and <name> both proxy "<vendor>"; a vendor is one entry'],
    cause:
      "A vendor's proxy is one route under the app's origin, so two entries proxying it would claim the same path.",
    fix: "Keep one.",
  },
  HAMUR_E6309: {
    title: "A scripts:registry entry has the wrong shape",
    messages: [
      'scripts:registry: entries["<name>"] must be a registry entry { name, schema, script, use, trigger, hosts }',
    ],
    cause: "An entry added with the `scripts:registry` hook is not `{ name, schema, script, use, trigger, hosts }`.",
    fix: "Write it in that shape.",
  },
  HAMUR_E6310: {
    title: "A scripts:registry entry has no from",
    messages: [
      "scripts.registry.<name> names an entry added by scripts:registry without from; set from to the module that default-exports it, which the client imports",
    ],
    cause: "A `scripts.registry` name uses an entry added by `scripts:registry` without `from`.",
    fix: "Set `from` to the module that default-exports the entry, which the client imports.",
  },
  HAMUR_E6311: {
    title: "A scripts:registry entry has a relative from",
    messages: ['scripts:registry: entries["<name>"].from "<from>" must be an absolute path or a package specifier'],
    cause: "An entry of the `scripts:registry` hook has a `from` that is a relative path.",
    fix: "Use an absolute path or a package name.",
  },
  HAMUR_W6312: {
    title: "The scripts collection proxy needs a server preset",
    messages: ["the collection proxy needs a server preset"],
    cause: "The scripts collection proxy needs a server, and the preset has none.",
    fix: "Use a server preset.",
  },
  HAMUR_E6401: {
    title: "A seo.linkChecker option has an invalid value",
    cause: "A `seo.linkChecker` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6402: {
    title: "A seo.sitemap option has an invalid value",
    cause: "A `seo.sitemap` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6403: {
    title: "A seo.robots option has an invalid value",
    cause: "A `seo.robots` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6404: {
    title: "A seo.llms option has an invalid value",
    cause: "A `seo.llms` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6405: {
    title: "A seo.schemaOrg option has an invalid value",
    messages: [
      "seo.schemaOrg must be a boolean or an object (got <show>)",
      "seo.schemaOrg.<key> is not an option",
      "seo.schemaOrg.identity must be an object whose @type is Organization, Person or LocalBusiness (got <show>)",
    ],
    cause:
      "`seo.schemaOrg` is not a boolean or an object, has an unknown key, or has an `identity` that is not an object with `@type` `Organization`, `Person` or `LocalBusiness`.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6406: {
    title: "seo.schemaOrg.identity sets @id",
    messages: ["seo.schemaOrg.identity.@id is set by @hamur/seo; remove it"],
    cause: "`seo.schemaOrg.identity` sets `@id`. The module sets it.",
    fix: "Remove `@id`.",
  },
  HAMUR_E6407: {
    title: "The link checker found errors under failOnError",
    messages: ["[seo] link checker found <errors> error<errors> (seo.linkChecker.failOnError)"],
    cause: "The link checker found errors and `seo.linkChecker.failOnError` is on.",
    fix: "Fix the links the checker reports, or turn `failOnError` off.",
  },
  HAMUR_E6408: {
    title: "A seo.sitemap source is not the route of a GET handler",
    messages: ['seo.sitemap.sources[<index>] "<source>" is not the route of a GET handler'],
    cause: "An entry of `seo.sitemap.sources` is not the route of a GET handler.",
    fix: "Fix the route, or write a handler for it.",
  },
  HAMUR_W6409: {
    title: "robots.txt is not at the origin's root",
    messages: [
      'app.baseURL is "<baseURL>": crawlers read robots.txt only at the origin\'s root, so <baseURL>robots.txt is not read',
    ],
    cause: "`app.baseURL` is not `/`. Crawlers read `robots.txt` at the root of the origin only.",
    fix: "Serve `robots.txt` at the origin's root, outside the app.",
  },
  HAMUR_W6410: {
    title: "The SEO link checker finds problems",
    cause: "The link checker found problems in the links of the pages, and `failOnError` is off.",
    fix: "Fix the links the message lists.",
  },
  HAMUR_W6411: {
    title: "site.url is not set for the sitemap",
    messages: ["site.url is not set; <PATH> needs HAMUR_SITE_URL at run time"],
    cause: "`site.url` is not set, so the sitemap needs `HAMUR_SITE_URL` at run time.",
    fix: "Set `site.url`, or `HAMUR_SITE_URL`.",
  },
  HAMUR_W6412: {
    title: "/llms.txt renders many pages per refresh",
    messages: ["/llms.txt renders <pages> pages per refresh; seo.llms.exclude narrows the list"],
    cause: "`/llms.txt` renders many pages each time it refreshes.",
    fix: "Narrow the list with `seo.llms.exclude`.",
  },
  HAMUR_E6601: {
    title: "A Vite plugin uses an API that @hamur/vite-compat does not provide",
    messages: ['vite plugin "<plugin>": <what> is not available in @hamur/vite-compat'],
    cause: "A Vite plugin used an API that `@hamur/vite-compat` does not provide.",
    fix: "Use another plugin, or write the transform as a Hamur module.",
  },
  HAMUR_E6602: {
    title: "A Vite plugin emits an asset with no file extension",
    messages: ['vite plugin "<plugin>": this.emitFile name "<name>" needs an extension'],
    cause: "A Vite plugin called `this.emitFile` with a name that has no file extension.",
    fix: "Fix the plugin, or use another.",
  },
  HAMUR_E6603: {
    title: "A Vite plugin asks for the file name of an asset that was not emitted",
    messages: ['vite plugin "<plugin>": this.getFileName("<ref>") names no emitted file'],
    cause: "A Vite plugin called `this.getFileName` for a reference that was not emitted.",
    fix: "Fix the plugin, or use another.",
  },
  HAMUR_W6604: {
    title: "A Vite plugin's config() returns a key Hamur does not read",
    messages: ['vite plugin "<plugin>": config() returned <key>, which Hamur does not read'],
    cause: "A Vite plugin's `config()` returned a key that Hamur does not read. The key has no effect.",
    fix: "Nothing to change, or configure Hamur directly.",
  },
  HAMUR_W6605: {
    title: "A Vite plugin has a hook that @hamur/vite-compat does not run",
    messages: ['vite plugin "<plugin>": <hook> is not run by @hamur/vite-compat'],
    cause:
      "`@hamur/vite-compat` runs the hooks that map onto Hamur's build; a dev-server, output or chunk hook such as `configureServer` or `renderChunk` is never called.",
    fix: "Use another plugin if the hook matters.",
  },
  HAMUR_W6606: {
    title: "A Vite plugin resolves every import",
    messages: [
      'vite plugin "<plugin>" resolves every import, so each edit reloads the page. A resolveId hook filter avoids it',
    ],
    cause:
      "A Vite plugin's `resolveId` hook sees every import. On a hot update Bun's dev bundler then runs the imports of an edited module again, a second copy of the UI library among them, so `hamur dev` reloads the page instead.",
    fix: "Add a filter to the `resolveId` hook.",
  },
  HAMUR_E6701: {
    title: "A mail option has an invalid value",
    cause: "A `mail` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6702: {
    title: "A build has no mail transport",
    messages: ["@hamur/mail needs mail.transport on the <preset> preset; outbox is for hamur dev and tests"],
    cause: "`mail.transport` is not set, and only `hamur dev` and tests fall back to the `outbox` transport.",
    fix: "Set `mail.transport` to the transport the deployment sends with, such as `smtp` or `resend`.",
  },
  HAMUR_E6703: {
    title: "@hamur/mail is used without site.url",
    messages: ["@hamur/mail needs site.url: a mail holds absolute links"],
    cause:
      "A mail is read outside the site, so its links and its Message-ID need the site's origin, and `site.url` is not set.",
    fix: "Set `site.url` in `hamur.config.ts`, or `HAMUR_SITE_URL` in the build's environment.",
  },
  HAMUR_W6704: {
    title: "A build writes mail to the outbox",
    messages: ["mail.transport is outbox in a build: messages are written to <dir> and never sent"],
    cause: "`mail.transport` is `outbox` in a build, so every message lands in files and none is delivered.",
    fix: "Set `mail.transport` to a sending transport, and keep `outbox` in the `$development` block.",
  },
  HAMUR_E6705: {
    title: "An SMTP port Workers do not use",
    messages: ["mail.transport smtp on the <preset> preset uses ports 465 or 587; Workers refuse port 25 (got <port>)"],
    cause: "`mail.transport.port` is not 465 or 587, the ports SMTP uses on Cloudflare Workers.",
    fix: "Set `mail.transport.port` to 587 (STARTTLS) or 465 (TLS), whichever the relay offers.",
  },
  HAMUR_E6706: {
    title: "The mail outbox on a preset without files",
    messages: ["mail.transport outbox writes files, which the <preset> preset has none of"],
    cause: "The `outbox` transport writes each message to files, and Cloudflare Workers have no file system.",
    fix: "Set `mail.transport` to a sending transport, and keep `outbox` in the `$development` block.",
  },
  HAMUR_W6707: {
    title: "A mail template has a style block",
    messages: ["<file> has a <style> block; mail clients drop it, so write styles inline"],
    cause: "The template's styles are in a `<style>` block, which mail clients remove from a message.",
    fix: "Write each style in the element's `style` attribute and remove the block.",
  },
  HAMUR_E6708: {
    title: "The Cloudflare mail transport on another preset",
    messages: ['mail.transport cloudflare runs on the cloudflare preset only (got "<preset>")'],
    cause:
      "The `cloudflare` transport sends through a Worker's `send_email` binding, which only the `cloudflare` preset has.",
    fix: "Build for the `cloudflare` preset, or set `mail.transport` to `smtp` or an HTTP provider.",
  },
  HAMUR_E6709: {
    title: "A mail binding the wrangler config does not declare",
    messages: [
      'mail.transport.binding "<name>" is not a send_email binding of the app\'s wrangler config; add send_email: [{ name: "<name>" }]',
    ],
    cause: "`mail.transport.binding` names a binding that the app's wrangler config has no `send_email` entry for.",
    fix: 'Add `send_email: [{ "name": "<name>" }]` to the wrangler config, or set `mail.transport.binding` to a declared one.',
  },
  HAMUR_W6710: {
    title: "DKIM keys on a mail transport that does not read them",
    messages: ["mail.dkim is read by the smtp transport only"],
    cause: "`mail.dkim` is set, and `mail.transport` is not `smtp`. The HTTP providers and Cloudflare sign themselves.",
    fix: "Remove `mail.dkim` and set up DKIM at the provider, or send through `smtp`.",
  },
  HAMUR_E6711: {
    title: "sendMail got an invalid message",
    cause:
      "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6712: {
    title: "sendMail names a template that does not exist",
    cause: "`template` is not the name of a file in `app/mail/`.",
    fix: "Use a name from the list in the message, or write the template.",
  },
  HAMUR_E6713: {
    title: "@hamur/mail has no transport in this run",
    messages: ["@hamur/mail has no mail.transport in this run"],
    cause: "The run has no `mail.transport` and is not one that falls back to `outbox`.",
    fix: "Set `mail.transport`.",
  },
  HAMUR_E6714: {
    title: "The send_email binding of the Cloudflare mail transport is not in env",
    cause: "The `cloudflare` transport found no value for its binding in the Worker's `env`.",
    fix: "Declare the binding in `send_email` of the wrangler config, and set `mail.transport.binding` to its name.",
  },
  HAMUR_E6715: {
    title: "mail.dkim.privateKey is not a PKCS #8 RSA key",
    messages: ["mail.dkim.privateKey must be a PKCS #8 RSA private key in PEM"],
    cause: "The key of `mail.dkim` is not a PEM that holds a PKCS #8 RSA private key.",
    fix: "Give a PKCS #8 RSA private key in PEM.",
  },
  HAMUR_E6716: {
    title: "@hamur/mail/test has no outbox to read",
    cause: "The test did not run `setup()` of `hamur/test`, so the outbox's folder is unknown.",
    fix: "Call `setup()` in the file, or run the tests with `hamur/test/preload`.",
  },
  HAMUR_E6801: {
    title: "A notifications option has an invalid value",
    cause: "A `notifications` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6802: {
    title: "A notification file without defineNotification",
    messages: ["<file> must default-export defineNotification({ ... })"],
    cause: "A file of `server/notifications/` does not export a notification as its default export.",
    fix: "Export `defineNotification({ ... })` as the default, or start the file's name with `_` if it is a helper.",
  },
  HAMUR_E6803: {
    title: "A notification without a channel",
    messages: ["<file> has no channel: give it mail, database, broadcast or webhook"],
    cause: "The options of `defineNotification` hold none of the channels, so the notification would reach nobody.",
    fix: "Add a channel function, such as `mail: (input) => ({ subject, template, props })`.",
  },
  HAMUR_E6804: {
    title: "A mail channel without @hamur/mail",
    messages: ["<file>: the mail channel needs @hamur/mail in modules"],
    cause: "The notification has a `mail` channel and the app has no `@hamur/mail` to send it.",
    fix: "Add `@hamur/mail` to `modules`, or remove the `mail` channel.",
  },
  HAMUR_E6805: {
    title: "A database channel without its table",
    messages: [
      '<file>: the database channel needs @hamur/db and the table "notifications" in db "default"; add a migration that creates it',
    ],
    cause: "The notification has a `database` channel and the app has no table to keep it in.",
    fix: "Add `@hamur/db` to `modules` and the table `notifications` to a migration, or remove the `database` channel.",
  },
  HAMUR_E6806: {
    title: "A broadcast channel on a preset that does not publish",
    messages: [
      "<file>: the broadcast channel needs a preset that publishes (bun, node, cloudflare)",
      '<file>: the broadcast channel needs cloudflare.websocket: "durable"',
    ],
    cause:
      'The notification has a `broadcast` channel and the preset has no publish and subscribe, as `cloudflare` with `cloudflare.websocket: "worker"` has none.',
    fix: 'Build for `bun`, `node` or `cloudflare` with `"durable"` sockets, or remove the `broadcast` channel.',
  },
  HAMUR_E6807: {
    title: "A notification name with other characters",
    messages: ['<file>: a notification name segment holds A-Z, a-z, 0-9, _ and - (got "<segment>")'],
    cause:
      "A notification is named by its path below `server/notifications/`, and a folder or file there has a character that a name cannot have.",
    fix: "Rename the folder or file.",
  },
  HAMUR_E6808: {
    title: "Notification options the build cannot read",
    messages: ["<file>: the options of defineNotification are written out (the build reads them)"],
    cause:
      "The build reads a notification's channels from the keys of its options without running the file, and a spread or a computed key hides them.",
    fix: "Write each channel as a key of the object.",
  },
  HAMUR_E6809: {
    title: "The notifications table lacks a column",
    messages: ['@hamur/notifications: table "notifications" has no column "<column>"'],
    cause: "A notification has a `database` channel, and the migrations create its table without a column it needs.",
    fix: "Add a migration that gives the table the column, as the `@hamur/notifications` reference lists it.",
  },
  HAMUR_E6810: {
    title: "A function of @hamur/notifications got an invalid argument",
    cause:
      "`defineNotification`, `listNotifications` or a recipient got a value it does not accept. The message names the call and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6811: {
    title: "The input of a notification is refused by its schema",
    cause: "`notify` got an input that the notification's `input` schema does not accept.",
    fix: "Pass an input that fits the schema. The message names the first issue.",
  },
  HAMUR_E6812: {
    title: "A notification channel gave nothing to send",
    cause: "The function of a channel returned `undefined`.",
    fix: "Return the message the channel sends.",
  },
  HAMUR_E6813: {
    title: "A notification function needs the database channel",
    cause:
      "A call reads or writes the inbox of a notification, and no notification of the app has the `database` channel.",
    fix: "Add the `database` channel to the notification that fills the inbox.",
  },
  HAMUR_E6814: {
    title: "The app names a notification that does not exist",
    cause: "A call names a notification that is no file of the `notifications` folder of `server/`.",
    fix: "Use a name from the list in the message.",
  },
  HAMUR_E6815: {
    title: "The webhook secret of a recipient is not whsec_ and base64",
    cause: "A recipient's webhook secret does not start with `whsec_` or its key is not base64.",
    fix: "Give `whsec_` followed by the base64 of the key.",
  },
  HAMUR_E6816: {
    title: "The webhook URL of a recipient is refused",
    cause: "The URL is not one a server may call: it is not https, or it points at a private address.",
    fix: "Use a public https URL.",
  },
  HAMUR_E6817: {
    title: "@hamur/notifications/test has no deliveries to read",
    cause: "The test did not run `setup()` of `hamur/test`, so the deliveries' folder is unknown.",
    fix: "Call `setup()` in the file, or run the tests with `hamur/test/preload`.",
  },
  HAMUR_E7001: {
    title: "A package Tailwind needs is not installed",
    messages: ['@hamur/tailwind needs "<name>" installed in the app'],
    cause:
      "The app lists `@hamur/tailwind`, and `tailwindcss`, `@tailwindcss/node` or `@tailwindcss/oxide` does not resolve from its root.",
    fix: "Run `bun add tailwindcss @tailwindcss/node @tailwindcss/oxide`.",
  },
  HAMUR_E7002: {
    title: "The installed tailwindcss is not version 4",
    messages: ["@hamur/tailwind needs tailwindcss 4; found <version>"],
    cause: "The `tailwindcss` that resolves from the app's root is of another major than 4.",
    fix: "Run `bun add tailwindcss@4`.",
  },
} as const satisfies Record<string, DiagnosticRow>

export type DiagnosticCode = keyof typeof DIAGNOSTICS

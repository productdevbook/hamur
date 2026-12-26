import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E0001: {
    title: "More than one adapter is installed",
    message: "Several Hamur adapters found: {found}. {hint}",
    cause:
      "More than one `@hamur/adapter-<library>` package is in the app's `dependencies` or `devDependencies`, and `framework` is not set in the config. Hamur cannot tell which library the app uses.",
    fix: "Remove the adapters the app does not use, or set `framework` in `hamur.config.ts` to the one it does.",
  },
  HAMUR_E0002: {
    title: "No adapter is installed",
    message:
      "No Hamur adapter found (looked for @hamur/adapter-react, @hamur/adapter-vue, @hamur/adapter-preact, @hamur/adapter-svelte, @hamur/adapter-solid, @hamur/adapter-html, @hamur/adapter-angular and @hamur/adapter-qwik in dependencies and devDependencies). {hint}",
    cause:
      "No `@hamur/adapter-<library>` package is in the app's `dependencies` or `devDependencies`, and `framework` is not set in the config.",
    fix: "Install one adapter, for example `bun add @hamur/adapter-react`, or set `framework` in `hamur.config.ts`.",
  },
  HAMUR_E0003: {
    title: "A local layer cannot be found",
    message: 'Cannot find the layer "{entry}" from {from}',
    cause:
      "An `extends` entry that is a local path points at a folder that does not exist, counting from the file that lists it.",
    fix: "Fix the path, or install the package if the entry names one. A local layer is a folder with `hamur.config.ts`, `app/` or `server/`.",
    retired: true,
  },
  HAMUR_E0004: {
    title: "An extends entry has the wrong shape",
    message: "extends[{index}] must be a string or [string, {{ auth?: string; install?: boolean }}]",
    cause: "An entry of `extends` is neither a string nor a `[string, options]` pair.",
    fix: 'Write each layer as a string, or as `["github:owner/repo", { auth, install }]` for a remote layer.',
    retired: true,
  },
  HAMUR_E0005: {
    title: "A local layer is given remote layer options",
    message: "extends[{index}]: options are for remote layers (github:, gitlab:, https:)",
    cause:
      "A local layer is written as `[path, options]`. Only remote layers (`github:`, `gitlab:`, `https:`) take options.",
    fix: "Write the local layer as a plain string, or remove the options.",
    retired: true,
  },
  HAMUR_E0006: {
    title: "A remote layer's auth is not a string",
    message: "extends[{index}]: auth must be a string",
    cause: "The `auth` option of a remote layer is not a string.",
    fix: "Set `auth` to the token as a string, for example `process.env.LAYER_TOKEN`.",
    retired: true,
  },
  HAMUR_E0007: {
    title: "A remote layer's install is not a boolean",
    message: "extends[{index}]: install must be a boolean",
    cause: "The `install` option of a remote layer is not a boolean.",
    fix: "Set `install` to `true` or `false`, or remove it.",
    retired: true,
  },
  HAMUR_E0008: {
    title: "--config names a file that is not .ts, .js or .mjs",
    message: "--config must name a .ts, .js or .mjs file (got {configFile})",
    usage: true,
    cause: "The `--config` flag names a file whose extension is not `.ts`, `.js` or `.mjs`.",
    fix: "Pass a config file with one of those extensions.",
  },
  HAMUR_E0009: {
    title: "The config file does not exist",
    message: "Config file not found: {file}",
    cause: "The file given with `--config` does not exist.",
    fix: "Fix the path, or create the file.",
  },
  HAMUR_E0010: {
    title: "--set has no key=value",
    message: "--set needs key=value (got {raw})",
    usage: true,
    cause: "A `--set` flag has no `=` in it.",
    fix: "Write `--set key=value`, for example `--set server.port=4000`.",
  },
  HAMUR_E0011: {
    title: "A key=value setting cannot be parsed",
    message: "--set {raw}: {parsed}",
    cause:
      "A `--set` value, or a line of an rc file, has a key that cannot be read as a config path or a value that cannot be parsed. The message after the colon says which.",
    fix: "Fix the key or the value named in the message.",
  },
  HAMUR_E0012: {
    title: "--set names a $ block",
    message: "--set {first}: blocks are read from the config file",
    usage: true,
    cause:
      "A `--set` key starts with `$`. The `$production` and `$development` blocks are read from the config file only.",
    fix: "Put the block in `hamur.config.ts` and set the key there.",
    retired: true,
  },
  HAMUR_E0013: {
    title: "--set names a key the command line cannot change",
    message: "--set {first}: {FIXED_BY_SET}",
    usage: true,
    cause: "A `--set` key is `rootDir` or `dev`. The root is the command's argument and `dev` is set by the command.",
    fix: "Pass the root as the `[root]` argument; run `hamur dev` for development.",
  },

  HAMUR_E0014: {
    title: "The config file fails to load",
    message: "Cannot load {basename}:\n{describeLoadFailure}",
    cause:
      "Importing `hamur.config.ts` (or `.js`, `.mjs`) threw. The lines after the colon say why, for example a syntax error or a missing import.",
    fix: "Fix the error the message shows, then run the command again.",
  },
  HAMUR_E0015: {
    title: "The config file does not export defineConfig",
    message: "{basename} exports {what}; export a function: export default defineConfig(() => ({{ … }}))",
    cause:
      "The config file ran but its default export is not what `defineConfig` returns. A config has one form, a function of the config context.",
    fix: "Export the config with `export default defineConfig(() => ({ … }))`; `hamur migrate config` rewrites an object into it.",
  },

  HAMUR_E0016: {
    title: "The root directory does not exist",
    message: "Root directory not found: {rootDir}",
    cause: "The root directory given to `hamur upgrade` or `hamur cleanup` does not exist.",
    fix: "Pass a directory that exists, or run the command from the app's folder.",
  },
  HAMUR_E0017: {
    title: "The root is not a directory",
    message: "Root is not a directory: {rootDir}",
    cause: "The root given to a command is a file, not a folder.",
    fix: "Pass the folder that holds the app's `package.json`.",
  },
  HAMUR_E0018: {
    title: "The config holds invalid values",
    message: "Invalid config ({file}):\n{problems}",
    cause: "The merged config has one or more values the schema refuses. Each problem is a line under the first.",
    fix: "Fix every line the message lists. Each line names the key and what it expects.",
  },
  HAMUR_E0019: {
    title: "app.head.titleTemplate is a function in the config",
    message:
      "app.head.titleTemplate must be a string in hamur.config.ts; use useHead({{ titleTemplate }}) for a function",
    cause:
      "`app.head.titleTemplate` is a function in `hamur.config.ts`. A function cannot be written to the build's data.",
    fix: 'Use a string in the config, such as `"%s - My app"`. Use `useHead({ titleTemplate })` in a page or plugin for a function.',
  },
  HAMUR_E0020: {
    title: "A vercel or netlify option has the wrong type",
    message: "{option} must be {expected}{got}",
    cause: "`vercel.functions`, `vercel.config`, `netlify.functions` or `netlify.config` is not an object.",
    fix: "Make the option an object, or remove it.",
  },
  HAMUR_E0021: {
    title: "experimental.svelteAsync is set without svelte",
    message:
      'experimental.svelteAsync needs svelte as the framework or in experimental.islandLibraries (framework is "{framework}")',
    cause:
      "`experimental.svelteAsync` is set, but svelte is neither the app's framework nor in `experimental.islandLibraries`.",
    fix: "Remove the option, use `@hamur/adapter-svelte`, or list svelte in `experimental.islandLibraries`.",
  },
  HAMUR_E0022: {
    title: "experimental.reactCompiler is set without react",
    message:
      'experimental.reactCompiler needs react as the framework or in experimental.islandLibraries (framework is "{framework}")',
    cause:
      "`experimental.reactCompiler` is set, but react is neither the app's framework nor in `experimental.islandLibraries`.",
    fix: "Remove the option, use `@hamur/adapter-react`, or list react in `experimental.islandLibraries`.",
  },
  HAMUR_E0023: {
    title: "The react option is set without the react adapter",
    message: 'react needs the react adapter (framework is "{framework}")',
    cause: "The `react` option is set, but the app's adapter is not react.",
    fix: "Remove the option, or use `@hamur/adapter-react`.",
  },
  HAMUR_E0024: {
    title: "Trusted Types are on with the solid adapter",
    message:
      "server.csp.trustedTypes is not supported with @hamur/adapter-solid: solid-js assigns template strings to innerHTML without a Trusted Types policy",
    cause:
      "`server.csp.trustedTypes` is on and the adapter is solid. solid-js assigns template strings to `innerHTML` without a Trusted Types policy, so the browser would block the page.",
    fix: "Turn `server.csp.trustedTypes` off for a solid app.",
    retired: true,
  },
  HAMUR_E0025: {
    title: "Client trace reports are on without server tracing",
    message: "server.clientReports.traces needs server.tracing",
    cause:
      "`server.clientReports.traces` is on, but `server.tracing` is not. Client trace reports have no server trace to join.",
    fix: "Set `server.tracing`, or turn `server.clientReports.traces` off.",
  },
  HAMUR_E0026: {
    title: "Hash pages with strict-dynamic need build.sri",
    message: "server.csp.strictDynamic on hash pages needs build.sri; set build.sri or server.csp.strictDynamic: false",
    cause:
      "`server.csp.strictDynamic` is on for pages that use script hashes, and `build.sri` is `false`. A hash page needs the integrity hashes of its scripts.",
    fix: "Remove `build.sri: false`, or set `server.csp.strictDynamic: false`.",
  },
  HAMUR_E0027: {
    title: "Inline styles are on while the CSP refuses them",
    message:
      "build.inlineStyles needs 'unsafe-inline' in style-src or server.csp.mode \"nonce\": the hash of an inline style is not written",
    cause:
      "`build.inlineStyles` is on, but the CSP does not allow the styles it inlines: `style-src` has no `'unsafe-inline'` and `server.csp.mode` is not `\"nonce\"`. The hash of an inline style is not written.",
    fix: "Add `'unsafe-inline'` to `style-src`, set `server.csp.mode` to `\"nonce\"`, or turn `build.inlineStyles` off.",
  },
  HAMUR_E0028: {
    title: "An inline client bundle needs ssr: false and the static preset",
    message: 'build.clientBundle "inline" needs ssr: false and the static preset',
    cause:
      '`build.clientBundle: "inline"` is set, but the app is rendered on the server or the preset is not `static`. An inline bundle is a single HTML file.',
    fix: "Set `ssr: false` and use the `static` preset, or choose another `build.clientBundle`.",
  },
  HAMUR_E0029: {
    title: "An inline client bundle needs hash history",
    message: 'build.clientBundle "inline" needs app.history "hash"',
    cause:
      '`build.clientBundle: "inline"` is set and `app.history` is not `"hash"`. A single file has no other URLs to load.',
    fix: 'Set `app.history` to `"hash"`.',
  },
  HAMUR_E0030: {
    title: "Lazy route discovery is on with a single client bundle",
    message: 'build.clientBundle {bundle} needs app.routeDiscovery "initial": lazy discovery loads route chunks',
    cause:
      "A single client bundle (`build.clientBundle` other than the default) is set with lazy route discovery. Lazy discovery loads route chunks, which a single bundle does not have.",
    fix: 'Set `app.routeDiscovery` to `"initial"`, or use the default client bundle.',
  },
  HAMUR_E0031: {
    title: "A runtime base URL needs a preset that serves its own files",
    message:
      "experimental.runtimeBaseURL needs a preset that serves its own files (bun, node); preset {resolved} does not",
    cause: "`experimental.runtimeBaseURL` is set with a preset that does not serve its own files.",
    fix: "Use the `bun` or `node` preset, or remove the option.",
  },
  HAMUR_E0032: {
    title: "The SPA loading template file does not exist",
    message: "app.spaLoadingTemplate file not found: {named}",
    cause: "`app.spaLoadingTemplate` names a file that does not exist.",
    fix: "Fix the path, or create the file.",
  },
  HAMUR_E0033: {
    title: "The dotenv file does not exist",
    message: "Dotenv file not found: {file}",
    cause: "A dotenv file named by the command line or the config does not exist.",
    fix: "Create the file or fix its name.",
  },
  HAMUR_E0034: {
    title: "The mode is not a valid name",
    message: 'Invalid mode "{mode}"; use letters, digits, "-" and "_", not starting with "-"',
    usage: true,
    cause:
      "The mode (`--mode`) has characters other than letters, digits, `-` and `_`, or starts with `-`. The mode is part of the `.env.<mode>` file name.",
    fix: "Use a mode such as `staging`.",
  },
  HAMUR_E0035: {
    title: "An rc file line has no key=value",
    message: "expected key=value (got {line})",
    cause: "A line of an rc file is not `key=value`, a comment or empty.",
    fix: "Write the line as `key=value`.",
  },
  HAMUR_E0036: {
    title: "An rc file sets a key that belongs in the config",
    message: "{parsed} cannot be set in an rc file; it holds developer settings ({RC_KEYS}); set it in hamur.config.ts",
    cause: "An rc file sets a key that is not one of the developer settings it allows.",
    fix: "Set the key in `hamur.config.ts`. The message lists the keys the rc file accepts.",
  },
  HAMUR_E0037: {
    title: "An rc file cannot be read",
    message: "Cannot read {shown}: {error}",
    cause: "An rc file exists, but reading it failed. The message ends with the system's reason.",
    fix: "Fix the file's permissions or its type, then run the command again.",
  },
  HAMUR_E0038: {
    title: "The redirects file cannot be read",
    message: "redirects: cannot read {shown} ({as})",
    cause:
      "The redirects file named in the config cannot be read. The message gives the system's code, for example `ENOENT`.",
    fix: "Fix the path in the redirects option, or create the file.",
  },
  HAMUR_E0039: {
    title: "A redirect's from is not an app path",
    message: 'from {from} must be an app path starting with "/"',
    cause: "A redirect's `from` does not start with `/`.",
    fix: "Write `from` as an app path such as `/old`.",
  },
  HAMUR_E0040: {
    title: "A redirect's from has a query",
    message: "from {from} has a query; a redirect matches the path only",
    cause: "A redirect's `from` has a `?` query. A redirect matches the path only.",
    fix: "Remove the query from `from`.",
  },
  HAMUR_E0041: {
    title: "A redirect's from is a pattern",
    message: "from {from} is not an exact path; use routeRules for patterns",
    cause: "A redirect's `from` holds a pattern (`*`, `:name`). The redirects file takes exact paths.",
    fix: "Use `routeRules` for a pattern.",
  },
  HAMUR_E0042: {
    title: "A redirect's to has a wildcard",
    message: "to {to} has a wildcard; use routeRules for patterns",
    cause: "A redirect's `to` holds a `*` wildcard.",
    fix: "Write the exact target, or use `routeRules` for a pattern.",
  },
  HAMUR_E0043: {
    title: "A redirect's status is not a redirect status",
    message: "status {status} is not a redirect status; use 301, 302, 307 or 308",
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
    message: "to {to} holds a control character, which a Location header cannot carry",
    cause: "A redirect's `to` holds a control character. A `Location` header cannot carry one.",
    fix: "Remove the character from `to`.",
  },
  HAMUR_E0046: {
    title: "A redirect's to holds a lone surrogate",
    message: "to {to} holds a lone surrogate, which a Location header cannot carry",
    cause: "A redirect's `to` holds a lone surrogate character, which cannot be written to a header.",
    fix: "Fix the text of `to`.",
  },
  HAMUR_E0047: {
    title: "A redirect is listed twice",
    message: "{from} is listed twice ({kind} {first} and {number})",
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
    message: "{shown} must hold an array of {{ from, to, status? }}",
    cause: "The redirects JSON file holds something other than an array.",
    fix: "Make the file one array of `{ from, to, status? }` objects.",
  },
  HAMUR_E0050: {
    title: "A redirects JSON entry has the wrong shape",
    message: "{place} must be {{ from: string, to: string, status?: 301 | 302 | 307 | 308 }}",
    cause: "An entry of the redirects JSON file is not `{ from: string, to: string, status? }`.",
    fix: "Fix the entry named in the message.",
  },
  HAMUR_E0051: {
    title: "The redirects CSV file has a wrong header",
    message: "the header must be from,to or from,to,status",
    cause: "The first line of the redirects CSV file is not `from,to` or `from,to,status`.",
    fix: "Start the file with one of those headers.",
  },
  HAMUR_E0052: {
    title: "A redirects CSV line has the wrong number of fields",
    message: "{place} must hold {header}",
    cause: "A line of the redirects CSV file has more or fewer fields than its header.",
    fix: "Give every line the fields of the header.",
  },
  HAMUR_E0053: {
    title: "A remote layer spec is malformed",
    message: 'Layer "{entry}" must be {value}:{owner}/{repo}[/{subdir}][#{ref}]',
    cause: "A remote layer in `extends` is not written as `<provider>:<owner>/<repo>[/<subdir>][#<ref>]`.",
    fix: "Write it in that form, for example `github:owner/repo/layer#main`.",
    retired: true,
  },
  HAMUR_E0054: {
    title: "A remote layer URL is not a valid https URL",
    message: 'Layer "{display}" is not a valid https: URL',
    cause: "A remote layer with an `https:` spec has a URL that cannot be parsed, or whose scheme is not `https:`.",
    fix: "Write a valid `https://` URL.",
    retired: true,
  },
  HAMUR_E0055: {
    title: "A remote layer URL holds credentials",
    message: 'Layer "{display}" has credentials in its URL; pass the token as auth',
    cause: "The URL of a remote layer has a user name or password in it.",
    fix: "Remove the credentials from the URL and give the token with the `auth` option.",
    retired: true,
  },
  HAMUR_E0056: {
    title: "A remote layer cannot be downloaded",
    message: 'Cannot download the layer "{display}": {value}',
    cause: "Fetching the archive of a remote layer failed. The message ends with the reason, such as an HTTP status.",
    fix: "Check the spec, the network and the token (`auth`), then try again.",
    retired: true,
  },
  HAMUR_E0057: {
    title: "A remote layer archive is too large to download",
    message: 'Cannot download the layer "{display}": the archive is larger than {value} bytes',
    cause: "The archive of a remote layer is larger than the download limit.",
    fix: "Use a smaller layer, or a subfolder of the repository (`github:owner/repo/layer`).",
    retired: true,
  },
  HAMUR_E0058: {
    title: "A remote layer archive is too large unpacked",
    message: 'Layer archive "{display}" is larger than {value} bytes unpacked',
    cause: "The unpacked archive of a remote layer is larger than the unpacked limit.",
    fix: "Use a smaller layer.",
    retired: true,
  },
  HAMUR_E0059: {
    title: "A remote layer archive holds too many files",
    message: 'Layer archive "{display}" has more than {value} files',
    cause: "A remote layer's archive holds more files than the limit.",
    fix: "Use a smaller layer.",
    retired: true,
  },
  HAMUR_E0060: {
    title: "A remote layer archive holds an unsafe path",
    message: 'Layer archive "{display}" has an unsafe path "{value}"',
    cause: "A path in a remote layer's archive is absolute or leaves the layer with `..`. The archive is refused.",
    fix: "Use a layer whose archive holds only paths below its folder.",
    retired: true,
  },
  HAMUR_E0061: {
    title: "A remote layer archive holds a link",
    message: 'Layer archive "{display}" has a symbolic or hard link "{value}"',
    cause: "A remote layer's archive holds a symbolic or hard link. The archive is refused.",
    fix: "Remove the link from the layer's repository.",
    retired: true,
  },
  HAMUR_E0062: {
    title: "A remote layer archive holds an entry that is not a file or a folder",
    message: 'Layer archive "{display}" has "{value}", which is not a file or a folder',
    cause: "A remote layer's archive holds an entry that is not a regular file or a folder.",
    fix: "Remove the entry from the layer's repository.",
    retired: true,
  },
  HAMUR_E0063: {
    title: "A remote layer archive holds no layer",
    message: 'Layer archive "{display}" has no hamur.config.ts, app/ or server/ at its root',
    cause:
      "A remote layer's archive has no `hamur.config.ts`, `app/` or `server/` at its root (or in the subfolder named in the spec).",
    fix: "Point the spec at the folder that is the layer.",
    retired: true,
  },
  HAMUR_E0064: {
    title: "A remote layer cannot be written to disk",
    message: 'Layer "{display}": cannot write {path} ({reasonOf})',
    cause: "Hamur could not write the unpacked layer to disk. The message ends with the system's reason.",
    fix: "Check the permissions and free space of the layer cache folder.",
    retired: true,
  },
  HAMUR_E0065: {
    title: "A remote layer's package.json is not valid JSON",
    message: 'Layer "{display}": package.json is not valid JSON ({reasonOf})',
    cause: "A remote layer has a `package.json` that is not valid JSON.",
    fix: "Fix the file in the layer's repository.",
    retired: true,
  },
  HAMUR_E0066: {
    title: "A remote layer's install fails",
    message: 'Layer "{display}": bun install exited {code}',
    cause: "`install: true` is set for a remote layer and `bun install` in its folder exited with an error.",
    fix: "Run `bun install` in the layer's folder to see the error, or set `install: false`.",
    retired: true,
  },
  HAMUR_E0067: {
    title: "A flag has no value",
    message: "{flag} needs a value",
    usage: true,
    cause: "A command-line flag that takes a value is the last argument, or is followed by another flag.",
    fix: "Give the flag a value, for example `--port 4000`.",
  },
  HAMUR_E0068: {
    title: "A command gets an argument it does not take",
    message: "Unexpected argument: {argument}",
    usage: true,
    cause: "A command got a positional argument it does not take.",
    fix: "Remove the argument.",
  },
  HAMUR_E0069: {
    title: "--log-level is not a log level",
    message: "--log-level must be one of {LEVELS} (got {logLevel})",
    usage: true,
    cause: "The value of `--log-level` is not one of the levels the message lists.",
    fix: "Use one of the listed levels.",
  },
  HAMUR_E0070: {
    title: "The CLI cannot edit the config file",
    message: "{reason}; add {entry} to {key} in hamur.config.ts yourself",
    cause:
      "`hamur module add` could not edit `hamur.config.ts` itself, because its config function does not return an object literal the command can read, or the file exports an object. The message gives the reason first.",
    fix: "Add the entry to the list named in the message by hand.",
  },
  HAMUR_E0071: {
    title: "--docker is used with a preset other than bun or node",
    message: "--docker needs the bun or node preset",
    cause:
      "`--docker` writes a Dockerfile that runs the server output with Bun or Node, and the other presets build for a platform that runs the output itself.",
    fix: "Use the `bun` or `node` preset, or leave `--docker` out.",
  },
  HAMUR_E0072: {
    title: "--open is not an app path",
    message: '--open must be a path starting with "/" (got {open})',
    usage: true,
    cause: "The value of `--open` does not start with `/`.",
    fix: "Pass an app path such as `--open /about`.",
  },
  HAMUR_E0073: {
    title: "A command has no such subcommand",
    message: 'Unknown command "hamur {group}{sub}"; use {commands}',
    usage: true,
    cause: "A command that has subcommands got one it does not know.",
    fix: "Use a subcommand the message lists.",
  },
  HAMUR_E0074: {
    title: "hamur audit finds no prerendered HTML",
    message: "No prerendered HTML in .output/public; run hamur generate first",
    cause: "`hamur audit` reads the prerendered HTML in `.output/public`, and the folder has none.",
    fix: "Run `hamur generate` first.",
  },
  HAMUR_E0075: {
    title: "--archive is combined with --watch",
    message: "--archive cannot be combined with --watch",
    usage: true,
    cause: "`--archive` is used together with `--watch`.",
    fix: "Use one of them.",
  },
  HAMUR_E0076: {
    title: "--docker is combined with --watch",
    message: "--docker cannot be combined with --watch",
    usage: true,
    cause: "`--docker` is used together with `--watch`.",
    fix: "Use one of them.",
  },
  HAMUR_E0077: {
    title: "--analyze is given an unknown format",
    message: "--analyze takes html or json (got {mode})",
    usage: true,
    cause: "`--analyze` is given a value other than `html` or `json`.",
    fix: "Use `--analyze=html` or `--analyze=json`.",
  },
  HAMUR_E0078: {
    title: "--insights is used without --analyze=html",
    message: "--insights needs --analyze=html",
    usage: true,
    cause: "`--insights` reads the analysis that `--analyze=html` writes; without that mode there is none to read.",
    fix: "Add `--analyze=html`.",
  },
  HAMUR_E0079: {
    title: "The --insights file does not exist",
    message: "--insights {file} does not exist",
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
    message: "--check-links is a hamur build flag; hamur generate checks links while it prerenders",
    usage: true,
    cause: "`--check-links` is passed to `hamur generate`, which checks links while it prerenders anyway.",
    fix: "Remove the flag, or use `hamur build --check-links`.",
  },
  HAMUR_E0083: {
    title: "--routes matches no page",
    message: "--routes {values} matches no page",
    cause: "None of the page routes matches the value of `--routes`.",
    fix: "Pass a route of the app, such as `--routes /about`.",
  },
  HAMUR_E0084: {
    title: "hamur typecheck runs under Yarn Plug'n'Play",
    message:
      "Yarn Plug'n'Play is not supported by hamur typecheck (it looks for node_modules/{checker}); set nodeLinker: node-modules",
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
    message: "{package} in {directory} has no {bin} binary",
    cause: "The package of the type checker is installed, but its `package.json` has no `bin` entry for the checker.",
    fix: "Reinstall the package, or install a version that has the binary.",
  },
  HAMUR_E0087: {
    title: "The type checker finds no Node on PATH",
    message: "{checker} needs Node ≥ 26 on PATH (the only node found is Bun's, under which it checks nothing)",
    cause:
      "The type checker needs Node 26 or later on `PATH`. The only `node` found is the one Bun provides, and under it the checker checks nothing.",
    fix: "Install Node 26 or later and put it on `PATH`.",
  },
  HAMUR_E0088: {
    title: "hamur typecheck finds no tsconfig.json",
    message: "{tsconfig} does not exist; hamur typecheck checks the project it describes (hamur init writes one)",
    cause: "`hamur typecheck` checks the project a `tsconfig.json` describes, and the app has none.",
    fix: "Create `tsconfig.json`; `hamur init` writes one.",
  },
  HAMUR_E0089: {
    title: "The output was built with another mode",
    message:
      "{config} was built with --mode {built}; run `hamur preview --mode {built}` or rebuild with --mode {options}",
    cause: "The folder was built with one `--mode` and `hamur preview` is given another.",
    fix: "Run `hamur preview --mode <built mode>`, or build again with the mode you want.",
  },
  HAMUR_E0090: {
    title: "The preset has no local preview runner",
    message: 'hamur preview --check has no local runner for the "{preset}" preset; its preview command is: {command}',
    cause:
      "`hamur preview --check` runs the output on this machine, and the preset has no local runner. The message names the preset's own preview command.",
    fix: "Run the preset's preview command from the message.",
  },
  HAMUR_E0091: {
    title: "A static output has no index.html to preview",
    message: "Nothing to preview: {publicDir} has no index.html. Run `hamur generate` first",
    cause: "The `static` output has no `index.html` in its public folder.",
    fix: "Run `hamur generate` first.",
  },
  HAMUR_E0092: {
    title: "The server entry to preview does not exist",
    message: "Nothing to preview: {entry} does not exist. Run `hamur build` first",
    cause: "The server entry of the build does not exist.",
    fix: "Run `hamur build` first.",
  },
  HAMUR_E0093: {
    title: "The preview archive cannot be read",
    message: 'Cannot read archive "{file}": {reason}',
    cause: "The archive given to `hamur preview` cannot be opened or unpacked. The message ends with the reason.",
    fix: "Check that the file is a `.tar.gz` made with `hamur build --archive`.",
  },
  HAMUR_E0094: {
    title: "The preview archive holds an unsafe path",
    message: 'Archive "{file}" has an unsafe path {value}',
    cause: "A path in the preview archive is absolute or leaves the folder with `..`. The archive is refused.",
    fix: "Build the archive again with `hamur build --archive`.",
  },
  HAMUR_E0095: {
    title: "The preview archive holds a link",
    message: 'Archive "{file}" has a symbolic or hard link {value}',
    cause: "The preview archive holds a symbolic or hard link. The archive is refused.",
    fix: "Build the archive again with `hamur build --archive`.",
  },
  HAMUR_E0096: {
    title: "The preview archive holds an entry that is not a file or a folder",
    message: 'Archive "{file}" has an entry that is not a file or a folder {value}',
    cause: "The preview archive holds an entry that is not a regular file or a folder.",
    fix: "Build the archive again with `hamur build --archive`.",
  },
  HAMUR_E0097: {
    title: "The preview archive is too large unpacked",
    message: 'Archive "{file}" is larger than {value} bytes unpacked',
    cause: "The unpacked preview archive is larger than the limit.",
    fix: "Preview the build output folder instead of the archive.",
  },
  HAMUR_E0098: {
    title: "The preview archive holds too many files",
    message: 'Archive "{file}" has more than {value} files',
    cause: "The preview archive holds more files than the limit.",
    fix: "Preview the build output folder instead of the archive.",
  },
  HAMUR_E0099: {
    title: "The preview archive does not exist",
    message: "Archive not found: {path}",
    cause: "The archive path given to `hamur preview` does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E0100: {
    title: "The preview archive has no hamur.json",
    message: 'Archive "{file}" has no hamur.json at its root',
    cause: "The preview archive has no `hamur.json` at its root, so it is not a Hamur build.",
    fix: "Make the archive with `hamur build --archive`.",
  },
  HAMUR_E0101: {
    title: "--port is not a port number",
    message: "Invalid {flag}: {value}",
    usage: true,
    cause: "The value of `--port` is not an integer from 0 to 65535.",
    fix: "Pass a port number.",
  },
  HAMUR_E0102: {
    title: "The command needs a module that is not installed",
    message: "hamur {command} needs {package} (bun add {package}, then add its call to use)",
    cause: "`hamur i18n` runs code of `@hamur/i18n`, which cannot be resolved from the app.",
    fix: "Install `@hamur/i18n` and add `i18n()` to `use`.",
  },
  HAMUR_E0103: {
    title: "hamur inspect has no file",
    message: "hamur inspect needs a file such as app/pages/index.vue",
    usage: true,
    cause: "`hamur inspect` is run without a file.",
    fix: "Pass a file such as `app/pages/index.vue`.",
  },
  HAMUR_E0104: {
    title: "--target is neither client nor server",
    message: '--target must be "client" or "server" (got {target})',
    usage: true,
    cause: "The value of `--target` is not `client` or `server`.",
    fix: "Use one of the two.",
  },
  HAMUR_E0105: {
    title: "hamur inspect names a file that is not a module of the app",
    message: "hamur inspect: {file} is not a module of this app",
    cause: "The file given to `hamur inspect` is not a module of the app.",
    fix: "Pass a page, layout, plugin or other source file of the app.",
  },
  HAMUR_E0106: {
    title: "hamur docs is given an invalid topic",
    message: "Invalid topic {topic}",
    usage: true,
    cause: "The topic given to `hamur docs` has a segment with characters that are not plain, or is `.` or `..`.",
    fix: "Pass a topic like `routing` or `deploy/bun`.",
  },
  HAMUR_E0107: {
    title: "hamur warm has no valid origin",
    message: "hamur warm needs an origin such as https://example.com{got}",
    usage: true,
    cause: "`hamur warm` is run without an origin, or the origin is not a URL.",
    fix: "Pass an origin such as `https://example.com`.",
  },
  HAMUR_E0108: {
    title: "--concurrency is not a positive integer",
    message: "--concurrency must be a positive integer (got {value})",
    usage: true,
    cause: "The value of `--concurrency` is not a positive integer.",
    fix: "Pass a number such as `--concurrency 4`.",
  },
  HAMUR_E0109: {
    title: "The hamur warm paths file cannot be read",
    message: "Cannot read {file}",
    cause: "The file given to `hamur warm --routes` cannot be read.",
    fix: "Fix the path and its permissions.",
  },
  HAMUR_E0110: {
    title: "A hamur warm path does not start with /",
    message: "a path must start with / (got {line})",
    cause: "A line of the file given to `hamur warm --routes` does not start with `/`.",
    fix: "Write every path with a leading `/`.",
  },
  HAMUR_E0111: {
    title: "hamur warm finds no build",
    message: "Run hamur build first",
    cause: "`hamur warm` reads the routes in `hamur.json` of the build output, and the output has none.",
    fix: "Run `hamur build` first, or pass `--routes` with a file.",
  },
  HAMUR_E0112: {
    title: "npm_config_registry is not an http or https URL",
    message: "npm_config_registry must be an http or https URL (got {url})",
    cause:
      "The environment variable `npm_config_registry` is set to something that is not an `http:` or `https:` URL. `hamur upgrade` reads the registry from it.",
    fix: "Set it to the registry's URL, or unset it.",
  },
  HAMUR_E0113: {
    title: "The package registry cannot be reached",
    message: "Cannot reach {registry}: {reason}",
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
    message: 'hamur has no tag "{wanted}"',
    cause: "The version given to `hamur upgrade --to` is a dist-tag the `hamur` package does not have.",
    fix: "Use a tag the registry lists, such as `latest`, or a version number.",
  },
  HAMUR_E0116: {
    title: "The registry answers a dist-tag with something that is not a version",
    message: "{registry} answered the {wanted} tag of hamur with {version}, which is not a version",
    cause: "The registry's answer for a dist-tag is not a version number.",
    fix: "Use a version number with `--to`, or ask the registry's owner.",
  },
  HAMUR_E0117: {
    title: "hamur has no such version",
    message: 'hamur has no version "{version}"',
    cause: "The version given to `hamur upgrade --to` is not published.",
    fix: "Use a version the registry has.",
  },
  HAMUR_E0118: {
    title: "There is no build to deploy",
    message: "Nothing to deploy: {infoFile} does not exist. Run `hamur build` first",
    cause: "`hamur deploy` reads `hamur.json` of the build output, and it does not exist.",
    fix: "Run `hamur build` first.",
  },
  HAMUR_E0119: {
    title: "The build to deploy was made with --routes",
    message: "{relative} was built with --routes {info}; build again without --routes before deploying",
    cause: "The output was built with `--routes`, so it holds some of the pages only.",
    fix: "Build again without `--routes`, then deploy.",
  },
  HAMUR_E0120: {
    title: "The preset has no deploy command",
    message: 'The "{name}" preset has no deploy command; see the deploy page for {name}',
    cause: "The preset the build used has no deploy command in `hamur deploy`.",
    fix: "Deploy with the tool of the platform; the deploy page of the preset says how.",
  },
  HAMUR_E0121: {
    title: "The deploy CLI is not on PATH",
    message: "{cli} not found on PATH; install it or run: {bunxLine}",
    cause: "The command line tool that deploys the output (the platform's CLI) is not on `PATH`.",
    fix: "Install it, or run the command the message prints.",
  },
  HAMUR_E0122: {
    title: "hamur module add is given a local path",
    message: "hamur module add takes a package name; list a local file in use yourself",
    usage: true,
    cause: "The argument of `hamur module add` is a path. The command adds packages.",
    fix: "Pass a package name, or add the local file to `use` by hand.",
  },
  HAMUR_E0123: {
    title: "hamur module add is given an invalid package name",
    message: "Invalid package name {name}; use a name as npm writes it, such as @acme/seo or some-module",
    usage: true,
    cause: "The package name given to `hamur module add` is not a valid npm name.",
    fix: "Write the name as npm does, such as `@acme/seo` or `some-module`.",
  },
  HAMUR_E0124: {
    title: "The module does not support the app's library",
    message: "{package} supports {libraries}; this app uses {framework}",
    cause: "The module's registry entry lists the libraries it works with, and the app's library is not one of them.",
    fix: "Pick a module that supports the app's library.",
  },
  HAMUR_E0125: {
    title: "hamur module add has no module name",
    message: "hamur module add needs a module name",
    usage: true,
    cause: "`hamur module add` is run without a module name.",
    fix: "Pass the name of the module.",
  },
  HAMUR_E0126: {
    title: "The root has no package.json",
    message: "No package.json in {root}",
    cause: "The root has no `package.json`. `hamur module add` and `hamur upgrade` change it.",
    fix: "Run the command in the app's folder, or pass the folder.",
  },
  HAMUR_E0127: {
    title: "The app's package.json is not valid JSON",
    message: "{file} holds invalid JSON: {error}",
    cause: "The `package.json` of the app is not valid JSON. The message ends with the parser's reason.",
    fix: "Fix the file.",
  },
  HAMUR_E0128: {
    title: "The package manager is not on PATH",
    message: "Install failed: {manager} is not on PATH; {state}run {command}",
    cause:
      "The package manager the command runs to install packages (`bun`, `npm`, `pnpm` or `yarn`) is not on `PATH`. The files were already written.",
    fix: "Install the package manager, or run the install command the message names.",
  },
  HAMUR_E0129: {
    title: "The package install exits with an error",
    message: "Install failed: {command} exited with {code}{then}",
    cause: "The package manager exited with an error. The files were already written.",
    fix: "Run the install command yourself and read its error.",
  },
  HAMUR_E0130: {
    title: "--json is passed to a command other than hamur module search",
    message: "--json is for hamur module search",
    cause: "`--json` is passed to a `hamur module` command other than `search`.",
    fix: "Remove the flag, or use `hamur module search --json`.",
    retired: true,
  },
  HAMUR_E0131: {
    title: "--dry-run or --no-install is passed to a command other than hamur module add",
    message: "--dry-run and --no-install are for hamur module add",
    usage: true,
    cause: "`--dry-run` or `--no-install` is passed to a `hamur module` command other than `add`.",
    fix: "Remove the flag.",
  },
  HAMUR_E0132: {
    title: "package.json changes while hamur upgrade runs",
    message: "{file} changed while hamur upgrade ran; nothing was written, run it again",
    cause: "`package.json` changed while `hamur upgrade` was running, so the command did not overwrite it.",
    fix: "Run `hamur upgrade` again.",
  },
  HAMUR_E0133: {
    title: "package.json depends on no Hamur package",
    message: "No hamur or @hamur/* package in {file}",
    cause: "`package.json` lists no `hamur` or `@hamur/*` package.",
    fix: "Run the command in the app's folder.",
  },
  HAMUR_E0134: {
    title: "The hamur dependency has no version range",
    message: "hamur in {file} is not a version range ({range}); hamur upgrade changes version ranges only",
    cause:
      "The `hamur` entry of `package.json` is a path, tag or workspace entry, not a version range. `hamur upgrade` reads the version to move from in that range, and changes version ranges only.",
    fix: "Change the versions by hand, or write `hamur` as a range such as `^1.2.0`.",
  },
  HAMUR_E0135: {
    title: "The registry answers with no package document",
    message: "{registry} did not answer with a package for {name}",
    cause: "The registry answered, but not with a package document for the package.",
    fix: "Check the registry URL (`npm_config_registry`).",
  },
  HAMUR_E0136: {
    title: "The target version is older than the installed one",
    message:
      "{name} {version} is older than {current} in package.json; run hamur upgrade --to {target} --major to move back",
    cause:
      "The version `hamur upgrade` would move `hamur` to, or the newest version of an `@hamur/*` package that accepts it, is older than the lowest version of its range in `package.json`.",
    fix: "Add `--major` to the command, to move back.",
  },
  HAMUR_E0137: {
    title: "The target version has breaking changes",
    message: "{name} {version} has breaking changes since {current}; read {changelog} and run hamur upgrade --major",
    cause:
      "The version `hamur upgrade` would move a package to is outside the range that keeps the API of the version in `package.json`: a new major, and below 1.0 a new minor (`0.0.9` to `0.1.0`). A patch below 1.0, `0.0.9` to `0.0.10`, needs no flag.",
    fix: "Read the changelog the message names, and [what to do for each version](https://server.hamur.dev/migration#upgrading-from-03-to-04), then run `hamur upgrade --major`.",
  },
  HAMUR_E0138: {
    title: "--json is combined with --markdown or --copy",
    message: "--json cannot be combined with --markdown or --copy",
    cause: "`hamur info --json` is combined with `--markdown` or `--copy`.",
    fix: "Use one output flag.",
    retired: true,
  },
  HAMUR_E0139: {
    title: "The task does not exist",
    message: "Task {q} not found (tasks: {names})",
    cause: "The task name given to `hamur task` is not a task of the app. The message lists the tasks.",
    fix: "Pass one of the listed names.",
  },
  HAMUR_E0140: {
    title: "The task fails",
    message: "Task {q} failed: {message}",
    cause: "The task ran and the server answered with an error. The message ends with the server's message.",
    fix: "Fix the task. The message after the colon is what the task threw.",
  },
  HAMUR_E0141: {
    title: "The running server does not answer the task request",
    message:
      "The server on {origin} did not answer GET {URL} within {PROBE_MS} s; stop it, or pass --port for the hamur dev of this root",
    cause:
      "`hamur task` found a dev server on the port and it did not answer the task request in time. The process on the port may not be this app's `hamur dev`.",
    fix: "Stop the other process, or pass `--port` of the `hamur dev` of this root.",
  },
  HAMUR_E0142: {
    title: "hamur task run has no task name",
    message: "hamur task run needs a task name (hamur task run db:seed)",
    usage: true,
    cause: "`hamur task run` is run without a task name.",
    fix: "Pass the name, for example `hamur task run db:seed`.",
  },
  HAMUR_E0143: {
    title: "--payload is not JSON",
    message: "--payload is not JSON: {as}",
    usage: true,
    cause: "The value of `--payload` is not valid JSON. The message ends with the parser's reason.",
    fix: "Pass JSON, quoted for your shell, for example `--payload '{\"id\":1}'`.",
  },
  HAMUR_E0144: {
    title: "The starter has no template version",
    message: "No template version for {name} in the hamur package.json",
    cause:
      "The `hamur` package's `package.json` has no template version for the starter. Hamur's own package is incomplete.",
    fix: "Install the package again; report it if it persists.",
  },
  HAMUR_E0145: {
    title: "A template cannot be downloaded",
    message: "Cannot download {what}: {detail}",
    cause: "`hamur init` could not download a template or the starter release. The message ends with the reason.",
    fix: "Check the network, the spec and the token, then run the command again.",
  },
  HAMUR_E0146: {
    title: "A template archive is too large to download",
    message: "{label} is larger than {value} bytes",
    cause: "The archive of a template is larger than the download limit.",
    fix: "Use a smaller template, or a subfolder of the repository.",
  },
  HAMUR_E0147: {
    title: "A template archive is too large unpacked",
    message: "{label} is larger than {value} bytes unpacked",
    cause: "The unpacked archive of a template is larger than the limit.",
    fix: "Use a smaller template.",
  },
  HAMUR_E0148: {
    title: "A template archive holds too many files",
    message: "{label} has more than {value} files",
    cause: "The archive of a template has more files than the limit.",
    fix: "Use a smaller template.",
  },
  HAMUR_E0149: {
    title: "A template archive holds an unsafe path",
    message: "{label} has an unsafe path {value}",
    cause: "A path in a template archive is absolute or leaves the folder with `..`. The archive is refused.",
    fix: "Use another template.",
  },
  HAMUR_E0150: {
    title: "A template archive holds a link",
    message: "{label} has a symbolic or hard link {value}",
    cause: "A template archive holds a symbolic or hard link. It is refused.",
    fix: "Remove the link from the template's repository, or use another template.",
  },
  HAMUR_E0151: {
    title: "A template archive holds an entry that is not a file or a folder",
    message: "{label} has {value}, which is not a file or a folder",
    cause: "A template archive holds an entry that is not a regular file or a folder.",
    fix: "Remove the entry from the template's repository, or use another template.",
  },
  HAMUR_E0152: {
    title: "A template spec is malformed",
    message: "Template {spec} must be {value}:<owner>/<repo>[/<path>][#<ref>]",
    usage: true,
    cause: "The `--template` value is not written as `<provider>:<owner>/<repo>[/<path>][#<ref>]`.",
    fix: "Write the template in that form, for example `github:owner/repo/starter#main`.",
  },
  HAMUR_E0153: {
    title: "A template URL holds credentials",
    message: "Template {display} has credentials in its URL",
    usage: true,
    cause: "The URL of a template has a user name or password in it.",
    fix: "Remove the credentials from the URL.",
  },
  HAMUR_E0154: {
    title: "A template URL is not a valid https URL",
    message: "Template {display} is not a valid https: URL",
    usage: true,
    cause: "The URL of a template cannot be parsed, or its scheme is not `https:`.",
    fix: "Write a valid `https://` URL.",
  },
  HAMUR_E0155: {
    title: "A template's package.json is not valid JSON",
    message: "{label} has a package.json that is not valid JSON ({error})",
    cause: "The template has a `package.json` that is not valid JSON.",
    fix: "Fix the file in the template.",
  },
  HAMUR_E0156: {
    title: "The starter release lacks the library's folder",
    message: "{release} has no {starter}/{framework}/package.json",
    cause: "The starter release was downloaded, but it has no folder for the app's library.",
    fix: "Choose a library the starter supports, or a template of your own.",
  },
  HAMUR_E0157: {
    title: "A template has no package.json or hamur.config.ts at its root",
    message: "{label} has no package.json or hamur.config.ts at its root",
    cause:
      "The template has neither `package.json` nor `hamur.config.ts` at its root (or the subfolder named in the spec).",
    fix: "Point the spec at the folder that holds the app.",
  },
  HAMUR_E0158: {
    title: "A template holds a file and a file inside it",
    message: "The template has a file {at} and a file inside it, {path}",
    cause: "The template holds a path that is a file, and another path inside that file.",
    fix: "Fix the template so a path is either a file or a folder.",
  },
  HAMUR_E0159: {
    title: "The CLI would write through a symbolic link",
    message: "{path} is a symbolic link; hamur {command} does not write through links",
    cause: "A path the command would write is a symbolic link, and the command does not write through links.",
    fix: "Remove the link, or write the file in another place.",
  },
  HAMUR_E0160: {
    title: "hamur init would write inside a file",
    message: "{at} in {dir} is a file; hamur init would write {path} inside it",
    cause: "A file already exists where `hamur init` needs a folder for a template path.",
    fix: "Remove or rename the file.",
  },
  HAMUR_E0161: {
    title: "hamur init would write a file over a folder",
    message: "{path} in {dir} is a folder; hamur init would write a file there",
    cause: "A folder already exists where `hamur init` would write a file.",
    fix: "Remove or rename the folder.",
  },
  HAMUR_E0162: {
    title: "A template path is outside the app",
    message: "{path} is outside {dir}; hamur init writes only inside the app",
    cause: "A path of the template, resolved against the target folder, leaves the folder.",
    fix: "Use another template.",
  },
  HAMUR_E0163: {
    title: "git init fails",
    message: "git init exited with {code}; the app was written",
    cause: "`git init` exited with an error after the app was written.",
    fix: "Fix the git installation and run `git init` yourself, or leave `--git-init` out.",
  },
  HAMUR_E0164: {
    title: "The starter does not exist",
    message: "Unknown starter {template}; use one of: {starters}",
    usage: true,
    cause: "The starter name given to `hamur init` is not one of the starters. The message lists them.",
    fix: "Use one of the listed names.",
  },
  HAMUR_E0165: {
    title: "--modules is empty",
    message: "--modules needs a comma-separated list of module names",
    usage: true,
    cause: "`--modules` is given an empty value.",
    fix: "Pass a comma-separated list such as `--modules content,seo`.",
  },
  HAMUR_E0166: {
    title: "--modules names an unknown first-party module",
    message: "Unknown module {name}; first-party modules: {FIRST_PARTY_MODULES}; pass a package name for another",
    usage: true,
    cause: "A name in `--modules` is not a first-party module and is not a package name.",
    fix: "Use a name from the list in the message, or pass a package name.",
  },
  HAMUR_E0167: {
    title: "--package-manager is not a known package manager",
    message: '--package-manager must be one of "bun", "npm", "pnpm", "yarn" (got {chosen})',
    usage: true,
    cause: "The value of `--package-manager` is not `bun`, `npm`, `pnpm` or `yarn`.",
    fix: "Use one of the four.",
  },
  HAMUR_E0168: {
    title: "hamur init has no --framework",
    message: "Missing --framework <id> (one of: {ids})",
    usage: true,
    cause: "The app is not made from a remote template, and `--framework` is not given.",
    fix: "Pass `--framework` with one of the listed libraries.",
  },
  HAMUR_E0169: {
    title: "--framework names an unknown library",
    message: "Unknown framework {framework} (one of: {ids})",
    usage: true,
    cause: "The value of `--framework` is not one of the libraries the message lists.",
    fix: "Use one of them.",
  },
  HAMUR_E0170: {
    title: "The starter has no version for the library",
    message: "Starter {chosenTemplate} has no {framework} version; it supports {starter}",
    usage: true,
    cause: "The starter chosen has no version for the library chosen.",
    fix: "Choose a library the message lists, or another starter.",
  },
  HAMUR_E0171: {
    title: "The target folder is not empty",
    message: "{root} is not empty; pass --force to write into it",
    cause: "The target folder has files and `--force` is not given.",
    fix: "Use an empty folder, or pass `--force` to write into it.",
  },
  HAMUR_E0172: {
    title: "hamur add is given an invalid name",
    message: 'Invalid name "{name}"; {rule}',
    usage: true,
    cause:
      "The name given to `hamur add` has a character other than letters, digits and `_ - . [ ] ( ) @`, separated by `/`, or its last segment does not make an export name that starts with a letter.",
    fix: "Use a name made of those characters.",
  },
  HAMUR_E0173: {
    title: "--route or --method is passed to a template other than handler",
    message: "--{flag} is for the handler template",
    usage: true,
    cause:
      "`--route` and `--method` set the route and method of a server handler, so only the `handler` template takes them.",
    fix: "Remove the flag, or use the `handler` template.",
  },
  HAMUR_E0174: {
    title: "--read is passed to a template other than page",
    message: "--read is for the page template",
    usage: true,
    cause: "`--read` names the handler whose data a page shows, so only the `page` template takes it.",
    fix: "Remove the flag, or use the `page` template.",
  },
  HAMUR_E0175: {
    title: "--route is not an app path",
    message: '--route must be a path starting with "/" (got {route})',
    usage: true,
    cause: "The value of `--route` does not start with `/`.",
    fix: "Pass an app path such as `/api/users`.",
  },
  HAMUR_E0176: {
    title: "--method is not an HTTP method",
    message: "--method must be one of {METHODS} (got {method})",
    usage: true,
    cause: "The value of `--method` is not one of the HTTP methods the message lists.",
    fix: "Use one of them.",
  },
  HAMUR_E0177: {
    title: "--method other than get or post has no --route",
    message: "--method {method} needs --route: only GET and POST handlers have no public route",
    usage: true,
    cause: "A handler with a method other than GET or POST has no public route unless `--route` says one.",
    fix: "Pass `--route`.",
  },
  HAMUR_E0178: {
    title: "hamur add has no such template",
    message: 'Unknown template "{template}"; {hint}',
    usage: true,
    cause:
      "The template name given to `hamur add` is not one of its templates. The message names the templates, or says to use `hamur module add`.",
    fix: "Use one of the listed templates. For the `tool` template, set `experimental.webmcp` first.",
  },
  HAMUR_E0179: {
    title: "hamur add has no name",
    message: "hamur add {template} needs a name",
    usage: true,
    cause: "`hamur add <template>` is run without a name.",
    fix: "Pass the name of the file to add.",
  },
  HAMUR_E0180: {
    title: "hamur add has no templates for the library",
    message: 'hamur add has no templates for the library "{config}"',
    cause: "The app's library has no templates in `hamur add`.",
    fix: "Write the file by hand.",
  },
  HAMUR_E0181: {
    title: "hamur add finds no page to add the file to",
    message: "{shown} does not exist; run hamur add page {name} first",
    cause: "`hamur add loader` needs the page it belongs to, and the page file does not exist.",
    fix: "Run `hamur add page <name>` first.",
    retired: true,
  },
  HAMUR_E0182: {
    title: "hamur add would replace an existing file",
    message: "{shown} exists; pass --force to replace it",
    cause: "The file `hamur add` would write exists.",
    fix: "Pass `--force` to replace it, or choose another name.",
  },
  HAMUR_E0183: {
    title: "The door already exports the name",
    message: '{shown} already exports "{doorLine}"',
    cause: "The door file (such as `app/pages/index.ts`) already exports the name `hamur add` would write.",
    fix: "Pass `--force`, or choose another name.",
  },
  HAMUR_E0184: {
    title: "hamur add finds no config file to edit",
    message: "No hamur.config.ts; {action} yourself",
    cause: "`hamur add` would add the new file to a list in `hamur.config.ts`, and there is no config file.",
    fix: "Create `hamur.config.ts`, or add the entry yourself.",
  },
  HAMUR_E0185: {
    title: "A folder changes while hamur cleanup removes it",
    message: "{path} changed while it was being removed; stopped",
    cause:
      "A path `hamur cleanup` removes was replaced by another file or folder while the command ran, so the command stopped.",
    fix: "Stop the process that writes into the folder, then run the command again.",
  },
  HAMUR_E0186: {
    title: "hamur cleanup refuses to remove a folder",
    message: "Refusing to remove {dir}: {reason}",
    cause:
      "`hamur cleanup` refuses to remove a folder that is the root, is outside the root, holds a file the app keeps, or is the build directory of a `hamur dev` that runs.",
    fix: "Do not set a folder of the config (output, build, cache) to such a path; stop the dev server with `hamur dev stop` first.",
  },
  HAMUR_E0187: {
    title: "--inspect and --inspect-brk are combined",
    message: "--inspect and --inspect-brk cannot be combined",
    usage: true,
    cause: "`--inspect` and `--inspect-brk` are both given.",
    fix: "Use one.",
  },
  HAMUR_E0188: {
    title: "An --inspect IPv6 host has no brackets",
    message: "{flag} takes an IPv6 host in brackets, as [::1]:9229 (got {value})",
    usage: true,
    cause: "The host of `--inspect` or `--inspect-brk` is an IPv6 address without brackets.",
    fix: "Write it as `[::1]:9229`.",
  },
  HAMUR_E0189: {
    title: "An --inspect port is out of range",
    message: "{flag} port must be an integer from 1 to 65535 (got {portText})",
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
    message: 'Unknown {name} key "{key}"{hint}',
    cause: "`experimental` or `future` has a key Hamur does not know. It has no effect.",
    fix: "Fix the spelling, or remove the key. The message names the closest known key.",
  },
  HAMUR_W0192: {
    title: "server.csp.directives names no CSP directive",
    message: "server.csp.directives[{name}] is not a CSP directive; it is sent as written",
    cause:
      "A name under `server.csp.directives` looks like a CSP directive, but is not one Hamur knows. It is sent as written.",
    fix: "Fix the name, or leave it if you mean a directive of a newer standard.",
  },
  HAMUR_W0193: {
    title: "A runtimeConfig key shares the env name of a Hamur setting",
    message: "runtimeConfig.{key} shares HAMUR_{envName} with {owner}; rename it",
    cause:
      "A `runtimeConfig` key has a name that the environment variable of a Hamur setting is also named after, so `HAMUR_<KEY>` would set both.",
    fix: "Rename the `runtimeConfig` key.",
    retired: true,
  },
  HAMUR_W0194: {
    title: "A route rule's stream: true has no effect",
    message: "routeRules[{pattern}].stream: true has no effect: {reason}{from}",
    cause:
      "A route rule sets `stream: true` for a path that is prerendered or cached by `isr`, `swr` or `cache`. Such an answer is written or stored whole.",
    fix: "Remove `stream: true`, or remove the rule key that buffers the path.",
  },
  HAMUR_W0195: {
    title: "The config's hooks name an unknown hook",
    message: 'Unknown hook "{name}"{hint}',
    cause: "A name under `hooks` is not a hook of the core or of a loaded module. It never runs.",
    fix: "Fix the name. The message names the closest known hook.",
  },
  HAMUR_W0196: {
    title: "The config has an unknown key",
    message: 'Unknown config key "{key}"{hint}',
    cause: "A key of the config is not one Hamur or a loaded module knows.",
    fix: "Fix the spelling or remove the key. The message names the closest known key.",
  },
  HAMUR_W0197: {
    title: "app.keepalive is set in an html app",
    message: "app.keepalive has no effect in html apps (no component state)",
    cause: "`app.keepalive` is set in an app that uses the `html` adapter, which has no component state to keep.",
    fix: "Remove `app.keepalive`.",
  },
  HAMUR_W0198: {
    title: "hamur cleanup cannot load the config and cleans the default directories",
    message: "Config not loaded ({error}); cleaning the default directories",
    cause: "`hamur cleanup` could not load the config, so it cleans the default folders. The message holds the error.",
    fix: "Fix the config error, then run the command again, if you use a non-default output folder.",
  },
  HAMUR_E0199: {
    title: "hamur migrate has no source it reads",
    message: "hamur migrate needs a source it reads{given}: {sources}",
    usage: true,
    cause:
      "`hamur migrate` takes the framework the app comes from as its first argument, and it was missing or is not one the command reads.",
    fix: "Run `hamur migrate nuxt [dir]`, `hamur migrate next [dir]`, `hamur migrate sveltekit [dir]`, `hamur migrate astro [dir]` or `hamur migrate qwik-city [dir]`.",
  },
  HAMUR_E0200: {
    title: "The directory given to hamur migrate does not exist",
    message: "Directory not found: {dir}",
    cause: "The `dir` argument of `hamur migrate` is not a directory.",
    fix: "Pass the app's folder, or run the command from it without `dir`.",
  },
  HAMUR_E0201: {
    title: "hamur migrate does not recognise the app",
    message: "{dir} has no {missing} in package.json; is it {article} {name} app?",
    cause:
      "The folder has neither the source framework's config file nor its package in `dependencies` or `devDependencies`, so it is not taken for an app of that framework; for `qwik-city` it has no `@qwik.dev/router`.",
    fix: "Point `dir` at the app's root, the folder that holds `nuxt.config.ts`, `next.config.ts` or `package.json`.",
  },
  HAMUR_E0202: {
    title: "vue-tsc or svelte-check meets TypeScript 7",
    message:
      'hamur typecheck: {checker} cannot run with typescript {version} ({reason}); set "typescript": "~6.0.3" in devDependencies and run bun install',
    cause:
      "The app's `typescript` is version 7 or later, and `vue-tsc` and `svelte-check` load `typescript/lib/tsc.js`, which TypeScript 7 does not ship.",
    fix: 'Set `"typescript": "~6.0.3"` in `devDependencies` and run `bun install`.',
  },
  HAMUR_E0203: {
    title: "hamur migrate got --force without --write",
    message: "--force needs --write",
    usage: true,
    cause:
      "`--force` skips the clean work tree check of `--write`, and the command was run without `--write`, so there was nothing to skip.",
    fix: "Add `--write`, or drop `--force` to write the report only.",
  },
  HAMUR_E0204: {
    title: "hamur migrate --write would write outside the app",
    message: "Refusing to write {path}: it is outside {dir}",
    cause:
      "A file `--write` would move or create resolves outside the app's folder, through `..` or a symbolic link of a folder on its way. Nothing was written.",
    fix: "Replace the symbolic link with a real folder, or move the file by hand; a path from the migration table itself is a bug to report.",
  },
  HAMUR_E0205: {
    title: "hamur migrate --write found uncommitted changes",
    message: "{dir} has uncommitted changes; commit them first, or pass --force",
    cause:
      "The app is in a git work tree and `git status` lists changes under it, so the rewrite could not be told apart from them or undone with git.",
    fix: "Commit or stash the changes and run the command again, or pass `--force` to rewrite anyway.",
  },
  HAMUR_E0206: {
    title: "A file rewritten by hamur migrate does not parse",
    message: "{file}: the rewrite does not parse ({message}); nothing was written",
    cause:
      "A script `--write` rewrote fails Bun's parser, so one of the migration table's rewrites wrote broken code. Nothing was written.",
    fix: "Report the file and the message as a bug of the migration table; until it is fixed, rewrite the file by hand and run the command again.",
  },
  HAMUR_E0207: {
    title: "A file changed while hamur migrate wrote",
    message: "{file} changed while hamur {command} ran; stopped after {written} of {total} files, run it again",
    cause:
      "A file `--write` read was changed, or a file it was to create appeared, before the command wrote it. The files before it are written, the rest are not.",
    fix: "Run the command again; it reads the files as they are now.",
  },
  HAMUR_E0208: {
    title: "Two rewrites of hamur migrate overlap",
    message: "edits overlap at {file}:{line}; this is a bug in the {from} table",
    cause: "Two rows of the migration table rewrite the same characters of a file, so neither can be made safely.",
    fix: "Report the file and line, with the code around them, as a bug of the migration table.",
  },
  HAMUR_E0209: {
    title: "hamur dev --background is combined with --inspect-brk",
    message: "--background cannot be combined with --inspect-brk",
    usage: true,
    cause:
      "`--inspect-brk` stops the server on its first line until a debugger attaches, so a detached start would never serve.",
    fix: "Use `--inspect` with `--background`, or run `hamur dev --inspect-brk` in a terminal.",
  },
  HAMUR_E0210: {
    title: "hamur dev --background ended before it served",
    message: "hamur dev exited with {code}; see {log}",
    cause:
      "The dev server that `hamur dev --background` started ended before it served; the lines printed above are the end of its log.",
    fix: "Fix the error the log shows and start it again.",
  },
  HAMUR_E0211: {
    title: "hamur dev --background did not start in time",
    message: "hamur dev did not start within {seconds} s; see {log}",
    cause: "The dev server that `hamur dev --background` started did not serve within 60 s, so it was stopped.",
    fix: "Read the log for what it was waiting on, or run `hamur dev` in a terminal.",
  },
  HAMUR_E0212: {
    title: "hamur dev logs finds no log",
    message: "No dev log at {log}; start the server with hamur dev --background",
    cause: "Only a dev server started with `hamur dev --background` writes `<buildDir>/dev.log`.",
    fix: "Start the server with `hamur dev --background`.",
  },
  HAMUR_E0213: {
    title: "hamur dev logs -n is not a positive integer",
    message: "-n must be a positive integer (got {value})",
    usage: true,
    cause: "`-n` (`--lines`) of `hamur dev logs` is the number of lines to print.",
    fix: "Pass a whole number of 1 or more, as `-n 100`.",
  },
  HAMUR_E0214: {
    title: "hamur upgrade --fix is combined with a version option",
    message: "--fix cannot be combined with --to, --major or --no-install; run hamur upgrade, then hamur upgrade --fix",
    usage: true,
    cause:
      "`--fix` rewrites the app's uses of deprecated APIs and moves no version, reads no registry and installs nothing, so the options of a version move have nothing to act on.",
    fix: "Run `hamur upgrade` with the options, then `hamur upgrade --fix` on its own.",
  },
  HAMUR_W0215: {
    title: "hamur upgrade --fix cannot load the config and reads the default directories",
    message: "Config not loaded ({error}); fixing app, server, shared and modules",
    cause:
      "The config does not load, so `srcDir` and `serverDir` are not known; `hamur upgrade --fix` reads `app`, `server`, `shared` and `modules` of the app's folder.",
    fix: "Fix the config error the message shows; a moved `srcDir` or `serverDir` is read only once the config loads.",
  },
  HAMUR_E0216: {
    title: "hamur upgrade got --force without --fix",
    message: "--force needs --fix",
    usage: true,
    cause:
      "`--force` skips the clean work tree check of `--fix`, and the command was run without `--fix`, so there was nothing to skip.",
    fix: "Add `--fix`, or drop `--force`.",
  },
  HAMUR_E0217: {
    title: "AGENTS.md has a hamur begin line without an end line",
    message: "AGENTS.md has <!-- hamur:begin --> without <!-- hamur:end -->; fix it by hand",
    cause:
      "`hamur agents` found the line that starts the agent rules block and no line that ends it, so it cannot tell which text is the block.",
    fix: "Add the `<!-- hamur:end -->` line after the block, or delete the begin line, and run `hamur agents` again.",
  },
  HAMUR_E0218: {
    title: "AGENTS.md has a hamur end line before the begin line",
    message: "AGENTS.md has <!-- hamur:end --> before <!-- hamur:begin -->; fix it by hand",
    cause:
      "`hamur agents` found the line that ends the agent rules block before the line that starts it, or an end line and no begin line.",
    fix: "Put `<!-- hamur:begin -->` above `<!-- hamur:end -->`, or delete the stray line, and run `hamur agents` again.",
  },
  HAMUR_E0219: {
    title: "AGENTS.md has more than one hamur block",
    message: "AGENTS.md has more than one hamur block; keep one",
    cause: "`AGENTS.md` has two `<!-- hamur:begin -->` lines, and `hamur agents` writes one block.",
    fix: "Delete all but one block, and run `hamur agents` again.",
  },
  HAMUR_E0220: {
    title: "A use entry is a string",
    message: "{at} is {value}, a string; import it and call it: import {name} from {from} and use: [{name}()]",
    cause:
      "An entry of `use` is a module specifier or a layer's path written as a string. `use` takes what calling an imported module or layer gives, so TypeScript checks it in the editor and types its options.",
    fix: 'Import the module or the layer at the top of the config with the line the message shows, and call it in `use` in place of the string, as in `use: [base(), sitemap({ hostname: "https://example.com" })]`.',
  },

  HAMUR_E0221: {
    title: "An extends entry is a remote layer",
    message:
      'extends[{index}] "{display}" is a remote layer, which was removed; add it as a dependency (bun add {display}) and extend its package name',
    cause:
      "An entry of `extends` starts with `github:`, `gh:`, `gitlab:` or `https:`. Hamur no longer downloads layers while the config loads: a layer from git or a tarball is a package dependency, installed and locked by the package manager.",
    fix: 'Add the layer as a dependency with the command the message shows, for example `bun add github:acme/base#v2`, and list its package name in `extends`, as in `extends: ["@acme/base"]`. A private repository authenticates through `.npmrc` or `bunfig.toml`.',
    retired: true,
  },
  HAMUR_E0222: {
    title: "An extends entry is not a string",
    message: "extends[{index}] takes a path or a package name{removed}",
    cause:
      "An entry of `extends` is not a string. An entry is a folder relative to the config or an installed package's name; the `[entry, { auth, install }]` form of remote layers was removed.",
    fix: "Write the entry as a string. For a layer from git or a tarball, add it as a dependency and list its package name.",
    retired: true,
  },
  HAMUR_E0223: {
    title: "hamur down or hamur up without server.maintenance",
    message:
      "hamur {command} needs server.maintenance in hamur.config.ts; the built server does not read the flag otherwise",
    cause:
      "`hamur down` or `hamur up` runs for an app whose config does not set `server.maintenance`. The built server does not read the flag then, so it would change nothing.",
    fix: "Set `server.maintenance: true` in `hamur.config.ts` and deploy before running the command.",
  },
  HAMUR_E0224: {
    title: "hamur down --secret is not a valid secret",
    message: "hamur down --secret must be 16 to 128 characters of A-Z, a-z, 0-9, - and _",
    usage: true,
    cause: "The secret of `--secret` is shorter than 16 or longer than 128 characters, or holds another character.",
    fix: "Pass a secret of 16 to 128 characters of `A-Z a-z 0-9 - _`.",
  },
  HAMUR_E0225: {
    title: "hamur down or hamur up --url cannot call the task endpoint",
    message: "hamur {command} --url needs {need}",
    cause:
      "`--url` runs the task through `tasks.http` of the deployed app, which needs the bearer token. The config has no `tasks.http`, or the env variable its token reads is not set in this shell.",
    fix: 'Set `tasks.http.token` to `env("NAME")` in the config, and export the same variable here.',
  },
  HAMUR_E0226: {
    title: "A hamur down option is invalid",
    message: "hamur down {option} must be {expected}{got}",
    usage: true,
    cause:
      "`--retry-after` is not a positive whole number, or an `--allow` value is not an IP address or a CIDR range.",
    fix: "Pass seconds as digits, and addresses such as `203.0.113.7` or `10.0.0.0/8`.",
  },
  HAMUR_E0227: {
    title: "hamur down or hamur up in process with a mount that is not shared",
    message:
      "hamur {command} needs a shared storage mount: storage {quoted} is in memory, so the running server would not see the flag; set storage.{storage} to a shared driver or pass --url",
    cause:
      "`hamur down` or `hamur up` without `--url` writes the flag in its own process. The mount of `server.maintenance` is in memory, so the running server never reads it.",
    fix: "Set the mount to a shared driver such as `fs`, `redis` or `cloudflareKV`, or pass `--url` to run the task on the deployed server.",
  },
  HAMUR_E0228: {
    title: "hamur task failed or retry runs without the db queue",
    message: 'hamur task {command} needs tasks.queue: {{ driver: "db" }} in hamur.config.ts',
    cause:
      '`hamur task failed` and `hamur task retry` read the table of the durable queue, and `tasks.queue` is not `{ driver: "db" }`.',
    fix: 'Set `tasks: { queue: { driver: "db" } }` in `hamur.config.ts`, with `@hamur/db` in `use`.',
  },
  HAMUR_E0229: {
    title: "hamur task retry has no run id",
    message: "hamur task retry needs the id of a failed run (hamur task failed lists them)",
    usage: true,
    cause: "`hamur task retry` is run without the id of a failed queue row.",
    fix: "Run `hamur task failed`, then pass one of the ids it prints.",
  },
  HAMUR_E0230: {
    title: "hamur upgrade finds @hamur packages without hamur",
    message:
      "No hamur in {file}; hamur upgrade picks the @hamur/* versions that accept a hamur version, so add hamur first",
    cause:
      "`package.json` lists `@hamur/*` packages but not `hamur`. Each `@hamur/*` package has a version of its own, and `hamur upgrade` picks the one whose `hamur` peer accepts the `hamur` it moves to.",
    fix: "Add `hamur` to `package.json`, then run `hamur upgrade` again.",
  },
  HAMUR_E0231: {
    title: "No version of an @hamur package accepts the target hamur",
    message: "No version of {name} accepts hamur {target}",
    cause:
      "The registry has no version of the package that is not deprecated, is no prerelease (unless the target is one) and has a `hamur` peer range that holds the target.",
    fix: "Move `hamur` to a version the package supports with `--to`, or remove the package.",
  },
  HAMUR_E0232: {
    title: "Two @hamur packages picked by hamur upgrade do not fit",
    message: "{name} {version} needs {peer} {range}, and hamur {target} takes {peer} {other}",
    cause:
      "The newest version of one `@hamur/*` package of the app names another one as a peer, and the version `hamur upgrade` picked for that other package is outside the range.",
    fix: "Move `hamur` with `--to` to a version both support, or change one of the two packages by hand.",
  },
  HAMUR_E0233: {
    title: "Hamur has no such command",
    message: "Unknown command {name}; run hamur --help for the commands",
    usage: true,
    cause: "The first argument is not a command of `hamur`.",
    fix: "Check the spelling, or run `hamur --help`.",
  },
  HAMUR_E0234: {
    title: "A command does not take a flag",
    message: "Unknown option {flag}{scope}; run hamur {help}",
    usage: true,
    cause: "A flag is not one the command takes.",
    fix: "Remove the flag, or use the one `--help` lists.",
  },
  HAMUR_E0235: {
    title: "A flag that takes no value is given one",
    message: "Option {flag} takes no value (got {value})",
    usage: true,
    cause: "A switch such as `--force` is written `--force=yes`.",
    fix: "Write the flag alone.",
  },
  HAMUR_E0236: {
    title: "--format names no output format",
    message: "--format must be one of {formats} (got {value})",
    usage: true,
    cause: "`--format` has a value Hamur does not print.",
    fix: "Pass one of the five formats.",
  },
  HAMUR_W0237: {
    title: "HAMUR_FORMAT names no output format",
    message: "HAMUR_FORMAT {value} is not a format; use text, agent, json, jsonl or github",
    cause: "The environment sets `HAMUR_FORMAT` to a value Hamur does not print, so the reader decides the format.",
    fix: "Set it to one of the five formats, or unset it.",
  },
  HAMUR_E0238: {
    title: "--json is replaced by --format json",
    message: "--json is replaced by --format json{note}",
    usage: true,
    cause: "A script or an old guide passes `--json`, which Hamur no longer has.",
    fix: "Pass `--format json`; for the route report, read `.output/report.json`.",
  },
  HAMUR_E0239: {
    title: "A command that runs until stopped is given --format json",
    message: "hamur {command} runs until it is stopped and has no JSON document; use --format jsonl",
    usage: true,
    cause: "`dev`, `preview`, `--watch` and `dev logs -f` never end, so there is no moment to write one document.",
    fix: "Pass `--format jsonl` to read records as they happen.",
  },
  HAMUR_W0240: {
    title: "A prerendered page has no title",
    message: "{path} has no <title>",
    cause: "The page's HTML has no `<title>`, or an empty one.",
    fix: "Give the page a title with `useHead({ title })`, or a default with `app.head.title` in `hamur.config.ts`.",
  },
  HAMUR_W0241: {
    title: "A prerendered page has no meta description",
    message: "{path} has no meta description",
    cause: 'The page\'s HTML has no `<meta name="description">` with content.',
    fix: 'Add one with `useHead({ meta: [{ name: "description", content }] })`.',
  },
  HAMUR_W0242: {
    title: "Two prerendered pages share a title",
    message: 'duplicate title "{title}" on {paths}',
    cause: "Search results cannot tell the pages apart when their titles are the same.",
    fix: "Give each page its own title.",
  },
  HAMUR_W0243: {
    title: "Two prerendered pages share a description",
    message: 'duplicate description "{description}" on {paths}',
    cause: "The pages show the same text under their titles in search results.",
    fix: "Write a description for each page.",
  },
  HAMUR_W0244: {
    title: "A meta description is too short or too long",
    message: "{path} description is {n} characters; keep it between 50 and 160",
    cause: "Search engines cut a description over 160 characters and may replace one under 50.",
    fix: "Write a description of 50 to 160 characters.",
  },
  HAMUR_W0245: {
    title: "A prerendered page has no html lang",
    message: "{path} has no <html lang>",
    cause: "The `<html>` element has no `lang`, so screen readers and translators guess the language.",
    fix: "Set it with `useHead({ htmlAttrs: { lang } })`, or `app.head.htmlAttrs.lang` in `hamur.config.ts`.",
  },
  HAMUR_W0246: {
    title: "A prerendered page has no canonical link",
    message: "{path} has no canonical link",
    cause: 'Without `<link rel="canonical">` a page reached by several URLs is indexed more than once.',
    fix: "Set `site.url` in `hamur.config.ts`; every page then gets its canonical link.",
  },
  HAMUR_W0247: {
    title: "An image has no alt text",
    message: '{path}: <img src="{src}"> has no alt',
    cause: "An `<img>` has no `alt` attribute, so a screen reader reads its file name.",
    fix: 'Give the image an `alt` that says what it shows, or `alt=""` when it is decoration.',
  },
  HAMUR_W0248: {
    title: "A page does not have one h1",
    message: "{path} has {n} <h1> elements; a page has one",
    cause: "The page has no `<h1>`, or more than one, so its main heading is not clear.",
    fix: "Keep one `<h1>` per page and use `<h2>` and lower for the rest.",
  },
  HAMUR_W0249: {
    title: "A noindex page is listed in the sitemap",
    message: "{path} is noindex and listed in sitemap.xml",
    cause: "The robots meta says `noindex` and `sitemap.xml` asks search engines to index the page.",
    fix: "Remove the page from the sitemap, or remove `noindex`.",
  },
  HAMUR_W0250: {
    title: "npm search is unavailable",
    message: "npm search unavailable: {reason}",
    cause: "`hamur module search` could not read the registry's search; the first-party list is still printed.",
    fix: "Check the network and the registry in `.npmrc`, then run it again.",
  },
  HAMUR_E0251: {
    title: "Bun is older than Hamur supports",
    message: "Hamur needs Bun {minimum} or newer; this is Bun {version}. Run bun upgrade",
    cause:
      "`hamur` runs under a Bun older than the minimum. An older Bun lacks APIs Hamur calls, and would fail on the first of them with that API's own message.",
    fix: "Run `bun upgrade`, or install a newer Bun, then run the command again.",
  },
  HAMUR_E0252: {
    title: "An option of server.graphql has the wrong type",
    message: "{path} must be {expected}",
    cause: "`server.graphql`, or one of its options, is not the type the option takes.",
    fix: "Give the option the type the message names in `hamur.config.ts`.",
  },
  HAMUR_E0253: {
    title: "server.graphql.path is not a path",
    message: 'server.graphql.path must start with "/", hold no "?" or "#"; got {value}',
    cause: "`server.graphql.path` does not start with `/`, or holds a `?` or `#`, so it cannot name a route.",
    fix: 'Write the path as `"/graphql"` does: a `/`, then the segments.',
  },
  HAMUR_E0254: {
    title: "The GraphQL and OpenAPI endpoints share a path",
    message: "server.graphql.path and server.openapi.path are both {path}; they must differ",
    cause: "`server.graphql.path` and `server.openapi.path` are the same, so one route would answer both.",
    fix: "Give one of the two options another path.",
  },
  HAMUR_E0255: {
    title: "A value of server.graphql is out of range",
    message: "{path} must be {expected}; got {value}",
    cause:
      "The type is right but the value is not one the option takes: an unknown `documents` mode, a limit that is not a positive integer, a negative cost, a bad cache size or heartbeat.",
    fix: "Change the value to one the message allows.",
  },
  HAMUR_E0256: {
    title: "The GraphQL document limit is above the body limit",
    message: "server.graphql.limits.documentBytes ({bytes}) is above server.maxBodySize ({maxBodySize})",
    cause:
      "`server.graphql.limits.documentBytes` is larger than `server.maxBodySize`, so a body that passes the first limit would be refused by the second.",
    fix: "Lower `documentBytes`, or raise `server.maxBodySize`.",
  },
  HAMUR_E0257: {
    title: "A GraphQL cost key is not a schema coordinate",
    message: 'server.graphql.cost key {key} is not a schema coordinate; use "Type" or "Type.field"',
    cause: "A key of `server.graphql.cost` is not a type name or a `Type.field` pair of the schema.",
    fix: 'Write each key as `"Type"` or `"Type.field"`.',
  },
  HAMUR_E0258: {
    title: "A package added with hamur module add has no default export",
    message: "{package} has no default export, so it is not a module and hamur.config.ts is unchanged{removal}",
    cause:
      "`hamur module add` lists a package in `use` as its default export, and this package has none. It has only named exports or subpath exports.",
    fix: "Import what the package exports where you use it. Add a local file or a package that has a default module export to `use`.",
  },
  HAMUR_W0259: {
    title: "A route rule has an unknown key",
    message: 'Unknown route rule key "{key}" in {rule}{hint}{from}',
    cause:
      "A key of a route rule in `routeRules`, `addRouteRules` or a page's `meta.rules` is neither one of Hamur's rule keys nor a key an installed module declares in its `routeRuleKeys`. The rule keeps it, and `getRouteRules` returns it, but nothing in Hamur reads it.",
    fix: "Fix the spelling, install the module that declares the key, or remove it. The message names the closest known key.",
    retired: true,
  },
  HAMUR_E0260: {
    title: "hamur migrate refuses a Qwik 1 app",
    message:
      "{dir} is a Qwik 1 app (@builder.io/qwik-city); move it to Qwik 2 first with {command}, then run hamur migrate qwik-city again",
    cause:
      "The folder has `@builder.io/qwik-city` in `dependencies` or `devDependencies`, which is Qwik 1; `hamur migrate qwik-city` reads Qwik 2.",
    fix: "Run `bunx @qwik.dev/core@2.0.0-rc.6 migrate-v2` in the app, then run `hamur migrate qwik-city` again.",
  },
  HAMUR_W0261: {
    title: "server.csp.directives connect-src does not allow the CDN",
    message:
      'server.csp.directives["connect-src"] does not allow {origin}, the origin of app.cdnURL: the client reads the chunk graph from there with fetch, and a blocked read reloads the page',
    cause:
      "`app.cdnURL` serves the client files, and the client reads the chunk graph's JSON file from there with `fetch`, which `connect-src` governs. Hamur adds the CDN's origin to a `connect-src` it makes, never to one the app writes.",
    fix: 'Add the origin of `app.cdnURL` to `server.csp.directives["connect-src"]`.',
  },
  HAMUR_W0262: {
    title: "An experimental key graduated",
    message: "experimental.{key} is now {to}; rename it in hamur.config.ts",
    cause:
      "The config sets a key under `experimental` that has a key of its own now. The old name still works for one minor release.",
    fix: "Move the value to the new key the message names.",
  },
  HAMUR_W0263: {
    title: "An experimental key was removed",
    message: "experimental.{key} was removed in {version}: {replacement}",
    cause: "The config sets a key under `experimental` that Hamur removed. The key has no effect.",
    fix: "Remove the key from the config. The message says what replaces it.",
  },
  HAMUR_E0264: {
    title: "--set names use or a module's options",
    message: '--set cannot change use or a module\'s options; read the value with env("NAME") in the config',
    usage: true,
    cause:
      "A `--set` key is `use`, or its first segment is the `meta.name` of a module in the tree. `--set` reaches the core keys only; a module's options come from its call in `use`.",
    fix: 'Pass the value through the environment: write `env("NAME")` as the option in the config and set `NAME` when you run the command.',
  },
  HAMUR_E0265: {
    title: "defineConfig is given an object",
    message: "defineConfig takes a function: defineConfig(() => ({{ … }}))",
    usage: true,
    cause:
      "`defineConfig` was called with the config object. A config has one form, a function of the config context that returns the object.",
    fix: "Wrap the object: `defineConfig(() => ({ … }))`; `hamur migrate config` rewrites every config of the app.",
  },
  HAMUR_E0266: {
    title: "A layer is not the default export of a hamur.config file",
    message:
      "{at} is {name}(), a layer that no hamur.config file default-exports; export it from one: export default defineConfig(() => ({{ … }}))",
    cause:
      "A config in use was not loaded as the default export of a hamur.config.ts, .mts, .js or .mjs file, so the folder that is the layer's root is unknown.",
    fix: "Put the layer in a hamur.config.ts of its own folder that ends in export default defineConfig(() => ({ … })), or export default makeLayer(…) for a helper, then import that file and call it in use. A script, or a bun test run without hamur/test/preload, cannot pass a layer in overrides.use; list it in the app's config. Under Vitest nothing is needed.",
  },
  HAMUR_E0267: {
    title: "--theme is not a theme code",
    message: "{theme} is not a theme; copy the code from https://hamur.dev/ui/create",
    usage: true,
    cause: "The value of `--theme` is neither a theme code nor the address of a theme.",
    fix: "Copy the code, or the whole command, from the theme builder.",
  },
  HAMUR_E0268: {
    title: "--theme is used with a library or a starter it has no files for",
    message: "--theme needs the basic starter and one of {libraries} (got {got})",
    usage: true,
    cause:
      "A theme is for the styled components, which five libraries have, and its files go into the `basic` starter.",
    fix: "Leave `--template` out and pass one of the listed libraries to `--framework`, or leave `--theme` out.",
  },
  HAMUR_E0269: {
    title: "The theme cannot be downloaded",
    message: "Cannot download the theme from {url}: {detail}",
    cause: "The request for the theme's files failed, or its answer is not a theme. Nothing was written.",
    fix: "Check the network and the code, and run the command again.",
  },
  HAMUR_E0270: {
    title: "hamur module replaces runs where there is no package.json",
    message: "No package.json in {root}; run hamur module replaces in the folder of the app",
    cause: "The current folder has no `package.json`, so there are no dependencies to list.",
    fix: "Run the command in the app's folder.",
  },
  HAMUR_W0271: {
    title: "An image has no width and height",
    message: '{path}: <img src="{src}"> has no {missing}; the page shifts when it loads',
    cause:
      "Without both `width` and `height` (or a CSS `aspect-ratio`) the browser cannot keep room for the image before it loads, so what is below it moves when it arrives.",
    fix: 'Render it with `<Img>` of `@hamur/image/<library>`: it writes the size of a file the app owns (`import hero from "./hero.jpg?meta"` carries it); for a remote image pass `width` and `height`. For a plain `<img>` write both attributes in CSS pixels.',
  },
  HAMUR_W0272: {
    title: "An image file is larger than the space it is declared for",
    message:
      '{path}: <img src="{src}"> is {pixels} px wide and declared {declared} px; {most} px is the most it needs at {density}x',
    cause:
      "The file is wider than the declared width times the largest of `image.densities`, so every visitor downloads pixels no screen shows.",
    fix: "Render it with `<Img width={…}>` and `sizes`: the `hamur` provider makes a copy for each of `image.widths` and the browser takes the smallest that fits. For a plain `<img>`, save a copy at the size it is shown, twice that for a sharp screen.",
  },
  HAMUR_W0273: {
    title: "A raster image could be WebP",
    message: "{file} is {size} as {format} and {webp} as WebP, which saves {saving}; used by {pages}",
    cause:
      "The page serves a PNG or JPEG as it is, and the same pixels as WebP, encoded as `<Img>` would, take fewer bytes.",
    fix: 'Render it with `<Img>` of `@hamur/image/<library>`: the `hamur` provider writes a WebP copy at build (`image.format`, default `["webp"]`) with `srcset`, `width` and `height`. `<Picture>` writes one `<source>` per format; add `"avif"` to `image.format` on a preset whose provider makes it.',
  },
  HAMUR_W0274: {
    title: "The first image of a page is lazy",
    message: '{path}: the first image <img src="{src}"> is loading="lazy"; the browser fetches it late',
    cause:
      "A lazy image waits for the layout before it starts. The audit cannot lay the page out, so it takes the first image of the document that is not in a menu or footer and not an icon: the largest image above the fold on most pages, not on one that opens with screens of text.",
    fix: 'Pass `preload` to `<Img>`: it writes `loading="eager"`, `fetchpriority="high"` and a preload link. For a plain `<img>` write `loading="eager" fetchpriority="high"`. A page that opens with text can leave the rule out: `--rules perf,!img-lazy-first` or `audit.rules`.',
  },
  HAMUR_W0275: {
    title: "A large public file is revalidated on every visit",
    message:
      "{file} ({size}) is served max-age=0, must-revalidate, so every visit asks the server again; used by {pages}",
    cause:
      "A file of `public/` keeps its name, so Hamur serves it `max-age=0, must-revalidate` with an `ETag`: a repeat visit costs a request for it, and a new deploy cannot be told from the old file except by that request.",
    fix: 'Import the file from the code or stylesheet that uses it (`import intro from "./intro.mp4"`): the build names it by its content below `app.buildAssetsDir` and serves it `public, max-age=31536000, immutable`. A directory whose files never change under one name can be a `publicAssets` entry with `maxAge`, or a route rule with `headers: { "cache-control": … }`.',
  },
  HAMUR_W0276: {
    title: "A script in the head blocks rendering",
    message: '{path}: <script src="{src}"> in <head> blocks rendering until it has run',
    cause:
      'A `<script src>` in `<head>` with no `async`, `defer` or `type="module"` stops the parser until it is fetched and has run.',
    fix: "Write it with `useHead({ script: [{ src, defer: true }] })`, or load a vendor's script with `useScript` of `@hamur/scripts`, which starts it off the critical path, on a trigger or at idle.",
  },
  HAMUR_W0277: {
    title: "A stylesheet from another origin blocks rendering",
    message:
      "{href} is a third-party stylesheet in <head>: it blocks rendering and opens a connection to {host}; used by {pages}",
    cause:
      "The browser opens a connection to the other origin and holds the first paint until the stylesheet has arrived; its cache lifetime is the vendor's.",
    fix: "For a font stylesheet use `@hamur/fonts`: it downloads the files at build and writes the `@font-face` rules from your origin. For another stylesheet, copy it into the app and import it, so the build names it by content and serves it `immutable`.",
  },
  HAMUR_W0278: {
    title: "A small stylesheet blocks rendering",
    message:
      "{href} ({size}) blocks rendering until it is fetched; build.inlineStyles: {bytes} writes it into the page; used by {pages}",
    cause:
      'A `<link rel="stylesheet">` is a request the first paint waits for; a stylesheet of at most 14,600 bytes written into the document arrives with it.',
    fix: "Set `build.inlineStyles` to the bytes shown or more: a first render's stylesheet up to that size becomes a `<style>` in the document. It needs `'unsafe-inline'` in `style-src` or `server.csp.mode: \"nonce\"`, and the bytes repeat on every page.",
  },
  HAMUR_W0279: {
    title: "A route's first-load JavaScript is over its budget",
    message: "{path}: first-load JavaScript is {size} gzip, {over} over audit.firstLoad ({budget})",
    cause:
      "The route report's first-load JavaScript of the route is larger than the gzip size the app allows in `audit.firstLoad`.",
    fix: 'Run `hamur build --analyze` to see what the files hold. A fully hydrated page can be an island page (`meta.hydrate: "islands"` on the page, or `app.hydrate: "islands"`), so only its islands ship JavaScript; a heavy component of a hydrated page can wait for a trigger with `defineLazyHydrationComponent("visible", …)`.',
  },
  HAMUR_W0280: {
    title: "A third-party file is cached for less than a day",
    message: "{url} is a third-party {kind} cached for {ttl}; a visitor downloads it again after that; used by {pages}",
    cause:
      "The vendor's answer lets the browser keep the file for less than 86,400 s, so a returning visitor downloads it again from the vendor.",
    fix: "Serve it from your origin: load a script with `useScript` and list its URL in `scripts.bundle` (a first-party copy named by its hash, `immutable`; a snapshot that the vendor's updates reach with the next build), a font stylesheet with `@hamur/fonts`, an image with `<Img>` and its host in `image.domains`. Or ask the vendor for a longer `max-age`.",
  },
  HAMUR_W0281: {
    title: "A third-party URL could not be read",
    message: "{url} could not be read: {reason}; its cache lifetime is unknown; used by {pages}",
    cause: "`--network` asked the URL and got no answer a cache lifetime can be read from.",
    fix: "Check the URL and the network, or leave `--network` out.",
  },
  HAMUR_E0282: {
    title: "--rules names no audit group or rule",
    message: '{subject} "{name}" is not an audit group or rule; use seo, perf or one of: {rules}',
    usage: true,
    cause: "A name in the list is neither a group nor the id of a rule of `hamur audit`.",
    fix: "Use a group (`seo`, `perf`) or a rule id, with `!` in front to leave it out.",
  },
  HAMUR_E0283: {
    title: "hamur seo audit is replaced by hamur audit",
    message: "hamur seo audit is replaced by hamur audit --rules seo",
    usage: true,
    cause: "A script or an old guide runs `hamur seo audit`, which Hamur no longer has.",
    fix: "Run `hamur audit --rules seo`, or `hamur audit` for both groups.",
  },
  HAMUR_E0284: {
    title: "The build has no report for the audit",
    message: ".output/report.json {problem}; run hamur build or hamur generate first",
    cause:
      "The `perf` group reads the route report and the config facts the build writes, and the output has none, or a report that an earlier version of Hamur wrote without those facts.",
    fix: "Build the app, or run `hamur audit --rules seo` for the group that reads only HTML.",
  },
  HAMUR_E0285: {
    title: "audit.firstLoad is not a size",
    message: "audit.firstLoad must be a positive integer (got {value})",
    cause: "The key holds a number of gzip bytes.",
    fix: "Write the budget in bytes: `audit: { firstLoad: 150 * 1024 }`.",
  },
  HAMUR_E0286: {
    title: "hamur add page --read names no handler a page can read",
    message: "--read {handler}: {problem}",
    usage: true,
    cause:
      "The name after `--read` is no export of `server/index.ts` that a page can read: a `GET` handler that returns data.",
    fix: "Pass the name of a `GET` handler that `server/index.ts` exports. `hamur add handler <name> --method get` writes one and exports it.",
  },
  HAMUR_E0287: {
    title: "Access to a path was denied",
    message: "Access denied by the filesystem ({reason})",
    cause: "The operating system denied access to a file or directory.",
    fix: "Check the owner and permissions of the path and its parent directory for the user running Hamur.",
  },
  HAMUR_E0288: {
    title: "A filesystem ran out of space",
    message: "Insufficient filesystem space ({reason})",
    cause: "The filesystem could not allocate space for a write.",
    fix: "Free space on the affected filesystem and check its quota and available inodes before retrying.",
  },
  HAMUR_E0289: {
    title: "A redirects JSON entry has an unknown key",
    message: "Unknown key in the redirects JSON: {problem}",
    cause: "An entry of the redirects JSON file has a key beside `from`, `to` and `status`, which nothing reads.",
    fix: "Write the key the message names, or remove it.",
  },
  HAMUR_E0290: {
    title: "hamur dev stop does not signal process 1",
    message: "hamur dev runs as process 1, which hamur dev stop does not signal; stop its container",
    cause:
      "The dev lock names process 1, as when `hamur dev` is the command of a container, and a signal to it ends the container.",
    fix: "Stop the container, or press Ctrl+C where `hamur dev` runs.",
  },
} as const satisfies Record<string, DiagnosticRow>

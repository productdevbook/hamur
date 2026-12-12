import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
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
} as const satisfies Record<string, DiagnosticRow>

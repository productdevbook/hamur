import type { DiagnosticRow } from "./row.ts"
import { HAMUR_E6314 } from "./scripts/HAMUR_E6314.ts"
import { HAMUR_E6315 } from "./scripts/HAMUR_E6315.ts"
import { HAMUR_E6316 } from "./scripts/HAMUR_E6316.ts"
import { HAMUR_E6317 } from "./scripts/HAMUR_E6317.ts"
import { HAMUR_E6327 } from "./scripts/HAMUR_E6327.ts"
import { HAMUR_E6328 } from "./scripts/HAMUR_E6328.ts"
import { HAMUR_E6326 } from "./scripts/HAMUR_E6326.ts"
import { HAMUR_E6325 } from "./scripts/HAMUR_E6325.ts"
import { HAMUR_E6324 } from "./scripts/HAMUR_E6324.ts"
import { HAMUR_E6323 } from "./scripts/HAMUR_E6323.ts"
import { HAMUR_E6322 } from "./scripts/HAMUR_E6322.ts"
import { HAMUR_E6321 } from "./scripts/HAMUR_E6321.ts"
import { HAMUR_E6320 } from "./scripts/HAMUR_E6320.ts"
import { HAMUR_E6318 } from "./scripts/HAMUR_E6318.ts"

export {
  HAMUR_E6314,
  HAMUR_E6315,
  HAMUR_E6316,
  HAMUR_E6317,
  HAMUR_E6327,
  HAMUR_E6328,
  HAMUR_E6318,
  HAMUR_E6320,
  HAMUR_E6321,
  HAMUR_E6322,
  HAMUR_E6323,
  HAMUR_E6324,
  HAMUR_E6325,
  HAMUR_E6326,
}

export const DIAGNOSTICS = {
  HAMUR_E6301: {
    title: "A scripts option has an invalid value",
    cause: "A `scripts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6302: {
    title: "Two scripts entries load one script",
    message: "scripts.globals.{name} loads {key}, as {other} does; a script is loaded once, under one name",
    cause: "Two entries of `scripts` load one script. A script is loaded once, under one name.",
    fix: "Keep one entry.",
  },
  HAMUR_E6303: {
    title: "A scripts.globals name is also a scripts.registry name",
    message: "{path} is also a scripts.registry name; a name loads one script",
    cause: "A name in `scripts.globals` is also a name in `scripts.registry`.",
    fix: "Rename one.",
  },
  HAMUR_E6304: {
    title: "Two scripts.globals names are overridden by one environment variable",
    message: "scripts.globals.{other} and scripts.globals.{name} are both overridden by {variable}; rename one",
    cause: "Two names in `scripts.globals` are overridden by the same environment variable.",
    fix: "Rename one name.",
    retired: true,
  },
  HAMUR_E6305: {
    title: "A scripts.bundle URL cannot be downloaded",
    message: "scripts.bundle {url}: could not download ({result})",
    cause: "A URL in `scripts.bundle` cannot be downloaded.",
    fix: "Check the URL and the network.",
  },
  HAMUR_E6306: {
    title: "A bundled script does not match its integrity pin",
    message: "scripts.bundle {url}: the downloaded file does not match the integrity {pin}",
    cause: "The file downloaded for `scripts.bundle` does not match the integrity value given for it.",
    fix: "Fix the integrity value, or the URL.",
  },
  HAMUR_E6307: {
    title: "A script proxy entry has an invalid vendor",
    message: "scripts: {name}.proxy.vendor {vendor} must match /^[a-z0-9][a-z0-9-]*$/",
    cause: "A script proxy entry has a `vendor` that is not lowercase letters, digits and `-`.",
    fix: "Fix the vendor.",
  },
  HAMUR_E6308: {
    title: "Two script entries proxy one vendor",
    message: 'scripts: {other} and {name} both proxy "{vendor}"; a vendor is one entry',
    cause:
      "A vendor's proxy is one route under the app's origin, so two entries proxying it would claim the same path.",
    fix: "Keep one.",
  },
  HAMUR_E6309: {
    title: "A scripts:registry entry has the wrong shape",
    message:
      "scripts:registry: entries[{name}] must be a registry entry {{ name, schema, script, use, trigger, hosts }}",
    cause: "An entry added with the `scripts:registry` hook is not `{ name, schema, script, use, trigger, hosts }`.",
    fix: "Write it in that shape.",
  },
  HAMUR_E6310: {
    title: "A scripts:registry entry has no from",
    message:
      "scripts.registry.{name} names an entry added by scripts:registry without from; set from to the module that default-exports it, which the client imports",
    cause: "A `scripts.registry` name uses an entry added by `scripts:registry` without `from`.",
    fix: "Set `from` to the module that default-exports the entry, which the client imports.",
  },
  HAMUR_E6311: {
    title: "A scripts:registry entry has a relative from",
    message: "scripts:registry: entries[{name}].from {from} must be an absolute path or a package specifier",
    cause: "An entry of the `scripts:registry` hook has a `from` that is a relative path.",
    fix: "Use an absolute path or a package name.",
  },
  HAMUR_W6312: {
    title: "The scripts collection proxy needs a server preset",
    message: "the collection proxy needs a server preset",
    cause: "The scripts collection proxy needs a server, and the preset has none.",
    fix: "Use a server preset.",
  },
  HAMUR_E6313: {
    title: "A script proxy entry has an invalid upstream",
    message: "scripts: {name}.proxy.upstream must be a list of https URLs",
    cause: "A script proxy entry has an `upstream` that is not a list of https URLs.",
    fix: "Fix the upstream.",
  },
  HAMUR_E6314: {
    title: "A script facade prop is not valid",
    message: HAMUR_E6314,
    cause:
      "A prop of `YouTubePlayer`, `VimeoPlayer`, `GoogleMaps`, `Intercom` or `Crisp` has a value the facade cannot use. The message names the prop.",
    fix: "Fix the prop as the message says.",
  },
  HAMUR_E6315: {
    title: "A script facade trigger is not valid",
    message: HAMUR_E6315,
    cause:
      "The `trigger` of a script facade is not `click`, `visible`, `mouseover` or a Promise, or is a Promise in the html adapter.",
    fix: "Use one of the names the message lists.",
  },
  HAMUR_E6316: {
    title: "scripts.globals is not valid",
    message: HAMUR_E6316,
    cause:
      "`scripts.globals` is not an object or `false`, or an entry is not `{ src }` or `false`. The message names the entry.",
    fix: "Write `{ name: { src } }`, or `false`.",
  },
  HAMUR_E6317: {
    title: "A script src is empty or not a string",
    message: HAMUR_E6317,
    cause: "The `src` of a script is not a non-empty string.",
    fix: "Pass a non-empty string.",
  },
  HAMUR_E6318: {
    title: "The schema of a registry entry is asynchronous",
    message: HAMUR_E6318,
    cause: "The schema of a script registry entry returned a Promise.",
    fix: "Use a schema that validates synchronously.",
  },
  HAMUR_E6319: {
    title: "A script input does not match the schema of its registry entry",
    cause:
      "The options given to a registry script do not match the schema of the entry. The message names the option and what the schema said.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6320: {
    title: "A script has integrity and crossorigin false",
    message: HAMUR_E6320,
    cause: "A cross-origin script has an `integrity` and `crossorigin: false`, so the browser could not check it.",
    fix: "Remove `crossorigin: false`, or the `integrity`.",
  },
  HAMUR_E6321: {
    title: "A script trigger is not valid",
    message: HAMUR_E6321,
    cause: "The `trigger` of a script is not one of the names or a Promise.",
    fix: "Use `client`, `server`, `manual` or a Promise.",
  },
  HAMUR_E6322: {
    title: "One script key names two scripts",
    message: HAMUR_E6322,
    cause: "Two scripts with different `src` were given the same `key`.",
    fix: "Give each script its own key.",
  },
  HAMUR_E6323: {
    title: "A script warmupStrategy is not valid",
    message: HAMUR_E6323,
    cause: "The `warmupStrategy` of a script is not one of the allowed values.",
    fix: "Use `false`, `preload`, `preconnect` or `dns-prefetch`.",
  },
  HAMUR_E6324: {
    title: "postConsentTrigger is not valid",
    message: HAMUR_E6324,
    cause: "The `postConsentTrigger` of a consent gate is not `onIdle` or a Promise.",
    fix: "Use `onIdle` or a Promise.",
  },
  HAMUR_E6325: {
    title: "A consent object is not the one useScriptTriggerConsent returns",
    message: HAMUR_E6325,
    cause: "A function that takes a consent object got another value.",
    fix: "Pass what `useScriptTriggerConsent` returned.",
  },
  HAMUR_E6326: {
    title: "The npm source has no version or file for cdnjs",
    message: HAMUR_E6326,
    cause: "A script of the `npm` source uses the `cdnjs` registry without `version` or `file`.",
    fix: "Pass both `version` and `file`.",
  },
  HAMUR_E6327: {
    title: "The YouTubePlayer host is not a URL",
    message: HAMUR_E6327,
    cause: "The `host` of `YouTubePlayer` is not an absolute http or https URL.",
    fix: "Pass an absolute http or https URL.",
  },
  HAMUR_E6328: {
    title: "A script src is not an absolute URL or a path",
    message: HAMUR_E6328,
    cause: "The `src` of a script is not an absolute http or https URL and does not start with `/`.",
    fix: "Use an absolute http or https URL, or a path that starts with `/`.",
  },
} as const satisfies Record<string, DiagnosticRow>

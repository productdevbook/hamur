import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E6301: {
    title: "A scripts option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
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
    message: "scripts: {subject} must be {expected} (got {shown})",
    cause:
      "A prop of `YouTubePlayer`, `VimeoPlayer`, `GoogleMaps`, `Intercom` or `Crisp` has a value the facade cannot use. The message names the prop.",
    fix: "Fix the prop as the message says.",
  },
  HAMUR_E6315: {
    title: "A script facade trigger is not valid",
    message: "scripts: {component} trigger must be {allowed} (got {shown})",
    cause:
      "The `trigger` of a script facade is not `click`, `visible`, `mouseover` or a Promise, or is a Promise in the html adapter.",
    fix: "Use one of the names the message lists.",
  },
  HAMUR_E6316: {
    title: "scripts.globals is not valid",
    message: "scripts: {path} must be {expected} or false (got {shown})",
    cause:
      "`scripts.globals` is not an object or `false`, or an entry is not `{ src }` or `false`. The message names the entry.",
    fix: "Write `{ name: { src } }`, or `false`.",
  },
  HAMUR_E6317: {
    title: "A script src is empty or not a string",
    message: "scripts: {subject} must be a non-empty string (got {shown})",
    cause: "The `src` of a script is not a non-empty string.",
    fix: "Pass a non-empty string.",
  },
  HAMUR_E6318: {
    title: "The schema of a registry entry is asynchronous",
    message: "{label}: the schema of a registry entry must validate synchronously",
    cause: "The schema of a script registry entry returned a Promise.",
    fix: "Use a schema that validates synchronously.",
  },
  HAMUR_E6319: {
    title: "A script input does not match the schema of its registry entry",
    message: "{label} has an invalid input: {issue}",
    cause:
      "The options given to a registry script do not match the schema of the entry. The message gives the issue the schema reported.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6320: {
    title: "A script has integrity and crossorigin false",
    message: "scripts: {src} has integrity and crossorigin: false; a cross-origin script is checked only with CORS",
    cause: "A cross-origin script has an `integrity` and `crossorigin: false`, so the browser could not check it.",
    fix: "Remove `crossorigin: false`, or the `integrity`.",
  },
  HAMUR_E6321: {
    title: "A script trigger is not valid",
    message: 'scripts: trigger must be "client", "server", "manual" or a Promise (got {shown})',
    cause: "The `trigger` of a script is not one of the names or a Promise.",
    fix: "Use `client`, `server`, `manual` or a Promise.",
  },
  HAMUR_E6322: {
    title: "One script key names two scripts",
    message: "scripts: key {key} is used for {first} and {second}; a key names one script",
    cause: "Two scripts with different `src` were given the same `key`.",
    fix: "Give each script its own key.",
  },
  HAMUR_E6323: {
    title: "A script warmupStrategy is not valid",
    message: 'scripts: warmupStrategy must be false, "preload", "preconnect" or "dns-prefetch" (got {shown})',
    cause: "The `warmupStrategy` of a script is not one of the allowed values.",
    fix: "Use `false`, `preload`, `preconnect` or `dns-prefetch`.",
  },
  HAMUR_E6324: {
    title: "postConsentTrigger is not valid",
    message: 'scripts: postConsentTrigger must be "onIdle" or a Promise (got {shown})',
    cause: "The `postConsentTrigger` of a consent gate is not `onIdle` or a Promise.",
    fix: "Use `onIdle` or a Promise.",
  },
  HAMUR_E6325: {
    title: "A consent object is not the one useScriptTriggerConsent returns",
    message: "scripts: the consent object must be the one useScriptTriggerConsent returns",
    cause: "A function that takes a consent object got another value.",
    fix: "Pass what `useScriptTriggerConsent` returned.",
  },
  HAMUR_E6326: {
    title: "The npm source has no version or file for cdnjs",
    message: 'scripts: npm needs version and file with registry "cdnjs"',
    cause: "A script of the `npm` source uses the `cdnjs` registry without `version` or `file`.",
    fix: "Pass both `version` and `file`.",
  },
  HAMUR_E6327: {
    title: "The YouTubePlayer host is not a URL",
    message: "scripts: YouTubePlayer host {problem}",
    cause: "The `host` of `YouTubePlayer` is not an absolute http or https URL.",
    fix: "Pass an absolute http or https URL.",
  },
  HAMUR_E6328: {
    title: "A script src is not an absolute URL or a path",
    message: 'scripts: {subject} must be an absolute http or https URL, or start with "/"',
    cause: "The `src` of a script is not an absolute http or https URL and does not start with `/`.",
    fix: "Use an absolute http or https URL, or a path that starts with `/`.",
  },
  HAMUR_E6329: {
    title: "A scripts option has an invalid value (value not accepted)",
    message: "{subject} {value} is not {expected}",
    cause: "A `scripts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6330: {
    title: "A scripts option has an invalid value (unknown option)",
    message: "{subject} is not an option; use {allowed}",
    cause: "A `scripts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6331: {
    title: "A scripts option has an invalid value (value breaks a rule)",
    message: "{subject} {value} must be {expected}",
    cause: "A `scripts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6332: {
    title: "A scripts option has an invalid value (wrong value without the value)",
    message: "{subject} must be {expected}",
    cause: "A `scripts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6333: {
    title: "A scripts option has an invalid value (….… is not a flag; cookie and authorization are always removed)",
    message: "{path}.{key} is not a flag; cookie and authorization are always removed",
    cause: "A `scripts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6334: {
    title: "A scripts option has an invalid value (….… is not a flag; use …)",
    message: "{path}.{key} is not a flag; use {PRIVACY_FLAGS}",
    cause: "A `scripts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6335: {
    title: "A scripts option has an invalid value (….… is not a script attribute; use … or data-*)",
    message: "{path}.{key} is not a script attribute; use {INPUT_KEYS} or data-*",
    cause: "A `scripts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6336: {
    title: "A scripts option has an invalid value (… is not a URL or a registry name that can be bundled)",
    message: "{path} is not a URL or a registry name that can be bundled",
    cause: "A `scripts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6337: {
    title: "A scripts option has an invalid value (missing requirement)",
    message: "{subject} needs {requirement}",
    cause: "A `scripts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6338: {
    title: "A scripts option has an invalid value (… gives …, which is not an https URL)",
    message: "{path} gives {src}, which is not an https URL",
    cause: "A `scripts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
} as const satisfies Record<string, DiagnosticRow>

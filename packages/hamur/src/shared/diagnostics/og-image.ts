import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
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
} as const satisfies Record<string, DiagnosticRow>

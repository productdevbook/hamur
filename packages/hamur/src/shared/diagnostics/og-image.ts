import type { DiagnosticRow } from "./row.ts"
import { HAMUR_E6122 } from "./og-image/HAMUR_E6122.ts"
import { HAMUR_E6121 } from "./og-image/HAMUR_E6121.ts"
import { HAMUR_E6120 } from "./og-image/HAMUR_E6120.ts"
import { HAMUR_E6119 } from "./og-image/HAMUR_E6119.ts"
import { HAMUR_E6118 } from "./og-image/HAMUR_E6118.ts"
import { HAMUR_E6117 } from "./og-image/HAMUR_E6117.ts"
import { HAMUR_E6116 } from "./og-image/HAMUR_E6116.ts"
import { HAMUR_E6115 } from "./og-image/HAMUR_E6115.ts"
import { HAMUR_E6114 } from "./og-image/HAMUR_E6114.ts"
import { HAMUR_E6113 } from "./og-image/HAMUR_E6113.ts"
import { HAMUR_E6112 } from "./og-image/HAMUR_E6112.ts"
import { HAMUR_E6111 } from "./og-image/HAMUR_E6111.ts"

export {
  HAMUR_E6111,
  HAMUR_E6112,
  HAMUR_E6113,
  HAMUR_E6114,
  HAMUR_E6115,
  HAMUR_E6116,
  HAMUR_E6117,
  HAMUR_E6118,
  HAMUR_E6119,
  HAMUR_E6120,
  HAMUR_E6121,
  HAMUR_E6122,
}

export const DIAGNOSTICS = {
  HAMUR_E6101: {
    title: "An og-image option has an invalid value",
    cause: "An `ogImage` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6102: {
    title: "An og-image template file name does not start with an upper-case letter",
    message: "og-image: {path}: a template name starts with an upper-case letter",
    cause: "The name of a template file in `app/og/` does not start with an upper-case letter.",
    fix: "Rename the file.",
  },
  HAMUR_E6103: {
    title: "Two og-image templates have one name",
    message: 'og-image: two templates named "{name}": {earlier}, {path}',
    cause: "Two template files in `app/og/` give one template name.",
    fix: "Rename one.",
  },
  HAMUR_E6104: {
    title: "An og-image template file exports no template",
    message: "og-image: {path} must export {what}",
    cause:
      "A template file does not have a default export: `defineOgTemplate(…)` in a `.ts` file, a component in the other files.",
    fix: "Export the template as default.",
  },
  HAMUR_E6105: {
    title: "ogImage.template is not a template in app/og/",
    message: "ogImage.template {options} is not a template in app/og/ (have: {templates})",
    cause: "`ogImage.template` names a template that is not in `app/og/`.",
    fix: "Use one of the templates the message lists.",
  },
  HAMUR_E6106: {
    title: "A runtimeConfig key reads the og-image signing secret",
    message: "runtimeConfig.{key} reads {secret}, which signs the og-image URLs; rename the key",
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
    message: "og-image: font {entry}: could not download {url}: {response}",
    cause: "A font of `ogImage.fonts` cannot be downloaded.",
    fix: "Check the network, or put the file in `public/fonts/`.",
  },
  HAMUR_E6109: {
    title: "An og-image font is found in no provider",
    message: "og-image: font {name} not found in @hamur/fonts providers or public/fonts/",
    cause: "A font of `ogImage.fonts` is neither in the providers of `@hamur/fonts` nor in `public/fonts/`.",
    fix: "Fix the name, or add the file to `public/fonts/`.",
  },
  HAMUR_W6110: {
    title: "ogImage.runtime has no effect on the preset",
    cause: "`ogImage.runtime` has no effect on the preset. The message says why.",
    fix: "Remove the option, or use a preset it applies to.",
  },
  HAMUR_E6111: {
    title: "defineOgImage is called outside an app",
    message: HAMUR_E6111,
    cause: "`defineOgImage` is called where no app is running, such as at the top level of a module.",
    fix: "Call it in a page, a layout or a plugin.",
  },
  HAMUR_E6112: {
    title: "An og-image template does not exist",
    message: HAMUR_E6112,
    cause: "`defineOgImage` names a template that has no file in `app/og/`.",
    fix: "Name a template of `app/og/`, or add the file.",
  },
  HAMUR_E6113: {
    title: "The props of an og-image are not an object",
    message: HAMUR_E6113,
    cause: "The `props` of `defineOgImage` are not a plain object.",
    fix: "Pass an object of JSON values.",
  },
  HAMUR_E6114: {
    title: "The props of an og-image are not JSON",
    message: HAMUR_E6114,
    cause: "A value in the `props` of `defineOgImage` is not JSON, such as a function, a Date or a cycle.",
    fix: "Pass strings, numbers, booleans, null, arrays and plain objects.",
  },
  HAMUR_E6115: {
    title: "An og-image width or height is not an integer in range",
    message: HAMUR_E6115,
    cause: "The `width` or `height` of an og-image is not an integer in range.",
    fix: "Use an integer in the range.",
  },
  HAMUR_E6116: {
    title: "The alt of an og-image is not a string",
    message: HAMUR_E6116,
    cause: "The `alt` of `defineOgImage` is not a string.",
    fix: "Pass a string.",
  },
  HAMUR_E6117: {
    title: "The adapter cannot render a component template",
    message: HAMUR_E6117,
    cause:
      "A template of `app/og/` is a component, and the adapter's server entry has no `renderComponent` to draw it.",
    fix: "Write the template as a function that returns HTML, or use an adapter that renders components.",
  },
  HAMUR_E6118: {
    title: "Browser Rendering answered with an error",
    message: HAMUR_E6118,
    cause: "The Browser Rendering binding answered the screenshot request with a status other than 2xx.",
    fix: "Check the `BROWSER` binding and the plan of the account.",
  },
  HAMUR_E6119: {
    title: "Browser Rendering did not answer a PNG",
    message: HAMUR_E6119,
    cause: "The Browser Rendering binding answered with something that is not a PNG image.",
    fix: "Check the `BROWSER` binding and the plan of the account.",
  },
  HAMUR_E6120: {
    title: "The og-image secret is not set",
    message: HAMUR_E6120,
    cause: "Images are rendered at run time and the secret that signs their URLs is not set.",
    fix: "Set the variable to a random string.",
  },
  HAMUR_E6121: {
    title: "The og-image secret is too short",
    message: HAMUR_E6121,
    cause: "The secret that signs og-image URLs is shorter than the minimum.",
    fix: "Set a longer random string.",
  },
  HAMUR_E6122: {
    title: "defineOgTemplate has no render function",
    message: HAMUR_E6122,
    cause: "`defineOgTemplate` got something that is not a function.",
    fix: "Pass a function of the props that returns HTML.",
  },
} as const satisfies Record<string, DiagnosticRow>

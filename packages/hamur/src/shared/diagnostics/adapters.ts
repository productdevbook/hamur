import { join } from "./row.ts"
import { DIAGNOSTICS as adapterReact } from "./adapter-react.ts"
import { DIAGNOSTICS as adapterVue } from "./adapter-vue.ts"
import { DIAGNOSTICS as adapterSvelte } from "./adapter-svelte.ts"
import { DIAGNOSTICS as adapterSolid } from "./adapter-solid.ts"
import { DIAGNOSTICS as adapterPreact } from "./adapter-preact.ts"
import { DIAGNOSTICS as adapterHtml } from "./adapter-html.ts"
import { DIAGNOSTICS as adapterAngular } from "./adapter-angular.ts"
import { DIAGNOSTICS as adapterQwik } from "./adapter-qwik.ts"

export const ADAPTERS = /* @__PURE__ */ join(
  adapterReact,
  adapterVue,
  adapterSvelte,
  adapterSolid,
  adapterPreact,
  adapterHtml,
  adapterAngular,
  adapterQwik,
)

// The `ui-react-chromium` project's setup (vitest.react-chromium.config.mts): the theme and the
// Tailwind utilities of the style modules under test, so the browser lays the parts out.
// `virtual:ui-chromium.css` is that config's plugin; this file runs only there.
// @ts-expect-error -- a virtual module, with no declaration outside the browser project
import 'virtual:ui-chromium.css'

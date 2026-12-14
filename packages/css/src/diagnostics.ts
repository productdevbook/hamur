import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E5401: {
    title: "cssCompilers names a compiler Hamur does not know",
    message: "cssCompilers.{key} is not a compiler; use sass, less, stylus or postcss",
    cause: "`cssCompilers` has a key that is not `sass`, `less`, `stylus` or `postcss`.",
    fix: "Use one of those keys.",
  },
  HAMUR_E5402: {
    title: "A cssCompilers language entry is not an object",
    message: "cssCompilers.{name} must be {{ additionalData?, loadPaths? }} (got {shown})",
    cause: "A language entry of `cssCompilers` is not an object.",
    fix: "Write `{ additionalData?, loadPaths? }`.",
  },
  HAMUR_E5403: {
    title: "cssCompilers additionalData is not a string or a function",
    message: "cssCompilers.{name}.additionalData must be a string or a function (got {shown})",
    cause: "`cssCompilers.<name>.additionalData` is not a string or a function.",
    fix: "Use a string or a function.",
  },
  HAMUR_E5404: {
    title: "cssCompilers loadPaths is not an array of strings",
    message: "cssCompilers.{name}.loadPaths must be an array of strings (got {shown})",
    cause: "`cssCompilers.<name>.loadPaths` is not an array of strings.",
    fix: "Write an array of paths.",
  },
  HAMUR_E5405: {
    title: "cssCompilers.postcss is not a boolean or an object",
    message: "cssCompilers.postcss must be a boolean or {{ config?, plugins? }} (got {shown})",
    cause: "`cssCompilers.postcss` is not a boolean or `{ config?, plugins? }`.",
    fix: "Write one of those forms.",
  },
  HAMUR_E5406: {
    title: "cssCompilers.postcss.config is not a string",
    message: "cssCompilers.postcss.config must be a string (got {shown})",
    cause: "`cssCompilers.postcss.config` is the path of a PostCSS config file, and the value given is not a string.",
    fix: "Write the path of a PostCSS config file.",
  },
  HAMUR_E5407: {
    title: "cssCompilers.postcss.plugins is not an array",
    message: "cssCompilers.postcss.plugins must be an array (got {shown})",
    cause: "`cssCompilers.postcss.plugins` is the list of PostCSS plugins to run, and the value given is not a list.",
    fix: "Write an array of plugins.",
  },
  HAMUR_E5408: {
    title: "The PostCSS config file cannot be found",
    message: "cannot find the PostCSS config file",
    cause: "`cssCompilers.postcss.config` is set and the file does not exist.",
    fix: "Fix the path, or create the file.",
  },
  HAMUR_E5409: {
    title: "A style compiler is not installed in the app",
    message: "@hamur/css needs {packages} installed in the app",
    cause:
      "A stylesheet needs a compiler (`sass`, `less`, `stylus`, `postcss`) and the app does not have it installed. The message names the package.",
    fix: "Install the package in the app.",
  },
  HAMUR_E5410: {
    title: "A PostCSS config plugin is not installed in the app",
    message: 'plugin "{name}" is not installed in the app',
    cause: "A plugin of the PostCSS config is not installed in the app.",
    fix: "Install the plugin.",
  },
  HAMUR_W5411: {
    title: "cssCompilers.postcss is on without plugins",
    message: "cssCompilers.postcss is on and has no plugins: add postcss.config.mjs or cssCompilers.postcss.plugins",
    cause: "`cssCompilers.postcss` is on and no plugin is given.",
    fix: "Add `postcss.config.mjs` or `cssCompilers.postcss.plugins`, or turn `postcss` off.",
  },
  HAMUR_W5412: {
    title: "A PostCSS plugin does what Bun's CSS bundler already does",
    message: 'postcss plugin "{name}" is not needed: Bun\'s CSS bundler already prefixes',
    cause: "A PostCSS plugin does what Bun's CSS bundler already does, such as autoprefixing.",
    fix: "Remove the plugin.",
  },
  HAMUR_E5413: {
    title: "A style block has a language the module does not compile",
    message: '@hamur/css compiles scss, sass, less, styl and stylus style blocks (got lang "{lang}")',
    cause: 'A `<style lang="…">` block names a language other than `scss`, `sass`, `less`, `styl` or `stylus`.',
    fix: "Use one of those languages, or plain CSS.",
  },
} as const satisfies Record<string, DiagnosticRow>

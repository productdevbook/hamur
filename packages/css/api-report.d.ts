// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/css
declare module "@hamur/css" {
  export interface CssCompilers {
    sass?: {
      additionalData?: StyleData
      loadPaths?: string[]
    }
    less?: {
      additionalData?: StyleData
      loadPaths?: string[]
    }
    stylus?: {
      additionalData?: StyleData
      loadPaths?: string[]
    }
    postcss?:
      | boolean
      | {
          config?: string
          plugins?: unknown[]
        }
  }
  export type StyleData = string | ((source: string, file: string) => string | Promise<string>)
  const _default: import("hamur/kit").HamurModule<CssCompilers, CssCompilers>
  export { _default as default }
}

// @hamur/css/diagnostics
declare module "@hamur/css/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E5401: {
      readonly title: "css names a compiler Hamur does not know"
      readonly message: "css.{key} is not a compiler; use sass, less, stylus or postcss"
      readonly cause: "`css` has a key that is not `sass`, `less`, `stylus` or `postcss`."
      readonly fix: "Use one of those keys."
    }
    readonly HAMUR_E5402: {
      readonly title: "A css language entry is not an object"
      readonly message: "css.{name} must be {{ additionalData?, loadPaths? }} (got {shown})"
      readonly cause: "A language entry of `css` is not an object."
      readonly fix: "Write `{ additionalData?, loadPaths? }`."
    }
    readonly HAMUR_E5403: {
      readonly title: "css additionalData is not a string or a function"
      readonly message: "css.{name}.additionalData must be a string or a function (got {shown})"
      readonly cause: "`css.<name>.additionalData` is not a string or a function."
      readonly fix: "Use a string or a function."
    }
    readonly HAMUR_E5404: {
      readonly title: "css loadPaths is not an array of strings"
      readonly message: "css.{name}.loadPaths must be an array of strings (got {shown})"
      readonly cause: "`css.<name>.loadPaths` is not an array of strings."
      readonly fix: "Write an array of paths."
    }
    readonly HAMUR_E5405: {
      readonly title: "css.postcss is not a boolean or an object"
      readonly message: "css.postcss must be a boolean or {{ config?, plugins? }} (got {shown})"
      readonly cause: "`css.postcss` is not a boolean or `{ config?, plugins? }`."
      readonly fix: "Write one of those forms."
    }
    readonly HAMUR_E5406: {
      readonly title: "css.postcss.config is not a string"
      readonly message: "css.postcss.config must be a string (got {shown})"
      readonly cause: "`css.postcss.config` is the path of a PostCSS config file, and the value given is not a string."
      readonly fix: "Write the path of a PostCSS config file."
    }
    readonly HAMUR_E5407: {
      readonly title: "css.postcss.plugins is not an array"
      readonly message: "css.postcss.plugins must be an array (got {shown})"
      readonly cause: "`css.postcss.plugins` is the list of PostCSS plugins to run, and the value given is not a list."
      readonly fix: "Write an array of plugins."
    }
    readonly HAMUR_E5408: {
      readonly title: "The PostCSS config file cannot be found"
      readonly message: "cannot find the PostCSS config file"
      readonly cause: "`css.postcss.config` is set and the file does not exist."
      readonly fix: "Fix the path, or create the file."
    }
    readonly HAMUR_E5409: {
      readonly title: "A style compiler is not installed in the app"
      readonly message: "@hamur/css needs {packages} installed in the app"
      readonly cause: "A stylesheet needs a compiler (`sass`, `less`, `stylus`, `postcss`) and the app does not have it installed. The message names the package."
      readonly fix: "Install the package in the app."
    }
    readonly HAMUR_E5410: {
      readonly title: "A PostCSS config plugin is not installed in the app"
      readonly message: 'plugin "{name}" is not installed in the app'
      readonly cause: "A plugin of the PostCSS config is not installed in the app."
      readonly fix: "Install the plugin."
    }
    readonly HAMUR_W5411: {
      readonly title: "css.postcss is on without plugins"
      readonly message: "css.postcss is on and has no plugins: add postcss.config.mjs or css.postcss.plugins"
      readonly cause: "`css.postcss` is on and no plugin is given."
      readonly fix: "Add `postcss.config.mjs` or `css.postcss.plugins`, or turn `postcss` off."
    }
    readonly HAMUR_W5412: {
      readonly title: "A PostCSS plugin does what Bun's CSS bundler already does"
      readonly message: 'postcss plugin "{name}" is not needed: Bun\'s CSS bundler already prefixes'
      readonly cause: "A PostCSS plugin does what Bun's CSS bundler already does, such as autoprefixing."
      readonly fix: "Remove the plugin."
    }
    readonly HAMUR_E5413: {
      readonly title: "A style block has a language the module does not compile"
      readonly message: '@hamur/css compiles scss, sass, less, styl and stylus style blocks (got lang "{lang}")'
      readonly cause: 'A `<style lang="…">` block names a language other than `scss`, `sass`, `less`, `styl` or `stylus`.'
      readonly fix: "Use one of those languages, or plain CSS."
    }
  }
}

import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E5701: {
    title: "A fonts option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5702: {
    title: "A font provider cannot be reached and no cached copy exists",
    message: "[fonts] cannot reach {host} and no cached copy of {written} exists",
    cause: "A font provider cannot be reached and the font is not in the cache.",
    fix: "Check the network, or build once with the network so the font is cached.",
  },
  HAMUR_E5703: {
    title: "A font problem is an error under fonts.throwOnError",
    message: "Font problem",
    cause: "`fonts.throwOnError` is on and a font problem occurred. The message gives the problem.",
    fix: "Fix the problem, or turn `fonts.throwOnError` off.",
    retired: true,
  },
  HAMUR_W5704: {
    title: "A font problem is a warning",
    message: "Font problem",
    cause: "A font problem occurred and `fonts.throwOnError` is off. The message gives the problem.",
    fix: "Fix the problem the message names.",
    retired: true,
  },
  HAMUR_E5705: {
    title: "A stylesheet has an unterminated string",
    message: "unterminated string on line {line}",
    cause: "The font scan reads a stylesheet that has a string with no closing quote.",
    fix: "Close the string.",
  },
  HAMUR_E5706: {
    title: "getFontData names a family that is not resolved",
    message: 'fonts: "{family}" is not a resolved family ({families})',
    cause: "`getFontData` was asked for a family that `fonts.families` did not resolve.",
    fix: "Name a family of `fonts.families`.",
  },
  HAMUR_E5707: {
    title: "A fonts option has an invalid value (value not accepted)",
    message: "{subject} {value} is not {expected}",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5708: {
    title: "A fonts option has an invalid value (unknown option)",
    message: "{subject} is not an option; use {allowed}",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5709: {
    title: "A fonts option has an invalid value (path that does not exist)",
    message: "{subject} {value} does not exist",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5710: {
    title:
      "A fonts option has an invalid value (fonts.providers.adobe.options.id is required (the Adobe Fonts kit id))",
    message: "fonts.providers.adobe.options.id is required (the Adobe Fonts kit id)",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5711: {
    title: "A fonts option has an invalid value (….subsets must list at least one subset)",
    message: "{at}.subsets must list at least one subset",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5712: {
    title: "A fonts option has an invalid value (… … could not be loaded: …)",
    message: "{at} {value} could not be loaded: {error}",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5713: {
    title: "A fonts option has an invalid value (… … must default-export { name, resolveFont } (got …))",
    message: "{at} {value} must default-export {{ name, resolveFont }} (got {exported})",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5714: {
    title: "A fonts option has an invalid value (… … exports name …; the key and the name must match)",
    message: "{at} {value} exports name {name}; the key and the name must match",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5715: {
    title: "A fonts option has an invalid value (fonts.fallbacks.…[…] … has no metrics here (…))",
    message: "fonts.fallbacks.{generic}[{i}] {font} has no metrics here ({FALLBACK_SYSTEM_FONTS})",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5716: {
    title: "A fonts option has an invalid value (… … is listed twice; merge the entries)",
    message: "{at} {name} is listed twice; merge the entries",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5717: {
    title: "A fonts option has an invalid value (… sets src and provider; src means no provider is asked)",
    message: "{at} sets src and provider; src means no provider is asked",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5718: {
    title: "A fonts option has an invalid value (….weights lists … weights for … src file…; list one weight per file)",
    message: "{at}.weights lists {weights} weights for {src} src file{s}; list one weight per file",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5719: {
    title: "A font file could not be downloaded",
    message: "Could not download {url}: {cause}",
    cause:
      "A font file named by a face could not be fetched, so its remote URL stays in the CSS. `fonts.throwOnError` is on, so it is an error.",
    fix: "Check the network and the URL, or serve the file yourself with `src`.",
  },
  HAMUR_W5720: {
    title: "A font file could not be downloaded (warning)",
    message: "Could not download {url}: {cause}",
    cause:
      "A font file named by a face could not be fetched, so its remote URL stays in the CSS. `fonts.throwOnError` is off, so it is a warning.",
    fix: "Check the network and the URL, or serve the file yourself with `src`.",
  },
  HAMUR_E5721: {
    title: "A font provider failed",
    message: "Provider {provider} failed for font {name}: {cause}",
    cause: "A font provider threw while it resolved the family. `fonts.throwOnError` is on, so it is an error.",
    fix: "Fix the cause the message gives, or use another provider.",
  },
  HAMUR_W5722: {
    title: "A font provider failed (warning)",
    message: "Provider {provider} failed for font {name}: {cause}",
    cause: "A font provider threw while it resolved the family. `fonts.throwOnError` is off, so it is a warning.",
    fix: "Fix the cause the message gives, or use another provider.",
  },
  HAMUR_E5723: {
    title: "No font provider has the family",
    message: "No provider found for font {name}",
    cause: "No provider of `fonts.providers` knows the family. `fonts.throwOnError` is on, so it is an error.",
    fix: "Check the family name, add a provider, or set `src`.",
  },
  HAMUR_W5724: {
    title: "No font provider has the family (warning)",
    message: "No provider found for font {name}",
    cause: "No provider of `fonts.providers` knows the family. `fonts.throwOnError` is off, so it is a warning.",
    fix: "Check the family name, add a provider, or set `src`.",
  },
  HAMUR_E5725: {
    title: "A font is CFF and glyphs cannot subset it",
    message: "Font {family} is CFF; glyphs applies to TrueType outlines only",
    cause:
      "`glyphs` cuts TrueType outlines, and the font file has CFF outlines. `fonts.throwOnError` is on, so it is an error.",
    fix: "Use a TrueType file, or remove `glyphs`.",
  },
  HAMUR_W5726: {
    title: "A font is CFF and glyphs cannot subset it (warning)",
    message: "Font {family} is CFF; glyphs applies to TrueType outlines only",
    cause:
      "`glyphs` cuts TrueType outlines, and the font file has CFF outlines. `fonts.throwOnError` is off, so it is a warning.",
    fix: "Use a TrueType file, or remove `glyphs`.",
  },
  HAMUR_E5727: {
    title: "A variable font cannot be subset by glyphs",
    message: "Font {family} is a variable font with gvar; glyphs does not subset it",
    cause:
      "`glyphs` does not cut a variable font that has a gvar table. `fonts.throwOnError` is on, so it is an error.",
    fix: "Use a static file, or remove `glyphs`.",
  },
  HAMUR_W5728: {
    title: "A variable font cannot be subset by glyphs (warning)",
    message: "Font {family} is a variable font with gvar; glyphs does not subset it",
    cause:
      "`glyphs` does not cut a variable font that has a gvar table. `fonts.throwOnError` is off, so it is a warning.",
    fix: "Use a static file, or remove `glyphs`.",
  },
  HAMUR_E5729: {
    title: "A font file has no readable cmap",
    message: "No fallback metrics for font {family}: its file has no readable cmap",
    cause:
      "The fallback metrics are read from the character map, and the font file has none that can be read. `fonts.throwOnError` is on, so it is an error.",
    fix: "Use another file for the family, or give the fallback metrics yourself.",
  },
  HAMUR_W5730: {
    title: "A font file has no readable cmap (warning)",
    message: "No fallback metrics for font {family}: its file has no readable cmap",
    cause:
      "The fallback metrics are read from the character map, and the font file has none that can be read. `fonts.throwOnError` is off, so it is a warning.",
    fix: "Use another file for the family, or give the fallback metrics yourself.",
  },
} as const satisfies Record<string, DiagnosticRow>

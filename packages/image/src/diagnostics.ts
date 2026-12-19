import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E6001: {
    title: "An image option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6002: {
    title: "image.sources.blob is set without @hamur/blob",
    message: "image.sources.blob needs blob() in use",
    cause: "`image.sources.blob` is set and `blob()` is not in `use`.",
    fix: "Install `@hamur/blob` and add `blob()` to `use`.",
  },
  HAMUR_E6003: {
    title: "An image.prerender source is not found",
    message: "image: image.prerender {entry}: source {entry} not found",
    cause: "A source listed in `image.prerender` is not found.",
    fix: "Fix the source, or add the file.",
  },
  HAMUR_E6004: {
    title: "A prerendered image variant fails to build",
    message: "image: {url} (in {where}): {cause}",
    cause: "A prerendered image variant failed to build. The message gives the failure.",
    fix: "Fix the source image or the option the message names.",
  },
  HAMUR_W6005: {
    title: "image.sources.blob is set on a preset that transforms at build",
    message:
      "image.sources.blob needs run-time transforms; the {preset} preset transforms at build, so blob sources are served untransformed",
    cause:
      "`image.sources.blob` is set on a preset that transforms images at build, so blob sources are served untransformed.",
    fix: "Use a preset that transforms at run time, or remove the source.",
  },
  HAMUR_W6006: {
    title: 'image.format "avif" is set with the hamur provider',
    message: 'the hamur provider makes no AVIF; image.format "avif" is used by the other providers only',
    cause: '`image.format: "avif"` is set with the `hamur` provider, which makes no AVIF.',
    fix: "Use another provider, or another format.",
  },
  HAMUR_W6007: {
    title: "A file in an image source directory is not an image source",
    message: "{key} is not an image source: {reason}",
    cause: "A file in an image source folder cannot be used as an image source.",
    fix: "Rename it, as the message says, or move it out of the folder.",
  },
  HAMUR_E6008: {
    title: "An image under an access rule would be public once optimized",
    message:
      'Route rule {pattern} {key} does not protect the variants of {source} (in {where}), which are public files; use the "none" provider for this image',
    cause:
      "An image has a `basicAuth` or `ipRestriction` route rule, and this preset serves its optimized form where the rule does not run.",
    fix: "Use the `none` provider for the image, or a preset that transforms at run time.",
  },
  HAMUR_E6009: {
    title: "An image under an access rule is read by the platform's image service",
    message:
      'Route rule {pattern} {key} does not protect {path}, which the {service} image service reads itself; move the image out of public/ or set image.provider to "none"',
    cause:
      "An image in `public/` has a `basicAuth` or `ipRestriction` route rule, and the image service of this platform reads it from the public files, where the rule does not run.",
    fix: 'Move the image out of `public/`, or set `image.provider` to `"none"`.',
  },
  HAMUR_E6010: {
    title: "An image modifier is not an integer in range",
    message: "image: {key} must be an integer from 1 to {max} (got {value})",
    cause: "A modifier of the `hamur` image provider (`width`, `height`, `quality`) is not an integer in its range.",
    fix: "Use an integer in the range.",
  },
  HAMUR_E6011: {
    title: "A local image source starts with a reserved segment",
    message: 'image: the local source "/{path}" starts with a reserved segment',
    cause: "A local image path starts with `_http/` or `_https/`, which the `hamur` provider keeps for remote sources.",
    fix: "Rename the folder.",
  },
  HAMUR_E6012: {
    title: "The hamur provider does not make a format",
    message: "image: the hamur provider does not make {format}",
    cause: "A modifier asks the `hamur` provider for an image format it cannot encode.",
    fix: "Ask for `webp`, `avif`, `jpeg` or `png`.",
  },
  HAMUR_E6013: {
    title: "A height or fit has no width",
    message: "image: the hamur provider resizes by width; {what} needs width",
    cause: "The `hamur` provider resizes by width, and a `height` or `fit` was given without one.",
    fix: "Add `width`.",
  },
  HAMUR_E6014: {
    title: "An image rotation is not 90, 180 or 270",
    message: "image: rotate must be 90, 180 or 270 (got {value})",
    cause: "The `rotate` modifier has another value.",
    fix: "Use 90, 180 or 270.",
  },
  HAMUR_E6015: {
    title: "An image provider option is missing",
    message: "image.providers.{provider}.options.{key} is required",
    cause: "A provider of `image.providers` needs an option that is not set.",
    fix: "Set the option.",
  },
  HAMUR_E6016: {
    title: "An image source leaves its alias target",
    message: "image: {src} leaves its alias target",
    cause: "An image source under an alias of `image.domains` climbs out of the alias's target with `..`.",
    fix: "Write a path inside the target.",
  },
  HAMUR_E6017: {
    title: "An image preset is not configured",
    message: 'image: no preset named "{name}" (configured: {configured})',
    cause: "An image names a preset that `image.presets` does not define.",
    fix: "Use a configured preset, or add it to `image.presets`.",
  },
  HAMUR_E6018: {
    title: "An image provider is not configured",
    message: 'image: no provider named "{name}" (configured: {configured})',
    cause: "An image names a provider that `image.providers` does not define.",
    fix: "Use a configured provider, or add it to `image.providers`.",
  },
  HAMUR_E6019: {
    title: "An image provider has no getImage",
    message: 'image provider "{name}"{file} has no getImage',
    cause: "A custom image provider does not export `getImage`.",
    fix: "Export a `getImage` function from the provider file.",
  },
  HAMUR_E6020: {
    title: "An image provider does not support a modifier",
    message: 'image provider "{name}" does not support {key}',
    cause: "A modifier is given that the provider does not take.",
    fix: "Remove the modifier, or use a provider that supports it.",
  },
  HAMUR_E6021: {
    title: "Img has no src",
    message: "image: <Img> needs a src, a string or an ImageMeta",
    cause: "`<Img>` is rendered without a `src`, or with a `src` that is not a string or an `ImageMeta`.",
    fix: "Pass a string or an imported image.",
  },
  HAMUR_E6022: {
    title: "An Img size is not a number of pixels",
    message: "image: {label} {name} {value} must be a number of pixels",
    cause: "The `width` or `height` of `<Img>` is not a positive number of pixels.",
    fix: "Pass a positive number or a numeric string.",
  },
  HAMUR_E6023: {
    title: "An image sizes list is not valid",
    message: "image: sizes {sizes}{problem}",
    cause:
      "The `sizes` of an image names something other than `<n>vw`, `<n>px` or `<n>` per screen, uses an unknown screen, or repeats one.",
    fix: "Write `[<screen>:]<size>` entries with screens of `image.screens`.",
  },
  HAMUR_W6024: {
    title: "An image quality is set from an expression on a Vercel build",
    message:
      "{file} sets the quality of an image from an expression; Vercel refuses a quality that is not in images.qualities, so name it in image.presets, image.quality or vercel.config.images.qualities",
    cause:
      "An `Img` or `Picture` takes its `quality` from an expression the build cannot read, so the quality is not in the `images.qualities` of the Vercel config and Vercel refuses the request.",
    fix: "Write the quality as a number, or give it to a preset, to `image.quality` or to `vercel.config.images.qualities`.",
  },
  HAMUR_E6025: {
    title: "An image option has an invalid value (value not accepted)",
    message: "{subject} {value} is not {expected}",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6026: {
    title: "An image option has an invalid value (path that does not exist)",
    message: "{subject} {value} does not exist",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6027: {
    title: "An image option has an invalid value (unknown key)",
    message: "{subject} has no {name} (it takes: {allowed})",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6028: {
    title: "An image option has an invalid value (image.screens key … must match /^[a-z0-9]+$/i)",
    message: "image.screens key {name} must match /^[a-z0-9]+$/i",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6029: {
    title: "An image option has an invalid value (… must list at least one density)",
    message: "{at} must list at least one density",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6030: {
    title: "An image option has an invalid value (image.format must list at least one format)",
    message: "image.format must list at least one format",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6031: {
    title: "An image option has an invalid value (image.domains[…] … allows every host; name the hosts)",
    message: "image.domains[{i}] {pattern} allows every host; name the hosts",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6032: {
    title: 'An image option has an invalid value (image.alias key … must start with "/")',
    message: 'image.alias key {key} must start with "/"',
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6033: {
    title: "An image option has an invalid value (value breaks a rule)",
    message: "{subject} {value} must be {expected}",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6034: {
    title:
      "An image option has an invalid value (image.alias[…] … must not hold a query string, a fragment or credentials)",
    message: "image.alias[{key}] {target} must not hold a query string, a fragment or credentials",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6035: {
    title:
      "An image option has an invalid value (….options.… would be sent to every browser; signed URLs are not supported)",
    message: "{at}.options.{name} would be sent to every browser; signed URLs are not supported",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6036: {
    title: "An image option has an invalid value (….…)",
    message: "{at}.sizes is not valid: {cause}",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6037: {
    title: 'An image option has an invalid value (image.sources.blob.prefix … must start and end with "/")',
    message: 'image.sources.blob.prefix {prefix} must start and end with "/"',
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6038: {
    title:
      'An image option has an invalid value (image.sources.blob.prefix "/" would make every source a blob; name a directory such as "/blob/")',
    message: 'image.sources.blob.prefix "/" would make every source a blob; name a directory such as "/blob/"',
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6039: {
    title:
      "An image option has an invalid value (image.sources.blob.prefix … is below /_hamur/, where Hamur serves its own files)",
    message: "image.sources.blob.prefix {prefix} is below /_hamur/, where Hamur serves its own files",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6040: {
    title:
      'An image option has an invalid value (image.endpoint.path … must start and end with "/" and hold only path segments)',
    message: 'image.endpoint.path {path} must start and end with "/" and hold only path segments',
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6041: {
    title:
      "An image option has an invalid value (image.endpoint.path … is below /_hamur/, where Hamur serves its own files)",
    message: "image.endpoint.path {path} is below /_hamur/, where Hamur serves its own files",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6042: {
    title: 'An image option has an invalid value (image.prerender[…] … must start with "/")',
    message: 'image.prerender[{i}] {path} must start with "/"',
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6043: {
    title: "An image option has an invalid value (provider is required)",
    message: "{at}.provider is required: {key} is not a built-in provider",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6044: {
    title: "A prerendered image URL has a query string",
    message: "image: {url} (in {where}) has a query string, which a file cannot carry; use a provider for this source",
    cause: "A prerendered image has a query string, which a file cannot carry.",
    fix: "Use a provider for this source, or drop the query string.",
  },
  HAMUR_E6045: {
    title: "Two image blob stores have overlapping prefixes",
    message: "image: {first} of {by} and {second} of {other} overlap; give each blob store its own prefix",
    cause:
      "A `src` below both prefixes would be a key of two blob stores: of two modules that called `addImageBlobStore`, or of one and of the app's `image.sources.blob.prefix`.",
    fix: "Change `image.sources.blob.prefix`, or the option of a module that names its prefix, so that neither is below the other.",
  },
  HAMUR_E6046: {
    title: "addImageBlobStore takes a file path",
    message: "addImageBlobStore takes an absolute .ts, .js or .mjs path (got {shown})",
    cause:
      "`addImageBlobStore` was called with something other than the absolute path of a `.ts`, `.js` or `.mjs` file.",
    fix: 'Pass the path through `createResolver(import.meta.url).resolve("./store.ts")`.',
  },
  HAMUR_E6047: {
    title: "addImageBlobStore takes a prefix",
    message:
      'addImageBlobStore takes a prefix that starts and ends with "/" and is not below "/_http/" or "/_https/" (got {shown})',
    cause:
      "`addImageBlobStore` was called without the path below which a `src` is a key of the store, or with one that the endpoint keeps for remote sources.",
    fix: 'Pass a path such as `"/files/"` as the second argument.',
  },
} as const satisfies Record<string, DiagnosticRow>

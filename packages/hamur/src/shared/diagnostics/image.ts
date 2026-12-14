import type { DiagnosticRow } from "./row.ts"
import { HAMUR_E6023 } from "./image/HAMUR_E6023.ts"
import { HAMUR_E6022 } from "./image/HAMUR_E6022.ts"
import { HAMUR_E6021 } from "./image/HAMUR_E6021.ts"
import { HAMUR_E6020 } from "./image/HAMUR_E6020.ts"
import { HAMUR_E6019 } from "./image/HAMUR_E6019.ts"
import { HAMUR_E6018 } from "./image/HAMUR_E6018.ts"
import { HAMUR_E6017 } from "./image/HAMUR_E6017.ts"
import { HAMUR_E6016 } from "./image/HAMUR_E6016.ts"
import { HAMUR_E6015 } from "./image/HAMUR_E6015.ts"
import { HAMUR_E6014 } from "./image/HAMUR_E6014.ts"
import { HAMUR_E6013 } from "./image/HAMUR_E6013.ts"
import { HAMUR_E6012 } from "./image/HAMUR_E6012.ts"
import { HAMUR_E6011 } from "./image/HAMUR_E6011.ts"
import { HAMUR_E6010 } from "./image/HAMUR_E6010.ts"

export {
  HAMUR_E6010,
  HAMUR_E6011,
  HAMUR_E6012,
  HAMUR_E6013,
  HAMUR_E6014,
  HAMUR_E6015,
  HAMUR_E6016,
  HAMUR_E6017,
  HAMUR_E6018,
  HAMUR_E6019,
  HAMUR_E6020,
  HAMUR_E6021,
  HAMUR_E6022,
  HAMUR_E6023,
}

export const DIAGNOSTICS = {
  HAMUR_E6001: {
    title: "An image option has an invalid value",
    cause: "An `image` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6002: {
    title: "image.sources.blob is set without @hamur/blob",
    message: 'image.sources.blob needs "@hamur/blob" in modules',
    cause: "`image.sources.blob` is set and `@hamur/blob` is not in `modules`.",
    fix: "Install `@hamur/blob` and add it to `modules`.",
  },
  HAMUR_E6003: {
    title: "An image.prerender source is not found",
    message: "image: image.prerender {entry}: source {entry} not found",
    cause: "A source listed in `image.prerender` is not found.",
    fix: "Fix the source, or add the file.",
  },
  HAMUR_E6004: {
    title: "A prerendered image variant fails to build",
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
    message: HAMUR_E6010,
    cause: "A modifier of the `hamur` image provider (`width`, `height`, `quality`) is not an integer in its range.",
    fix: "Use an integer in the range.",
  },
  HAMUR_E6011: {
    title: "A local image source starts with a reserved segment",
    message: HAMUR_E6011,
    cause: "A local image path starts with `_http/` or `_https/`, which the `hamur` provider keeps for remote sources.",
    fix: "Rename the folder.",
  },
  HAMUR_E6012: {
    title: "The hamur provider does not make a format",
    message: HAMUR_E6012,
    cause: "A modifier asks the `hamur` provider for an image format it cannot encode.",
    fix: "Ask for `webp`, `avif`, `jpeg` or `png`.",
  },
  HAMUR_E6013: {
    title: "A height or fit has no width",
    message: HAMUR_E6013,
    cause: "The `hamur` provider resizes by width, and a `height` or `fit` was given without one.",
    fix: "Add `width`.",
  },
  HAMUR_E6014: {
    title: "An image rotation is not 90, 180 or 270",
    message: HAMUR_E6014,
    cause: "The `rotate` modifier has another value.",
    fix: "Use 90, 180 or 270.",
  },
  HAMUR_E6015: {
    title: "An image provider option is missing",
    message: HAMUR_E6015,
    cause: "A provider of `image.providers` needs an option that is not set.",
    fix: "Set the option.",
  },
  HAMUR_E6016: {
    title: "An image source leaves its alias target",
    message: HAMUR_E6016,
    cause: "An image source under an alias of `image.domains` climbs out of the alias's target with `..`.",
    fix: "Write a path inside the target.",
  },
  HAMUR_E6017: {
    title: "An image preset is not configured",
    message: HAMUR_E6017,
    cause: "An image names a preset that `image.presets` does not define.",
    fix: "Use a configured preset, or add it to `image.presets`.",
  },
  HAMUR_E6018: {
    title: "An image provider is not configured",
    message: HAMUR_E6018,
    cause: "An image names a provider that `image.providers` does not define.",
    fix: "Use a configured provider, or add it to `image.providers`.",
  },
  HAMUR_E6019: {
    title: "An image provider has no getImage",
    message: HAMUR_E6019,
    cause: "A custom image provider does not export `getImage`.",
    fix: "Export a `getImage` function from the provider file.",
  },
  HAMUR_E6020: {
    title: "An image provider does not support a modifier",
    message: HAMUR_E6020,
    cause: "A modifier is given that the provider does not take.",
    fix: "Remove the modifier, or use a provider that supports it.",
  },
  HAMUR_E6021: {
    title: "Img has no src",
    message: HAMUR_E6021,
    cause: "`<Img>` is rendered without a `src`, or with a `src` that is not a string or an `ImageMeta`.",
    fix: "Pass a string or an imported image.",
  },
  HAMUR_E6022: {
    title: "An Img size is not a number of pixels",
    message: HAMUR_E6022,
    cause: "The `width` or `height` of `<Img>` is not a positive number of pixels.",
    fix: "Pass a positive number or a numeric string.",
  },
  HAMUR_E6023: {
    title: "An image sizes list is not valid",
    message: HAMUR_E6023,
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
} as const satisfies Record<string, DiagnosticRow>

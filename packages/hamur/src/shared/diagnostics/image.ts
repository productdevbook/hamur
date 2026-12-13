import type { DiagnosticRow } from "./row.ts"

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
  HAMUR_W6010: {
    title: "An image quality is set from an expression on a Vercel build",
    message:
      "{file} sets the quality of an image from an expression; Vercel refuses a quality that is not in images.qualities, so name it in image.presets, image.quality or vercel.config.images.qualities",
    cause:
      "An `Img` or `Picture` takes its `quality` from an expression the build cannot read, so the quality is not in the `images.qualities` of the Vercel config and Vercel refuses the request.",
    fix: "Write the quality as a number, or give it to a preset, to `image.quality` or to `vercel.config.images.qualities`.",
  },
} as const satisfies Record<string, DiagnosticRow>

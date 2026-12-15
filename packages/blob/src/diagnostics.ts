import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E5201: {
    title: "A blob option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "A `blob` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5202: {
    title: "blob.binding is already a binding of the wrangler config",
    message:
      "blob.binding {binding} is already the {taken} binding of the app's wrangler config; set blob.binding to another name",
    cause: "`blob.binding` is the name of a binding the app's wrangler config already has.",
    fix: "Set `blob.binding` to another name.",
  },
  HAMUR_E5203: {
    title: "The preset has a file system that does not keep files, and blob.driver is not set",
    message: '@hamur/blob needs blob.driver on the {preset} preset: its file system does not keep files; use "s3"',
    cause: "The preset's file system does not keep files (Vercel, Netlify and the like) and `blob.driver` is not set.",
    fix: 'Set `blob.driver` to `"s3"`.',
  },
  HAMUR_E5204: {
    title: "The cloudflare-r2 blob driver is used under hamur dev",
    message:
      '@hamur/blob: the "cloudflare-r2" driver cannot run under hamur dev (it runs on: cloudflare); set blob.dev',
    cause: '`blob.driver` is `"cloudflare-r2"` and the app runs under `hamur dev`, where it cannot run.',
    fix: "Set `blob.dev` to a driver that runs in dev.",
  },
  HAMUR_E5205: {
    title: "A blob driver cannot run on the preset",
    message: '@hamur/blob: the "{driver}" driver cannot run on the "{preset}" preset (it runs on: {presets})',
    cause: "The blob driver cannot run on the preset. The message lists the presets it runs on.",
    fix: "Use another driver, or a preset the message lists.",
  },
  HAMUR_E5206: {
    title: "The wrangler config does not declare the R2 binding of the blob driver",
    message:
      'blob uses the cloudflare-r2 binding "{binding}", which the app\'s wrangler config does not declare; add an r2_buckets entry with binding "{binding}"',
    cause: "The blob driver is `cloudflare-r2` and the wrangler config has no `r2_buckets` entry for its binding.",
    fix: "Add an `r2_buckets` entry with that `binding`.",
  },
  HAMUR_E5207: {
    title: "A blob function got an invalid argument",
    message: "{subject} must be {expected} (got {shown})",
    cause:
      "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5208: {
    title: "The s3 blob driver has no setting",
    message: "{subject} needs {requirement}",
    cause:
      "The `s3` driver needs a bucket, an endpoint and keys, and one of them is in neither `blob` nor the environment.",
    fix: "Set the option the message names under `blob`, or its `S3_` or `AWS_` variable.",
  },
  HAMUR_E5209: {
    title: "The R2 binding of the blob driver is not in env",
    message:
      'The cloudflare-r2 blob driver found no R2 binding "{binding}" in env (blob.binding; declare it in r2_buckets of the wrangler config)',
    cause: "The `cloudflare-r2` driver found no value for its binding in the Worker's `env`.",
    fix: "Declare the binding in `r2_buckets` of the wrangler config, and set `blob.binding` to its name.",
  },
  HAMUR_E5210: {
    title: "handleMultipartUpload needs direct: true on this preset",
    message: "{subject} needs {requirement}",
    cause: "The preset limits a request body, so a part of 5 MiB or more cannot pass through the server.",
    fix: "Set `direct: true` and use the `s3` driver, so the browser sends the parts to the bucket.",
  },
  HAMUR_E5211: {
    title: "handleMultipartUpload with direct: true needs the s3 driver",
    message: "{subject} needs {requirement}",
    cause: "Direct uploads are presigned requests to the bucket, and only the `s3` driver signs them.",
    fix: 'Set `blob.driver` to `"s3"`, or remove `direct: true`.',
  },
  HAMUR_E5212: {
    title: "The preset has no blob driver and blob.driver is not set",
    message: "@hamur/blob has no driver for this preset; set blob.driver",
    cause: "`@hamur/blob` picks a driver for the preset, and this preset has no default.",
    fix: "Set `blob.driver`.",
  },
  HAMUR_E5213: {
    title: "The cloudflare-r2 blob driver is used in the prerender",
    message:
      '@hamur/blob: the "cloudflare-r2" driver cannot run in the prerender (it runs on: cloudflare); set blob.dev',
    cause: "The prerender runs outside Cloudflare, where the `cloudflare-r2` driver cannot run.",
    fix: "Set `blob.dev` to a driver that runs in the prerender.",
  },
  HAMUR_E5214: {
    title: "A blob function got an invalid argument (Invalid blob list cursor …)",
    message: "Invalid blob list cursor {cursor}",
    cause:
      "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5215: {
    title: "A blob function got an invalid argument (wrong value without the value)",
    message: "{subject} must be {expected}",
    cause:
      "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5216: {
    title: 'A blob function got an invalid argument (Invalid customMetadata key …: use a-z, 0-9 and "-")',
    message: 'Invalid customMetadata key {key}: use a-z, 0-9 and "-"',
    cause:
      "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5217: {
    title:
      "A blob function got an invalid argument (Invalid customMetadata value for …: use printable ASCII with no leading or trailing space)",
    message: "Invalid customMetadata value for {key}: use printable ASCII with no leading or trailing space",
    cause:
      "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5218: {
    title:
      "A blob function got an invalid argument (customMetadata is … bytes; keys and values together may hold at most … (S3's limit))",
    message: "customMetadata is {bytes} bytes; keys and values together may hold at most {METADATA_BYTES} (S3's limit)",
    cause:
      "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5219: {
    title:
      "A blob function got an invalid argument (Invalid blob content type …: use one type/subtype with optional ; parameters)",
    message: "Invalid blob content type {type}: use one type/subtype with optional ; parameters",
    cause:
      "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5220: {
    title:
      "A blob function got an invalid argument (blob put takes a string, ArrayBuffer, Uint8Array, Blob or ReadableStream body)",
    message: "blob put takes a string, ArrayBuffer, Uint8Array, Blob or ReadableStream body",
    cause:
      "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5221: {
    title: "A blob function got an invalid argument (presign contentType is signed on a PUT only: a GET sends no body)",
    message: "presign contentType is signed on a PUT only: a GET sends no body",
    cause:
      "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5222: {
    title: "A blob function got an invalid argument (Invalid presign content type …: pass …, the form that is signed)",
    message: "Invalid presign content type {contentType}: pass {checkContentTypeContentType}, the form that is signed",
    cause:
      "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5223: {
    title: "A blob function got an invalid argument (missing requirement)",
    message: "{subject} needs {requirement}",
    cause:
      "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5224: {
    title: "A blob option has an invalid value (unknown key)",
    message: "{subject} has no {name} (it takes: {allowed})",
    cause: "A `blob` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5225: {
    title: "A blob option has an invalid value (wrong value without the value)",
    message: "{subject} must be {expected}",
    cause: "A `blob` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5226: {
    title: "A blob option has an invalid value (blob.dev cannot hold a dev of its own)",
    message: "blob.dev cannot hold a dev of its own",
    cause: "A `blob` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
} as const satisfies Record<string, DiagnosticRow>

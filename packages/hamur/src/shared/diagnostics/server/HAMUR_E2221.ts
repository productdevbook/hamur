export const HAMUR_E2221 = {
  code: "HAMUR_E2221",
  message:
    'The vercel-blob storage driver has no "access" option: it stores private blobs only, since a public blob is served from a CDN cache that cannot be bypassed and a read could miss the last write. Use @hamur/blob for public files',
} as const

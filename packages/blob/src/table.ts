export interface DriverRow {
  /** The presets the driver runs on (`static` runs the server only at build, on Bun). */
  presets: readonly string[]
  /** The keys the driver takes besides `driver` and `dev`. */
  keys: readonly string[]
  /** The keys that take a string or `env("NAME")`. */
  secret: readonly string[]
}

/** Every driver, in the order its name is listed in a message; adding one starts here and in `BlobDriverConfig`. */
const TABLE = {
  fs: { presets: ["bun", "node", "static"], keys: ["base"], secret: [] },
  s3: {
    presets: ["bun", "node", "static", "cloudflare", "vercel", "netlify"],
    keys: [
      "bucket",
      "region",
      "endpoint",
      "accessKeyId",
      "secretAccessKey",
      "sessionToken",
      "virtualHostedStyle",
      "base",
    ],
    secret: ["bucket", "region", "endpoint", "accessKeyId", "secretAccessKey", "sessionToken"],
  },
  "cloudflare-r2": { presets: ["cloudflare"], keys: ["binding", "base"], secret: [] },
} as const satisfies Record<string, DriverRow>

export type BlobDriverName = keyof typeof TABLE

export const DRIVERS: Record<BlobDriverName, DriverRow> = TABLE

export const S3_SECRETS = TABLE.s3.secret

export const DRIVER_NAMES = Object.keys(TABLE) as BlobDriverName[]

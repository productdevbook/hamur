/** Icons made from one source image. */
export interface PwaIcons {
  /** A PNG, JPEG or WebP file from `rootDir`, square and at least as large as the largest size. */
  source: string
  /** A second source drawn with the safe zone of a maskable icon; the plain source is never padded. */
  maskable?: string
  /** Default `[192, 512]`. */
  sizes?: number[]
  /** Default `true`: a 180 px `apple-touch-icon`, unless `app/apple-icon.*` exists. */
  apple?: boolean
}

/** The `pwa` config key. */
export interface PwaOptions {
  registerType?: "prompt" | "autoUpdate"
  icons?: PwaIcons | false
}

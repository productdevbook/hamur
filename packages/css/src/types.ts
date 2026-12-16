/** Prepended to each file of the language; a function gets the file's text and absolute path. */
export type StyleData = string | ((source: string, file: string) => string | Promise<string>)

/** What `css()` takes. */
export interface CssCompilers {
  sass?: { additionalData?: StyleData; loadPaths?: string[] }
  less?: { additionalData?: StyleData; loadPaths?: string[] }
  stylus?: { additionalData?: StyleData; loadPaths?: string[] }
  postcss?: boolean | { config?: string; plugins?: unknown[] }
}

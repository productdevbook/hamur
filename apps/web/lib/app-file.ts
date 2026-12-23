const NAMED_LIKE_APP =
  /^(?:examples\/[^/]+|[^/]+)\/((?:app|server|public|content|layers|test)\/.+|(?:hamur|content)\.config\.ts)$/

/** The samples whose folder says nothing about their place in the reader's app. */
const PAGE_SAMPLES: Record<string, string> = {
  "routing/dash.error.tsx": "app/pages/dash.error.tsx",
  "routing/old.tsx": "app/pages/old.tsx",
  "routing/blog/index.tsx": "app/pages/blog/index.tsx",
}

/** The file of the reader's app that a sample stands for, from its folder or its code. */
export const appFile = (sample: string, code: string): string | undefined =>
  NAMED_LIKE_APP.exec(sample)?.[1] ??
  PAGE_SAMPLES[sample] ??
  (sample.endsWith(".ts") && /export default defineConfig\(/.test(code) ? "hamur.config.ts" : undefined)

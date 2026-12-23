const NAMED_LIKE_APP =
  /^(?:examples\/[^/]+|[^/]+)\/((?:app|server|public|content|layers|test)\/.+|(?:hamur|content)\.config\.ts)$/

/** Paths that would otherwise be inferred from a different file mentioned in the surrounding text. */
const APP_FILES: Record<string, string> = {
  "data/tasks-define.ts": "server/tasks/reports/clean.ts",
  "data/events-define.ts": "server/events.ts",
  "data/blob-upload.ts": "server/blob-upload.ts",
  "recipes/file-uploads-client.ts": "app/send-image.ts",
  "recipes/database-handlers.ts": "server/database-handlers.ts",
  "cms/comments.ts": "server/comments.ts",
  "server/mcp-posts.ts": "server/mcp-posts.ts",
  "server/mcp-schema.ts": "server/mcp-schema.ts",
  "server/mcp.ts": "server/mcp.ts",
  "modules/orders.ts": "modules/orders.ts",
  "modules/runtime/orders-events.ts": "modules/runtime/orders-events.ts",
  "modules/sitemap.ts": "modules/sitemap.ts",
  "modules/runtime/server.ts": "modules/runtime/server.ts",
  "modules/runtime/sitemap.ts": "modules/runtime/sitemap.ts",
  "routing/dash.error.tsx": "app/pages/dash.error.tsx",
  "routing/old.tsx": "app/pages/old.tsx",
  "routing/blog/index.tsx": "app/pages/blog/index.tsx",
}

/** The file of the reader's app that a sample stands for, from its folder or its code. */
export const appFile = (sample: string, code: string): string | undefined =>
  NAMED_LIKE_APP.exec(sample)?.[1] ??
  APP_FILES[sample] ??
  (sample.endsWith(".ts") && /export default defineConfig\(/.test(code) ? "hamur.config.ts" : undefined)

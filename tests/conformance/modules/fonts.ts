import type { ConformanceCheck, ConformanceLibrary } from "../module-runner.ts"

export const module = "@hamur/fonts"

export const files = (_library: ConformanceLibrary): Record<string, string | Uint8Array> => ({
  "app/styles/fonts.css": ":root { font-family: Inter, sans-serif; }\n",
  "app/plugins/fonts.ts": `import "../styles/fonts.css"\nexport default () => {}\n`,
  "public/Inter.woff2": new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
})

export const checks: ConformanceCheck[] = [
  {
    name: "the page's stylesheet holds one @font-face for Inter, with font-display swap",
    path: "/",
    stylesheets: true,
    contains: [
      /@font-face\s*\{\s*font-family:\s*"?Inter"?\s*;\s*src:\s*url\([^)]+\)\s*format\(\s*"?woff2"?\s*\)\s*;\s*font-display:\s*swap\s*;?\s*\}/,
    ],
    excludes: [/@font-face[\s\S]*@font-face/],
  },
]

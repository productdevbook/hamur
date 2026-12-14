export const PACKAGE_BLOCKS: Readonly<Record<string, number>> = {
  "adapter-react": 4001,
  "adapter-vue": 4101,
  "adapter-svelte": 4201,
  "adapter-solid": 4301,
  "adapter-preact": 4401,
  "adapter-html": 4501,
  "adapter-angular": 4601,
  "adapter-qwik": 4701,
  alpine: 5001,
  auth: 5101,
  blob: 5201,
  content: 5301,
  css: 5401,
  db: 5501,
  devtools: 5601,
  fonts: 5701,
  i18n: 5801,
  icon: 5901,
  image: 6001,
  "og-image": 6101,
  pwa: 6201,
  scripts: 6301,
  seo: 6401,
  "test-utils": 6501,
  "vite-compat": 6601,
  mail: 6701,
  notifications: 6801,
  fumadocs: 6901,
  tailwind: 7001,
}

export const PENDING_PACKAGES: readonly string[] = [
  "adapter-react",
  "adapter-vue",
  "adapter-svelte",
  "adapter-solid",
  "adapter-preact",
  "adapter-html",
  "adapter-angular",
  "adapter-qwik",
]

export function packageOf(code: string): string | undefined {
  const number = Number(code.slice("HAMUR_E".length))
  for (const [dir, from] of Object.entries(PACKAGE_BLOCKS)) if (number >= from && number <= from + 99) return dir
  return undefined
}

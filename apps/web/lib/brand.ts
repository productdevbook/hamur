import { GROUNDS, LOGO, brandSvg } from "@hamur/ui-site/brand"
import type { Ground } from "@hamur/ui-site/brand"

export const SOCIAL = {
  github: { url: "https://github.com/productdevbook", label: "github.com/productdevbook" },
  x: { url: "https://x.com/hamurdev", label: "@hamurdev" },
  discord: { url: "https://discord.hamur.dev", label: "discord.hamur.dev" },
  bluesky: { url: "https://bsky.app/profile/productdevbook.com", label: "@productdevbook.com" },
}

export const SPONSOR = {
  url: "https://github.com/sponsors/productdevbook",
  thanks: "They fund the work on GitHub. Thank you.",
}

/** The mark and the word, in the color of the text around them; the key is white on a yellow `ground`. */
export const logo = (height: number, ground: Ground = "light"): string =>
  `<span class="ds-logo-art" aria-hidden="true">${brandSvg("logo", { ink: "currentColor", key: GROUNDS[ground].key }, height / LOGO.height).trim()}</span>`

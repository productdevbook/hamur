import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6416 } from "hamur/diagnostics/seo/HAMUR_E6416"
import { HAMUR_E6417 } from "hamur/diagnostics/seo/HAMUR_E6417"

export interface ShareLinks {
  x: string
  facebook: string
  linkedin: string
  bluesky: string
  email: string
  whatsapp: string
  reddit: string
  telegram: string
  mastodon?: string
}

export interface ShareLinksInput {
  url: string
  title: string
  text?: string
  mastodon?: string
}

const hostName = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*(:\d{1,5})?$/i

export function shareLinks(input: ShareLinksInput): ShareLinks {
  let scheme: string
  try {
    scheme = new URL(input.url).protocol
  } catch {
    scheme = ""
  }
  if (scheme !== "http:" && scheme !== "https:")
    throw new DiagnosticError(HAMUR_E6416, { shown: JSON.stringify(input.url) })
  if (input.mastodon !== undefined && !hostName.test(input.mastodon)) {
    throw new DiagnosticError(HAMUR_E6417, { shown: JSON.stringify(input.mastodon) })
  }

  const e = encodeURIComponent
  const url = e(input.url)
  const title = e(input.title)
  const text = input.text ?? input.title
  const textOnly = e(text)
  const textAndUrl = e(`${text} ${input.url}`)

  const links: ShareLinks = {
    x: `https://x.com/intent/tweet?url=${url}&text=${textOnly}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    bluesky: `https://bsky.app/intent/compose?text=${textAndUrl}`,
    email: `mailto:?subject=${title}&body=${e(`${text}\n\n${input.url}`)}`,
    whatsapp: `https://wa.me/?text=${textAndUrl}`,
    reddit: `https://www.reddit.com/submit?url=${url}&title=${title}`,
    telegram: `https://t.me/share/url?url=${url}&text=${textOnly}`,
  }
  if (input.mastodon !== undefined) links.mastodon = `https://${input.mastodon}/share?text=${textAndUrl}`
  return links
}

import { Outlet, useHead, useRoute } from "@hamur/adapter-react"
import type { HeadInput } from "hamur/app"
import { PageWait } from "../../ui/app/components/PageWait.tsx"
import { PageToasts } from "../../ui/app/components/Toasts.tsx"
import { ENGLISH } from "../../ui/app/lib/wait-words.ts"
import { SITE_URL } from "../data/frameworks.ts"
import { infoOf } from "./lib/pages.ts"
import "../../ui/app/tokens.css"
import "../../ui/app/shell.css"
import "../../ui/app/ui.css"
import "./picker.css"
import "./migrate.css"

const NAME = "Hamur Migrate"

function headOf(path: string): HeadInput {
  const info = infoOf(path)
  if (!info) return { meta: [{ name: "robots", content: "noindex" }] }
  const url = `${SITE_URL}${path}`
  return {
    title: info.title,
    link: [{ rel: "canonical", href: url }],
    meta: [
      { name: "description", content: info.description },
      { property: "og:site_name", content: NAME },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "en_US" },
      { property: "og:url", content: url },
      { property: "og:title", content: info.title },
      { property: "og:description", content: info.description },
      { property: "og:image", content: info.image },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: info.title },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@hamurdev" },
      { name: "twitter:title", content: info.title },
      { name: "twitter:description", content: info.description },
      { name: "twitter:image", content: info.image },
    ],
    jsonLd: [
      info.name
        ? {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: NAME, item: `${SITE_URL}/` },
              { "@type": "ListItem", position: 2, name: info.name, item: url },
            ],
          }
        : { "@type": "WebSite", name: NAME, url: `${SITE_URL}/`, description: info.description },
    ],
  }
}

export default function App() {
  useHead(headOf(useRoute().path.replace(/\/+$/, "") || "/"))
  return (
    <PageToasts>
      <Outlet />
      <PageWait words={ENGLISH} />
    </PageToasts>
  )
}

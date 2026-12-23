import { join } from "node:path"
import { defineModule, emitPublicAsset } from "hamur/kit"
import { PAGES, fromOf, pagePath } from "../data/frameworks.ts"
import { drawCard } from "./card.ts"

const ICONS = join(import.meta.dirname, "../../ui/public")

/** The icons of hamur.dev and a share card for each page, as public files of the build. */
export default defineModule({
  meta: { name: "site-images" },
  hooks: {
    async "prerender:done"() {
      for (const name of ["favicon.svg", "favicon-32.png", "apple-touch-icon.png"])
        emitPublicAsset(`/${name}`, await Bun.file(join(ICONS, name)).bytes())
      emitPublicAsset("/og/home.png", await drawCard("Move an app to Hamur", ""))
      emitPublicAsset("/og/ui.png", await drawCard("Move components to Hamur UI", "/ui"))
      for (const framework of PAGES)
        emitPublicAsset(`/og/${framework.id}.png`, await drawCard(`${fromOf(framework)} to Hamur`, pagePath(framework)))
    },
  },
})

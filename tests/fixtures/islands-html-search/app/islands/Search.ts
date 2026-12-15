import { defineIsland } from "@hamur/adapter-html"
import { useSearchCollection } from "@hamur/content/html"

export default defineIsland({
  render: () =>
    `<section><button type="button" id="search">Search</button><p id="status"></p><p id="hits"></p></section>`,
  hydrate(el) {
    const { search, onStatus } = useSearchCollection("docs")
    const stop = onStatus((status) => void (el.querySelector("#status")!.textContent = status))
    const button = el.querySelector("button")!
    const show = async () => {
      const hits = await search("intro")
      el.querySelector("#hits")!.textContent = hits.map((hit) => hit.title).join(", ")
    }
    button.addEventListener("click", show)
    return () => {
      stop()
      button.removeEventListener("click", show)
    }
  },
})

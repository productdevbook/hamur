import { SEO_META_KEYS, createHead, seoMetaToHead } from "hamur/adapter"

const head = createHead()
const entry = head.push({
  title: "Home",
  titleTemplate: "%s · Shop",
  meta: [{ name: "description", content: "Welcome" }],
})
head.push(seoMetaToHead({ ogTitle: "Shop", twitterCard: "summary" }))

entry.patch({ title: "Welcome" })
export const html = head.render()
console.log(html.head.join("\n"), Object.keys(SEO_META_KEYS).length)
entry.dispose()

import { defineCatalog } from "@hamur/i18n/server"

export default defineCatalog({
  ttl: 300,
  async load(code) {
    const response = await fetch("https://cms.example.com/messages/" + code)
    if (!response.ok) throw new Error("the CMS answered " + response.status)
    return (await response.json()) as Record<string, string>
  },
})

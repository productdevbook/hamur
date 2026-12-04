import seo from "@hamur/seo"

export default {
  framework: "html",
  modules: [seo],
  site: {
    url: "https://example.com",
    name: "Example",
    description: "An example site.",
    tenants: [
      { hosts: ["a.com", "www.a.com"], url: "https://a.com", name: "A" },
      { hosts: ["b.com"], url: "https://b.com", name: "B" },
      { hosts: ["c.com"], url: "https://c.com", indexable: false },
    ],
  },
  seo: { llms: true },
}

import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  site: {
    url: "https://example.com",
    name: "Example",
    tenants: [
      { hosts: ["acme.test", "www.acme.test"], url: "https://acme.test", name: "Acme" },
      { hosts: ["globex.test"], url: "https://globex.test", name: "Globex", indexable: false },
    ],
  },
}))

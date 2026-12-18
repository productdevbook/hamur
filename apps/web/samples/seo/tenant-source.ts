import { defineTenantSource } from "hamur/server"

const domains = new Map([["shop.example.org", { id: "shop", name: "Shop" }]])

export default defineTenantSource({
  async lookup(host) {
    const found = domains.get(host)
    return found && { id: found.id, hosts: [host], url: `https://${host}`, name: found.name }
  },
  maxAge: 60,
})

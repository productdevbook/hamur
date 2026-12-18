import { defineTenantSource } from "hamur/server"

const domains = new Map([["shop.example.org", { id: "shop", name: "Shop" }]])

export default defineTenantSource({
  async lookup(host) {
    const found = domains.get(host)
    return found && { id: found.id, hosts: [host], url: `https://${host}`, name: found.name }
  },
  async byId(id) {
    for (const [host, found] of domains)
      if (found.id === id) return { id, hosts: [host], url: `https://${host}`, name: found.name }
    return undefined
  },
  maxAge: 60,
})

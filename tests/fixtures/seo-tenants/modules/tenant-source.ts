import { defineTenantSource } from "hamur/server"

const TENANTS = [
  { id: "d", hosts: ["d.com", "www.d.com"], url: "https://d.com", name: "D" },
  { id: "e", hosts: ["e.com"], url: "https://e.com", name: "E" },
]

export default defineTenantSource({
  async lookup(host) {
    return TENANTS.find((tenant) => tenant.hosts.includes(host))
  },
})

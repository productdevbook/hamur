import { defineTenantSource } from "hamur/server"

const ANSWERS: Record<string, { id: string; hosts: string[]; url: string; name: string }> = {
  "d.com": { id: "d", hosts: ["d.com", "www.d.com"], url: "https://d.com", name: "D" },
}

export default defineTenantSource({
  async lookup(host) {
    return ANSWERS[host]
  },
})

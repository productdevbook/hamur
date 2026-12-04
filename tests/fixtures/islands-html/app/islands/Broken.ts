import { defineIsland } from "@hamur/adapter-html"

export default defineIsland<{ label: string }>({
  render: ({ label }) => {
    throw new Error(`island ${label}`)
  },
  hydrate: () => {},
})

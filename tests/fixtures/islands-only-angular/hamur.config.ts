import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "angular", islands: true, experimental: { islandLibraries: ["vue"] } }))

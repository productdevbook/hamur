import { addWatchDir, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "brand" },
  hooks: {
    "dev:change": (change) => {
      if (change.file.endsWith("tokens.json")) change.rebuildServer = true
    },
  },
  setup() {
    addWatchDir("../../brand", { files: ["**/tokens.json"] })
  },
})

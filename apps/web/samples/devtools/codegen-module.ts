import { defineModule, startDevProcess } from "hamur/kit"

export default defineModule({
  meta: { name: "codegen" },
  setup() {
    startDevProcess({
      name: "codegen",
      command: "bun",
      args: ["run", "codegen", "--watch"],
      cwd: "tools",
      env: { FORCE_COLOR: "1" },
    })
  },
})

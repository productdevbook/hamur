import { ADAPTER_CONTRACT, defineAdapter } from "hamur/adapter"
import type { Adapter } from "hamur/adapter"

const adapter: Adapter = {
  name: "demo",
  contract: ADAPTER_CONTRACT,
  extensions: [".demo"],
  clientEntry: "@hamur/adapter-demo/runtime/client",
  serverEntry: "@hamur/adapter-demo/runtime/server",
  peers: ["demo-lib"],
  errorPage: "@hamur/adapter-demo/error-page",
}

export default defineAdapter(adapter)

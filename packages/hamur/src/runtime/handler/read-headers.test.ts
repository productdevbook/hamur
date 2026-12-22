import { AsyncLocalStorage } from "node:async_hooks"
import type { RequestStore } from "../../server/context.ts"
import { readHeaderTests } from "../../../../../tests/utils/read-headers.ts"

readHeaderTests({ server: { logLevel: "silent" }, asyncContext: () => new AsyncLocalStorage<RequestStore>() }, true)

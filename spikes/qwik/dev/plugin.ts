import { newRecord, qwikPlugin } from "../lib/optimizer.ts"

export const record = newRecord()

export default qwikPlugin({ target: "client", dev: true, record })

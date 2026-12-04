import { createState } from "hamur/adapter"
import type { State } from "hamur/app"

export const state: State = createState({ count: 1 })

const stop = state.subscribe("count", (value) => console.log("count", value))
state.set("count", 2)
console.log(state.use("theme", "dark"), state.has("theme"), state.get<number>("count"))
console.log(state.dump())
stop()

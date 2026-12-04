import { defineHandler } from "hamur/server"

const runs = { layout: 0, page: 0, child: 0 }

export const loadK59Layout = defineHandler({
  method: "GET",
  handler() {
    return { user: "ada", runs: ++runs.layout, at: Date.now() }
  },
})

export const loadK59 = defineHandler({
  method: "GET",
  handler() {
    return { runs: ++runs.page }
  },
})

export const loadK59Child = defineHandler({
  method: "GET",
  handler() {
    return { runs: ++runs.child }
  },
})

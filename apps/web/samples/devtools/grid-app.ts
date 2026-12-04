import { defineDevtoolsApp } from "hamur/app"

export default defineDevtoolsApp({
  init(canvas, ctx) {
    const grid = document.createElement("div")
    grid.style.cssText =
      "position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(255,0,0,.25) 0 1px,transparent 1px 8px)"
    canvas.append(grid)
    ctx.setBadge("on")
    return () => ctx.setBadge(undefined)
  },
})

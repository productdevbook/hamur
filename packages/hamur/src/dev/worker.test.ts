import { expect, test } from "bun:test"
import { devSchedules, stylesheetHrefs } from "./worker.ts"

test("stylesheetHrefs keeps rel=stylesheet links only, decodes entities, drops duplicates and keeps the order", () => {
  const tags = [
    '<link rel="modulepreload" href="/_bun/client/a.js">',
    '<link rel="stylesheet" crossorigin href="/_bun/asset/one.css">',
    '<script type="module" src="/_bun/client/b.js"></script>',
    '<link href="/_bun/asset/two.css?a=1&amp;b=&quot;2&quot;" rel="stylesheet">',
    '<link rel="stylesheet" href="/_bun/asset/one.css">',
    '<link rel="preload" as="style" href="/_bun/asset/three.css">',
  ].join("")
  expect(stylesheetHrefs(tags)).toEqual(["/_bun/asset/one.css", '/_bun/asset/two.css?a=1&b="2"'])
  expect(stylesheetHrefs("")).toEqual([])
})

test("a dev generation starts its schedules only once ready and told it serves, never after a failed ready() or a retire, and retire stops them", () => {
  const schedules = [{ cron: "@daily", schedule: "0 0 * * *", tasks: ["report"] }]
  const events: string[] = []
  const start = () => (events.push("start"), () => void events.push("stop"))

  const served = devSchedules(schedules, start)
  served.serve()
  expect(events).toEqual([])
  served.ready()
  expect(events).toEqual(["start"])
  served.serve()
  served.retire()
  served.retire()
  expect(events).toEqual(["start", "stop"])

  events.length = 0
  const failed = devSchedules(schedules, start)
  failed.serve()
  expect(events).toEqual([])

  const retiredFirst = devSchedules(schedules, start)
  retiredFirst.ready()
  retiredFirst.retire()
  retiredFirst.serve()
  expect(events).toEqual([])

  const none = devSchedules([], start)
  none.ready()
  none.serve()
  expect(events).toEqual([])
})

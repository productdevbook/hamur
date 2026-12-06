import { defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "feeds" },
  setup(_options, hamur) {
    hamur.hooks.hook("build:done", () =>
      hamur.trace.step("feeds:write", async () => {
        await Bun.write(`${hamur.options.outputDir}/public/feed.xml`, "<rss/>")
      }),
    )
  },
})

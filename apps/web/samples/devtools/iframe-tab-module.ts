import { addDevServerHandler, addDevtoolsTab, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "mailbox" },
  setup() {
    addDevServerHandler({
      route: "/_mailbox/",
      handler: () => new Response("<h1>Mailbox</h1>", { headers: { "content-type": "text/html; charset=utf-8" } }),
    })
    addDevtoolsTab({ name: "mailbox", title: "Mailbox", icon: "M", view: { type: "iframe", src: "/_mailbox/" } })
  },
})

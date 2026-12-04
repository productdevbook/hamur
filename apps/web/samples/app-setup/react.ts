import { definePlugin } from "hamur/app"

export default definePlugin({
  hooks: {
    "app:adapter": (instance, app) => {
      if (instance === null) app.hooks.hook("app:mounted", () => console.log("mounted"))
    },
  },
})

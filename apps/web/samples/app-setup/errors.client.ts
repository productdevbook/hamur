import { definePlugin } from "hamur/app"

const report = (body: object) => navigator.sendBeacon("/api/client-errors", JSON.stringify(body))

export default definePlugin({
  hooks: {
    "app:error": (error, { source }) => {
      report({ source, status: error.status, message: error.message })
    },
    "app:error:cleared": ({ redirect }) => {
      report({ cleared: true, redirect })
    },
  },
})

import { definePlugin, reportWebVitals } from "hamur/app"

export default definePlugin((app) => {
  reportWebVitals(app, ({ name, value, rating, id }) => {
    navigator.sendBeacon("/api/vitals", JSON.stringify({ name, value, rating, id }))
  })
})

import { defineHandler, getRequestGeo, getUserAgent } from "hamur/server"

export const visitor = defineHandler({
  route: "/api/visitor",
  handler(_, { event }) {
    const { isBot, browser, os, device } = getUserAgent(event)
    const { country, city } = getRequestGeo(event)
    return { isBot, browser: browser.name, os: os.name, mobile: device.type === "mobile", country, city }
  },
})

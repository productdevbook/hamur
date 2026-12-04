import { createError, defineHandler } from "hamur/server"

const forecasts = new Map([
  ["rome", { city: "Rome", celsius: 24 }],
  ["oslo", { city: "Oslo", celsius: 9 }],
])

export const getForecast = defineHandler({
  method: "GET",
  handler({ city }: { city: string }) {
    const forecast = forecasts.get(city)
    if (!forecast) throw createError({ status: 404, message: "No forecast for this city" })
    return forecast
  },
})

import { defineHandler } from "hamur/server"

export const serverTime = defineHandler({
  method: "GET",
  cache: { maxAge: 60 },
  handler: () => new Date(),
})

export const getWeather = defineHandler({
  batch: true,
  handler: (cities: string[]) => cities.map((city) => ({ city, celsius: 10 + city.length })),
})

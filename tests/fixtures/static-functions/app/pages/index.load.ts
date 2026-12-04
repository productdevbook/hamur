import { forecast, pinned, plainRead, postRead } from "#server"

export const load = async () => {
  await Promise.all([postRead(1), postRead(2)])
  return { weather: await forecast("paris"), double: await pinned(21), plain: await plainRead("a") }
}

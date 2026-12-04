import { useStorage } from "hamur/server"

const hour = 60 * 60

export const saveCart = (user: string, items: string[]) =>
  useStorage("data").setItem(`cart:${user}`, items, { ttl: hour })

export const readCart = (user: string) => useStorage("data").getItem<string[]>(`cart:${user}`)

export const deleteCart = (user: string) => useStorage("data").removeItem(`cart:${user}`)

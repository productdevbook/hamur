import type { PolarProduct } from "@hamur/polar"
import { assignSeat, changeQuantity, getSeats, hasAccess, revokeSeat, startCheckout } from "@hamur/polar/server"
import type { HamurEvent } from "hamur/server"

export const teamPlan: PolarProduct = { interval: "month", per: "seat", benefits: ["pro"] }

interface Membership {
  team: { id: string; billingEmail: string }
  user: { id: string; email: string; emailVerified: boolean }
  role: "admin" | "member"
}

// In the polar.customer file, call this with the membership read from your database.
export function customer({ team, user, role }: Membership) {
  return { id: `team:${team.id}` as const, email: team.billingEmail, member: user, pays: role === "admin" }
}

export function canExport({ team, user }: Membership) {
  return hasAccess({ customer: `team:${team.id}`, member: user.id }, "pro")
}

// For an admin who is buying for somebody else.
export function buyForOthers(event: HamurEvent) {
  return startCheckout(event, "pro-monthly", { seat: false, quantity: 5 })
}

export function resize(event: HamurEvent, quantity: number) {
  return changeQuantity(event, "pro-monthly", quantity)
}

export function roster(event: HamurEvent) {
  return getSeats(event)
}

// In a POST handler, look up the verified address in your own team directory.
export function addPerson(event: HamurEvent, email: string, userId?: string) {
  return assignSeat(event, "pro-monthly", { id: userId, email }, userId ? {} : { invite: true })
}

// Submit the seat's id from the roster.
export function removePerson(event: HamurEvent, seatId: string) {
  return revokeSeat(event, seatId)
}

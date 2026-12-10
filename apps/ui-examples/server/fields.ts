import { HttpError } from './http.ts'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_EMAIL = 254
export const NAME = /^[a-z0-9][a-z0-9-]{1,23}$/

export function readEmail(value: unknown): string {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!email || email.length > MAX_EMAIL || !EMAIL.test(email))
    throw new HttpError(400, 'Enter an email address like name@example.com.')
  return email
}

export function readName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!NAME.test(name)) throw new HttpError(400, 'Use 2 to 24 lowercase letters, numbers or dashes.')
  return name
}

/** A route parameter, decoded; `''` when it is missing. */
export const param = (value: string | string[] | undefined): string => (typeof value === 'string' ? value : '')

/** The notification that tells of the reviews of an entry. */
export const REVIEW_NOTIFICATION = "cms:review"

/** The input of `cms:review`. */
export interface ReviewNotice {
  /** A member asks for a review, or the one who asked is told what came of it. */
  kind: "requested" | "approved" | "changes"
  /** The id of the site's tenant, and its name. */
  site: string
  siteName: string
  collection: string
  id: string
  /** The version the write made. */
  version: number
  title: string
  /** The member who asked, approved or sent back. */
  by: { id: string; name?: string }
  /** What the editor wrote with `changes`. */
  note?: string
  /** When an approved entry that is scheduled is published, in the time zone of the site: `2026-03-29 14:30 Europe/Istanbul`. */
  publishAt?: string
  /** The entry in the admin; left out where only the Host of the request tells the address of the site. */
  url?: string
  /** The sender of the site's mail, when it has one of its own. */
  from?: string
}

/** A member who is told. */
export interface ReviewRecipient {
  type: "User"
  id: string
  email?: string
}

/** `notify` of `@hamur/notifications` as `cms:review` is sent. */
export type NotifyReview = (
  to: ReviewRecipient[],
  name: string,
  notice: ReviewNotice,
  options: { id: string },
) => Promise<void>

/** Tells the members of a review; `id` names it, so a repeat is not told twice. */
export type TellReview = (to: ReviewRecipient[], notice: ReviewNotice, options: { id: string }) => Promise<void>

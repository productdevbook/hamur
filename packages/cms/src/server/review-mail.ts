import { escapeXml } from "hamur/server/internal"
import type { ReviewNotice } from "./review-notice.ts"

/** A title as one line of a subject. */
const line = (text: string) =>
  text
    .replace(/[\p{Cc}\u2028\u2029]+/gu, " ")
    .trim()
    .slice(0, 150)

/** The subject and the HTML of the mail of a notice. */
export function reviewMail(notice: ReviewNotice): { subject: string; html: string } {
  const { kind, siteName, by, note, publishAt, url } = notice
  const title = line(notice.title) || line(notice.id)
  const who = by.name ?? by.id
  const [subject, said] = {
    requested: [`Review asked: ${title}`, `${who} asks for a review of "${title}" on ${siteName}.`],
    approved: [
      `Approved: ${title}`,
      `${who} approved "${title}" on ${siteName}. ${publishAt === undefined ? "It is published." : `It is published on ${publishAt}.`}`,
    ],
    changes: [`Changes asked: ${title}`, `${who} sent "${title}" on ${siteName} back to you:`],
  }[kind] as [string, string]
  return {
    subject,
    html: [
      `<p>${escapeXml(said)}</p>`,
      ...(note === undefined ? [] : [`<blockquote style="white-space: pre-wrap">${escapeXml(note)}</blockquote>`]),
      ...(url === undefined ? [] : [`<p><a href="${escapeXml(url)}">Open it in the admin</a></p>`]),
    ].join(""),
  }
}

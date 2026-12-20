/** What an action of the audit log did, in the words of the admin. */
export const ACTIONS: Readonly<Record<string, string>> = {
  create: "Created",
  update: "Saved",
  publish: "Published",
  schedule: "Scheduled",
  reschedule: "Dates moved",
  review: "Review asked",
  changes: "Sent back",
  unpublish: "Unpublished",
  archive: "Archived",
  trash: "Moved to the trash",
  restore: "Taken out of the trash",
  delete: "Deleted for good",
  hide: "File entry hidden",
  menu: "Menu",
  redirect: "Redirect",
  "media:upload": "File uploaded",
  "media:refuse": "Upload refused",
  "media:replace": "File replaced",
  "media:update": "File changed",
  "media:trash": "File moved to the trash",
  "media:restore": "File taken out of the trash",
  "media:delete": "File deleted for good",
  "submission:delete": "Messages of a form deleted",
  "comment:delete": "Comments deleted",
  settings: "Settings saved",
  domain: "Domain",
  invite: "Invited",
  uninvite: "Invite cancelled",
  join: "Joined",
  role: "Role changed",
  remove: "Member removed",
  signup: "Site made",
  setup: "Site set up",
  platform: "Site changed by the platform",
}

/** An action in words; `revision` is the version a save restored, `edit` whether a delete dropped the edit of a file entry. */
export function actionText(action: string, { revision, edit }: { revision?: unknown; edit?: unknown } = {}): string {
  if (typeof revision === "number") return `Restored version ${revision}`
  if (edit === true) return "Edit dropped"
  return Object.hasOwn(ACTIONS, action) ? ACTIONS[action]! : action
}

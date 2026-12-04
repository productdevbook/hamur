import type { NotificationsConfig } from "./types.ts"

export { default } from "./module.ts"
export type { NotificationName, NotificationRow, NotificationsConfig, Recipient } from "./types.ts"

/** Filled in by typegen from `server/notifications/`: each notification's name and the input `notify` takes. */
export interface HamurNotifications {}

declare module "hamur" {
  interface HamurModuleOptions {
    notifications?: NotificationsConfig
  }
}

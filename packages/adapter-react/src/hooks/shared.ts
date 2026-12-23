import type { NavigationState } from "hamur/adapter"

export const noopSubscribe = () => () => {}

export const IDLE: NavigationState = { state: "idle", pending: false }

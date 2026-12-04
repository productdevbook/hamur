import { InjectionToken } from "@angular/core"

/** The page counts each time its deferred counter was hydrated: `afterNextRender` of the deferred component. */
export const HYDRATED_CALLS = new InjectionToken<() => void>("hydrated calls")

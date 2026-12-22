export { default as DefaultErrorPage } from "./error-page.ts"
export { Outlet } from "./outlet.ts"
export { Link, injectLink, injectLinkStatus } from "./link.ts"
export { Navigate } from "./navigate.ts"
export { injectError } from "./error.ts"
export {
  clearError,
  forbidden,
  navigateTo,
  notFound,
  param,
  permanentRedirect,
  read,
  searchParam,
  showError,
  unauthorized,
} from "hamur/app"
export type { DataOf, Read, ReadContext, ReadInput, ReadSource, Reads } from "hamur/app"
export {
  callOnce,
  clearState,
  injectAsyncData,
  injectData,
  injectFetch,
  injectLazyAsyncData,
  injectLazyFetch,
  injectNuxtData,
} from "./data.ts"
export type { AsyncDataResource, InjectAsyncDataOptions, InjectFetchOptions } from "./data.ts"
export { injectHead, injectHeadSafe, injectSeoMeta, injectServerHead, injectServerSeoMeta } from "./head.ts"
export { injectCookie, injectState, injectSyncedState } from "./state.ts"
export { DevOnly, injectDeferred, injectHydrated, injectId, onPrehydrate, transitionName } from "./client-parts.ts"
export { onPageActivated, onPageDeactivated } from "./activation.ts"
export { Time } from "./time.ts"
export {
  Announcer,
  LoadingIndicator,
  RouteAnnouncer,
  injectAnnouncer,
  injectLoadingIndicator,
  injectRouteAnnouncer,
} from "./indicators.ts"
export { Island } from "./island.ts"
export { ServerIsland } from "./server-island.ts"
export { Form, injectAction, injectForm, injectFormStatus, injectOptimistic } from "./form.ts"
export type { InjectActionResult, InjectFormInstance, InjectFormResult } from "./form.ts"
export {
  injectApp,
  injectAppUpdate,
  injectOnline,
  injectPoll,
  injectPreviewMode,
  injectReportWebVitals,
  injectRequestEvent,
  injectRequestFetch,
  injectRequestHeader,
  injectRequestHeaders,
  injectRequestURL,
  injectResponseHeader,
  injectRuntimeConfig,
  injectRuntimeHook,
  injectSiteConfig,
  onAppReady,
  setResponseStatus,
} from "./request.ts"
export {
  injectBlocker,
  injectLayout,
  injectLayoutSegment,
  injectLayoutSegments,
  injectMarkdownPage,
  injectMatches,
  injectNavigation,
  injectOutletContext,
  injectPreventNavigate,
  injectResolvedPath,
  injectRoute,
  injectRouteData,
  injectRouter,
  injectSearch,
  injectSnapshot,
  onAfterNavigate,
  onBeforeNavigate,
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  onNavigate,
} from "./routing.ts"
export type { AngularSetup } from "./context.ts"
export type {
  AnnouncerPoliteness,
  Blocker,
  BlockerArgs,
  LinkDefaults,
  LinkSlot,
  LoadingIndicatorOptions,
  LoadingIndicatorProps,
  MatchedRoute,
  NavigateOptions,
  Navigation,
  NavigationState,
  RouteDataName,
  RouteAnnouncerPoliteness,
  RouteDataOf,
  RouteValue,
  RouterApi,
  SnapshotOptions,
  UseBlockerOptions,
  UseLinkOptions,
} from "hamur/adapter"

/// <reference path="./webmcp.d.ts" />
export {
  addRouteMiddleware,
  clearError,
  disableScrollHandling,
  forbidden,
  navigateTo,
  notFound,
  param,
  permanentRedirect,
  read,
  refreshCookie,
  searchParam,
  setPageLayout,
  showError,
  unauthorized,
} from "hamur/app"
export { defineLazyHydrationComponent } from "./lazy-hydration.ts"
export { Island } from "./island.ts"
export type { IslandProps } from "./island.ts"
export { ServerIsland } from "./server-island.ts"
export type { ServerIslandProps } from "./server-island.ts"
export type { MatchedRoute } from "hamur/adapter"
export type { DataOf, NavigateToOptions, PickFrom, Read, ReadContext, ReadInput, ReadSource, Reads } from "hamur/app"
export { default as Link } from "./components/Link.vue"
export { default as Form } from "./components/Form.vue"
export { default as Outlet } from "./components/Outlet.vue"
export { default as ClientFallback } from "./components/ClientFallback.vue"
export { default as ClientOnly } from "./components/ClientOnly.vue"
export { default as DevOnly } from "./components/DevOnly.vue"
export { default as Await } from "./components/Await.vue"
export { default as Navigate } from "./components/Navigate.vue"
export { default as ErrorBoundary } from "./components/ErrorBoundary.vue"
export { default as DefaultErrorPage } from "./components/DefaultErrorPage.vue"
export type { Blocker, BlockerArgs, SnapshotOptions, UseBlockerOptions } from "hamur/adapter"
export type {
  AfterNavigateHook,
  AsyncDataHandler,
  BeforeNavigateHook,
  ErrorBoundaryFallbackProps,
  GetCachedData,
  GetCachedDataCause,
  NavigateHook,
  NavigateOptions,
  Navigation,
  NavigationState,
  NavigationType,
  RouteValue,
  RouterApi,
} from "hamur/adapter"
export type { LinkDefaults, LinkSlot, UseLinkOptions } from "hamur/adapter"
export type { LoadingIndicatorProps } from "hamur/adapter"
export { useDeferred } from "./hooks/await.ts"
export { useRoute, useResolvedPath } from "./hooks/route.ts"
export { useOutletContext, useLayoutSegments, useLayoutSegment, useLayout } from "./hooks/layout.ts"
export { useMarkdownPage } from "./hooks/markdown-page.ts"
export { useRouter, usePoll } from "./hooks/router.ts"
export { useData, useMatches } from "./hooks/reads.ts"
export { useApp, useRuntimeHook } from "./hooks/app.ts"
export { useReportWebVitals, onAppReady, onPrehydrate } from "./hooks/lifecycle.ts"
export {
  useRequestEvent,
  useRequestHeaders,
  useRequestHeader,
  useRequestURL,
  useRequestFetch,
  setResponseStatus,
  useResponseHeader,
  HttpStatusCode,
  HttpHeader,
} from "./hooks/request.ts"
export { usePreviewMode } from "./hooks/preview.ts"
export { Time } from "./hooks/time.ts"
export { useLoadingIndicator, LoadingIndicator } from "./hooks/loading-indicator.ts"
export { useAppUpdate } from "./hooks/app-update.ts"
export { useRouteAnnouncer, RouteAnnouncer, useAnnouncer, Announcer } from "./hooks/announcer.ts"
export {
  useAsyncDataEntry,
  useNuxtData,
  useAsyncData,
  useFetch,
  createUseFetch,
  createUseAsyncData,
  useLazyFetch,
  useLazyAsyncData,
} from "./hooks/async-data.ts"
export type { UseAsyncDataOptions, UseAsyncDataResult, UseFetchOptions } from "./hooks/async-data.ts"
export { clearState, useState } from "./hooks/state.ts"
export { callOnce } from "./hooks/once.ts"
export { useRuntimeConfig, useSiteConfig } from "./hooks/config.ts"
export { useNavigation } from "./hooks/navigation.ts"
export { defineLink, useLink } from "./hooks/link.ts"
export { useLinkStatus } from "./hooks/link-status.ts"
export {
  onBeforeNavigate,
  onNavigate,
  onAfterNavigate,
  onPageActivated,
  onPageDeactivated,
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  usePreventNavigate,
} from "./hooks/navigation-hooks.ts"
export { useBlocker } from "./hooks/blocker.ts"
export { useSnapshot } from "./hooks/snapshot.ts"
export { useSearch } from "./hooks/search.ts"
export { useOnline } from "./hooks/online.ts"
export { useSyncedState } from "./hooks/synced-state.ts"
export { useHydrated } from "./hooks/hydrated.ts"
export { useFormStatus } from "./hooks/form-status.ts"
export { useForm, useAction } from "./hooks/action.ts"
export type { UseActionResult } from "./hooks/action.ts"
export { useOptimistic } from "./hooks/optimistic.ts"
export { useError } from "./hooks/error.ts"
export {
  useHead,
  useSeoMeta,
  useHeadSafe,
  HeadTitle,
  HeadMeta,
  HeadLink,
  HeadScript,
  HeadStyle,
  HtmlAttrs,
  BodyAttrs,
  useServerHead,
  useServerSeoMeta,
} from "./hooks/head.ts"
export { useCookie } from "./hooks/cookie.ts"
export type { UseCookieWatchOptions } from "./hooks/cookie.ts"
export { transitionName } from "./hooks/transition-name.ts"
export { useId } from "./hooks/id.ts"

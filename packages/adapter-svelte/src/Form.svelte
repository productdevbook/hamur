<script lang="ts">
  import { getContext, onMount, setContext, type Snippet } from "svelte"
  import type { HTMLFormAttributes } from "svelte/elements"
  import { enhance, type FormSubmitArgs, type RouteLocation } from "hamur/app"
  import {
    assertFormMethod,
    createFormStatus,
    formAttributes,
    functionFormAction,
    routerFrom,
    runFunctionForm,
  } from "hamur/adapter"
  import { APP_KEY, FORM_STATUS_KEY, detachedHref, type AppState } from "./contexts.ts"
  import { track, type Source } from "./store.ts"

  interface Props extends Omit<HTMLFormAttributes, "action" | "method" | "enctype" | "children"> {
    action?: string | RouteLocation | (((...args: never[]) => unknown) & { readonly url: string })
    method?: "get" | "post"
    encType?: "application/x-www-form-urlencoded" | "multipart/form-data"
    replace?: boolean
    reset?: boolean
    reloadDocument?: boolean
    refresh?: boolean
    instance?: string | number
    restore?: boolean
    scroll?: boolean
    keepFocus?: boolean
    viewTransition?: boolean | { types: readonly string[] }
    onSubmit?: (args: FormSubmitArgs) => void
    children?: Snippet
  }

  let {
    action,
    method,
    encType,
    replace = false,
    reset = false,
    reloadDocument = false,
    refresh,
    instance,
    restore = true,
    scroll,
    keepFocus,
    viewTransition,
    onSubmit,
    children,
    ...rest
  }: Props = $props()
  const source = getContext<Source<AppState> | undefined>(APP_KEY)
  const read = source && track(source)
  let element: HTMLFormElement | undefined = $state()
  assertFormMethod(action, method)
  const target = $derived(
    typeof action === "function"
      ? functionFormAction(
          action as never,
          read ? read().href(read().route.fullPath.replace(/#.*$/, "")) : "/",
          instance,
        )
      : action !== undefined
        ? read
          ? read().href(action)
          : detachedHref(action)
        : read
          ? read().href(read().route.fullPath.replace(/#.*$/, ""))
          : undefined,
  )
  const status = createFormStatus()
  setContext(FORM_STATUS_KEY, status)
  onMount(() =>
    enhance(element!, {
      onSubmit: (args) => onSubmit?.(args),
      ...(typeof action === "function" && source
        ? {
            call: (input: Record<string, unknown>, formData: FormData) => {
              status.submitted(formData)
              return runFunctionForm(
                source.get().app,
                action as never,
                input,
                formData,
                () => routerFrom(source.get().router).refresh(),
                status,
                { refresh, instance },
              )
            },
          }
        : {}),
    }),
  )
</script>

<form
  {...rest}
  bind:this={element}
  method={typeof action === "function" ? "post" : "get"}
  action={target}
  enctype={encType}
  data-hamur-form=""
  data-hamur-replace={replace ? "" : undefined}
  data-hamur-reset={reset ? "" : undefined}
  data-hamur-reload={reloadDocument ? "" : undefined}
  data-hamur-refresh={refresh === false ? "false" : undefined}
  data-hamur-restore={restore === false ? "false" : undefined}
  {...formAttributes({ scroll, keepFocus, viewTransition })}
>
  {@render children?.()}
</form>

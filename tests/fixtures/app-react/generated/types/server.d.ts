import type { Handler, JsonSerialized, RouteParams } from "hamur/server";
type HandlerData<H> = H extends Handler<any, any, any, infer R> ? JsonSerialized<R> : unknown;
type HandlerSent<H> = H extends Handler<any, any, infer S> ? S : unknown;
type HandlerEvents<H> = H extends { readonly "~events"?: infer E } ? (unknown extends E ? unknown : JsonSerialized<Exclude<E, undefined>>) : unknown;
type RouteFields<I, R extends string> = unknown extends I ? unknown : I extends readonly unknown[] | string | number | boolean | null | undefined ? I : Omit<I, RouteParams<R>>;
declare module "hamur/server" {
  interface HamurFetchRoutes {
    static: {
      "/api/runtime-config": { "GET": { data: HandlerData<typeof import("../../server/api/runtime-config.get")["getApiRuntimeConfig"]>; input: RouteFields<HandlerSent<typeof import("../../server/api/runtime-config.get")["getApiRuntimeConfig"]>, "/api/runtime-config">; key: "query"; events: HandlerEvents<typeof import("../../server/api/runtime-config.get")["getApiRuntimeConfig"]> } };
    };
    dynamic: [
    ];
  }
}

import type { Handler, JsonSerialized, RouteParams } from "hamur/server";
type HandlerData<H> = H extends Handler<any, any, any, infer R> ? JsonSerialized<R> : unknown;
type HandlerSent<H> = H extends Handler<any, any, infer S> ? S : unknown;
type HandlerEvents<H> = H extends { readonly "~events"?: infer E } ? (unknown extends E ? unknown : JsonSerialized<Exclude<E, undefined>>) : unknown;
type RouteFields<I, R extends string> = unknown extends I ? unknown : I extends readonly unknown[] | string | number | boolean | null | undefined ? I : Omit<I, RouteParams<R>>;
declare module "hamur/server" {
  interface HamurFetchRoutes {
    static: {
      "/v1/bulk": { "POST": { data: HandlerData<typeof import("../../server/posts")["bulk"]>; input: RouteFields<HandlerSent<typeof import("../../server/posts")["bulk"]>, "/v1/bulk">; key: "body"; events: HandlerEvents<typeof import("../../server/posts")["bulk"]> } };
      "/v1/refused": { "GET": { data: HandlerData<typeof import("../../server/posts")["refused"]>; input: RouteFields<HandlerSent<typeof import("../../server/posts")["refused"]>, "/v1/refused">; key: "query"; events: HandlerEvents<typeof import("../../server/posts")["refused"]> } };
      "/api/posts": { "POST": { data: HandlerData<typeof import("../../server/api/posts/index.post")["postApiPosts"]>; input: RouteFields<HandlerSent<typeof import("../../server/api/posts/index.post")["postApiPosts"]>, "/api/posts">; key: "body"; events: HandlerEvents<typeof import("../../server/api/posts/index.post")["postApiPosts"]> } };
      "/api/posts/new": { "GET": { data: HandlerData<typeof import("../../server/api/posts/new.get")["getApiPostsNew"]>; input: RouteFields<HandlerSent<typeof import("../../server/api/posts/new.get")["getApiPostsNew"]>, "/api/posts/new">; key: "query"; events: HandlerEvents<typeof import("../../server/api/posts/new.get")["getApiPostsNew"]> } };
      "/api/search": { "GET": { data: HandlerData<typeof import("../../server/api/search.get")["getApiSearch"]>; input: RouteFields<HandlerSent<typeof import("../../server/api/search.get")["getApiSearch"]>, "/api/search">; key: "query"; events: HandlerEvents<typeof import("../../server/api/search.get")["getApiSearch"]> } };
      "/api/cached": { "GET": { data: HandlerData<typeof import("../../server/api/cached.get")["getApiCached"]>; input: RouteFields<HandlerSent<typeof import("../../server/api/cached.get")["getApiCached"]>, "/api/cached">; key: "query"; events: HandlerEvents<typeof import("../../server/api/cached.get")["getApiCached"]> } };
      "/api/items": { "GET": { data: HandlerData<typeof import("../../server/api/items.get")["getApiItems"]>; input: RouteFields<HandlerSent<typeof import("../../server/api/items.get")["getApiItems"]>, "/api/items">; key: "query"; events: HandlerEvents<typeof import("../../server/api/items.get")["getApiItems"]> } };
    };
    dynamic: [
      [
        { path: ["v1", "posts", string]; methods: { "GET": { data: HandlerData<typeof import("../../server/posts")["getPost"]>; input: RouteFields<HandlerSent<typeof import("../../server/posts")["getPost"]>, "/v1/posts/:id">; key: "query"; events: HandlerEvents<typeof import("../../server/posts")["getPost"]> }; "PATCH": { data: HandlerData<typeof import("../../server/posts")["renamePost"]>; input: RouteFields<HandlerSent<typeof import("../../server/posts")["renamePost"]>, "/v1/posts/:id">; key: "body"; events: HandlerEvents<typeof import("../../server/posts")["renamePost"]> } } },
        { path: ["v1", "hooks", string]; methods: { "*": { data: HandlerData<typeof import("../../server/posts")["hook"]>; input: RouteFields<HandlerSent<typeof import("../../server/posts")["hook"]>, "/v1/hooks/:source">; key: "query"; events: HandlerEvents<typeof import("../../server/posts")["hook"]> } } },
        { path: ["api", "posts", string]; methods: { "GET": { data: HandlerData<typeof import("../../server/api/posts/[id].get")["getApiPostsId"]>; input: RouteFields<HandlerSent<typeof import("../../server/api/posts/[id].get")["getApiPostsId"]>, "/api/posts/:id">; key: "query"; events: HandlerEvents<typeof import("../../server/api/posts/[id].get")["getApiPostsId"]> } } },
      ],
    ];
  }
}

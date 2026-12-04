export {};
declare module "hamur/app" {
  interface HamurRoutes {
    "blog-slug": { slug: string };
    "docs-path": { path: string[] };
    "index": {};
    "posts-id": { id: string };
    "search": {};
  }
  interface HamurRoutePaths {
    "blog-slug": `/blog/${string}`;
    "docs-path": `/docs/${string}`;
    "index": `/`;
    "posts-id": `/posts/${string}`;
    "search": `/search`;
    "server /api/cached": `/api/cached`;
    "server /api/items": `/api/items`;
    "server /api/posts/:id": `/api/posts/${string}`;
    "server /api/posts/new": `/api/posts/new`;
    "server /api/search": `/api/search`;
    "server /proxy/**:path": `/proxy/${string}`;
    "server /v1/hooks/:source": `/v1/hooks/${string}`;
    "server /v1/items/:id": `/v1/items/${string}`;
    "server /v1/paged": `/v1/paged`;
    "server /v1/posts/:id": `/v1/posts/${string}`;
    "server /v1/posts/latest": `/v1/posts/latest`;
    "server /v1/refused": `/v1/refused`;
    "server /v1/u/**:rest": `/v1/u/${string}`;
    "server /v1/u/:a/:b": `/v1/u/${string}/${string}`;
  }
  interface HamurLinkProtocols {
    "http": true;
    "https": true;
    "mailto": true;
    "tel": true;
    "sms": true;
  }
}

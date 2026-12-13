declare module "#hamur/config" {
  export const app: { baseURL: string }
  export const serviceWorker: "register" | "unregister" | false
}

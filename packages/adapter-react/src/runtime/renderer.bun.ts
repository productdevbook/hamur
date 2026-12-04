// React's bun build writes each HTML piece to Bun's direct stream; its edge build batches 4 KB chunks and renders a page faster on Bun.
export { renderToReadableStream } from "react-dom/server.edge"

/** `path` with `/` between its segments, as a message shows a project file and a file Hamur writes names one, the same on every platform. */
export function slashPath(path: string): string {
  return path.replaceAll("\\", "/")
}

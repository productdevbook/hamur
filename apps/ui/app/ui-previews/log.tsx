import { Log, LogContent, LogItem, LogJumpToEnd, LogStatus, LogViewport } from '@hamur/ui/react/log'

export default function LogDemo() {
  return (
    <Log className="w-96 max-w-full">
      <LogViewport aria-label="Build output">
        <LogContent>
          <LogItem>09:10:01 Reading configuration</LogItem>
          <LogItem>09:10:02 Restoring cache</LogItem>
          <LogItem>09:10:03 Found 84 entries</LogItem>
          <LogItem>09:10:04 Compiling routes</LogItem>
          <LogItem>09:10:08 Checking links</LogItem>
          <LogItem>09:10:09 Rendering 12 pages</LogItem>
          <LogItem>09:10:11 Copying images</LogItem>
          <LogItem>09:10:12 Writing sitemap</LogItem>
          <LogItem>09:10:14 Uploading preview</LogItem>
          <LogItem className="font-semibold">09:10:15 Preview ready</LogItem>
        </LogContent>
      </LogViewport>
      <LogJumpToEnd />
      <LogStatus />
    </Log>
  )
}

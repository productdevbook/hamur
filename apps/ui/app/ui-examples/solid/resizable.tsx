import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'

export default function ResizableDemo() {
  return (
    <ResizablePanelGroup class="min-h-[200px] max-w-md rounded-lg border">
      <ResizablePanel value="one" aria-label="One" defaultSize="50%">
        <div class="flex h-full items-center justify-center p-6">
          <span class="font-semibold">One</span>
        </div>
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel value="rest" aria-label="Two and three" defaultSize="50%">
        <ResizablePanelGroup orientation="vertical">
          <ResizablePanel value="two" aria-label="Two" defaultSize="25%">
            <div class="flex h-full items-center justify-center p-6">
              <span class="font-semibold">Two</span>
            </div>
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel value="three" aria-label="Three" defaultSize="75%">
            <div class="flex h-full items-center justify-center p-6">
              <span class="font-semibold">Three</span>
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}

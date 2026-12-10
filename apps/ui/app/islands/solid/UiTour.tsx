import type { TourStep } from '@hamur/ui-solid/tour'
import { Button } from '@hamur/ui/solid/button'
import { Input } from '@hamur/ui/solid/input'
import {
  Tour,
  TourArrow,
  TourBackdrop,
  TourDescription,
  TourNext,
  TourPopup,
  TourPortal,
  TourPositioner,
  TourPrevious,
  TourProgress,
  TourSkip,
  TourSpotlight,
  TourTitle,
  TourTrigger,
} from '@hamur/ui/solid/tour'

interface Copy {
  title: string
  body: string
}

export default function TourDemo() {
  let page: HTMLDivElement | undefined
  const target = (name: string) => () => page?.querySelector(`[data-target="${name}"]`) ?? null
  const steps: TourStep<Copy>[] = [
    { id: 'welcome', data: { title: 'Welcome', body: 'Two stops show you around.' } },
    {
      id: 'upload',
      target: target('upload'),
      data: { title: 'Upload', body: 'Add files from your computer.' },
    },
    {
      id: 'search',
      target: target('search'),
      data: { title: 'Search', body: 'Find a file by its name.' },
    },
  ]
  return (
    <div ref={(el: HTMLDivElement) => (page = el)} class="flex w-sm max-w-full flex-col gap-4">
      <div class="flex gap-2">
        <Button data-target="upload" variant="outline">
          Upload
        </Button>
        <Input data-target="search" aria-label="Search files" placeholder="Search files" />
      </div>
      <Tour steps={steps}>
        {(tour) => (
          <>
            <TourTrigger render={(props) => <Button class="self-start" {...props} />}>
              Start the tour
            </TourTrigger>
            <TourPortal>
              <TourBackdrop />
              <TourSpotlight />
              <TourPositioner>
                <TourPopup>
                  <TourArrow />
                  <TourProgress />
                  <TourTitle>{tour.step?.data?.title}</TourTitle>
                  <TourDescription>{tour.step?.data?.body}</TourDescription>
                  <div class="flex gap-2">
                    <TourSkip class="mr-auto" />
                    <TourPrevious />
                    <TourNext />
                  </div>
                </TourPopup>
              </TourPositioner>
            </TourPortal>
          </>
        )}
      </Tour>
    </div>
  )
}

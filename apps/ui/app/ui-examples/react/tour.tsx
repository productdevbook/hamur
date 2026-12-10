import { useMemo, useRef } from 'react'
import type { TourStep } from '@hamur/ui-react/tour'
import { Button } from '@hamur/ui/react/button'
import { Input } from '@hamur/ui/react/input'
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
} from '@hamur/ui/react/tour'

interface Copy {
  title: string
  body: string
}

export default function TourDemo() {
  const upload = useRef<HTMLButtonElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const steps = useMemo<TourStep<Copy>[]>(
    () => [
      { id: 'welcome', data: { title: 'Welcome', body: 'Two stops show you around.' } },
      {
        id: 'upload',
        target: upload,
        data: { title: 'Upload', body: 'Add files from your computer.' },
      },
      {
        id: 'search',
        target: search,
        data: { title: 'Search', body: 'Find a file by its name.' },
      },
    ],
    [],
  )
  return (
    <div className="flex w-sm max-w-full flex-col gap-4">
      <div className="flex gap-2">
        <Button ref={upload} variant="outline">
          Upload
        </Button>
        <Input ref={search} aria-label="Search files" placeholder="Search files" />
      </div>
      <Tour steps={steps}>
        {({ step }) => (
          <>
            <TourTrigger render={<Button className="self-start" />}>Start the tour</TourTrigger>
            <TourPortal>
              <TourBackdrop />
              <TourSpotlight />
              <TourPositioner>
                <TourPopup>
                  <TourArrow />
                  <TourProgress />
                  <TourTitle>{step?.data?.title}</TourTitle>
                  <TourDescription>{step?.data?.body}</TourDescription>
                  <div className="flex gap-2">
                    <TourSkip className="mr-auto" />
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

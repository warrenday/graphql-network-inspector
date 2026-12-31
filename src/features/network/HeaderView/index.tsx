import { CopyButton } from '@/components/CopyButton'
import { DetailsLayout } from '@/features/network/DetailsLayout'
import { DetailsSection } from '@/features/network/DetailsSection'
import type { IHeader } from '@/lib/headers'
import { HeaderList } from './HeaderList'

interface IHeaderViewProps {
  requestHeaders: IHeader[]
  responseHeaders: IHeader[]
}

export const HeaderView = (props: IHeaderViewProps) => {
  const sections = [
    { title: 'Request Headers', headers: props.requestHeaders },
    { title: 'Response Headers', headers: props.responseHeaders },
  ]

  return (
    <DetailsLayout>
      <div className="divide-y divide-line">
        {sections.map(({ title, headers }) => (
          <DetailsSection
            key={title}
            id={title}
            title={title}
            className="pb-3"
            actions={
              headers.length > 0 && (
                <CopyButton
                  description={`Copy all ${title.toLowerCase()}`}
                  textToCopy={() => JSON.stringify(headers)}
                />
              )
            }
          >
            <HeaderList headers={headers} />
          </DetailsSection>
        ))}
      </div>
    </DetailsLayout>
  )
}

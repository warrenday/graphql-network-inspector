import { useMemo, useState } from 'react'
import { Button } from '@/components/Button'
import { CopyButton } from '@/components/CopyButton'
import { useSearch } from '@/features/search/useSearch'
import { useMark } from '@/hooks/useMark'
import type { IHeader } from '@/lib/headers'
import { parseAuthHeader } from './parseAuthHeader'

const HeaderListItem = ({ header }: { header: IHeader }) => {
  const { name, value = '' } = header
  const [isDecoded, setIsDecoded] = useState(false)
  const token = useMemo(() => parseAuthHeader(header), [header])

  return (
    <li className="group flex items-start gap-2 pl-8 pr-2 py-0.5 hover:bg-surface-hover">
      <div className="flex-1 min-w-0 py-1 leading-7 wrap-anywhere">
        <span className="font-bold">{name}: </span>
        {isDecoded ? (
          <pre className="font-mono whitespace-pre-wrap">{token}</pre>
        ) : (
          value
        )}
      </div>
      {token && (
        <Button
          isPressed={isDecoded}
          className="py-0.5"
          onClick={() => setIsDecoded(!isDecoded)}
        >
          Decode
        </Button>
      )}
      <CopyButton
        description={`Copy the value of ${name}`}
        textToCopy={isDecoded && token ? token : value}
        className="py-0.5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
      />
    </li>
  )
}

export const HeaderList = ({ headers }: { headers: IHeader[] }) => {
  const { activeSearchQuery } = useSearch()
  const ref = useMark<HTMLUListElement>(activeSearchQuery)

  return (
    <ul ref={ref}>
      {headers.map((header, index) => (
        <HeaderListItem key={index} header={header} />
      ))}
    </ul>
  )
}

import ReactJson from '@microlink/react-json-view'
import { useState, type MouseEvent } from 'react'

interface IJsonViewProps {
  src: object
  /** How many levels to open */
  collapsed?: number
}

/** The viewer names colours after the base16 themes. These follow our own */
const THEME = {
  base00: 'transparent',
  base01: 'var(--surface-raised)',
  base02: 'var(--line)',
  base03: 'var(--fg-muted)',
  base04: 'var(--fg-muted)',
  base05: 'var(--fg)',
  base06: 'var(--fg)',
  base07: 'var(--fg)',
  base08: 'var(--code-literal)',
  base09: 'var(--code-string)',
  base0A: 'var(--fg)',
  base0B: 'var(--code-value)',
  base0C: 'var(--code-value)',
  base0D: 'var(--fg-muted)',
  base0E: 'var(--code-keyword)',
  base0F: 'var(--code-value)',
}

export const JsonView = ({ src, collapsed }: IJsonViewProps) => {
  const [isAllOpen, setIsAllOpen] = useState(false)

  const handleClick = (event: MouseEvent) => {
    if (event.ctrlKey || event.metaKey) setIsAllOpen(!isAllOpen)
  }

  return (
    <div className="p-4" onClick={handleClick}>
      <ReactJson
        name={null}
        src={src}
        theme={THEME}
        style={{ fontFamily: 'var(--font-mono)' }}
        enableClipboard={false}
        displayDataTypes={false}
        displayObjectSize={true}
        showComma={false}
        collapsed={isAllOpen ? false : collapsed}
      />
    </div>
  )
}

import { Button } from '@/components/Button'
import { useCopy } from '@/hooks/useCopy'

interface ICopyButtonProps {
  label?: string
  /** A function when the text takes work to prepare */
  textToCopy: string | (() => string)
  className?: string
}

export const CopyButton = (props: ICopyButtonProps) => {
  const { label = 'Copy', textToCopy, className } = props
  const { isCopied, copy } = useCopy()

  const handleClick = () =>
    copy(typeof textToCopy === 'function' ? textToCopy() : textToCopy)

  return (
    <div className={className}>
      <Button testId="copy-button" variant="primary" onClick={handleClick}>
        {isCopied ? 'Copied!' : label}
      </Button>
    </div>
  )
}

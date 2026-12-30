import { Button } from '@/components/Button'
import { CodeIcon } from '@/components/Icons/CodeIcon'

interface IAutoFormatToggleButtonProps {
  active?: boolean
  onToggle?: (value: boolean) => void
  className?: string
}

export const AutoFormatToggleButton = (props: IAutoFormatToggleButtonProps) => {
  const { active, onToggle, className } = props

  return (
    <div className={className}>
      <Button
        testId="auto-format-toggle-button"
        variant={active ? 'primary' : 'ghost'}
        icon={<CodeIcon className={active ? 'text-blue-500' : ''} />}
        onClick={() => {
          onToggle?.(!active)
        }}
      >
        Auto Format
      </Button>
    </div>
  )
}

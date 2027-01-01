import { cn } from '@/lib/cn'

interface ICheckboxProps {
  label: string
  className?: string
  checked: boolean
  onChange: (value: boolean) => void
  testId?: string
}

export const Checkbox = (props: ICheckboxProps) => {
  const { label, className, onChange, checked, testId } = props

  return (
    <label
      className={cn(
        'flex items-center gap-2.5 whitespace-nowrap cursor-pointer font-semibold text-fg-muted hover:text-fg',
        className
      )}
      data-testid={testId}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-5 rounded-control border-pending bg-surface text-accent checked:border-accent checked:bg-accent"
      />
      {label}
    </label>
  )
}

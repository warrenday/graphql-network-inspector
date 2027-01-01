import type { ComponentPropsWithRef, ReactNode } from 'react'
import { Icon, type IconName } from '@/components/Icon'
import { cn } from '@/lib/cn'

const BASE_STYLE =
  'inline-flex items-center justify-center gap-2 shrink-0 px-2.5 py-1.5 rounded-control font-semibold whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed'

const VARIANT_STYLES = {
  solid: 'bg-control text-fg enabled:hover:bg-control-hover',
  ghost:
    'text-fg-muted enabled:hover:bg-control-hover enabled:hover:text-fg [a&]:hover:bg-control-hover [a&]:hover:text-fg',
}

const PRESSED_STYLE =
  'bg-accent-soft text-accent-fg enabled:hover:bg-accent-soft enabled:hover:text-accent-fg'

interface IButtonOptions {
  variant?: keyof typeof VARIANT_STYLES
  icon?: IconName | Exclude<ReactNode, string>
  testId?: string
}

interface IButtonProps
  extends Omit<ComponentPropsWithRef<'button'>, 'type'>, IButtonOptions {
  /** For a button that switches something on and off */
  isPressed?: boolean
}

const ButtonIcon = ({ icon }: Pick<IButtonOptions, 'icon'>) =>
  typeof icon === 'string' ? <Icon name={icon as IconName} /> : icon

export const Button = (props: IButtonProps) => {
  const {
    variant = 'solid',
    icon,
    isPressed,
    testId,
    className,
    children,
    ...rest
  } = props

  return (
    <button
      {...rest}
      type="button"
      aria-pressed={isPressed}
      className={cn(
        BASE_STYLE,
        VARIANT_STYLES[variant],
        isPressed && PRESSED_STYLE,
        className
      )}
      data-testid={testId}
    >
      <ButtonIcon icon={icon} />
      {children}
    </button>
  )
}

interface ILinkButtonProps extends ComponentPropsWithRef<'a'>, IButtonOptions {}

/** Looks like a button, and opens a page in a new tab */
export const LinkButton = (props: ILinkButtonProps) => {
  const {
    variant = 'solid',
    icon,
    testId,
    className,
    children,
    ...rest
  } = props

  return (
    <a
      {...rest}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(BASE_STYLE, VARIANT_STYLES[variant], className)}
      data-testid={testId}
    >
      <ButtonIcon icon={icon} />
      {children}
    </a>
  )
}

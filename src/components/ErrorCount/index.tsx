interface IErrorCountProps {
  errors: string[]
}

export const ErrorCount = ({ errors }: IErrorCountProps) => {
  if (errors.length === 0) return null

  return (
    <span
      role="img"
      aria-label={errors.length === 1 ? '1 error' : `${errors.length} errors`}
      title={errors.join('\n')}
      data-testid="error-count"
      className="flex h-7 min-w-7 shrink-0 items-center justify-center px-1 rounded-full bg-danger text-on-accent text-small font-bold leading-none"
    >
      {errors.length}
    </span>
  )
}

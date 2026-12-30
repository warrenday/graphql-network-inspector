import { twMerge } from 'tailwind-merge'

/**
 * Join Tailwind classes, skipping empty values. Where two classes conflict the
 * later one wins, so put classes from props last.
 */
export const cn = (...classNames: Parameters<typeof twMerge>) => twMerge(classNames)

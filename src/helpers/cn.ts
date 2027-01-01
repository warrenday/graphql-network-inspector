import { twMerge, type ClassNameValue } from 'tailwind-merge'

/**
 * Join Tailwind classes, skipping empty values. Where two classes conflict the
 * later one wins, so put classes from props last.
 */
export const cn = (...classNames: ClassNameValue[]) => twMerge(classNames)

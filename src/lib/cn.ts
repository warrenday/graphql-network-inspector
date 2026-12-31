import { extendTailwindMerge, type ClassNameValue } from 'tailwind-merge'

/** Knows our own sizes from src/index.css, which would pass for colours */
const twMerge = extendTailwindMerge({
  extend: {
    theme: { text: ['body', 'small'], radius: ['control', 'panel'] },
  },
})

/**
 * Join Tailwind classes, skipping empty values. Where two classes conflict the
 * later one wins, so put classes from props last.
 */
export const cn = (...classNames: ClassNameValue[]) => twMerge(classNames)

import { useEffect, useMemo, useState } from 'react'
import {
  highlight,
  type HighlightLanguage,
  type IHighlightRequest,
} from '@/helpers/highlight'

/** Minimum code length before offloading to worker thread */
const WORKER_THRESHOLD_CHARS = 500

/** How long the worker gets before we settle for plain text */
const WORKER_TIMEOUT_MS = 5000

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')

/**
 * The worker script only exists inside the extension. When the panel is opened
 * in a normal browser tab we highlight on the main thread instead.
 */
const createWorker = () => {
  if (!window.location.protocol.endsWith('-extension:')) {
    return undefined
  }
  try {
    return new Worker('/highlight-worker.js')
  } catch (e) {
    return undefined
  }
}

const highlightInWorker = (
  worker: Worker,
  request: IHighlightRequest,
  signal: AbortSignal
) =>
  new Promise<string>((resolve, reject) => {
    const timeoutId = setTimeout(
      () => reject(new Error('Syntax highlighting timed out')),
      WORKER_TIMEOUT_MS
    )
    signal.addEventListener('abort', () => {
      clearTimeout(timeoutId)
      worker.terminate()
    })
    worker.onmessage = (event) => resolve(event.data)
    worker.onerror = reject
    worker.postMessage(request)
  })

const getMarkup = async (request: IHighlightRequest, signal: AbortSignal) => {
  const isLarge = request.code.length >= WORKER_THRESHOLD_CHARS
  const worker = isLarge ? createWorker() : undefined
  try {
    return worker
      ? await highlightInWorker(worker, request, signal)
      : await highlight(request)
  } catch (error) {
    console.error('Error highlighting code:', error)
    return escapeHtml(request.code)
  }
}

/**
 * Highlight code, in a worker when it is large. Until the markup is ready the
 * code is returned as plain text.
 *
 * @param language the language to highlight against
 * @param code the code to highlight
 * @param isFormatted tidy the layout first (GraphQL only)
 * @returns HTML that is safe to render, and whether it is still plain text
 */
export const useHighlight = (
  language: HighlightLanguage,
  code: string,
  isFormatted = false
) => {
  const request = useMemo<IHighlightRequest>(
    () => ({ language, code, isFormatted }),
    [language, code, isFormatted]
  )
  const plainMarkup = useMemo(() => escapeHtml(code), [code])
  const [result, setResult] = useState<{
    request: IHighlightRequest
    markup: string
  }>()

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    getMarkup(request, signal).then((markup) => {
      if (!signal.aborted) {
        setResult({ request, markup })
        // Frees the worker
        controller.abort()
      }
    })

    return () => controller.abort()
  }, [request])

  // An earlier result belongs to other code
  if (result?.request !== request) {
    return { markup: plainMarkup, loading: true }
  }
  return { markup: result.markup, loading: false }
}

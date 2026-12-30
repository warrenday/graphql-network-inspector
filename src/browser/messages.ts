import { chromeProvider } from './chromeProvider'

/**
 * Answer messages from the extension's other scripts. Return undefined for a
 * message meant for another panel. Returns a function that stops answering.
 */
export const answerMessages = (
  getAnswer: (message: Record<string, unknown>) => object | undefined
) => {
  const { onMessage } = chromeProvider().runtime
  const listener = (
    message: Record<string, unknown>,
    _sender: unknown,
    respond: (answer: object) => void
  ) => {
    const answer = getAnswer(message)
    if (answer) respond(answer)
  }
  onMessage.addListener(listener)
  return () => onMessage.removeListener(listener)
}

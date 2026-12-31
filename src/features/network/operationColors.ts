import type { OperationType } from '@/graphql/parseRequest'

/** Tailwind classes for each kind of operation */
export const operationColors: Record<
  OperationType,
  { text: string; bg: string }
> = {
  query: { text: 'text-op-query', bg: 'bg-op-query' },
  mutation: { text: 'text-op-mutation', bg: 'bg-op-mutation' },
  subscription: { text: 'text-op-subscription', bg: 'bg-op-subscription' },
  persisted: { text: 'text-op-persisted', bg: 'bg-op-persisted' },
}

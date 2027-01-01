import { Button } from '@/components/Button'

interface IShareButtonProps {
  /** Left out for what graphdev.app cannot show */
  onShare?: () => void
  /** There is nothing to share until the response arrives */
  isPending?: boolean
}

export const ShareButton = ({ onShare, isPending }: IShareButtonProps) =>
  onShare && (
    <Button
      onClick={onShare}
      disabled={isPending}
      title={isPending ? 'Waiting for the response' : undefined}
    >
      Export / Share
    </Button>
  )

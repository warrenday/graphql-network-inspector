import { Button } from '@/components/Button'

interface IShareButtonProps {
  /** Left out for what graphdev.app cannot show */
  onShare?: () => void
}

export const ShareButton = ({ onShare }: IShareButtonProps) =>
  onShare && <Button onClick={onShare}>Export / Share</Button>

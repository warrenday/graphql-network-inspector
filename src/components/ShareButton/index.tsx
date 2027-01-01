import { Button } from '@/components/Button'

interface IShareButtonProps {
  onClick: () => void
}

export const ShareButton = (props: IShareButtonProps) => {
  const { onClick } = props

  return <Button onClick={onClick}>Export / Share</Button>
}

import { useRef, type ReactElement } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { useIsNarrow } from '@/hooks/useIsNarrow'
import { cn } from '@/lib/cn'

interface ISplitPaneLayoutProps {
  leftPane?: ReactElement
  rightPane?: ReactElement
}

/** Below this width in pixels the panes go on top of each other */
const STACK_BELOW = 500

/**
 * Two panes with a divider, or one pane filling the space. A pane keeps its
 * state, such as its scroll position, while the other opens and closes.
 */
export const SplitPaneLayout = (props: ISplitPaneLayoutProps) => {
  const { rightPane, leftPane } = props
  const ref = useRef<HTMLDivElement>(null)
  const isStacked = useIsNarrow(ref, STACK_BELOW)
  const leftSize = isStacked ? '40%' : 230

  return (
    <div ref={ref} className="h-full">
      <Group orientation={isStacked ? 'vertical' : 'horizontal'}>
        {leftPane && (
          <Panel
            key="left"
            id="left"
            minSize={isStacked ? 90 : 130}
            defaultSize={rightPane ? leftSize : undefined}
            groupResizeBehavior="preserve-pixel-size"
          >
            {leftPane}
          </Panel>
        )}
        {leftPane && rightPane && (
          <Separator
            key="separator"
            aria-label="Resize"
            className={cn(
              'z-20 bg-line outline-offset-0 hover:bg-accent focus-visible:bg-accent data-[separator=active]:bg-accent',
              isStacked ? 'h-px' : 'w-px'
            )}
          />
        )}
        {rightPane && (
          <Panel key="right" id="right" minSize={isStacked ? 90 : 200}>
            {rightPane}
          </Panel>
        )}
      </Group>
    </div>
  )
}

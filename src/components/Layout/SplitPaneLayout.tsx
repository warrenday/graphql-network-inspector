import { ReactElement } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { HeadBodyLayout } from './HeadBodyLayout'

interface ISplitPaneLayoutProps {
  header?: ReactElement
  leftPane?: ReactElement
  rightPane?: ReactElement
}

/**
 * Two panes with a divider, or one pane filling the space. A pane keeps its
 * state, such as its scroll position, while the other opens and closes.
 */
export const SplitPaneLayout = (props: ISplitPaneLayoutProps) => {
  const { header, rightPane, leftPane } = props

  return (
    <HeadBodyLayout
      header={header}
      body={
        <Group className="h-full">
          {leftPane && (
            <Panel
              key="left"
              id="left"
              className="relative"
              minSize={130}
              defaultSize={rightPane ? 210 : undefined}
              groupResizeBehavior="preserve-pixel-size"
            >
              {leftPane}
            </Panel>
          )}
          {leftPane && rightPane && (
            <Separator
              key="separator"
              className="w-px z-20 hover:bg-white/20 outline-blue-500 focus-visible:outline focus-visible:outline-2"
            />
          )}
          {rightPane && (
            <Panel key="right" id="right" className="relative">
              {rightPane}
            </Panel>
          )}
        </Group>
      }
    />
  )
}

import { useStoredSetting } from './useStoredSetting'

export interface IUserSettings {
  isPreserveLogsActive: boolean
  isInvertFilterActive: boolean
  isRegexActive: boolean
  filter: string
  websocketUrlFilter: string
  shouldShowFullWebsocketMessage: boolean
  isNewestFirstActive: boolean
}

const DEFAULT_SETTINGS: IUserSettings = {
  isPreserveLogsActive: false,
  isInvertFilterActive: false,
  isRegexActive: false,
  isNewestFirstActive: false,
  filter: '',
  websocketUrlFilter: '',
  shouldShowFullWebsocketMessage: true,
}

export const useUserSettings = () =>
  useStoredSetting('userSettings', DEFAULT_SETTINGS)

/** Set from package.json by the build */
declare const __APP_VERSION__: string

interface ImportMetaEnv {
  /** Where Export / Share opens. Set in the .env files */
  readonly WXT_SHARE_TARGET_URL: string
}

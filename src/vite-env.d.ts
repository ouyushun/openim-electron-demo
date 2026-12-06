/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_CHAT_URL: string;
  readonly VITE_WS_URL: string;
  /** 仅 Electron 打包版使用：后端主机（含端口），如 103.236.80.50:11002 */
  readonly VITE_APP_BASE_HOST: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

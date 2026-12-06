/**
 * 统一的后端地址推导。
 *
 * 浏览器端：页面与接口同源（nginx 反代），用相对路径即可，换 IP / 域名 / 协议都不用重新构建。
 * Electron 端：打包后页面是用 file:// 加载的（见 electron/main/windowManage.ts 的 loadFile），
 *            location.origin 会是 "file://"、location.host 为空，推导不出后端地址，
 *            必须用 VITE_APP_BASE_HOST 拼绝对地址。
 */

const ELECTRON_HOST = import.meta.env.VITE_APP_BASE_HOST;

const isElectron = () => Boolean(window.electronAPI);

/** Electron 下拼绝对地址；host 未配置时退回当前页面 origin，避免出现 https://undefined */
const electronBase = () => {
  if (ELECTRON_HOST) return `https://${ELECTRON_HOST}`;
  return window.location.origin;
};

/** chat-api 的 axios baseURL */
export const getChatBaseUrl = () => {
  const path = import.meta.env.VITE_CHAT_URL || "/chat";
  if (/^https?:\/\//i.test(path)) return path;
  return isElectron() ? `${electronBase()}${path}` : path;
};

/** IM SDK 的 apiAddr */
export const getApiAddr = () => {
  const env = import.meta.env.VITE_API_URL;
  if (env) return env;
  return isElectron() ? `${electronBase()}/api` : `${window.location.origin}/api`;
};

/** IM SDK 的 wsAddr（WebSocket 信令） */
export const getWsAddr = () => {
  const env = import.meta.env.VITE_WS_URL;
  if (env) return env;
  if (isElectron()) {
    return `${electronBase().replace(/^http:/, "ws:").replace(/^https:/, "wss:")}/msg_gateway`;
  }
  const protocol = window.location.protocol === "https:" ? "wss" : "ws";
  return `${protocol}://${window.location.host}/msg_gateway`;
};

/**
 * 图片/文件的地址由服务端拼出来，scheme 恒为 http（nginx 到后端是明文），
 * 在 https 页面里会被浏览器当作混合内容直接拦掉，表现为「碎图」。
 * 这里只处理 /object/ 开头的对象地址：保留 path + query，挂到当前 https 源上。
 */
export const normalizeObjectUrl = (url?: string) => {
  if (!url || window.location.protocol !== "https:") return url;
  try {
    const u = new URL(url, window.location.href);
    if (u.protocol === "http:" && u.pathname.startsWith("/object/")) {
      return `${window.location.origin}${u.pathname}${u.search}`;
    }
  } catch {
    // 非法 URL 原样返回
  }
  return url;
};

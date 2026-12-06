import { app } from "electron";
import { join } from "node:path";
import { createMainWindow } from "./windowManage";
import { createTray } from "./trayManage";
import { setIpcMainListener } from "./ipcHandlerManage";
import { setAppGlobalData, setAppListener, setSingleInstance } from "./appManage";
import createAppMenu from "./menuManage";
import { isLinux } from "../utils";
import { getLogger } from "../utils/log";
import { initI18n } from "../i18n";

export const logger = getLogger(join(app.getPath("userData"), `/OpenIMData/logs`));

/**
 * 后端用的是自签名证书（见 openim-electron-demo/config/tls/README.md），
 * Electron 默认会以证书不可信为由拒绝请求，表现为登录不上 / 接口全红。
 * 这里只放行我们自己的服务器地址，其它域名仍走默认校验，不要改成无条件 callback(true)。
 */
const TRUSTED_CERT_HOSTS = ["103.236.80.50", "103.236.80.53", "localhost", "127.0.0.1"];

app.on("certificate-error", (event, _webContents, url, _error, _certificate, callback) => {
  try {
    if (TRUSTED_CERT_HOSTS.includes(new URL(url).hostname)) {
      event.preventDefault();
      callback(true);
      return;
    }
  } catch {
    // URL 解析失败，走默认拒绝
  }
  callback(false);
});

const init = () => {
  initI18n();
  createMainWindow();
  createAppMenu();
  createTray();
  if (process.env.OPENIM_SMOKE_TEST === "1") {
    process.stdout.write("OPENIM_ELECTRON_READY\n");
  }
};

setAppGlobalData();
setIpcMainListener();
setSingleInstance();
setAppListener(init);

app.whenReady().then(() => {
  isLinux ? setTimeout(init, 300) : init();
});

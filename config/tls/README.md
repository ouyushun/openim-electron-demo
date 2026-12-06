# TLS 证书

证书**不在这个目录里**。这里只留说明文档，实际的 `server.crt` / `server.key` 放在仓库外的宿主机目录：

```
/etc/openim/tls/
├── server.crt     644  root:root
└── server.key     600  root:root
```

## 为什么放在仓库外

浏览器只在**安全上下文**（HTTPS 或 localhost）下开放 `getUserMedia`，纯 HTTP 页面拿不到摄像头和麦克风，所以前端必须走 HTTPS，nginx 必须有证书。

但证书是**运行环境物料**，不是代码。放在仓库里会带来三个问题：

1. 每次 `git pull` 都要处理一个未跟踪目录，冲突不断
2. 换服务器、重新 clone 都要手工复制证书
3. 私钥离仓库太近，一次 `git add -f` 就可能泄露

挪到 `/etc/openim/tls/` 之后，代码发布和证书生命周期彻底解耦：换代码不动证书，换证书不动代码。

## 生成

首次部署或 IP 变更时执行一次：

```bash
cd openim-electron-demo
sudo ./scripts/gen-tls-cert.sh
```

脚本默认生成到 `/etc/openim/tls`，覆盖 `103.236.80.50`、`103.236.80.53`、`localhost`、`127.0.0.1`。

指定别的地址：

```bash
sudo ./scripts/gen-tls-cert.sh 10.0.0.5 10.0.0.6
```

脚本已包含 `basicConstraints=critical,CA:TRUE`，这是能把证书导入系统信任库、消掉浏览器警告的前提。**不要手工执行 openssl 命令重签**，容易漏掉这一条。

## 挂载与加载

`open-im-server/docker-compose.yml` 里通过环境变量挂载：

```yaml
volumes:
  - ${TLS_DIR:-/etc/openim/tls}:/etc/nginx/tls:ro
```

`open-im-server/.env` 中定义：

```bash
TLS_DIR=/etc/openim/tls
```

nginx 容器**启动时**读取证书，之后常驻内存。所以：

- 平时重启容器 → 自动加载，无需任何额外操作
- 重签证书后 → 必须 `docker compose restart openim-web-front` 才会生效，光替换文件不行

`config/nginx-web-front.conf` 中的引用：

```nginx
ssl_certificate     /etc/nginx/tls/server.crt;
ssl_certificate_key /etc/nginx/tls/server.key;
```

容器内路径不变，所以改证书位置不需要动 nginx 配置。

## 端口说明

机房对 443 做了拦截（TCP 能连上，TLS 握手被重置），因此对外用 **11002**：

- `docker-compose.yml` 里 `openim-web-front` 同时映射 `443:443` 和 `11002:443`
- nginx 容器内仍监听 443
- 访问地址：`https://<IP>:11002/`
- http 的 11001 会在 nginx 里 301 跳到 `https://<IP>:11002`

## 为什么不用 Let's Encrypt

Let's Encrypt 以及所有公信 CA 都**不给 IP 地址签发证书**，只签域名。当前没有域名，只能用自签。

如果将来接入域名，改动点：

1. 用 certbot 签真证书，放到 `/etc/letsencrypt/live/<domain>/`
2. compose 改挂 `/etc/letsencrypt:/etc/letsencrypt:ro`
3. nginx 的 `ssl_certificate` 指向 `fullchain.pem`（不是 `cert.pem`，否则缺中间证书）
4. `openim-electron-demo/.env` 的 `VITE_APP_BASE_HOST` 改成域名，重新打包 Electron
5. `electron/main/index.ts` 的 `TRUSTED_CERT_HOSTS` 移除该域名——真证书能正常通过校验，留着白名单等于给中间人攻击开口子
6. 配 `certbot renew` 的 deploy hook 自动 `nginx -s reload`

注意：Let's Encrypt 校验需要 80 或 443，当前宿主机 80 未发布、443 被机房拦，实际只能走 DNS-01。

## 客户端信任（消除浏览器警告）

自签证书首次访问会提示不安全，点「高级 → 继续前往」即可使用，功能完全正常。想彻底消掉警告，把证书导入系统信任区：

- 下载：`https://<IP>:11002/server.crt`
- Windows：双击 → 安装证书 → 本地计算机 → 受信任的根证书颁发机构
- macOS：双击 → 钥匙串访问 → 系统 → 始终信任
- iOS：安装描述文件后，**还要**去「设置 → 通用 → 关于本机 → 证书信任设置」打开开关
- Firefox：用自己的证书库，需单独导入
- Android 7+：系统对用户 CA 有限制，可能仍不认，建议直接点「继续前往」

## 已知限制

证书的 SAN 写死了 IP。以下情况必须重签，并同步更新 `electron/main/index.ts` 的 `TRUSTED_CERT_HOSTS`：

- 服务器换了 IP
- 新增内网 IP 访问
- 接入域名

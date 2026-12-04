# TLS 证书说明

浏览器只在**安全上下文**（HTTPS 或 localhost）下开放 `getUserMedia`，纯 HTTP 页面拿不到摄像头和麦克风。
所以前端必须走 HTTPS，nginx 需要一份证书。

## 生成自签名证书

在 `openim-electron-demo/config/tls/` 目录下执行：

```bash
openssl req -x509 -newkey rsa:2048 -nodes -days 3650 \
  -keyout server.key -out server.crt \
  -subj '/CN=103.236.80.50' \
  -addext 'subjectAltName=IP:103.236.80.50,IP:103.236.80.53,DNS:localhost'
```

- `subjectAltName` 必须包含实际访问用的 IP 或域名，否则浏览器会报证书不匹配。
- 证书有效期 10 年，自签名，首次访问需要在浏览器里手动点「高级 → 继续前往」。
- **`server.key` 是私钥，不要提交到 git**（已在 `.gitignore` 中排除）。

## 端口说明

机房对 443 做了拦截（TCP 能连上，TLS 握手被重置），因此对外用 **11002**：

- `docker-compose.yml` 里 `openim-web-front` 映射 `443:443` 和 `11002:443`
- nginx 容器内仍监听 443，第二个 server 块用 `listen 443 ssl`
- 访问地址：`https://<IP>:11002/`
- http 的 11001 会在 nginx 里 301 跳到 `https://<IP>:11002`

## 接入正式域名时

1. 用真实证书替换 `server.crt` / `server.key`（或改用 certbot）
2. `chat/config/chat-rpc-chat.yml` 的 `liveKit.url` 改成 `wss://<域名>`，并重启 chat-rpc
3. nginx 80 端口的 `return 301` 目标改成 `https://<域名>`

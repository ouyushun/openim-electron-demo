#!/usr/bin/env bash
#
# 生成 nginx 用的自签名证书，写到「仓库外」的固定目录。
#
# 设计意图：证书属于运行环境物料，不属于代码。放在仓库里会导致每次 git pull
# 都要处理未跟踪文件，也会让换服务器、重新 clone 变得麻烦。
#
# 只需要在两种情况下执行一次：
#   1. 首次部署
#   2. 对外访问的 IP / 域名变了（SAN 写死在证书里，变了就必须重签）
#
# 用法：
#   ./scripts/gen-tls-cert.sh                          # 默认 IP + /etc/openim/tls
#   ./scripts/gen-tls-cert.sh 10.0.0.5 10.0.0.6        # 指定 IP
#   TLS_DIR=/opt/tls ./scripts/gen-tls-cert.sh         # 指定目录
#   DAYS=730 ./scripts/gen-tls-cert.sh                 # 指定有效期
#
set -euo pipefail

TLS_DIR="${TLS_DIR:-/etc/openim/tls}"
DAYS="${DAYS:-3650}"

# 默认覆盖的地址：命令行参数优先，否则用内置默认值
if [ "$#" -gt 0 ]; then
  IPS=("$@")
else
  IPS=("103.236.80.50" "103.236.80.53")
fi

# 拼 SAN：所有 IP + localhost。现代浏览器完全忽略 CN，只看 SAN。
SAN="DNS:localhost,IP:127.0.0.1"
for ip in "${IPS[@]}"; do
  SAN="${SAN},IP:${ip}"
done

# CN 仅作展示，取第一个 IP
CN="${IPS[0]}"

mkdir -p "$TLS_DIR"
chmod 700 "$TLS_DIR"

if [ -f "$TLS_DIR/server.crt" ]; then
  echo "已存在证书：$TLS_DIR/server.crt，跳过生成。"
  echo "如需重签（例如 IP 变了），先删除后重跑："
  echo "  rm -f $TLS_DIR/server.crt $TLS_DIR/server.key"
  exit 0
fi

# basicConstraints=CA:TRUE 是必须的：没有这一条，把证书导入系统信任库
# 也不会被认可，浏览器警告消不掉。
openssl req -x509 -newkey rsa:2048 -nodes -days "$DAYS" \
  -keyout "$TLS_DIR/server.key" \
  -out    "$TLS_DIR/server.crt" \
  -subj "/CN=${CN}" \
  -addext "basicConstraints=critical,CA:TRUE" \
  -addext "subjectAltName=${SAN}"

chmod 600 "$TLS_DIR/server.key"
chmod 644 "$TLS_DIR/server.crt"
chown root:root "$TLS_DIR/server.key" "$TLS_DIR/server.crt" 2>/dev/null || true

echo
echo "生成完成"
echo "  证书  $TLS_DIR/server.crt"
echo "  私钥  $TLS_DIR/server.key"
echo "  SAN   $SAN"
echo "  有效期 ${DAYS} 天"
echo
echo "让 nginx 加载（容器启动时读取证书）："
echo "  docker compose -f ../open-im-server/docker-compose.yml up -d --force-recreate openim-web-front"

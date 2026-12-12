#!/bin/bash
# Artemis: RealHit — 離線示範啟動器（macOS）
# 雙擊本檔案即可。第一次可能要在「系統設定 › 私隱與安全性」按「仍要開啟」。

cd "$(dirname "$0")" || exit 1

PORT=8080
while lsof -i ":$PORT" >/dev/null 2>&1; do
  PORT=$((PORT + 1))
  if [ "$PORT" -gt 8090 ]; then
    echo "找不到可用端口（8080–8090 都被佔用）。請關閉其他伺服器再試。"
    read -r -p "按 Enter 結束…"
    exit 1
  fi
done

echo "Artemis: RealHit — 離線示範"
echo "網址：http://localhost:$PORT/"
echo "保持此視窗開著；關閉視窗即停止。"
echo

python3 -m http.server "$PORT" --bind 127.0.0.1 &
SERVER_PID=$!
sleep 1
open "http://localhost:$PORT/"

trap 'kill $SERVER_PID 2>/dev/null' EXIT
wait $SERVER_PID

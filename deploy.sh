#!/usr/bin/env bash
# Ubuntu EC2에서 한 번에 설치·실행: bash deploy.sh
set -e
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
sudo npm i -g pm2
sudo setcap 'cap_net_bind_service=+ep' "$(readlink -f "$(command -v node)")"   # 80번 포트를 일반 사용자로 열기
pm2 startOrReload ecosystem.config.js
pm2 save
sudo env PATH="$PATH" pm2 startup systemd -u "$USER" --hp "$HOME" >/dev/null   # 재부팅 후 자동 시작
echo "완료: http://$(curl -s ifconfig.me)"

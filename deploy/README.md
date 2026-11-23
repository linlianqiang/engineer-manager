# 自动部署

PR 执行 npm ci、测试、生产构建；main 推送或手动运行在检查通过后发布到 124.222.78.245 的 /www/wwwroot/web。构建产物保存在 Actions 中。并发发布串行执行；先上传资源再原子替换入口，不删除服务器文件。

在 GitHub 仓库 Settings → Environments 创建 production：
- Secrets DEPLOY_SSH_KEY：专用部署用户的 SSH 私钥。
- Secrets DEPLOY_KNOWN_HOSTS：经过服务器控制台核对指纹的 SSH 主机公钥记录（非默认端口使用 [IP]:端口）。
- Variables DEPLOY_USER：默认 root，可覆盖为具备 /www/wwwroot/web 写权限的 SSH 用户。
- Variables DEPLOY_PORT：SSH 端口，默认 22，宝塔的 8888 是面板端口。
- Variables DEPLOY_HOST：默认 124.222.78.245。

服务器需安装 rsync，将部署公钥加入对应用户的 authorized_keys。宝塔站点根目录设为 /www/wwwroot/web。Nginx 的前端 location / 配置 try_files $uri $uri/ /index.html；/api/ 单独代理到实际后端地址，不能回退 index.html。后端地址确认后再配置代理。

建议为 main 设置分支保护，要求 build 检查通过。回滚可对 main revert 后重新发布。旧哈希资源保留供已打开页面使用，定期清理须避开仍在使用的版本。首次部署后验证登录、API 和路由刷新。

# 自动部署

PR 执行 npm ci、测试、生产构建；main 推送或手动运行在检查通过后发布到 124.222.78.245 的 /www/wwwroot/web。构建产物保存在 Actions 中。并发发布串行执行；先上传资源再原子替换入口，不删除服务器文件。

在 GitHub 仓库 Settings → Environments 创建 production：
- Secret SSH_PRIVATE_KEY：部署私钥。
- Secret SSH_KNOWN_HOSTS：核对过指纹的主机公钥记录，每条独占一行，无反斜杠续行。
- Secret SSH_USER：部署账号，当前为 root。
- Secret SSH_PORT：22（或实际 SSH 端口）。
- Secret SSH_HOST：124.222.78.245。

与后端使用相同名称；必须在本仓库 production 环境重新添加，不会跨仓库继承。旧 DEPLOY_* Secrets/Variables 不再使用。

服务器需安装 rsync，将部署公钥加入对应用户的 authorized_keys。宝塔站点根目录设为 /www/wwwroot/web。Nginx 的前端 location / 配置 try_files $uri $uri/ /index.html；生产构建设置 VITE_API_BASE_URL 为空，登录及业务请求使用同源 /api/ 接口。HTTPS 站点必须配置 location /api/，通过 proxy_pass http://127.0.0.1:8080 转发（端口后不加斜杠，保留 /api 前缀）。不要在生产构建中注入 HTTP 后端地址，否则 HTTPS 页面会被浏览器拦截。

建议为 main 设置分支保护，要求 build 检查通过。回滚可对 main revert 后重新发布。旧哈希资源保留供已打开页面使用，定期清理须避开仍在使用的版本。首次部署后验证登录、API 和路由刷新。

# 🍓 王木木的草莓星愿 · 0 元公网永久上线部署手册

本网站采用 **永久固定网址 PWA + Supabase 免费云端实时同步** 架构：
- **0 元月费、免备案、免审核**；
- **任何手机（苹果/安卓）微信里或浏览器都能直接打开**；
- **以后你更新 100 次功能，网址永远不变，不需要重发二维码**；
- **王木木用手机、你用电脑打开同一个网址**，选对应角色即可实时互通！

---

## 第一步：1 分钟建好免费云端实时数据库（Supabase）

1. 打开 [https://supabase.com](https://supabase.com) 免费注册账号，点击 **New Project** 创建一个新项目（Region 选 Singapore 新加坡，国内手机访问延迟低）。
2. 进入项目左侧 **SQL Editor** → **New query**，把本项目中 `supabase/schema.sql` 的全部内容粘贴进去，点击右下角 **Run**（看到 Success 即可）。
3. 进入左侧 **Project Settings → API**，复制以下两项：
   - **Project URL**（填入 `VITE_SUPABASE_URL`）
   - **anon public key**（填入 `VITE_SUPABASE_ANON_KEY`）

---

## 第二步：3 分钟免费部署永久固定网址（二选一）

### 方案 A：Cloudflare Pages（推荐，国内手机直连快且永久免费）
1. 把本目录上传到你自己的 GitHub 仓库（私有仓库也可以）。
2. 打开 [https://dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages → Create → Pages → Connect to Git**，选择该仓库。
3. 构建设置填：
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. 在 **Environment variables** 添加 3 个变量：
   - `VITE_SUPABASE_URL` = 第一步复制的 URL
   - `VITE_SUPABASE_ANON_KEY` = 第一步复制的 anon key
   - `VITE_ROOM_ID` = `wangmumu-2027`（自定义你们专属房间名）
5. 点击 **Save and Deploy**，1 分钟后就会得到一个永久固定网址（如 `https://wangmumu-2027.pages.dev`）。

### 方案 B：Vercel（同样 0 元，一键导入）
1. 打开 [https://vercel.com](https://vercel.com) 导入 GitHub 仓库，填入同样的 3 个环境变量，点击 **Deploy** 即可。

---

## 第三步：把专属免密码链接发给王木木（变成粉色手机 App！）

1. 你在**电脑浏览器**打开部署好的网址，进入 **「🛡️ 专属陪伴官」**（默认暗号 `5200`）。
2. 点击顶部粉色按钮 **「🔗 复制王木木手机免密码链接」**，直接微信发给王木木。
3. 教她点开后顺手做一次「添加到主屏幕」：
   - **iPhone (Safari)**：底部「分享」→「添加到主屏幕」→ 桌面出现粉色草莓兔 App 图标！
   - **安卓手机**：浏览器右上角「⋮」→「添加到主屏幕 / 安装应用」。
4. 从此：
   - 她周一~周四住校 22:00 下晚自习后点开图标 30 秒晚安打卡；
   - 周五 16:00 回家自动解锁周末黄金副本；
   - 你在电脑上实时看她的番茄钟倒计时、发飘屏夸夸弹幕、盖小红花印章、核销薯片/奶茶/电影票！

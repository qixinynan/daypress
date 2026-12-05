# daypress

一段日常，排成一份自己命名的报纸。Web、Expo 和微信小程序共用生成与校验逻辑。

- **自动整理**：写一段话，也可以用手机键盘的语音输入；daypress 根据原文分段、拟短标题和栏目，不捏造事件。
- **从空白开始**：自己添加栏目。自动整理出的草稿也可以到同一个编辑器里修改。
- **自己命名**：daypress 是应用名，每份报纸都需要用户自行填写报头。可设日期、纸张颜色、文字颜色和强调色，并修改、排序或删除栏目。每栏支持栏目名、标题、正文和一张本机照片。
- **导出与存档**：保存往期，或导出 PNG。无账号、服务器和模型；日记文字和照片在本机处理，不跨设备同步。语音听写由设备键盘提供，不是 daypress 自带的语音服务。
- 每份 1–6 个栏目，报头最多 24 字，栏目名 20 字，标题 48 字，正文 600 字；自动起稿最多 1200 字。

## Web：Next.js + React + Tailwind CSS

建议 Node.js 22 或更新的 LTS 版本。从项目根目录运行：

```sh
npm --prefix next-web ci
npm run dev:web
```

开发服务在 http://localhost:3000 。`npm run build` 将静态导出复制到根目录 `dist/`；`npm start` 在本机 4173 端口预览静态产物。部署时需包含 `_next/`。浏览器通过 Canvas 导出，通过 LocalStorage 存档，空间不足时可先导出 PNG。

## Expo：React Native

```sh
npm run sync:expo
cd expo
npm ci
npx expo start
```

使用与 Expo SDK 54 匹配的开发环境。图片在本机压缩；PNG 由 ViewShot 截取并用系统分享面板保存或转发。云端已构建 iOS 和 Android JavaScript bundle，未做真机和商店验证。

## 微信小程序：Taro + React

```sh
npm --prefix taro ci
npm run build:weapp
```

在微信开发者工具导入 `taro/`（`project.config.json` 指向 `dist/`）。默认是测试 AppID，正式预览或上传需替换成自己的小程序 AppID。照片使用微信本机文件空间；通过 Canvas 2D 生成 PNG 并打开微信图片预览。可执行 `npm --prefix taro run build:h5` 得到浏览器版界面预览，不能替代微信真机测试。

## 结构

- `shared/edition.cjs`：自动整理、严格校验及本地照片格式约束。
- `next-web/`、`expo/`、`taro/`：三端实现。
- `npm test`：测试命名、两种出稿方式共用的生成规则、校验和 Expo 核心同步。

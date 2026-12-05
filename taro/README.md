# daypress · 微信小程序

Taro 4 + React 18。核心从根目录的 `shared/edition.cjs` 构建同步。
可写一段日记，或用手机键盘麦克风口述，再本地生成可编辑草稿；也能从空白开始手工排版。报头名称必填，栏目名称、标题、正文和照片独立编辑，纸张、正文和栏目色可输入 `#RRGGBB`。无需账号、云端日记或模型 API。

```bash
cd taro
npm ci
npm run build:weapp
```

用微信开发者工具导入本目录，工具按 `project.config.json` 读取 `dist/`。默认使用测试 AppID；真实预览、上传及发布需自己的小程序 AppID、隐私声明和相应权限。开发时运行 `npm run dev:weapp`。往期记录使用本地 Taro Storage，照片在本地保存，点「打开 PNG」由微信 Canvas 2D 生成图片，并交给微信图片预览。清除微信存储可能会删掉报纸和照片，建议下载 PNG 留档。

`npm run build:h5` 输出 `dist-h5/`，可在浏览器查看相同的 Taro React 组件，照片先在浏览器本地压缩，不上传。这个预览不代表微信开发者工具或真机测试。

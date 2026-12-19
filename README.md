# 配镜助手 · Eyewear Assistant

**镜选有据**　家长拿到两份报价时，一份只写镜片，另一份已经包含镜架。把两份报价换成整副眼镜的预算，才方便比较真正要付多少钱。配镜助手把筛选条件、候选方案和需要到店核对的项目放在同一页。

> **获奖项目**　2026 年浙江省人工智能竞赛一等奖（第一名） · 2026 年全国 AI+ 信息素养大赛二等奖

[下载源码 ZIP](https://github.com/gonggry/eyewear-assistant/archive/refs/heads/main.zip)　·　[快速开始](#start)　·　[反馈问题](https://github.com/gonggry/eyewear-assistant/issues)　·　[作者的其他作品](https://gonggry.github.io/#work)

![配镜助手的四步表单和示例入口](docs/preview.jpg)

<a id="start"></a>

## 在本机运行

安装 [Node.js](https://nodejs.org/) 24 或更新版本。下载 ZIP 并解压，在能看到 `package.json` 的文件夹里打开终端，依次运行下面的命令。

```sh
npm start
```

打开 [127.0.0.1:4173](http://127.0.0.1:4173/)，点右上角的 **查看方案示例**，无需填写真实验光信息。看到第 4 步“参考方案”后，尝试切换镜架，观察合计价格和候选理由。不要直接双击 HTML，浏览器需要通过本地服务加载数据。

## 一个方案怎么产生

| 环节 | 在哪里看 |
| --- | --- |
| 输入校验、首次验配与资料完整性 | [预检查](src/engine/preflight.mjs) |
| 镜片候选和排序依据 | [推荐规则](src/engine/recommend.mjs) |
| 价格区间与镜架搭配 | [价格计算](src/engine/pricing.mjs) · [镜架选择](src/engine/frames.mjs) |
| 识图与文字解释的可选接口 | [模型适配器](src/model/adapter.mjs) |

规则引擎可在本地运行。开源版未绑定在线服务，验光单识别和生成式问答需要自行配置兼容的浏览器 SDK 和公开参数。不要把服务端密钥放进网页。

## 数据库

随仓库提供 [5,505 条商品记录](js/data/products.json.gz) 和 [26 份知识资料的 1,047 个检索片段](js/data/kb.json.gz)。网页直接读取压缩文件。运行 `node scripts/unpack.mjs` 后，可以在 `exports/` 里查看格式化的 `products.json` 和 `kb.json`。查看[字段及数据说明](docs/data.md)。

价格为历史资料，可能与门店实时售价、配置和加工费用不同。这是比较与沟通工具，不能据此确定处方或替代专业验配。请用虚构数据试用。

## 参与开发

首次开发先运行 `npm ci`，修改 `src/` 后执行 `npm run build`。运行 `npm test` 检查本地修改，提交前请阅读[贡献指南](CONTRIBUTING.md)。原创代码采用 [MIT 许可](LICENSE)。第三方字体使用随附的 [OFL](assets/Noto-Serif-SC-OFL.txt)。产品资料、品牌标识及第三方引用的权利归各自权利人所有。

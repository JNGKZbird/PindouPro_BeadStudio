# 拼豆Pro BeadStudio

> 专业拼豆图纸生成器 — 本地运行，无网络依赖，完全免费。

Professional fuse bead (Perler / Hama / Artkal / Nabbi) pattern designer. Runs entirely offline.

---

## 功能

### 图片转图纸

| 功能 | 说明 |
|------|------|
| 图片导入 | 拖放 JPG/PNG/WebP/BMP，最大 50MB；支持文件选择器和 Ctrl+V 粘贴 |
| 色彩匹配 | CIE Lab 色彩空间 + Delta E 2000 色差公式（自研，无第三方依赖） |
| 抖动算法 | Floyd-Steinberg / Atkinson / 有序抖动（Bayer 4×4），强度可调 |
| 图像调整 | 亮度 / 对比度 / 饱和度实时调节 |
| 简化 | 五级简化，自动合并稀有颜色 |
| 色号系统 | 内置 Perler（105 色）、Hama（92 色）、Artkal S（199 色）、Artkal C（174 色）、Nabbi（33 色）、通用综合（362 色）六大调色板 |
| 珠子样式 | 方珠 / 圆珠 / 中空圆珠三种渲染 |
| 画布交互 | 拖拽平移（带惯性）、Ctrl+滚轮缩放、悬停查看色号+RGB |
| 颜色高亮 | 点击颜色统计或画布珠子，同类珠子保持 100% 不透明，其他淡至 35% |

### 导出

| 格式 | 说明 |
|------|------|
| PNG | 高清位图，2× 超采样，空色块白色背景 |
| CSV | 色号统计清单（BOM 头，Excel 兼容） |
| Python | 自包含脚本，含 numpy 矩阵 + matplotlib 预览图 |
| 项目文件 (.bead) | 完整项目存档，包含原图 base64，可重新打开编辑 |

### 创意工坊

| 功能 | 说明 |
|------|------|
| 绘图工具 | 铅笔 / 画刷（1/3/5 三档 + 方圆形状） / 橡皮擦（1/3/5 三档） / 油漆桶（容差可调） / 直线 / 矩形 / 喷枪（密度+散布可调） |
| 选择工具 | 矩形框选 / 魔术棒（容差可调），选中后 Ctrl+C/V 复制粘贴，支持拖拽移动 |
| 对称模式 | 无 / 水平 / 垂直 / 四象限 / 旋转 4 重 / 旋转 8 重，共 6 种 |
| 图层系统 | 新建 / 删除 / 复制 / 排序 / 可见性 / 锁定 / 合并 |
| 图层混合模式 | 正常 / 正片叠底 / 滤色 / 叠加，不透明度可调 |
| 参考图层 | 将任意图层标记为参考底图，半透明渲染在主内容下方 |
| 渐变填充 | 新绘制的珠子以 cubic ease-out 曲线淡入（300ms），可关闭 |
| 撤销/重做 | 基于变更集的系统，最多 50 步 |

### 蓝图书架

| 功能 | 说明 |
|------|------|
| 项目管理 | 所有保存的图纸列表，自动生成缩略图 |
| 分类标签 | 自定义分类，支持筛选 |
| 首字母排序 | 拼音首字母分组（~3500 常用汉字），侧边快速导航 |
| 搜索 | 名称实时搜索 |
| 影子系统 | 软删除回收站，支持恢复和永久删除 |

### 种子系统

将任意图纸编码为一串文本，直接在社交媒体上分享。

| 格式 | 说明 |
|------|------|
| 短码 | base32768 紧凑编码，前缀 PDB1（图片生成）/ PDW1（创意工坊），自动识别跳转 |
| 助记词 | 原创 64×32 中文意象词表（~800 个自然景物词），人类可读可记忆 |

一张 50×50 的图纸，他人复制粘贴即可还原，无需下载任何文件。

---

## 安装与运行

### 环境要求

- Node.js ≥ 18
- npm ≥ 9
- Windows / macOS / Linux

### 开发模式

```bash
cd Pingdou_app
npm install
node scripts/setup-electron.js    # 下载 Electron 二进制
node scripts/launch-dev.js --dev   # 启动 Vite + Electron
```

### 构建生产版本

```bash
npx vite build
# 输出在 dist/ 目录
```

### 直接运行（已有构建产物）

```bash
node launch.js
```

---

## 技术栈

| 层 | 技术 |
|----|------|
| 桌面壳 | Electron 31 |
| 前端 | React 18 + TypeScript |
| 画布 | Konva (react-konva) |
| 状态管理 | Zustand |
| 样式 | Tailwind CSS |
| 构建 | Vite |
| 色彩科学 | 自研 CIE Lab + Delta E 2000（~150 行） |

---

## 项目结构

```
src/
├── components/          # UI 组件
│   ├── layout/           # AppShell, Toolbar, StatusBar
│   ├── panels/           # Sidebar, ColorSummary, ImageImport, 各种控制面板
│   ├── canvas/           # BeadCanvas（主画布）
│   ├── blueprint/        # 蓝图书架 + 影子系统
│   ├── dialogs/          # ExportDialog, KeyboardHelpDialog
│   └── common/           # ErrorBoundary, AnimatedNumber
├── workshop/            # 创意工坊（独立子系统）
│   ├── canvas/           # WorkshopCanvas
│   ├── tools/            # ToolBar, 工具注册
│   ├── stores/           # 5 个 Zustand stores
│   ├── hooks/            # useDrawingTool
│   ├── lib/              # 算法库（绘图、洪水填充、对称、变换、序列化）
│   ├── panels/           # PaletteBrowser
│   ├── selection/        # SelectionOverlay
│   └── types/            # 工具/图层/选区类型
├── lib/                 # 核心算法库
│   ├── color.ts          # CIE Lab + Delta E 2000
│   ├── bead-pattern.ts   # 图片→图纸转换管道
│   ├── dithering.ts      # 抖动引擎
│   ├── palettes.ts       # 调色板管理
│   ├── seed.ts           # 种子编解码
│   └── pinyin.ts         # 拼音首字母映射
├── store/               # 主 Zustand stores
├── hooks/               # React hooks
├── types/               # TypeScript 类型定义
├── workers/             # Web Worker（颜色量化）
└── assets/              # 调色板 JSON
```

---

## 协议

[Apache License 2.0](LICENSE)

---

## 作者

**JNGKZbird**

# AIoT Hub — 方太供应链 AIoT 总控与三维数字孪生平台

面向智能制造与精益供应链打造的现代化前端总控工作台，采用 **Apple Liquid Glass（液态玻璃拟态）** 极简视觉体系与 **Three.js 1:1 建筑日光级三维数字孪生引擎** 构建。

![总控大盘预览](./docs/screenshots/home-overview.png)

---

## 核心模块架构

### 1. 整体产量与总控首页 (`/`)
- 集团五大整机工厂与电控车间实时产量、当班达成率、`OEE` 与一次交检合格率（`FPY`）环形仪表盘。
- 六大制造单元分时节拍流体曲线监控与跨部门快捷入口。

### 2. 工厂 · 车间 · 业务部门
- **五大整机工厂**（`/unit/elec1` 电器一厂、`/unit/elec2` 电器二厂、`/unit/elec3` 电器三厂、`/unit/gas` 燃气工厂、`/unit/water` 净水工厂）：当班 MES 工单执行进度、物料齐套率监控与产线数字孪生规划位。
- **电控车间 — 专属 PCB / SMT 三维数字孪生**（`/unit/ctrl`）：
  - 1:1 还原自动上板机 → 全自动锡膏印刷与 `3D SPI` → 双机高速贴片机（含前置飞达料盘架，`98,400 CPH`）→ 十温区充氮回流焊炉 → 炉后 `3D AOI` → 三防漆涂覆与气动针床 `FCT` 测试全工序，支持沉金 PCB 拼板与洁净室 AMR 动态流转、炉温热场叠加及 `1×–240×` 倍速回放。
- **品质管理部**（`/unit/quality`）：`IQC / IPQC / FQC / OQC` 四道质量门监控与关键工序 `CTQ & CPK` 受控台账。
- **智能物流仓储 — 1:1 中央立体库三维孪生**（`/logistics`）：
  - 还原 21 排 5 层背靠背高架货架（含斜拉桁架与 4,500+ 瓦楞纸箱托盘）、四轮电动叉车双级液压门架升降存取、53 英尺干线挂车靠台装卸，以及 `SRM` 入厂、`AGV` 厂内配送与 `WMS/TMS` 发运波次管理。

![电控车间 SMT 数字孪生](./docs/screenshots/smt-twin.png)

![中央立体库三维数字孪生](./docs/screenshots/warehouse-twin.png)

**公用工程 · 污水站**（`/wastewater`）沿用仓储和 SMT 的三维场景界面。水流、搅拌、刮泥、气浮刮沫和叠螺脱水随回放时间联动，可切换视角、管线图层和演示工况。布局、设备位号和示例读数取自本机 `wastewater-scada` 项目。`/wastewater?tab=process` 提供可点选的工艺总览和演示测点，可独立于 WebGL 打开。

### 3. 改善与 EHS 类 (`/module/:modKey`)
- **EHS 模块**（`/module/ehs`）：可燃气体联锁、洁净室微正压、焊烟负压、全员 `ESD` 在线接地及安全联锁抽检台账。
- **LCIA 模块**（`/module/lcia`）：`Ø28mm` 铝合金/防静电精益管无动力自働化（Karakuri）标准与工位改善案例集。
- **改善周模块**（`/module/kaizen`）：方太五日精益改善周（Kaizen Blitz）推进法、立项课题前后对比与年化降本档案。

### 4. 硬件标准类 (`/standard/:stdKey`)
- **工业视觉标准**（`/standard/vision`）：集团四级视觉硬件准入白名单矩阵 + 在线视野 `FOV` / 精度 / 定焦镜头焦距自动核算器。
- **工业 PLC 标准**（`/standard/plc`）：集团三级 PLC 主站、工业总线（`PROFINET / EtherCAT / OPC UA`）、`I/O` 命名规范与总线电磁阀岛联调面板。

---

## 技术栈

- **框架**：React 19 + TypeScript + React Router 7 + Vite 6
- **三维引擎**：Three.js（`PCFSoftShadowMap` 建筑日光软阴影、`InstancedMesh` 大规模货架实例化渲染、程序化 PBR 纹理）
- **UI 体系**：Custom CSS Variables（支持浅色液态玻璃 / 深色模式一键切换）+ Lucide Icons

## 本地开发与构建

```bash
# 安装依赖
npm install

# 启动本地开发服务 (默认 http://localhost:5173)
npm run dev

# 生产环境类型检查与打包构建
npm run build
```

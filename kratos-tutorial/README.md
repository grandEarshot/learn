# Kratos 微服务框架完全教程（基于 v3）

> **一套从零到生产的 Kratos 中文教程**：涵盖设计理念、工程结构、核心组件、实战项目、工程取舍与选型对比。
>
> 💡 **推荐阅读方式**：直接双击打开本目录下的 [kratos-tutorial.html](./kratos-tutorial.html) —— **交互图文版（单文件、离线可用）**，含侧边导航、全文搜索、暗色模式、代码一键复制、图表放大，以及 4 个原创交互动画组件（分层请求旅程 / App 生命周期步进器 / 中间件洋葱模型 / 代码生成流水线）。本 Markdown 版为内容源文件。
>
> 基于框架版本：**Kratos v3.0.0**（2026-06-26 发布，import 路径 `github.com/go-kratos/kratos/v3`）
> 官方仓库：<https://github.com/go-kratos/kratos> · 官方文档：<https://go-kratos.dev>
> 教程图表均使用 Mermaid 绘制，可在 GitHub / VSCode / Typora 等支持 Mermaid 的环境中直接渲染；**已渲染好的 PNG 版本**见 [figures.md](./figures.md) 图表索引（图片位于 `assets/` 目录）。

---

## 📚 教程目录

### 第一部分 · 基础认知

| 章节 | 内容 | 核心图表 |
|------|------|---------|
| [第 1 章 认识 Kratos](./01-认识Kratos.md) | 框架定位、设计哲学 8 原则、生态全景、v1→v2→v3 演进 | 框架全景图、演进时间线 |
| [第 2 章 快速开始](./02-快速开始.md) | 环境准备、安装 CLI、创建并运行第一个服务 | 启动流程图 |
| [第 3 章 工程结构与分层架构](./03-工程结构与分层.md) | kratos-layout 目录详解、依赖方向、数据流转 | 分层依赖图、数据流图 |

### 第二部分 · 核心机制

| 章节 | 内容 | 核心图表 |
|------|------|---------|
| [第 4 章 API 定义与 Protobuf](./04-API定义与Protobuf.md) | API-First 思想、google.api.http 注解、代码生成与 API 演进 | 代码生成流水线图 |
| [第 5 章 核心架构与应用生命周期](./05-核心架构与生命周期.md) | kratos.New 全选项、App.Run/Stop、信号与优雅停机 | 生命周期时序图 |
| [第 6 章 传输层：HTTP 与 gRPC](./06-传输层HTTP与gRPC.md) | 双协议统一抽象、Server/Client 选项、路由、流式 SSE/WebSocket | 请求处理时序图 |
| [第 7 章 中间件](./07-中间件.md) | 洋葱模型、内置中间件详解、自定义中间件、selector 选择性挂载 | 洋葱模型图、执行顺序图 |
| [第 8 章 配置管理](./08-配置管理.md) | Source/Watcher 抽象、文件+环境变量、占位符、动态更新 | 配置加载流程图 |
| [第 9 章 依赖注入 Wire](./09-依赖注入Wire.md) | 编译期 DI、ProviderSet、cleanup、错误诊断 | 注入流程图 |

### 第三部分 · 生产实践

| 章节 | 内容 | 核心图表 |
|------|------|---------|
| [第 10 章 服务注册与发现](./10-注册发现与负载均衡.md) | Registrar/Discovery、contrib 注册中心、负载均衡 selector | 注册发现时序图 |
| [第 11 章 数据访问层](./11-数据访问层.md) | data 层设计、Ent/GORM 选型、事务、软删除、错误映射 | 仓储模式图 |
| [第 12 章 错误处理](./12-错误处理.md) | 错误模型四字段、HTTP/gRPC 映射、分层传播 | 错误流转图 |
| [第 13 章 可观测性](./13-可观测性.md) | slog 结构化日志、OpenTelemetry 追踪与指标 | 三支柱架构图 |
| [第 14 章 认证鉴权](./14-认证鉴权.md) | JWT 中间件、签发与校验、公开接口放行、安全清单 | 认证时序图 |
| [第 15 章 测试](./15-测试.md) | 分层测试策略、fake 仓储、契约测试 | 测试金字塔 |
| [第 16 章 部署与 DevOps](./16-部署与DevOps.md) | Docker 多阶段构建、docker-compose、K8s、优雅停机 | 部署流程图 |

### 第四部分 · 深度与实战

| 章节 | 内容 | 核心图表 |
|------|------|---------|
| [第 17 章 工程取舍与框架对比](./17-工程取舍与框架对比.md) | Kratos 优点与代价、与 go-zero/go-micro/gin 等对比、选型决策树 | 选型决策树 |
| [第 18 章 最佳实践与避坑指南](./18-最佳实践与避坑指南.md) | 官方 FAQ 精粹 + 生产级经验清单 | —— |
| [第 19 章 实战：从零构建用户中心](./19-实战用户中心.md) | 完整项目：proto → 分层实现 → JWT → 测试 → Docker | 全项目流程图 |

---

## 🧭 学习路线

```mermaid
flowchart TD
    A["起点：想学 Kratos"] --> B{"你的 Go 基础？"}
    B -->|"刚入门 Go"| A0["先补 Go 基础<br/>goroutine / interface / context"]
    B -->|"熟悉 Go"| C
    A0 --> C["第 1 章 认识 Kratos<br/>建立全局认知"]
    C --> D["第 2 章 快速开始<br/>跑通第一个服务"]
    D --> E["第 3 章 工程结构<br/>理解分层与依赖方向"]
    E --> F{"学习目标？"}

    F -->|"全面掌握"| G["第二部分 核心机制<br/>第 4~9 章"]
    F -->|"尽快上手项目"| H["先跳到第 19 章实战<br/>遇到问题再回查"]

    G --> I["第三部分 生产实践<br/>第 10~16 章"]
    I --> J["第 17 章 工程取舍<br/>知其所以然"]
    J --> K["第 18 章 避坑指南"]
    K --> L["第 19 章 综合实战<br/>交付完整用户中心"]
    H --> L

    style A fill:#e8f4fd
    style L fill:#d4edda
```

---

## 🎯 适合人群

- 有 Go 基础，想进入**微服务 / 云原生**方向的工程师
- 正在做技术选型，想了解 Kratos 的**设计取舍与适用边界**的架构师
- 已在用 Kratos v2，想**平滑迁移到 v3** 的团队

## 📖 阅读约定

- 本教程以 **Kratos v3** 为准；涉及 v2 差异处会明确标注 `⚠️ v2 差异`。
- 所有代码基于 `kratos-layout` 官方模板的分层约定（`api / cmd / internal/{conf,server,service,biz,data}`）。
- 命令均在 Linux/macOS Shell 下演示，Windows 用户使用 Git Bash 或 WSL 等价执行。
- 图表使用 Mermaid：流程图（flowchart）、时序图（sequence）、状态图等；无法渲染时可借助 [mermaid.live](https://mermaid.live) 在线预览。

## 🙏 参考与致谢

- [go-kratos/kratos](https://github.com/go-kratos/kratos) —— 本教程的框架本体（MIT 协议）
- [go-kratos/kratos-layout](https://github.com/go-kratos/kratos-layout) —— 官方项目模板
- [go-kratos/examples](https://github.com/go-kratos/examples) —— 官方示例
- [go-kratos.dev](https://go-kratos.dev) —— 官方文档
- 设计思想受 [go-kit](https://github.com/go-kit/kit)、[go-micro](https://github.com/asim/go-micro)、[go-cloud](https://github.com/google/go-cloud)、[go-zero](https://github.com/zeromicro/go-zero)、[beego](https://github.com/beego/beego) 影响

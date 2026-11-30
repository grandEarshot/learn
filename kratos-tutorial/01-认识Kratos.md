# 第 1 章 · 认识 Kratos

> 学习目标：理解 Kratos 是什么、不是什么；掌握它的设计哲学与生态全景；搞清楚 v1/v2/v3 三个版本的关系；为后续学习建立"全局地图"。

---

## 1.1 一句话认识 Kratos

**Kratos 是一个轻量级、插件化的 Go 微服务框架**，官方口号是：

> *Your ultimate Go microservices framework for the cloud-native era.*
> （云原生时代的终极 Go 微服务框架）

它由 **B 站（bilibili）开源**，目前是 CNCF 生态中最受欢迎的 Go 微服务框架之一（GitHub 26k+ Star）。名字取自希腊神话中的**力量之神 Kratos**（战神奎托斯），寓意"强大而可靠"。

用它一句话概括能力边界：

> Kratos 提供**传输层（HTTP/gRPC）、中间件、配置、日志、注册发现、错误处理、代码生成**这一整套"微服务地基"，而把**数据库、ORM、缓存、消息队列、部署平台**的选择权完整地留给你。

### 1.1.1 它"是什么"，也更重要的是它"不是什么"

| ✅ Kratos 是 | ❌ Kratos 不是 |
|---|---|
| 微服务**工具箱**（toolkit） | 一体化全家桶（像 Spring Cloud 那样绑定大量组件） |
| 一组**小而显式的 API** | 一个让你"少写代码"的黑魔法框架 |
| **Protobuf 优先**的 API 开发框架 | 只能写 RPC 的框架（也支持自由 HTTP） |
| 参考工程结构（kratos-layout）的提供者 | 强制目录结构的独裁者 |
| 核心稳定 + contrib 生态扩展 | 什么组件都塞进 core 的"巨石" |

理解"**工具箱哲学**"是整个教程的钥匙：**Kratos 不要求特定的数据库、ORM、缓存、消息队列、注册中心、配置中心或部署平台**。框架如"插座"，你的基础设施是"插头"。

---

## 1.2 设计哲学：8 条原则

Kratos 官方在设计文档中明确了 8 条原则，它们解释了框架的每一个"奇怪"决定（为什么用 Wire？为什么 v3 换 slog？为什么 JWT 被移出核心？）：

| # | 原则 | 在框架中的体现 |
|---|------|--------------|
| 1 | **Simple（简单）** | 用普通 Go 写代码，不搞反射魔法、不隐藏调用链 |
| 2 | **General（通用）** | 提供可复用的服务能力，不编码某家公司的业务约定 |
| 3 | **Efficient（高效）** | 通过代码生成消灭重复的集成代码（HTTP/gRPC 绑定、DI） |
| 4 | **Stable & Robust（稳定健壮）** | 核心契约可测试；常见失败显式化（超时、优雅停机） |
| 5 | **Performance-conscious（性能自觉）** | 提供合适性能，不依赖晦涩或不安全的编程模式 |
| 6 | **Extensible（可扩展）** | 定义聚焦的小接口（Registrar/Codec/Limiter…），由 contrib 实现 |
| 7 | **Fault-aware（故障意识）** | 超时、限流、熔断、恢复、可观测错误是"一等公民" |
| 8 | **Tool-supported（工具支撑）** | API/配置/DI 均由命令行工具生成，可重复、可审查 |

> 💡 **读法建议**：当你后续在任何地方感觉"Kratos 为什么不直接帮我做 X？"时，答案几乎都在这 8 条里——它选择**显式、可替换、可测试**，而不是**隐式、内置、全自动**。

---

## 1.3 框架全景图

```mermaid
flowchart TB
    subgraph YourApp["你的应用（业务逻辑）"]
        BIZ["biz 层<br/>用例 / 领域对象 / 仓储接口"]
        SVC["service 层<br/>DTO ↔ 领域对象转换"]
        DATA["data 层<br/>仓储实现 / 存储客户端"]
    end

    subgraph KratosCore["Kratos 核心框架（kratos/v3）"]
        APP["kratos.App<br/>生命周期协调器"]
        subgraph TRANSPORT["transport 传输层"]
            HTTP["HTTP Server/Client<br/>(gorilla/mux)"]
            GRPC["gRPC Server/Client"]
        end
        MW["middleware 中间件<br/>recovery / logging / validate / ratelimit /<br/>circuitbreaker / metadata / selector"]
        CONF["config 配置<br/>file / env 源"]
        ERR["errors 错误模型<br/>code / reason / message / metadata"]
        LOG["log 日志<br/>基于标准库 slog"]
        ENC["encoding 编解码<br/>json / protojson / form / yaml"]
        REG["registry 注册发现契约<br/>Registrar / Discovery"]
        SEL["selector 负载均衡<br/>wrr / random / p2c"]
        CLI["kratos CLI<br/>new / run / proto / upgrade"]
    end

    subgraph Contrib["contrib 生态（独立版本化，按需引入）"]
        OT["otel: tracing / metrics / log"]
        JWT["middleware/jwt"]
        REGC["注册中心: etcd / consul / nacos /<br/>kubernetes / polaris / eureka ..."]
        CFGC["配置中心: apollo / nacos / etcd / k8s ..."]
        OTHER["breaker / http2 / zk ..."]
    end

    subgraph Infra["外部基础设施（你自己的选择）"]
        DB[("MySQL / PG / SQLite")]
        CACHE[("Redis")]
        MQ[("Kafka / RocketMQ")]
    end

    APP --> HTTP & GRPC
    HTTP & GRPC -.-> MW
    SVC --> BIZ --> DATA
    DATA --> DB & CACHE & MQ
    APP --> CONF & LOG & ERR & REG
    MW --> OT & JWT
    REG -.-> REGC
    CONF -.-> CFGC
    CLI -.->|"生成代码"| YourApp
```

**读图要点**：

1. 你的业务代码只依赖 Kratos 的小接口（如 `registry.Registrar`），不依赖具体实现（如 etcd client）。
2. contrib 生态是**独立版本化的模块**，用哪个引哪个，未用的组件不会进入你的依赖树。
3. 数据库/缓存/MQ 完全在框架之外，通过 data 层的仓储接口隔离。

---

## 1.4 版本演进：v1 → v2 → v3

```mermaid
timeline
    title Kratos 版本演进时间线
    2019 : Kratos v1 发布 : B 站内部微服务实践开源 : 框架与项目结构强耦合
    2021 : Kratos v2 全新重写 : 借鉴 DDD 与 Clean Architecture : 小核心 + contrib 生态 : 一Protobuf定义同时生成 HTTP 与 gRPC
    2026.06 : Kratos v3.0.0 发布 : 日志切换到标准库 slog : JSON 编解码器拆分(json/protojson) : JWT 移入 contrib : HTTP 流式(SSE/WebSocket) : 默认熔断器去除 aegis 依赖 : 新工程模板(Buf + Ent + Wire)
```

三个版本的关键差异：

| 维度 | v1（2019） | v2（2021，最大存量用户） | v3（2026，本教程基准） |
|------|-----------|------------------------|----------------------|
| 定位 | B 站全家桶风格框架 | 工具箱哲学确立 | 延续工具箱，API 显式化 |
| Import 路径 | `github.com/bilibili/kratos` | `github.com/go-kratos/kratos/v2` | `github.com/go-kratos/kratos/v3` |
| 日志 | 自研 | 自研 `log.Logger` + `log.Helper` + `Valuer` | **标准库 `log/slog`**（v2 的 Helper/Valuer 不再保留） |
| JSON 编解码 | — | `encoding/json` 一个包通吃 | 拆分为 `encoding/json`（标准语义）与 `encoding/protojson`（protobuf JSON 语义），另有 contrib 兼容包 |
| JWT | — | 核心内置 `middleware/auth/jwt` | 移到 `contrib/middleware/jwt/v3`（避免未使用者引入 jwt 依赖） |
| 熔断 | — | 依赖 `aegis` | 内置实现，自定义走 `WithBreakerFactory` |
| HTTP 流式 | — | 不支持 | **SSE（服务端流）/ WebSocket（客户端流与双向流）** |
| 工程模板 | kratos 后台脚手架 | protoc + wire 模板 | **Buf + Ent + Wire** 模板（kratos-layout） |
| 泛型 | — | — | `config.Get[T]` 泛型配置读取 |

> ⚠️ **v2 差异提醒**：网上大量教程基于 v2。本教程以 v3 为准，遇到 v2 与 v3 差异会显式标注。若你在维护 v2 项目，请配合官方迁移文档 `docs/migration/v2-to-v3.md` 阅读。

---

## 1.5 核心特性速览

1. **API First（Protobuf 驱动）**
   一个 `.proto` 服务定义，同时生成 gRPC server/client、HTTP server/client、OpenAPI 文档、错误 reason 常量。API 即契约，前后端与多语言客户端围绕同一契约协作。

2. **统一传输层（Transport）**
   HTTP 与 gRPC 实现同一个 `transport.Server` 生命周期接口；每个请求的 context 中挂有 `transport.Transporter`（提供 kind、operation、header 等）。因此**一套中间件同时服务两种协议**。

3. **可组合中间件**
   `middleware.Middleware` 是一个函数签名，HTTP 与 gRPC（unary）共用；recovery、logging、validate、ratelimit、circuitbreaker、metadata、selector 全部按此抽象实现。

4. **可插拔组件**
   注册中心（Registrar/Discovery）、配置源（config.Source）、编解码器（encoding.Codec）、负载均衡（selector.Selector）、限流器、熔断器工厂——全部是小接口，contrib 提供主流实现。

5. **标准库优先**
   v3 全面拥抱 `log/slog`；错误模型与 `google.rpc.ErrorInfo` 对齐；HTTP 层底层就是 `net/http`（路由用 gorilla/mux），gRPC 层就是 `google.golang.org/grpc`。**学 Kratos 不会废掉你的标准库功夫。**

6. **编译期依赖注入**
   通过 Google **Wire** 在编译期生成 `wire_gen.go`，无运行时反射、无启动期依赖图遍历，编译错误即诊断。

7. **开箱的工程化**
   CLI（`kratos new/run/proto/upgrade`）、Makefile 工作流（`make init/api/config/all/build`）、Dockerfile、单元测试样板、OpenAPI 输出一应俱全。

---

## 1.6 它是怎么诞生的：v1 的教训（为什么会有 v2/v3 的取舍）

官方设计文档直言 v1 的问题：

> v1 框架与项目结构紧耦合，模块难以隔离测试，替换第三方基础设施需要改动业务代码。

于是 v2 借鉴 **DDD（领域驱动设计）与 Clean Architecture（整洁架构）**，确立了一条铁律：

> **依赖方向永远指向内层**：业务规则定义它需要的接口，传输层与基础设施代码在外层实现"适配器"。

这条铁律贯穿整个教程（第 3 章专门展开），也是理解 Kratos 所有工程取舍的根。

---

## 1.7 生态全景

| 项目 | 说明 |
|------|------|
| [go-kratos/kratos](https://github.com/go-kratos/kratos) | 核心框架 + CLI + 生成器（本教程主角） |
| [go-kratos/kratos-layout](https://github.com/go-kratos/kratos-layout) | 官方项目模板（Buf/Wire/Ent/CRUD 示例） |
| contrib 仓库 | 注册中心（etcd/consul/nacos/k8s/polaris/eureka/zookeeper/servicecomb）、配置中心（apollo/nacos/etcd/k8s）、OpenTelemetry（tracing/metrics/log）、JWT、HTTP/2、gorm 等，均为独立 `/v3` 模块 |
| [go-kratos/gateway](https://github.com/go-kratos/gateway) | 独立的 API 网关项目（Kratos 服务不依赖它） |
| [go-kratos/examples](https://github.com/go-kratos/examples) | 官方示例集 |
| aegis | 通用高可用弹性行库（限流/熔断原语），v3 已从核心解耦 |

社区渠道：微信交流群（见仓库 issue #682）、Discord、GitHub Discussions。

---

## 1.8 谁在用 Kratos？适用什么场景？

**典型用户**：B 站、得物、欢聚集团（YY）、斗鱼等大量国内互联网公司（详见官方文档 "Supporting Organizations" 页面）。

**适合**：
- 中大型后端团队做**多服务协作**（gRPC 内部通信 + HTTP 对外暴露是刚需）
- 追求**统一工程规范**与**代码生成提效**的团队
- 云原生部署（K8s）、重视可观测性的场景
- 想保持"框架管地基、业务管业务"边界感的团队

**不太适合**：
- 只有 1~2 个简单 HTTP 接口的小工具（用 Gin/chi 裸写更快）
- 极度厌恶 Protobuf 代码生成流程的团队（API-First 是 Kratos 的核心，绕不开）
- 需要框架"包办一切"（自带上毒瘤式全家桶）的团队

> 📌 更完整的选型对比与决策树见 **第 17 章**。

---

## 1.9 本章小结

- Kratos = **工具箱哲学**的 Go 微服务框架：小核心（传输/中间件/配置/日志/错误/注册发现）+ contrib 生态 + 你的基础设施选择。
- 8 条设计原则解释了一切取舍：**显式优于隐式，可替换优于内置，可测试优于省事**。
- v3（2026-06）是当前主线：slog、JSON 编解码拆分、SSE/WebSocket、contrib JWT、Buf+Ent 模板。
- 依赖方向指向内层（Clean Architecture），这是全教程的第一性原理。

**下一章**：动手安装环境，跑通第一个 Kratos 服务。

---

## 练习

1. 打开 <https://github.com/go-kratos/kratos> 浏览 README 与 `docs/` 目录，找到 v2→v3 迁移文档并速读一遍（不求全懂，知道有什么即可）。
2. 回答：为什么 Kratos 把 JWT 中间件移出核心、放进 contrib？（提示：原则 6 + 减少核心依赖）
3. 你的团队现在用的技术栈里，哪些组件会落在图 1-3 的"外部基础设施"框里？

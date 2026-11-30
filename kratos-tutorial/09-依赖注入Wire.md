# 第 9 章 · 依赖注入 Wire

> 学习目标：理解 Kratos 为什么选编译期 DI；掌握 ProviderSet、Injector、cleanup 的完整用法；掌握四种常见 Wire 错误的诊断方法；理解 Wire 与运行时 DI（Spring 风格）的取舍。

---

## 9.1 为什么 Kratos 选择 Wire？

Kratos 项目模板使用 Google **Wire** 做**编译期**依赖注入。官方定位：

> Wire 读取构造函数和 Provider 集合，生成按依赖顺序调用它们的**普通 Go 代码**。**Kratos 本身在运行时不依赖 Wire。**

两种 DI 路线的对比：

| | 编译期 DI（Wire） | 运行时 DI（Spring/reflection 风格） |
|---|-----------------|-----------------------------------|
| 诊断时机 | **编译失败**（wire build 报错，精确到缺失类型） | 启动失败（运行时才发现缺 bean） |
| 运行时开销 | 零（生成代码就是普通函数调用） | 反射/接口断言开销 |
| 代码可读性 | `wire_gen.go` 可直接阅读调试 | 依赖关系藏在注解/配置里 |
| 灵活性 | 低：不能按运行时条件换实现（需自己写 if） | 高：条件装配、AOP 等花样 |
| 心智负担 | 需要理解 Provider/Injector，改签名要重新生成 | 声明式，上手快 |
| 工具依赖 | 需要 wire CLI 重新生成 | 无 |

Kratos 的取舍逻辑与前几章一致：**显式、可测试、快速失败** > 灵活与省事。这正是设计原则 1（Simple）、4（Stable & Robust）、8（Tool-supported）的体现。

---

## 9.2 三要素：Provider、ProviderSet、Injector

```mermaid
flowchart LR
    subgraph Providers["Provider（构造函数）"]
        P1["NewData(conf.Data, logger)<br/>→ (*Data, func(), error)"]
        P2["NewTodoRepo(data)<br/>→ biz.TodoRepo"]
        P3["NewTodoUsecase(repo)<br/>→ *TodoUsecase"]
        P4["NewTodoService(uc)<br/>→ *TodoService"]
        P5["NewHTTPServer(conf, svc)<br/>→ *http.Server"]
        P6["NewGRPCServer(conf, svc)<br/>→ *grpc.Server"]
        P7["newApp(logger, gs, hs)<br/>→ *kratos.App"]
    end
    subgraph Sets["ProviderSet（按层组织）"]
        S1["data.ProviderSet = NewData, NewTodoRepo"]
        S2["biz.ProviderSet = NewTodoUsecase"]
        S3["service.ProviderSet = NewTodoService"]
        S4["server.ProviderSet = NewHTTPServer, NewGRPCServer"]
    end
    P1 & P2 --> S1
    P3 --> S2
    P4 --> S3
    P5 & P6 --> S4
    S1 & S2 & S3 & S4 --> INJ["Injector：cmd/server/wire.go<br/>wireApp(...)"]
    INJ --> OUT["wire 生成 → wire_gen.go<br/>（按依赖顺序调用构造函数）"]
    style OUT fill:#d4edda
```

### 9.2.1 Provider：构造函数即声明

构造函数通过**参数与返回值**声明依赖，三种返回形态：

```go
// ① 简单构造
func NewTodoUsecase(repo TodoRepo) *TodoUsecase { ... }

// ② 初始化可能失败：(value, error)
func NewData(conf *conf.Data, logger *slog.Logger) (*Data, error) { ... }

// ③ 持有长生命周期资源：(value, cleanup, error)
func NewData(conf *conf.Data, logger *slog.Logger) (*Data, func(), error) {
    client, err := openEntClient(conf)
    if err != nil {
        return nil, nil, err
    }
    d := &Data{db: client}
    return d, func() {              // cleanup：应用停止后关闭连接
        if err := client.Close(); err != nil {
            logger.Error("close database client", "err", err)
        }
    }, nil
}
```

### 9.2.2 ProviderSet：按层组织

每层导出一个集合，建议放在对应构造函数附近：

```go
// internal/data/data.go
var ProviderSet = wire.NewSet(NewData, NewTodoRepo)

// internal/biz/biz.go
var ProviderSet = wire.NewSet(NewTodoUsecase)

// internal/service/service.go
var ProviderSet = wire.NewSet(NewTodoService)

// internal/server/server.go
var ProviderSet = wire.NewSet(NewHTTPServer, NewGRPCServer)
```

两条官方建议：

- **data 构造函数应返回业务仓储接口**（`biz.TodoRepo`），实现依赖倒置——

```go
func NewTodoRepo(data *Data) biz.TodoRepo { return &todoRepo{data: data} }
```

- **避免集合静默构建可变全局状态**。

### 9.2.3 Injector：唯一的"声明点"

```go
// cmd/server/wire.go —— 仅在 wireinject 构建标签下编译
//go:build wireinject

func wireApp(*conf.Server, *conf.Data, *slog.Logger) (*kratos.App, func(), error) {
    panic(wire.Build(
        server.ProviderSet,
        data.ProviderSet,
        biz.ProviderSet,
        service.ProviderSet,
        newApp,
    ))
}
```

要点：

- `panic(wire.Build(...))` **不是运行时代码**——该文件被 `//go:build wireinject` 标签排除出正常构建；
- Wire 用生成的 `wire_gen.go` **替换**它：依次构造 NewData、仓储、用例、服务、传输层，最后调用 newApp；
- **构建失败时生成代码返回错误并清理已创建的资源**。

生成的产物（示意）：

```go
// cmd/server/wire_gen.go —— 由 wire 生成，勿手改
func wireApp(confServer *conf.Server, confData *conf.Data, logger *slog.Logger) (*kratos.App, func(), error) {
    dataData, cleanup, err := data.NewData(confData, logger)
    if err != nil {
        return nil, nil, err
    }
    todoRepo := data.NewTodoRepo(dataData)
    todoUsecase := biz.NewTodoUsecase(todoRepo)
    todoService := service.NewTodoService(todoUsecase)
    grpcServer := server.NewGRPCServer(confServer, todoService)
    httpServer := server.NewHTTPServer(confServer, todoService)
    app := newApp(logger, grpcServer, httpServer)
    return app, func() { cleanup() }, nil
}
```

**这就是全部运行时行为**——没有注册表、没有反射、没有容器，纯函数调用。

---

## 9.3 生成与使用流程

```mermaid
flowchart TD
    A["新增/修改构造函数<br/>或 ProviderSet"] --> B{"生成方式"}
    B -->|"模板工作流"| C["make all<br/>(含 go generate → wire)"]
    B -->|"手动"| D["cd cmd/server && wire"]
    C & D --> E["wire_gen.go 更新"]
    E --> F["go test ./... 验证"]
    F --> G["提交 wire.go 与 wire_gen.go（成对提交）"]

    H["CI 加固"] -.->|"干净环境重新生成并 diff"| G

    style G fill:#d4edda
```

- **不要手动编辑 `wire_gen.go`**；
- 新增构造函数参数或修改 ProviderSet 后运行 `make all`；
- **建议 `wire.go` 与 `wire_gen.go` 一起提交**；CI 中做"干净再生成检查"（重新生成后 diff 必须为空）可以发现未更新的注入器。

### main.go 中的完整消费

```go
func main() {
    // ...加载配置、构建 logger（见第 8 章）
    app, cleanup, err := wireApp(bc.Server, bc.Data, logger)
    if err != nil {
        panic(err)
    }
    defer cleanup()   // App.Run 停止传输并注销服务后，Wire cleanup 再关数据库等资源

    if err := app.Run(); err != nil {
        panic(err)
    }
}
```

> 📌 **cleanup 与 App 停机的顺序**：`app.Run()` 返回前已完成优雅停机（第 5 章）；随后 `cleanup()` 关闭数据库客户端等。这正是"传输停止后再关数据"的正确顺序。构造函数应在**部分初始化后保证清理安全**，并返回有意义的错误而非 panic。

---

## 9.4 接口绑定：wire.Bind

Wire 按类型装配。当你想在 ProviderSet 中同时给出接口与实现：

```go
var ProviderSet = wire.NewSet(
    NewTodoRepoImpl,                      // 返回 *todoRepoImpl
    wire.Bind(new(biz.TodoRepo), new(*todoRepoImpl)),  // 绑定接口→实现
)
```

或更简单——让构造函数直接**返回接口类型**（模板推荐做法）。

---

## 9.5 四种常见生成错误诊断

```mermaid
flowchart TD
    E1["No provider found<br/>（缺供应商）"] --> F1["补进 ProviderSet，<br/>或作为 Injector 输入传入"]
    E2["Multiple providers<br/>（同类型多个供应商）"] --> F2["移除歧义 Provider，<br/>或为不同实现拆分注入器"]
    E3["Interface is not provided<br/>（接口未提供）"] --> F3["构造函数返回接口，<br/>或用 wire.Bind"]
    E4["Initialization cycle<br/>（初始化环）"] --> F4["把共享职责移到接口之后<br/>或改变所有权方向"]

    style E1 fill:#f8d7da
    style E2 fill:#f8d7da
    style E3 fill:#f8d7da
    style E4 fill:#f8d7da
    style F1 fill:#d4edda
    style F2 fill:#d4edda
    style F3 fill:#d4edda
    style F4 fill:#d4edda
```

> ⚠️ **Wire 无法构建运行时依赖循环**——如果 biz 需要 data 又被 data 依赖，说明所有权方向错了，回到第 3 章检查依赖方向。

---

## 9.6 进阶：多实例/多环境注入器

一个仓库常见两种注入器（不同 main 消费）：

```go
//go:build wireinject

// 主服务注入器
func wireApp(*conf.Server, *conf.Data, *slog.Logger) (*kratos.App, func(), error) {
    panic(wire.Build(server.ProviderSet, data.ProviderSet, biz.ProviderSet,
        service.ProviderSet, newApp))
}

// 迁移/工具注入器（复用 data 层，不需要 transport）
func wireMigrate(*conf.Data, *slog.Logger) (*Migrator, func(), error) {
    panic(wire.Build(data.ProviderSet, newMigrator))
}
```

Wire 会为每个 Injector 各生成一段 `wire_gen.go`。这种"**为不同实现拆分注入器**"也是消除 Multiple providers 歧义的官方手段。

---

## 9.7 什么时候不用 Wire？

诚实地说，Wire 不是免费午餐：

| 场景 | 建议 |
|------|------|
| 小工具 / 脚本 | 手写 `NewXxx(NewYyy(...))` 更直接 |
| 需要按运行时条件切换实现（A/B、灰度） | Wire 只解决静态装配；条件逻辑写在构造函数内部或 provider 里 |
| 团队拒绝"生成代码"心智 | Kratos 不强制 Wire——手写 main 装配完全合法（App 只要求传入构建好的 server） |
| 大型多服务仓库 | Wire 反而是优点：每个服务装配图在编译期定型，review 友好 |

> 📌 官方原话：模板是示例而非前提，团队可以改目录、**换依赖注入方式**。Kratos 把装配的选择权留给你——但选 Wire 时，请遵守"生成物不手改 + 成对提交 + CI 再生成检查"的纪律。

---

## 9.8 Wire 与其他层的协作总览

```mermaid
flowchart LR
    CONF["conf.Bootstrap<br/>(第 8 章 config)"] --> WIRE["wireApp()"]
    LOGGER["*slog.Logger<br/>(第 13 章)"] --> WIRE
    WIRE -->|"注入构造函数"| DATA["data.NewData → cleanup"]
    WIRE --> SERVER["server.New{HTTP,GRPC}Server"]
    WIRE --> APP["newApp → *kratos.App"]
    APP --> RUN["app.Run()（第 5 章）"]
    RUN --> CLEAN["defer cleanup()"]

    style WIRE fill:#fff3cd
```

---

## 9.9 本章小结

- Wire = 编译期 DI：生成普通 Go 代码，运行时零依赖；Kratos 不强制使用它。
- 三要素：Provider（构造函数）、ProviderSet（按层）、Injector（唯一声明点，`//go:build wireinject`）。
- cleanup 返回形态保障"传输停止后再关资源"；构建失败自动清理已创建资源。
- 四类生成错误的诊断口诀：缺供应商→补集/输入、多供应商→拆注入器、接口缺失→返回接口或 Bind、循环→改依赖方向。
- 纪律：wire_gen.go 不手改、成对提交、CI 干净再生成检查。

**下一章**：让服务互相找到——注册发现与负载均衡。

---

## 练习

1. 给 `NewTodoUsecase` 增加一个 `Clock` 依赖（函数类型 `func() time.Time`），完成 ProviderSet 修改并重新生成 wire_gen.go，阅读生成的代码。
2. 故意删除 `data.ProviderSet` 中的 `NewData`，运行 `make all`，观察 "No provider found" 的报错信息并修复。
3. 写第二个注入器 `wireMigrate`，只装配 data 层，用于数据库迁移工具。

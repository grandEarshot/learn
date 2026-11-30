# 第 6 章 · 传输层：HTTP 与 gRPC

> 学习目标：掌握 HTTP/gRPC Server 与 Client 的全部常用选项；理解生成绑定与手写路由的分工；掌握流式（SSE/WebSocket）行为；理解 json 与 protojson 两种编解码的取舍。

---

## 6.1 传输层全景

Kratos 围绕**同一个 protobuf 服务契约**提供两种传输：

| | HTTP | gRPC |
|---|------|------|
| 底层 | `net/http` + gorilla/mux | `google.golang.org/grpc` |
| 适合 | 浏览器、公开 JSON API、SSE、WebSocket 客户端 | 服务间通信、unary/流式 RPC、健康检查、reflection |
| 默认超时 | 1s 请求 context 超时 | 1s unary 超时 |
| 生成注册 | `RegisterTodoServiceHTTPServer(srv, svc)` | `RegisterTodoServiceServer(srv, svc)` |
| 生成客户端 | `NewTodoServiceHTTPClient(conn)` | `NewTodoServiceClient(conn)` |

一个服务可以**从同一份实现同时暴露两种协议**（模板即如此）。两种协议的流量与关闭行为相互独立，需分别配置地址与超时。

---

## 6.2 HTTP Server 全选项

```go
// internal/server/http.go
func NewHTTPServer(conf *conf.Server, todo *service.TodoService) *http.Server {
    srv := http.NewServer(
        http.Address(":8000"),            // 监听地址（默认 :0）
        http.Timeout(1*time.Second),      // 请求 context 超时（默认 1s）
        http.Middleware(
            recovery.Recovery(),
            validate.Validator(),
        ),
        // http.Network("tcp"),            // 网络类型，默认 tcp
        // http.TLSConfig(tlsConf),        // 启用 HTTPS
        // http.Listener(l),               // 使用已有 listener
        // http.Endpoint(u),               // 覆盖注册端点
        // http.Filter(corsFilter),        // 原生 net/http 中间件（路由器外）
        // http.RequestDecoder(...),       // 自定义请求解码器
        // http.ResponseEncoder(...),      // 自定义响应编码器
        // http.ErrorEncoder(...),         // 自定义错误编码器
        // http.NotFoundHandler(...),      // 404 处理
        // http.MethodNotAllowedHandler(), // 405 处理
        // http.PathPrefix("/api"),        // 全局路径前缀
    )
    v1.RegisterTodoServiceHTTPServer(srv, todo)
    return srv
}
```

**两类中间件的分工**（重要）：

| 层 | API | 作用域 | 适用 |
|----|-----|--------|------|
| Kratos 中间件 | `http.Middleware(...)` | 标准化 RPC 请求（能拿到 operation） | auth、validate、logging、tracing 等**通用策略** |
| 原生 HTTP 过滤器 | `http.Filter(...)` | 路由器外的 net/http 层 | CORS、静态响应头等 **HTTP 专属逻辑** |

### 6.2.1 生成绑定的请求处理链

以 `GET /v1/todos/{id}` 为例：

```mermaid
sequenceDiagram
    participant C as 客户端
    participant R as gorilla/mux 路由
    participant G as 生成绑定(*_http.pb.go)
    participant M as 中间件链
    participant S as service 实现

    C->>R: GET /v1/todos/abc + JSON body
    R->>G: 匹配注解路由
    G->>G: BindVars(路径) / BindQuery(query) / Bind(body)<br/>按注解需要调用
    G->>M: ctx 中已设置 operation=/todo.v1.TodoService/GetTodo
    M->>S: handler(ctx, req)
    S-->>G: reply, err
    G->>C: 按 Accept 选择 codec 编码响应<br/>Kratos 错误 → code/reason/message/metadata JSON
```

要点：

- 绑定按注解需要调用 `BindVars/BindQuery/Bind/BindForm`，底层 query/form 编码用 `encoding/form`。
- body 解码按 **Content-Type** 选 codec；响应/错误编码按 **Accept** 选，回退 json。
- v3 把 JSON 拆为两种语义（见 6.5 节），**线上 JSON 形状由你选择的 codec 决定**。

### 6.2.2 手写路由：逃生舱与辅助端点

```go
// 路由分组
router := srv.Route("/")
router.GET("/healthz", func(ctx http.Context) error {
    return ctx.JSON(200, map[string]string{"status": "ok"})
})

// http.Context 内嵌 context.Context，提供：
// 输入绑定：BindVars / BindQuery / BindForm / Bind
// 输出方法：Returns / Result / JSON / XML / String / Blob / Stream
```

支持方法：GET、HEAD、POST、PUT、PATCH、DELETE、CONNECT、OPTIONS、TRACE。服务器还提供 `Handle/HandleFunc` 接受原生 `net/http.Handler`。

> 📌 手写路由必须挂在**传给 kratos.App 的同一个 *http.Server** 上；只注册 gRPC 不会注册 HTTP 路由（FAQ 高频 404 根因）。

### 6.2.3 路径构建辅助

```go
path := http.BuildPath("/v1/todos/{id}", &struct {
    ID string `json:"id"`
}{ID: "42"})
// 生成的 HTTP client 内部即用 BuildPath 展开注解路径
```

---

## 6.3 HTTP Client

```go
conn, err := http.NewClient(ctx,
    http.WithEndpoint("http://127.0.0.1:8000"),  // 直连端点
    http.WithTimeout(2*time.Second),             // 默认 2s
    http.WithMiddleware(logging.Client(logger)), // 客户端中间件
    // http.WithTLSConfig(tlsConf),             // 有则 HTTPS，无则 HTTP
    // http.WithUserAgent("my-service/1.0"),
    // http.WithDiscovery(discovery),            // 服务发现（第 10 章）
    // http.WithNodeFilter(filter.Version("v3.0.0")),
    // http.WithSubset(5),                       // 实例子集
    // http.WithBlock(),                         // 等待首次发现成功
    // http.WithRoundTripper(rt),                // 自定义 RoundTripper
)
if err != nil {
    return err
}
defer conn.Close()

client := v1.NewTodoServiceHTTPClient(conn)
todo, err := client.GetTodo(ctx, &v1.GetTodoRequest{Id: id})
```

Call 级选项：`ContentType`、`Accept`、`Operation`、`PathTemplate`、`Header`。

---

## 6.4 gRPC Server 与 Client

### 6.4.1 Server

```go
func NewGRPCServer(conf *conf.Server, todo *service.TodoService) *grpc.Server {
    srv := grpc.NewServer(
        grpc.Address(":9000"),
        grpc.Timeout(1*time.Second),          // unary 超时
        grpc.Middleware(
            recovery.Recovery(),
            validate.Validator(),
        ),
        // grpc.StreamMiddleware(sm),         // 流式 RPC 中间件（unary 中间件不覆盖流！）
        // grpc.TLSConfig(tlsConf),
        // grpc.Listener(l),
        // grpc.Endpoint(u),
        // grpc.Options(grpc.MaxRecvMsgSize(4<<20)), // 原生 grpc.ServerOption
        // grpc.UnaryInterceptor(ic),          // 原生拦截器，附加在 Kratos 拦截器之后
        // grpc.StreamInterceptor(sic),
        // grpc.DisableReflection(),           // 关闭 gRPC reflection
        // grpc.CustomHealth(hs),              // 自行注册健康服务
    )
    v1.RegisterTodoServiceServer(srv, todo)
    return srv
}
```

**默认内置行为**：

- 自动注册标准健康服务（`grpc.health.v1.Health`）：Start 时 SERVING，Stop 时 NOT_SERVING；
- 自动启用 reflection 与 channelz 等 admin 服务（`DisableReflection` 可关闭）；
- 关闭流程：先 `GracefulStop`，context 超时则 `Stop`。

### 6.4.2 Client

```go
// 直连
conn, err := grpc.NewClient(ctx,
    grpc.WithEndpoint("dns:///127.0.0.1:9000"),
    grpc.WithTimeout(2*time.Second),
    grpc.WithMiddleware(logging.Client(logger)),
)

// 服务发现 + 节点过滤（第 10 章展开）
conn, err = grpc.NewClient(ctx,
    grpc.WithEndpoint("discovery:///todo"),
    grpc.WithDiscovery(discovery),
    grpc.WithNodeFilter(selector.Version("v3.0.0")),
    // grpc.WithHealthCheck(false),   // 目标未实现健康检查时禁用（默认开启）
    // grpc.WithOptions(grpc.WithInsecure() 等 DialOption),
)
defer conn.Close()

client := v1.NewTodoServiceClient(conn)
todo, err := client.GetTodo(ctx, &v1.GetTodoRequest{Id: id})
```

默认负载均衡为**加权轮询**，客户端返回前即开始建连。

### 6.4.3 错误往返

Kratos 错误 ↔ gRPC status 自动互转，且 **code、reason、message、metadata 全程保留**（第 12 章）。元数据传播需同时安装 `metadata.Server()` 与 `metadata.Client()`（第 7 章）。

---

## 6.5 JSON 的两种语义：json vs protojson（v3 关键变化）

```mermaid
flowchart TD
    REQ["HTTP 请求 Content-Type"] --> SEL{"codec 协商"}
    SEL -->|"application/json"| JSON["encoding/json<br/>标准库语义"]
    SEL -->|"application/protojson"| PJ["encoding/protojson<br/>protobuf JSON 语义"]
    JSON --> OUT["响应按 Accept 协商<br/>未匹配回退 json"]
    PJ --> OUT

    style JSON fill:#e8f4fd
    style PJ fill:#fff3cd
```

| | `encoding/json`（名 `json`） | `encoding/protojson`（名 `protojson`） |
|---|---|---|
| 输入类型 | 任意 Go 值（支持 json.Marshaler） | 仅 `proto.Message` |
| 字段名 | json tag / Go 字段名 | proto 字段的 JSON 名（camelCase） |
| 枚举 | 数字 | 枚举名字符串 |
| 未填充字段 | 按 tag（omitempty） | 默认输出未填充字段（可配置 EmitUnpopulated） |
| unknown 字段 | 由标准库行为决定 | 解码默认丢弃 |

用法——**按公开契约显式导入**（v2 的单一 json 包同时处理两种语义，v3 刻意拆开）：

```go
import (
    _ "github.com/go-kratos/kratos/v3/encoding/json"      // 标准 JSON
    _ "github.com/go-kratos/kratos/v3/encoding/protojson" // protobuf JSON
)
```

迁移期兼容包：`contrib/encoding/json/v3`（以 `json` 名称提供 v2 的混合行为；若与核心 json 同时注册，**后导入者覆盖先导入者**——不要无意注册两个）。

> ⚠️ `protojson.MarshalOptions/UnmarshalOptions` 是包级全局变量：在并发请求开始前一次性配置好，运行中修改会导致输出不一致。

选择建议：对外暴露给非 protobuf 客户端（浏览器）的 API 通常用 **json**；需要与 protobuf 生态（如 grpc-gateway 语义、well-known types 规范序列化）对齐时用 **protojson**。**这个选择改变线上字节，属于契约决策，需用 HTTP 契约测试覆盖**。

---

## 6.6 流式：SSE 与 WebSocket（v3 新能力）

v3 HTTP 生成器支持全部四种 RPC 形态：

| RPC 形态 | HTTP 映射 | 说明 |
|----------|----------|------|
| Unary | 普通 JSON 请求/响应 | —— |
| Server-streaming | **SSE**（`text/event-stream`） | 只发 message 事件，客户端只能收 |
| Client-streaming | **WebSocket** | 双向消息通道 |
| Bidirectional | **WebSocket** | 双向 protobuf 消息 |

proto 写法（与 gRPC 完全一致）：

```protobuf
// 服务端流 → HTTP 下是 SSE
rpc WatchTodos (WatchTodosRequest) returns (stream TodoEvent) {
  option (google.api.http) = { get: "/v1/todos/watch" };
}

// 双向流 → HTTP 下是 WebSocket
rpc SyncTodos (stream SyncTodoRequest) returns (stream TodoEvent) {
  option (google.api.http) = { post: "/v1/todos/sync" body: "*" };
}
```

> 📌 注意：SyncTodos 注解写的是 `post`，但生成的路由实际注册为 **GET**（WebSocket 升级必须是 GET）。

生成的接口保留类型化的 `Send/Recv` 方法，因此**一份服务实现同时服务 HTTP 与 gRPC**：

```go
func (s *TodoService) WatchTodos(req *v1.WatchTodosRequest, stream v1.TodoService_WatchTodosServer) error {
    for event := range s.uc.Subscribe() {
        if err := stream.Send(&v1.TodoEvent{...}); err != nil {
            return err
        }
    }
    return nil
}
```

**流式的生命周期注意**（官方强调）：

1. HTTP 服务器在流建立后**脱离**普通请求的 deadline 与取消机制——长连接流必须**自行管理生命周期**（显式设置 deadline、监听 ctx 取消、清理资源）。
2. gRPC 流不自动获得 unary 超时；`StreamMiddleware` 与 `WithStreamMiddleware` 独立于 unary 中间件（FAQ 高频坑："中间件对流式 gRPC 不生效"）。
3. 关闭客户端连接会终止该连接上的所有流；服务端优雅关闭会等待活跃 RPC，直到应用关闭 context 过期。

---

## 6.7 编解码器注册表（encoding）

codec 全局注册表把**小写内容子类型**映射到 `encoding.Codec`：

```go
type Codec interface {
    Marshal(v any) ([]byte, error)
    Unmarshal(data []byte, v any) error
    Name() string     // 会成为 HTTP content subtype！改名 = 线上契约变更
}
```

- 通过 blank import 自动注册（HTTP/gRPC transport 包已带入）：`form`、`json`、protobuf 二进制、`protojson`、`xml`、`yaml`。
- `encoding.RegisterCodec`：nil codec 或空名称会 panic；**重复注册同名会静默替换**（后导入者胜）。
- 自定义 codec 示例：

```go
type textCodec struct{}

func (textCodec) Name() string { return "plain" }
func (textCodec) Marshal(v any) ([]byte, error) { return []byte(fmt.Sprint(v)), nil }
func (textCodec) Unmarshal(data []byte, v any) error {
    return fmt.Errorf("plain decoding is not implemented for %T", v)
}

func init() { encoding.RegisterCodec(textCodec{}) }
```

- 未注册的 Content-Type → Bad Request，reason 为 `CODEC`；空 body 合法。
- `google.api.HttpBody` 响应可绕过结构化编码，按自带 content type 原样输出（文件下载等场景）。

---

## 6.8 双协议如何选？

```mermaid
flowchart TD
    Q["新接口对外暴露"] --> W{"消费者是谁？"}
    W -->|"浏览器 / 第三方 / 移动端"| HTTP["走 HTTP（google.api.http 注解）"]
    W -->|"内部服务（Go/多语言）"| GRPC["走 gRPC"]
    W -->|"两者都要"| BOTH["一次 proto 定义<br/>两个协议自动获得"]
    BOTH --> TIP["不同协议独立配置地址/超时/TLS<br/>用契约测试守护两个协议的行为"]
    style BOTH fill:#d4edda
```

工程取舍：

- **只写一个协议也成立**：只注册 HTTP server 或只注册 gRPC server 都完全合法。
- **双协议的代价**：两个监听器、两套超时/TLS 运维、契约测试×2；收益：一份实现、一份契约、浏览器与内部 RPC 通吃。
- gRPC 天然适合高频内部调用；HTTP 生态（CDN、网关、监控工具）对浏览器友好。

---

## 6.9 本章小结

- HTTP/gRPC 实现**同一 transport.Server 生命周期**，一份 proto 双协议绑定；中间件看到统一 operation。
- HTTP：Kratos 中间件 vs 原生 Filter 两层分工；手写路由是逃生舱，须挂在同一 *http.Server。
- gRPC：默认注册健康检查 + reflection；unary 与流式中间件相互独立。
- v3 拆分 json/protojson 编解码器——JSON 语义成为显式契约决策。
- v3 流式：服务端流→SSE，客户端流/双向→WebSocket；流的 deadline 与取消需自行管理。

**下一章**：中间件——Kratos 弹性与策略体系的核心。

---

## 练习

1. 给服务同时注册 HTTP 与 gRPC，分别用 curl 和 grpcurl 调用同一个方法，对比响应 JSON 形状。
2. 在 main 中导入 protojson codec，观察 `created_at`（Timestamp）的序列化差异。
3. 给 WatchTodos 实现 SSE 服务端，用 `curl -N http://127.0.0.1:8000/v1/todos/watch` 验证事件流。

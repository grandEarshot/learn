# 第 4 章 · API 定义与 Protobuf

> 学习目标：掌握 Kratos "API First" 的开发流程；会用 `google.api.http` 注解同时定义 HTTP 与 gRPC；理解代码生成流水线与产物；掌握 API 演进的兼容性规则。

---

## 4.1 API-First：Kratos 的核心思想

传统开发流程（Code-First）和 Kratos 的流程（API-First）对比：

```mermaid
flowchart LR
    subgraph CodeFirst["❌ Code-First（传统）"]
        A1["手写 HTTP Handler"] --> A2["手写 gRPC Handler"] --> A3["手写参数校验"] --> A4["手写接口文档<br/>（很快过时）"] --> A5["对接前端/多语言客户端"]
    end
    subgraph ApiFirst["✅ API-First（Kratos）"]
        B1["编写 .proto<br/>（契约先行）"] --> B2["make api<br/>代码生成"] --> B3["自动获得：<br/>gRPC server/client<br/>HTTP server/client<br/>OpenAPI 文档<br/>错误 reason 常量"] --> B4["实现 service 层<br/>（翻译官）"] --> B5["对接前端/多语言客户端"]
    end
    style CodeFirst fill:#f8d7da
    style ApiFirst fill:#d4edda
```

官方表述：*"API 定义与生成"意味着一个 RPC 定义可同时产出 gRPC 与（带 `google.api.http` 注解时）HTTP 绑定。**API 即契约**，前端、移动端、其他服务围绕同一份契约协作。*

---

## 4.2 一个完整的 proto 文件

```protobuf
// api/todo/v1/todo.proto
syntax = "proto3";

package todo.v1;                          // ① 包名即版本：不兼容变更加包版本

import "google/api/annotations.proto";    // ② HTTP transcoding 注解
import "google/api/field_behavior.proto"; // ③ 字段行为（REQUIRED 等）

option go_package = "example.com/todo/api/todo/v1;v1";  // ④ 生成代码的 Go 包

// TodoService 管理 Todo 资源。
service TodoService {
  // GetTodo 按 ID 获取 Todo。
  rpc GetTodo (GetTodoRequest) returns (Todo) {
    option (google.api.http) = { get: "/v1/todos/{id}" };      // ⑤ HTTP 映射
  }

  rpc CreateTodo (CreateTodoRequest) returns (Todo) {
    option (google.api.http) = {
      post: "/v1/todos/create"
      body: "*"                                                // ⑥ 整个 body 映射到请求
    };
  }

  rpc UpdateTodo (UpdateTodoRequest) returns (Todo) {
    option (google.api.http) = {
      put: "/v1/todos/update"
      body: "todo"                                             // ⑦ body 只映射 todo 字段
    };
  }

  rpc DeleteTodo (DeleteTodoRequest) returns (google.protobuf.Empty) {
    option (google.api.http) = { delete: "/v1/todos/{id}" };
  }

  // 服务端流：HTTP 下映射为 SSE（v3 新能力）
  rpc WatchTodos (WatchTodosRequest) returns (stream TodoEvent) {
    option (google.api.http) = { get: "/v1/todos/watch" };
  }
}

message GetTodoRequest {
  string id = 1 [(google.api.field_behavior) = REQUIRED];      // ⑧ 必填标注
}

message Todo {
  string id = 1;
  string title = 2;
  string content = 3;
  string status = 4;
  google.protobuf.Timestamp created_at = 5;
}
```

**逐条解释**：

| 标注 | 说明 |
|------|------|
| ① `package todo.v1` | 生成的 gRPC 路径为 `/todo.v1.TodoService/GetTodo`。包名 + 服务名 + 方法名 + 字段号 + 字段类型都是**公开契约**，必须保持稳定 |
| ② annotations | 由 `buf.build/googleapis/googleapis` 远程依赖提供（`buf.yaml` 声明），不是手写 proto 文件 |
| ⑤ HTTP 注解 | RESTful 风格：`get:/v1/todos/{id}` 把路径变量映射到请求字段 |
| ⑥ `body: "*"` | POST 请求整个 JSON body 解码到请求消息 |
| ⑦ `body: "todo"` | body 只包含 `todo` 字段（常见于 update，配合 FieldMask 做部分更新） |
| ⑧ field_behavior | 声明必填字段；注意 v3 的 validate 中间件不会自动处理它，需在 server 里叠加 `fieldbehavior.ValidateRequiredFields`（见第 7 章） |

生成产物对应的 URL 与 operation：

| 协议 | 路由 / 路径 | 规范操作名（operation） |
|------|------------|------------------------|
| HTTP | `GET /v1/todos/{id}` | `/todo.v1.TodoService/GetTodo` |
| gRPC | `todo.v1.TodoService/GetTodo` | `/todo.v1.TodoService/GetTodo` |

> 💡 **operation 是中间件与 selector 的作用对象**（第 7 章），它不依赖 HTTP 路由形态——同一个 RPC 在 HTTP 下路径是 `/v1/todos/{id}`，但中间件看到的 operation 始终是 `/todo.v1.TodoService/GetTodo`。

---

## 4.3 代码生成流水线

```mermaid
flowchart TB
    subgraph Input["输入"]
        P["api/**/*.proto<br/>（你的 API 定义）"]
        CP["internal/conf/conf.proto<br/>（配置定义）"]
        BUF["buf.yaml<br/>模块与远程依赖(googleapis)"]
        GEN["buf.gen.yaml / buf.gen.config.yaml<br/>生成器版本锁定"]
    end

    subgraph Make["make api（Buf 驱动）"]
        BUFGEN["buf generate"]
        G1["protoc-gen-go → *.pb.go"]
        G2["protoc-gen-go-grpc → *_grpc.pb.go"]
        G3["kratos HTTP 生成器 → *_http.pb.go<br/>(含 google.api.http 路由注册)"]
        G4["OpenAPI 生成器 → openapi.yaml"]
        G5["错误 reason → 枚举常量"]
    end

    subgraph Other["make config / make all"]
        WIREGEN["wire → wire_gen.go"]
        ENTGEN["ent → Ent 代码"]
    end

    P & BUF & GEN --> BUFGEN --> G1 & G2 & G3 & G4 & G5
    CP -->|"make config"| G1
    G1 & G2 & G3 -.->|"make all: go generate"| WIREGEN
    ENTGEN -.-> WIREGEN

    style Make fill:#e8f4fd
```

**产物清单与规则**（全部视为"输出"，不手改）：

| 文件 | 内容 | 改动源头 |
|------|------|---------|
| `*.pb.go` | message 定义、序列化、`Validate()`（若启用） | proto |
| `*_grpc.pb.go` | gRPC server 接口 + client stub | proto |
| `*_http.pb.go` | HTTP 路由注册 + HTTP client stub（Kratos 生成器） | proto + `google.api.http` 注解 |
| `openapi.yaml` | API 文档（给前端/联调用） | proto + 注释 |
| `wire_gen.go` | Wire 注入结果 | 构造函数 / ProviderSet |
| Ent 输出 | 数据层代码 | Ent schema |

命令与时机：

```bash
make api      # 改了 API proto 后
make config   # 改了 conf.proto 后
make all      # 改了构造函数/ProviderSet/Ent schema 后（或拿不准时全量重生成）
go test ./... # 生成后跑测试，检查编译与行为
```

---

## 4.4 HTTP 路由注解速查

| 模式 | proto 写法 | 对应 HTTP |
|------|-----------|-----------|
| GET + 路径变量 | `get: "/v1/todos/{id}"` | 路径参数映射到 `id` 字段 |
| POST 全 body | `post: "/v1/todos/create" body: "*"` | JSON body → 请求消息 |
| PUT 部分 body | `put: "/v1/todos/update" body: "todo"` | body 只映射 `todo` 字段，其余从 query |
| PATCH | `patch: "/v1/todos/{todo.id}" body: "todo"` | 部分更新 |
| DELETE | `delete: "/v1/todos/{id}"` | 删除 |
| 自定义方法 | `post: "/v1/todos/{id}:undelete"` | AIP-136 风格的动词接口 |
| 追加 query | `additional_bindings { ... }` | 同一 RPC 多种路由 |

**路由是公开 API 的一部分**：保留既有路径，谨慎添加新绑定。字段在路径中时使用其 JSON 名称。

---

## 4.5 命名规范与注释

官方 Protobuf Guideline 的要点：

1. **消息**用清晰名词（`Todo`、`CreateTodoRequest`），**方法**用动词-名词（`GetTodo`、`CreateTodo`），**集合字段**用复数（`todos`）。
2. **给导出的 service、method、message、field 写注释**——生成器会用它们生成 OpenAPI 文档。注释即文档源。
3. `go_package` 保持稳定，且指向生成的 API 包（而非内部实现包）。
4. 参考标准：[Google API Improvement Proposals（google.aip.dev）](https://google.aip.dev)——Kratos 模板中的分页（`page_size`/`page_token`/`filter`/`order_by`）、部分更新（FieldMask）、自定义方法（`:verb`）都遵循 AIP。

---

## 4.6 API 演进：兼容性规则（生产必读）

```mermaid
flowchart TD
    CHANGE["想改 API"] --> KIND{"变更类型？"}
    KIND -->|"新增可选字段"| OK1["✅ 兼容：直接加字段号"]
    KIND -->|"新增方法"| OK2["✅ 兼容：谨慎添加，保留既有路由"]
    KIND -->|"改字段类型 / 复用字段号"| NO1["❌ 破坏性"]
    KIND -->|"删字段"| NO2["❌ 需 reserved"]
    KIND -->|"改 HTTP 路径"| NO3["❌ 破坏性：路径也是契约"]
    NO1 & NO2 --> RES["reserved 保留字段号与名称<br/>或新建 api/todo/v2 包"]
    NO3 --> KEEP["保持旧路径 + 可加 additional_bindings"]

    style OK1 fill:#d4edda
    style OK2 fill:#d4edda
    style NO1 fill:#f8d7da
    style NO2 fill:#f8d7da
    style NO3 fill:#f8d7da
```

写法示例：

```protobuf
message Todo {
  string id = 1;
  string title = 2;
  // v2 删除了 content 字段（字段号 3）
  reserved 3;
  reserved "content";
  string status = 4;
}
```

> ⚠️ **错误 reason 也是契约**：错误 reason 枚举定义放在暴露它的 API 包旁边；客户端会基于 `reason` 做程序化分支（第 12 章）。kratos-layout 用 `ErrorReason` proto 枚举并通过 `make api` 生成；如果你选择独立的错误生成器（如 protoc-gen-go-errors），需自行在 Buf 生成配置中添加。

---

## 4.7 用 CLI 加速：kratos proto 子命令

```bash
# 在 api/<模块路径> 下生成 proto 模板（层级式路径）
kratos proto add api/helloworld/v1/greeter.proto

# 调用配置好的 protoc 工作流生成代码
kratos proto client api/helloworld/v1/greeter.proto

# 在 internal/service 生成服务实现脚手架
kratos proto server api/helloworld/v1/greeter.proto --target-dir internal/service
```

> ⚠️ 这些命令是**辅助脚手架**，不能替代布局的 `make api` / `make all` 完整工作流（尤其在你使用 Buf 的模板中）。

---

## 4.8 逃生舱：什么时候不用 Protobuf？

Kratos 为非 protobuf 场景留了两条**设计内的逃生舱**：

1. **手写路由**：`http.Server` 的 `Route()` 支持 GET/POST/... 与 `http.Context`（第 6 章），适合健康检查、文件下载等非契约端点。
2. **原生 handler**：`http.Server` 提供 `Handle/HandleFunc` 直接挂 `net/http.Handler`；`http.Filter` 挂原生中间件。

但**公开 API 请坚持 proto**——逃生舱是给边缘场景的，不是给偷懒的。

---

## 4.9 本章小结

- API-First = **契约先行 + 代码生成**：一份 proto 同时产出 gRPC、HTTP、OpenAPI、错误 reason。
- `google.api.http` 注解让同一个 RPC 拥有 RESTful 路由；operation（`/package.Service/Method`）是中间件的统一作用对象。
- 生成文件是输出不是源码：改 proto → `make api` → 提交生成物。
- 兼容性三守护：字段号、HTTP 路径、错误 reason；破坏性变更走版本化（v2 包）。

**下一章**：进入框架心脏——`kratos.New`、应用生命周期与传输抽象。

---

## 练习

1. 给模板的 TodoService 增加 `rpc UndeleteTodo`（AIP 自定义方法风格 `POST /v1/todos/{id}:undelete`），运行 `make api`，检查生成的路由注册代码。
2. 用浏览器或 Postman 打开生成的 `openapi.yaml`（导入 Swagger UI），验证注释生成的文档质量。
3. 给 `Todo` 消息新增字段并 `reserved` 一个旧字段号，确认 `make api` 后编译与测试仍通过。

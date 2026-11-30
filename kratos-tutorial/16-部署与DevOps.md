# 第 16 章 · 部署与 DevOps

> 学习目标：掌握官方 Dockerfile 与多阶段构建；掌握 docker-compose 本地环境；掌握 K8s 部署要点（探针、优雅停机、StopTimeout 与宽限期）；掌握 CI 检查清单。

---

## 16.1 构建与部署全景

```mermaid
flowchart LR
    A["git push"] --> B["CI: make all + 再生成检查<br/>go vet + go test -race + 契约测试"]
    B --> C["make build<br/>版本取自 Git → bin/"]
    C --> D["docker build 多阶段<br/>golang:1.25 → debian:stable-slim"]
    D --> E["镜像仓库"]
    E --> F["K8s Deployment<br/>探针 + 优雅停机"]
    F --> G["SIGTERM → kratos.App<br/>注销实例 → 等待在途请求 → 退出"]
    style G fill:#d4edda
```

---

## 16.2 官方 Dockerfile（逐行解读）

```dockerfile
# ---------- 阶段 1：构建 ----------
FROM golang:1.25 AS builder

COPY . /src
WORKDIR /src

# make build = go build，版本号取自 Git，产物写入 bin/
RUN make build

# ---------- 阶段 2：运行 ----------
FROM debian:stable-slim

# 运行时最小依赖：CA 证书（TLS 客户端必需）
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates netbase \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /src/bin /app
WORKDIR /app

EXPOSE 8000 9000
VOLUME /data/conf

# exec form：信号直达进程，优雅停机才能生效！
CMD ["./server", "-conf", "/data/conf"]
```

**六个关键细节**（官方生产建议展开）：

1. **exec-form CMD**：`CMD ["./server", ...]` 而非 `CMD ./server ...`——shell form 会经 `/bin/sh` 包装，**SIGTERM 被吞**，优雅停机失效（第 5 章的信号处理在此兑现）。
2. **固定版本镜像**：按供应链策略固定 builder 与 runtime 镜像版本并扫描镜像；代理用组织批准的 Go module proxy。
3. **非 root 运行**：权限允许时加 `USER` 指令。
4. **TLS 客户端需要 CA 证书**：`ca-certificates` 是 minimum set；仅在需要本地时区时加 timezone 数据。
5. **不要把 Go module cache 复制进 runtime 阶段**——多阶段天然隔离。
6. **多架构流水线**：显式指定目标平台构建（buildx --platform）。

---

## 16.3 本地构建与运行

```bash
docker build -t todo-service .

docker run --rm \
  -p 8000:8000 \
  -p 9000:9000 \
  -v "$PWD/configs:/data/conf:ro" \
  -e KRATOS_DATABASE_SOURCE='app:secret@tcp(host.docker.internal:3306)/todo?parseTime=True' \
  todo-service
```

配置注入链（第 8 章兑现）：`KRATOS_DATABASE_SOURCE` → 根键 `DATABASE_SOURCE` → 匹配 config.yaml 中 `${DATABASE_SOURCE:...}` 占位符。

> ⚠️ 容器内 `127.0.0.1` 指容器自身——数据库地址用 Compose 服务名 / K8s Service 名 / `host.docker.internal`；**凭证放部署密钥系统**，不进镜像与提交的配置。

### docker-compose 本地环境

```yaml
# docker-compose.yml
services:
  mysql:
    image: mysql:8
    environment:
      MYSQL_ROOT_PASSWORD: root
      MYSQL_DATABASE: todo
    ports:
      - "3306:3306"

  todo:
    build: .
    ports:
      - "8000:8000"
      - "9000:9000"
    environment:
      KRATOS_DATABASE_SOURCE: root:root@tcp(mysql:3306)/todo?timeout=5s&parseTime=True&loc=Local&charset=utf8mb4
      KRATOS_LOG_LEVEL: INFO          # 可选：日志级别走环境源
    depends_on:
      - mysql
```

---

## 16.4 K8s 部署要点

### 16.4.1 Deployment 骨架

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: todo-service
spec:
  replicas: 3
  template:
    spec:
      terminationGracePeriodSeconds: 30     # 平台宽限期
      containers:
        - name: todo
          image: registry.example.com/todo:1.4.2
          ports:
            - name: http
              containerPort: 8000
            - name: grpc
              containerPort: 9000
          env:
            - name: KRATOS_DATABASE_SOURCE
              valueFrom:
                secretKeyRef: { name: todo-db, key: dsn }   # 凭证进 Secret
          readinessProbe:                                  # 就绪：是否接流量
            httpGet: { path: /healthz, port: 8000 }
            initialDelaySeconds: 2
            periodSeconds: 5
          livenessProbe:                                   # 存活：是否重启
            httpGet: { path: /healthz, port: 8000 }
            initialDelaySeconds: 10
            periodSeconds: 10
          resources:
            requests: { cpu: 100m, memory: 128Mi }
            limits:   { cpu: "1",  memory: 512Mi }
---
apiVersion: v1
kind: Service
metadata:
  name: todo-service
spec:
  selector: { app: todo-service }
  ports:
    - name: http
      port: 8000
    - name: grpc
      port: 9000
```

### 16.4.2 优雅停机：与 K8s 的时序配合

```mermaid
sequenceDiagram
    autonumber
    participant K8s as K8s 滚动更新
    participant P as Pod
    participant APP as kratos.App
    participant EP as Endpoints(摘除)

    K8s->>P: 更新 Pod 模板 → 旧 Pod Terminating
    K8s->>EP: 从 Service Endpoints 摘除 Pod（与 SIGTERM 并发进行）
    K8s->>P: 发 SIGTERM
    P->>APP: 信号触发 Stop
    APP->>EP: （kratos）Deregister 实例（若走注册中心）
    APP->>APP: BeforeStop 钩子
    APP->>APP: 取消 context，servers 带 StopTimeout 完成在途请求
    APP->>APP: AfterStop → 进程退出
    Note over K8s,P: terminationGracePeriodSeconds=30<br/>必须 > kratos.StopTimeout
```

官方要点：

- `kratos.StopTimeout` **必须小于**平台宽限期（`terminationGracePeriodSeconds`），否则被 SIGKILL 强杀，在途请求与 cleanup 全部丢失；
- gRPC 默认注册标准健康服务（Start=SERVING，Stop=NOT_SERVING），gRPC 类 readiness 探针可直接用它；
- HTTP readiness 路由按需添加（`/healthz`）；**关停时先从发现中摘除实例并使 readiness 失败**——框架的"先注销后取消"顺序正好匹配；
- readinessProbe 与 livenessProbe 分离：停机过程中 readiness 失败即可（摘流），liveness 不要把"正在优雅停机"误判为需要重启。

### 16.4.3 数据库迁移与发布顺序

- 生产环境关闭 Ent `debug` 与 `auto_migrate`，**上线前执行审查过的迁移**（版本化迁移工具，独立 Job 执行）；
- 发布顺序：迁移 Job（只加列/加索引，向后兼容）→ 滚动新版本 → 观察 → 清理旧版本；
- 遵循"**扩列—迁移数据—缩列**"的多阶段 schema 演进，避免停机窗口。

---

## 16.5 CI 检查清单

| # | 检查 | 对应章节 |
|---|------|---------|
| 1 | `make all` 后 `git diff --exit-code`（生成物同步） | 第 4/9 章 |
| 2 | `go vet ./...` | 第 2 章 |
| 3 | `go test ./... -race -cover` | 第 15 章 |
| 4 | 契约测试单独执行 | 第 15 章 |
| 5 | 工具版本固定（buf/wire/CLI 非 @latest） | 第 2 章 |
| 6 | 镜像扫描 + SBOM | 本章 |
| 7 | 配置校验（config 校验错误早于业务错误） | 第 8 章 |
| 8 | `make build` 版本注入（Git tag → ldflags → kratos.Version） | 本章 |

版本注入示例：

```makefile
GIT_TAG := $(shell git describe --tags --always --dirty)
GOFLAGS = -ldflags "-s -w -X main.Version=$(GIT_TAG)"
build:
    go build $(GOFLAGS) -o ./bin/ ./cmd/...
```

`main.Version` 经 `kratos.Version(...)` 注入 App，最终出现在注册元数据与日志里——发布可观测。

---

## 16.6 生产环境配置速查表

| 项目 | 生产值 |
|------|--------|
| Ent debug / auto_migrate | false（迁移走独立 Job） |
| 日志 | JSON 格式、Info 级、敏感键过滤、输出 stdout |
| StopTimeout | 小于 terminationGracePeriodSeconds（如 10s/30s） |
| HTTP/gRPC 监听 | `0.0.0.0`（容器内必须，通告地址另配） |
| TLS | 对外网关终止，或服务端 TLSConfig 直配 |
| 密钥 | K8s Secret / Vault，经 KRATOS_ 环境源注入 |
| 指标/追踪 | OTLP exporter 地址进配置；provider 停机后有界 flush |
| 副本数 | ≥2 + PDB，保证滚动更新期间容量 |

---

## 16.7 本章小结

- 官方 Dockerfile 的精髓：多阶段构建 + 最小 runtime + **exec-form CMD 保住优雅停机**。
- 配置注入链：KRATOS_ 环境变量 → 占位符；凭证只走 Secret。
- K8s 三要素：readiness/liveness 分离探针、StopTimeout < 宽限期、先摘流再拒流（框架已内置）。
- CI 八查：再生成 diff、vet、race 测试、契约、版本固定、镜像扫描、配置校验、版本注入。

**下一章**：工程取舍与框架对比——回答"什么时候该选 Kratos，什么时候不该"。

---

## 练习

1. 用 docker-compose 启动整套服务，`docker stop` 观察退出日志顺序（Deregister → BeforeStop → servers 退出）。
2. 把 `StopTimeout` 设为 20s、宽限期 30s，制造一个 15s 的慢请求，验证滚动更新不丢请求。
3. 写一个迁移 Job 的 K8s manifest（initContainer 或独立 Job），保证在 Deployment 之前执行。

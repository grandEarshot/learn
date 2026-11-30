/* 课程目录数据 —— 全书 5 篇 30 章 */
window.COURSE = {
  parts: [
    {
      id: "p1", no: "第 1 篇", name: "初识编程", color: "var(--p1)", hex: "#2f7d6d",
      desc: "通过 20 个极简的 Hello World 演示程序，从控制台应用到 Minimal API、MVC、gRPC 与 Dapr，感受 ASP.NET Core 的编程体验。",
      chapters: ["ch01"]
    },
    {
      id: "p2", no: "第 2 篇", name: "基础框架", color: "var(--p2)", hex: "#5b54b8",
      desc: "ASP.NET Core 建立在一系列独立的基础框架之上：依赖注入、文件系统、配置选项、诊断日志、对象池、缓存、HTTP 调用与数据保护。",
      chapters: ["ch02", "ch03", "ch04", "ch05", "ch06", "ch07", "ch08", "ch09", "ch10", "ch11", "ch12", "ch13"]
    },
    {
      id: "p3", no: "第 3 篇", name: "承载系统", color: "var(--p3)", hex: "#1f5f9e",
      desc: "从服务承载到应用承载：IHost/IHostBuilder、中间件管道、IServer、Minimal API —— 揭秘 ASP.NET Core 应用是如何被构建和启动的。",
      chapters: ["ch14", "ch15", "ch16", "ch17"]
    },
    {
      id: "p4", no: "第 4 篇", name: "服务器概述", color: "var(--p4)", hex: "#3e7d54",
      desc: "请求处理管道的第一环：自定义服务器、Kestrel 的设计与实现、HTTP.sys，以及 IIS 的两种部署模式。",
      chapters: ["ch18"]
    },
    {
      id: "p5", no: "第 5 篇", name: "中间件", color: "var(--p5)", hex: "#c2402a",
      desc: "服务器接收的请求会分发给中间件管道处理：静态文件、路由、异常处理、响应缓存、会话、HTTPS 策略、重定向、限流、认证、授权、跨域与健康检查。",
      chapters: ["ch19", "ch20", "ch21", "ch22", "ch23", "ch24", "ch25", "ch26", "ch27", "ch28", "ch29", "ch30"]
    }
  ],
  chapters: {
    ch01: { part: "p1", no: 1, title: "编程体验", sub: "20 个 Hello World 背后的编程模式", pages: "原书 P2–43", tags: ["Minimal API", "中间件", "MVC", "gRPC", "Dapr"] },
    ch02: { part: "p2", no: 2, title: "依赖注入（上）", sub: "控制反转、IoC 模式与一个简易容器", pages: "原书 P44–72", tags: ["IoC", "DI", "Service Locator"] },
    ch03: { part: "p2", no: 3, title: "依赖注入（下）", sub: "官方容器的设计、实现与扩展", pages: "原书 P73–106", tags: ["生命周期", "ServiceDescriptor", "IServiceProviderFactory"] },
    ch04: { part: "p2", no: 4, title: "文件系统", sub: "IFileProvider 抽象与物理/内嵌文件系统", pages: "原书 P107–127", tags: ["IFileProvider", "PhysicalFileProvider", "IChangeToken"] },
    ch05: { part: "p2", no: 5, title: "配置选项（上）", sub: "配置模型、绑定与同步、多样的配置源", pages: "原书 P128–176", tags: ["IConfiguration", "配置源", "绑定"] },
    ch06: { part: "p2", no: 6, title: "配置选项（下）", sub: "Options 模式与 Options 模型全景", pages: "原书 P177–209", tags: ["IOptions", "IOptionsMonitor", "验证"] },
    ch07: { part: "p2", no: 7, title: "诊断日志（上）", sub: "调试、跟踪、事件与诊断日志四大形式", pages: "原书 P210–259", tags: ["Debug", "TraceSource", "EventSource", "DiagnosticSource"] },
    ch08: { part: "p2", no: 8, title: "诊断日志（中）", sub: "统一日志编程模式与日志模型", pages: "原书 P260–305", tags: ["ILogger", "ILoggerProvider", "日志范围"] },
    ch09: { part: "p2", no: 9, title: "诊断日志（下）", sub: "Console、Debug、TraceSource 与 EventSource 提供者", pages: "原书 P306–337", tags: ["ConsoleLogger", "EventSourceLogger"] },
    ch10: { part: "p2", no: 10, title: "对象池", sub: "对象的“借”与“还”、池化策略与扩展应用", pages: "原书 P338–358", tags: ["ObjectPool", "ArrayPool", "MemoryPool"] },
    ch11: { part: "p2", no: 11, title: "缓存", sub: "本地内存缓存与分布式缓存", pages: "原书 P359–384", tags: ["IMemoryCache", "IDistributedCache", "Redis"] },
    ch12: { part: "p2", no: 12, title: "HTTP 调用", sub: "HttpClient 工厂与 HttpMessageHandler 管道", pages: "原书 P385–429", tags: ["IHttpClientFactory", "DelegatingHandler", "强类型客户端"] },
    ch13: { part: "p2", no: 13, title: "数据保护", sub: "加解密、密钥管理与 IDataProtector", pages: "原书 P430–487", tags: ["IDataProtector", "IKey", "密钥管理"] },
    ch14: { part: "p3", no: 14, title: "服务承载", sub: "IHostedService、IHost 与承载流程", pages: "原书 P488–530", tags: ["IHostedService", "IHostBuilder", "后台服务"] },
    ch15: { part: "p3", no: 15, title: "应用承载（上）", sub: "管道式请求处理、依赖注入、配置与承载环境", pages: "原书 P531–563", tags: ["中间件", "WebHost环境", "监听地址"] },
    ch16: { part: "p3", no: 16, title: "应用承载（中）", sub: "中间件委托链、服务器与承载服务", pages: "原书 P564–576", tags: ["HttpContext", "IServer", "WebHostBuilder"] },
    ch17: { part: "p3", no: 17, title: "应用承载（下）", sub: "共享上下文、IHttpApplication 与 Minimal API 真相", pages: "原书 P577–633", tags: ["IApplicationBuilder", "GenericWebHostService", "WebApplication"] },
    ch18: { part: "p4", no: 18, title: "服务器", sub: "自定义服务器、Kestrel、HTTP.sys 与 IIS", pages: "原书 P634–681", tags: ["Kestrel", "HTTP.sys", "In-Process", "Out-of-Process"] },
    ch19: { part: "p5", no: 19, title: "静态文件", sub: "文件服务器、条件请求与区间请求", pages: "原书 P682–707", tags: ["StaticFileMiddleware", "DefaultFiles", "DirectoryBrowser"] },
    ch20: { part: "p5", no: 20, title: "路由", sub: "终结点映射、路由分发与路由约束", pages: "原书 P708–752", tags: ["Endpoint Routing", "RoutePattern", "IRouteConstraint"] },
    ch21: { part: "p5", no: 21, title: "异常处理", sub: "开发者异常页面、异常处理器与状态码页面", pages: "原书 P753–782", tags: ["DeveloperExceptionPage", "ExceptionHandler", "StatusCodePages"] },
    ch22: { part: "p5", no: 22, title: "响应缓存", sub: "HTTP-Cache 语义与 ResponseCachingMiddleware", pages: "原书 P783–802", tags: ["Cache-Control", "ETag", "新鲜度"] },
    ch23: { part: "p5", no: 23, title: "会话", sub: "ISession、DistributedSession 与会话中间件", pages: "原书 P803–814", tags: ["Session", "Cookie", "ISessionStore"] },
    ch24: { part: "p5", no: 24, title: "HTTPS 策略", sub: "HTTPS 重定向与 HSTS", pages: "原书 P815–829", tags: ["HttpsRedirection", "HSTS", "TLS"] },
    ch25: { part: "p5", no: 25, title: "重定向", sub: "基于规则的重定向与 RewriteMiddleware", pages: "原书 P830–849", tags: ["RewriteRule", "IIS/Apache 规则", "www 重定向"] },
    ch26: { part: "p5", no: 26, title: "限流", sub: "并发限制中间件与等待队列策略", pages: "原书 P850–866", tags: ["ConcurrencyLimiter", "队列/栈策略"] },
    ch27: { part: "p5", no: 27, title: "认证", sub: "认证票据、认证模型与 Cookie 认证方案", pages: "原书 P867–914", tags: ["IIdentity", "IIdentityHandler", "Cookie 认证"] },
    ch28: { part: "p5", no: 28, title: "授权", sub: "角色、要求与策略三种授权模型", pages: "原书 P915–946", tags: ["IAuthorizationHandler", "策略", "AuthorizationMiddleware"] },
    ch29: { part: "p5", no: 29, title: "跨域资源共享", sub: "CORS 规范、策略与 CorsMiddleware", pages: "原书 P947–967", tags: ["CORS", "预检", "同源策略"] },
    ch30: { part: "p5", no: 30, title: "健康检查", sub: "IHealthCheck、HealthCheckMiddleware 与健康报告", pages: "原书 P968–991", tags: ["HealthCheck", "IHealthCheckPublisher"] }
  },
  file: function (id) { return "chapters/" + id + ".html"; }
};

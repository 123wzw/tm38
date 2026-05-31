# 工业 SCADA 系统 (带数字孪生)

一个完整的工业数据采集与监控(SCADA)系统，集成数字孪生(Digital Twin)技术。系统采用微服务架构，前端使用 React + Ant Design + Three.js 实现 3D 可视化，后端包含四个独立服务，通过 REST API 和 WebSocket 进行通信。

## 系统架构

```
┌─────────────────────────────────────────────────────────────────────┐
│                              前端 Web UI                             │
│  React + Ant Design + Three.js (@react-three/fiber)                 │
│  - 3D 产线可视化   - 实时数据监控   - 趋势分析   - 告警管理         │
│  - 产线控制       - 设备管理       - 数字孪生快照                   │
└─────────────┬───────────────────┬───────────────────┬───────────────┘
              │                   │                   │
              │ HTTP/REST         │ WebSocket         │ HTTP/REST
┌─────────────▼─────────┬─────────▼─────────┬─────────▼─────────┐
│    Nginx 反向代理     │  统一 API 网关    │  WebSocket 代理   │
└─────────┬─────────────┴───────────────────┴─────────┬─────────┘
          │                                           │
          ├───────────────────────────────────────────┼───────────────┐
          │                                           │               │
┌─────────▼─────────┬─────────────────────┬─────────▼─────────┬───────▼───────┐
│   OPC Gateway     │    Historian        │   Alarm Service   │  Digital Twin │
│   Python/FastAPI  │    Node.js/InfluxDB │   Go/Gin/GORM     │  Node.js      │
│   + asyncua       │    + Telegraf       │   + Rule Engine   │  + Three.js   │
└─────────┬─────────┴──────────┬──────────┴─────────┬─────────┴───────┬───────┘
          │                    │                    │                 │
          │ OPC UA             │                    │                 │
          ▼                    ▼                    ▼                 ▼
    ┌──────────┐        ┌──────────┐         ┌───────────┐   ┌───────────┐
    │ PLC/设备 │        │ InfluxDB │         │ PostgreSQL│   │  MongoDB  │
    └──────────┘        │ 时序数据│         │  元数据   │   │ 3D模型    │
                        └──────────┘         │ 告警规则  │   │ 快照数据  │
                                             └───────────┘   └───────────┘
```

## 技术栈

### 前端
- **框架**: React 18 + Vite
- **UI 组件库**: Ant Design 5.x
- **3D 可视化**: Three.js + @react-three/fiber + @react-three/drei
- **图表**: ECharts + Recharts
- **状态管理**: Redux Toolkit
- **实时通信**: WebSocket (自动重连)
- **HTTP 客户端**: Axios

### 后端服务

#### 1. OPC Gateway (Python)
- **框架**: FastAPI + asyncua
- **功能**: OPC UA 客户端、节点映射、数据模拟、REST API、WebSocket 广播
- **端口**: 8000

#### 2. Historian 服务 (Node.js)
- **框架**: Express
- **时序数据库**: InfluxDB 2.x
- **数据采集**: Telegraf
- **功能**: 时序数据存储、历史查询、聚合计算、数据导出
- **端口**: 8001

#### 3. Alarm 服务 (Go)
- **框架**: Gin + GORM
- **功能**: 规则引擎、告警评估、告警确认、WebSocket 推送
- **支持规则**: 单条件、多条件 (AND/OR)、动态阈值
- **端口**: 8002

#### 4. Digital Twin 服务 (Node.js)
- **框架**: Express + Three.js
- **渲染**: node-canvas (服务端离屏渲染)
- **数据库**: MongoDB
- **功能**: 3D 场景生成、服务端渲染、快照生成/存储
- **端口**: 8003

### 数据库
- **PostgreSQL 15**: 设备元数据、告警规则、告警记录、用户管理
- **MongoDB 6**: 3D 模型元数据、数字孪生快照
- **InfluxDB 2.7**: 时序数据存储

## 功能特性

### ✅ 实时监控
- 3D 化工产线可视化（反应釜、管道、阀门、泵、换热器）
- 设备状态颜色编码（绿色正常、黄色警告、红色异常、紫色严重）
- 数值跳动动画效果
- WebSocket 实时数据推送

### ✅ 告警管理
- 7 条预置告警规则（高温、高压、联动告警等）
- 支持单条件和多条件规则（AND/OR）
- 告警确认流程（记录确认人、确认时间、备注）
- 告警级别：warning → medium → high → critical
- 新告警声音提示（可选）

### ✅ 趋势分析
- 历史数据查询（支持自定义时间范围）
- 多标签对比曲线
- 数据聚合（平均值、最大值、最小值、求和）
- 数据区域选择和缩放
- CSV 数据导出
- 历史数据回放

### ✅ 产线控制
- 产线启动/停止/紧急停止/复位
- 阀门开度调节 (0-100%)
- 参数仪表显示（仪表盘）
- 操作日志记录

### ✅ 设备管理
- 设备台账管理
- 设备详情查看（规格参数、实时数据）
- 设备健康状态评估

### ✅ 数字孪生
- 服务端 3D 渲染
- 产线状态 3D 快照生成
- 严重告警自动快照
- 快照历史查看

### ✅ 数据模拟
- 内置完整的数据模拟器
- 支持产线运行/停止/急停三种模式
- 数值随机波动模拟真实设备
- 无需真实 PLC/OPC UA 服务器即可运行

## 快速开始

### 环境要求
- Docker 20.10+
- Docker Compose 2.0+
- 至少 8GB RAM（推荐 16GB）
- 至少 20GB 磁盘空间

### 一键部署 (Docker Compose)

1. **克隆项目**
```bash
cd d:\标注项目\tkaitou\tm38
```

2. **配置环境变量** (可选，默认已配置)
```bash
# 复制 .env.example 为 .env 并修改
# 主要配置项：
# - 数据库用户名密码
# - OPC UA 服务器地址（真实环境）
# - 服务端口
```

3. **启动所有服务**
```bash
docker-compose up -d
```

4. **查看服务状态**
```bash
docker-compose ps
```

5. **访问系统**
- 前端界面: http://localhost:3000
- OPC Gateway API: http://localhost:8000/docs
- Historian API: http://localhost:8001
- Alarm Service API: http://localhost:8002
- Digital Twin API: http://localhost:8003
- InfluxDB UI: http://localhost:8086 (用户: scada_admin, 密码: scada_password_2024)

6. **停止服务**
```bash
docker-compose down
```

### 本地开发模式

#### 启动数据库服务
```bash
# 只启动数据库
docker-compose up -d postgres mongodb influxdb
```

#### 启动 OPC Gateway
```bash
cd opc-gateway
pip install -r requirements.txt
set SIMULATION_MODE=true
python -m uvicorn src.main:app --host 0.0.0.0 --port 8000 --reload
```

#### 启动 Historian 服务
```bash
cd historian
npm install
npm run dev
```

#### 启动 Alarm 服务
```bash
cd alarm-service
go mod download
go run cmd/main.go
```

#### 启动 Digital Twin 服务
```bash
cd digital-twin
npm install
npm run dev
```

#### 启动前端
```bash
cd frontend
npm install
npm run dev
```

访问 http://localhost:5173

## 预置告警规则

| 规则名称 | 触发条件 | 级别 |
|---------|---------|------|
| 反应釜高温告警 | 温度 > 150°C | high |
| 反应釜高压告警 | 压力 > 2MPa | high |
| 反应釜高温高压联动告警 | 温度 > 150°C **AND** 压力 > 2MPa | critical |
| 液位过高告警 | 液位 > 90% | medium |
| 液位过低告警 | 液位 < 10% | medium |
| 泵功率异常告警 | 功率 > 10kW | warning |
| 换热器出口温度过高 | 温度 > 120°C | warning |

## 数据标签列表

| 标签名 | 描述 | 单位 | 设备 |
|-------|------|------|------|
| reactor1.temperature | 反应釜温度 | °C | reactor-001 |
| reactor1.pressure | 反应釜压力 | MPa | reactor-001 |
| reactor1.level | 反应釜液位 | % | reactor-001 |
| reactor1.stirrer_speed | 搅拌转速 | RPM | reactor-001 |
| reactor1.status | 设备状态 | - | reactor-001 |
| valve.inlet | 进料阀门开度 | % | valve-001 |
| valve.outlet | 出料阀门开度 | % | valve-002 |
| pump.flow_rate | 泵流量 | m³/h | pump-001 |
| pump.power | 泵功率 | kW | pump-001 |
| heat_exchanger.inlet_temp | 换热器入口温度 | °C | he-001 |
| heat_exchanger.outlet_temp | 换热器出口温度 | °C | he-001 |
| line.running | 产线运行状态 | - | line-001 |
| line.emergency_stop | 产线急停状态 | - | line-001 |

## API 接口

### OPC Gateway (端口 8000)

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/v1/health | 健康检查 |
| GET | /api/v1/nodes | 获取所有节点 |
| GET | /api/v1/values | 获取所有数据 |
| GET | /api/v1/values/{tag} | 获取单个标签值 |
| POST | /api/v1/values | 写入数值 |
| POST | /api/v1/control/line | 产线控制 (start/stop/emergency_stop/reset_emergency) |
| GET | /api/v1/control/line/status | 获取产线状态 |
| WS | /ws | 实时数据 WebSocket |

### Historian 服务 (端口 8001)

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/v1/health | 健康检查 |
| GET | /api/v1/history/query | 查询历史数据 |
| GET | /api/v1/history/export | 导出数据 (CSV) |
| GET | /api/v1/history/devices | 获取设备列表 |
| GET | /api/v1/history/tags | 获取标签列表 |

### Alarm 服务 (端口 8002)

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/v1/health | 健康检查 |
| GET | /api/v1/alarms | 获取告警列表 |
| GET | /api/v1/alarms/active | 获取活跃告警 |
| POST | /api/v1/alarms/{id}/acknowledge | 确认告警 |
| GET | /api/v1/rules | 获取规则列表 |
| POST | /api/v1/rules | 创建规则 |
| PUT | /api/v1/rules/{id} | 更新规则 |
| DELETE | /api/v1/rules/{id} | 删除规则 |
| POST | /api/v1/rules/{id}/toggle | 启用/禁用规则 |
| WS | /ws | 告警推送 WebSocket |

### Digital Twin 服务 (端口 8003)

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/v1/health | 健康检查 |
| POST | /api/v1/digital-twin/snapshot | 生成快照 |
| GET | /api/v1/digital-twin/snapshots | 获取快照列表 |
| GET | /api/v1/digital-twin/snapshot/{id} | 获取快照详情 |
| GET | /api/v1/digital-twin/snapshot/{id}/image | 获取快照图片 |
| POST | /api/v1/digital-twin/scene/update | 更新场景数据 |
| GET | /api/v1/digital-twin/models | 获取3D模型列表 |

## 目录结构

```
tm38/
├── frontend/                    # 前端 React 应用
│   ├── src/
│   │   ├── components/          # 组件
│   │   │   ├── scada/           # SCADA 3D 组件
│   │   │   └── dashboard/       # 仪表盘组件
│   │   ├── pages/               # 页面
│   │   │   ├── Dashboard/       # 首页仪表盘
│   │   │   ├── Alarm/           # 告警管理
│   │   │   ├── Trend/           # 趋势分析
│   │   │   ├── Control/         # 产线控制
│   │   │   └── Device/          # 设备管理
│   │   ├── services/            # API 和 WebSocket
│   │   ├── store/               # Redux 状态管理
│   │   └── utils/               # 工具函数
│   ├── Dockerfile
│   └── nginx.conf
├── opc-gateway/                 # OPC Gateway 服务 (Python)
│   ├── src/
│   │   ├── config.py            # 配置
│   │   ├── node_mapping.py      # OPC UA 节点映射
│   │   ├── opc_client.py        # OPC UA 客户端
│   │   ├── websocket_server.py  # WebSocket 服务
│   │   ├── api.py               # API 路由
│   │   └── main.py              # 入口
│   └── Dockerfile
├── historian/                   # Historian 服务 (Node.js)
│   ├── src/
│   │   └── index.js             # API 服务
│   ├── telegraf/
│   │   └── telegraf.conf        # Telegraf 配置
│   ├── influxdb/
│   │   └── config.yml           # InfluxDB 配置
│   ├── Dockerfile.historian
│   └── Dockerfile.telegraf
├── alarm-service/               # Alarm 服务 (Go)
│   ├── cmd/
│   │   └── main.go              # 入口
│   ├── internal/
│   │   ├── models/              # 数据模型
│   │   ├── database/            # 数据库
│   │   ├── engine/              # 规则引擎
│   │   ├── api/                 # API 路由
│   │   └── wsclient/            # WebSocket 客户端
│   └── Dockerfile
├── digital-twin/                # Digital Twin 服务 (Node.js)
│   ├── src/
│   │   ├── models/              # MongoDB 模型
│   │   ├── services/            # 3D 场景和快照服务
│   │   ├── routes/              # API 路由
│   │   └── index.js             # 入口
│   └── Dockerfile
├── database/                    # 数据库初始化脚本
│   ├── postgres/                # PostgreSQL 脚本
│   │   ├── 01_init_schema.sql
│   │   └── 02_seed_data.sql
│   └── mongodb/                 # MongoDB 脚本
│       └── init.js
├── docker-compose.yml           # Docker Compose 编排
├── .env                         # 环境变量
└── README.md                    # 本文档
```

## 连接真实 OPC UA 服务器

默认使用模拟模式运行。如需连接真实的 OPC UA 服务器：

1. 修改 `docker-compose.yml` 中 opc-gateway 服务的环境变量：
```yaml
environment:
  SIMULATION_MODE: "false"
  OPC_SERVER_URL: "opc.tcp://your-opc-server:4840"
  OPC_USERNAME: "your_username"
  OPC_PASSWORD: "your_password"
```

2. 修改 `opc-gateway/src/node_mapping.py` 中的节点映射，匹配真实的 OPC UA 节点 ID。

3. 重启服务：
```bash
docker-compose up -d --build opc-gateway
```

## 常见问题

### Q: 3D 场景加载很慢？
A: 首次加载需要下载 Three.js 和模型数据，请耐心等待。可以考虑使用 WebGL 2.0 加速。

### Q: WebSocket 连接断开？
A: 系统内置了自动重连机制，会在 3 秒后尝试重连，最多重试 10 次。

### Q: 如何修改告警阈值？
A: 进入"告警管理"页面，切换到"规则管理"标签，可以编辑、启用/禁用规则。

### Q: 数字孪生快照生成失败？
A: 检查 Digital Twin 服务日志，确保 node-canvas 依赖正确安装。Docker 环境已自动处理依赖。

### Q: 时序数据查询很慢？
A: InfluxDB 已配置索引，建议查询时间范围不要超过 7 天。如需长期数据分析，使用聚合功能。

## 生产环境部署建议

1. **安全加固**
   - 修改所有默认密码
   - 启用 HTTPS
   - 配置防火墙规则
   - 启用 API 认证（JWT/OAuth2）

2. **高可用**
   - 数据库配置主从复制
   - 服务多实例部署
   - 使用负载均衡器

3. **监控告警**
   - 配置服务健康监控
   - 数据库性能监控
   - 磁盘空间告警

4. **备份策略**
   - PostgreSQL 定期备份
   - MongoDB 定期备份
   - InfluxDB 数据导出备份

## 许可证

MIT License

## 技术支持

如有问题，请检查各服务的日志：
```bash
# 查看所有服务日志
docker-compose logs -f

# 查看特定服务日志
docker-compose logs -f opc-gateway
docker-compose logs -f alarm-service
docker-compose logs -f digital-twin
```

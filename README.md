# personnal-finance-skill

一个最小可运行的 TypeScript + Node.js + SQLite 项目，用来支持 OpenClaw skill: `personnal-finance-skill`。

它是一个永久投资组合助手第一版，只做机械执行既定比例：
- 记录各基金累计投入金额
- 记录各基金目标配置比例
- 根据本次加仓总金额计算每只基金应加仓多少
- 用户确认后写入加仓记录并更新累计投入
- 生成每月 15 号提醒文案

## 目录结构

- `apps/api`：REST API
- `skills/personnal-finance-skill/SKILL.md`：可加载的 OpenClaw skill 文件
- `.env.example`：环境变量示例
- `README.md`：启动和调用说明

## 环境要求

- Node.js 24+
- npm 11+

## 安装

```bash
npm install
```

## 配置

复制环境变量模板：

```bash
cp .env.example .env
```

默认配置：

```env
DB_FILE=./data/personnal-finance.db
PORT=3000
```

## 启动

开发模式：

```bash
npm run dev
```

生产构建并启动：

```bash
npm run build
npm start
```

服务默认地址：

```text
http://localhost:3000
```

## 运行测试

```bash
npm test
```

## API

### GET `/portfolio`

返回当前基金列表和总投入金额。

### PUT `/portfolio`

整体更新组合基金列表。

约束：
- `target_ratio` 总和必须等于 `1`
- 启用基金的 `target_ratio` 总和必须等于 `1`
- 仅支持 `currency = "CNY"`

示例：

```bash
curl -X PUT http://localhost:3000/portfolio \
  -H 'Content-Type: application/json' \
  -d '{
    "funds": [
      { "name": "沪深300ETF联接A", "code": "000001", "target_ratio": 0.25, "current_invested": 10000, "currency": "CNY", "enabled": true },
      { "name": "中证红利指数A", "code": "000002", "target_ratio": 0.25, "current_invested": 10000, "currency": "CNY", "enabled": true },
      { "name": "黄金ETF联接A", "code": "000003", "target_ratio": 0.25, "current_invested": 10000, "currency": "CNY", "enabled": true },
      { "name": "国债指数A", "code": "000004", "target_ratio": 0.25, "current_invested": 10000, "currency": "CNY", "enabled": true }
    ]
  }'
```

### POST `/contributions/calculate`

输入本次加仓总金额，输出每只启用基金的分配金额。

规则：
- `total_amount > 0`
- 保留两位小数
- 最后一只启用基金吸收尾差

示例：

```bash
curl -X POST http://localhost:3000/contributions/calculate \
  -H 'Content-Type: application/json' \
  -d '{ "total_amount": 5000 }'
```

### POST `/contributions/commit`

确认后写入加仓记录，并更新各基金累计投入金额。

约束：
- `date` 必须是 ISO 8601
- `total_amount > 0`
- `allocations` 必须完整覆盖所有启用基金，且总和等于 `total_amount`

示例：

```bash
curl -X POST http://localhost:3000/contributions/commit \
  -H 'Content-Type: application/json' \
  -d '{
    "date": "2026-03-15",
    "total_amount": 5000,
    "allocations": {
      "1": 1250,
      "2": 1250,
      "3": 1250,
      "4": 1250
    },
    "note": "March contribution"
  }'
```

### GET `/reminder`

生成每月 15 号提醒文案。

示例：

```bash
curl "http://localhost:3000/reminder?date=2026-03-15T00:00:00.000Z"
```

## 完整流程

1. 调用 `PUT /portfolio` 配置组合
2. 调用 `POST /contributions/calculate` 计算本次加仓分配
3. 用户确认后调用 `POST /contributions/commit` 写入记录
4. 调用 `GET /portfolio` 查看更新后的组合

## OpenClaw Skill

Skill 文件在：

- `skills/personnal-finance-skill/SKILL.md`

放入 OpenClaw skills 目录时，可直接复制这个目录：

```bash
mkdir -p ~/.openclaw/skills
cp -R skills/personnal-finance-skill ~/.openclaw/skills/
```

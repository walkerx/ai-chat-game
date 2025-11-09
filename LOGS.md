# 提示词日志记录功能

## 概述

此功能用于记录每次发送给LLM的提示词内容，帮助开发者调试和分析AI对话。所有提示词日志都会自动保存到 `logs/prompts.log` 文件中。

**注意**：每次AI回复只记录**1条日志**，包含完整的提示词、用户消息和Token统计信息。

## 功能特性

✅ **自动记录**：每次发送消息给AI时自动记录提示词
✅ **完整信息**：包含系统提示词、用户消息、Token使用量等详细信息
✅ **单次记录**：每次AI回复只记录一条日志，避免重复
✅ **异步处理**：日志记录不会阻塞AI响应
✅ **时间追踪**：记录请求的精确时间戳
✅ **会话关联**：通过会话ID关联同一对话中的所有消息

## 日志文件位置

```
logs/prompts.log
```

## 日志格式

每条日志记录包含以下信息：

```text
================================================================================
[2024-11-09T17:30:45.123Z] 会话ID: sess_20241109_abc123
消息ID: msg_1731159045123_xyz789
AI提供商: openai (模型: deepseek-v3-1-250821)
Token统计: 提示词 125 | 生成 89 | 总计 214
参数: temperature=0.7, maxTokens=2000, 消息数=5

--- System Prompt ---
你是Alice，一个友善的AI助手。你喜欢帮助用户解决问题...

--- User Message ---
你好，请介绍一下你自己。
================================================================================
```

### 日志字段说明

| 字段 | 说明 |
|------|------|
| `timestamp` | 请求的ISO时间戳 |
| `sessionId` | 会话唯一标识符 |
| `messageId` | 消息唯一标识符 |
| `provider` | AI提供商名称（openai/anthropic等） |
| `model` | 使用的AI模型 |
| `systemPrompt` | 系统提示词内容 |
| `userMessage` | 用户发送的消息 |
| `messagesCount` | 发送的消息总数（历史+当前） |
| `promptTokens` | 提示词Token数量 |
| `completionTokens` | 响应Token数量 |
| `totalTokens` | 总Token数量 |
| `temperature` | 生成温度参数 |
| `maxTokens` | 最大Token限制 |
| `metadata` | 附加元数据（如Lorebook条目数等） |

## 使用方法

### 1. 自动记录

当用户发送消息时，系统会自动记录提示词，无需手动操作。

### 2. 查看日志

#### 方法1：直接查看文件

```bash
# 查看所有日志
cat logs/prompts.log

# 查看最近的日志
tail -f logs/prompts.log  # 实时监控
```

#### 方法2：使用命令行工具

```bash
# 查看最后50条记录
tail -n 1000 logs/prompts.log

# 搜索特定会话
grep "sess_20241109" logs/prompts.log

# 统计总请求数
grep -c "会话ID:" logs/prompts.log
```

#### 方法3：按日期筛选

```bash
# 查看今天的日志
grep "2024-11-09" logs/prompts.log
```

### 3. 日志管理

#### 清空日志

当日志文件过大时，可以清空它：

```bash
# 方法1：直接清空文件
> logs/prompts.log

# 方法2：删除并重新创建
rm logs/prompts.log && touch logs/prompts.log
```

#### 日志轮转

建议定期轮转日志文件以控制大小：

```bash
# 按日期归档
cp logs/prompts.log logs/prompts-$(date +%Y%m%d).log
> logs/prompts.log
```

## 实现细节

### 文件结构

```
src/lib/logger/
└── prompt-logger.ts    # 日志记录器实现

logs/
└── prompts.log         # 日志文件（自动创建）
```

### 核心组件

1. **PromptLogger类** (`src/lib/logger/prompt-logger.ts`)
   - 负责将日志写入文件
   - 提供格式化方法
   - 支持批量记录和查询

2. **AI提供商集成** (`src/lib/ai-providers/openai.ts`)
   - 在接收AI响应后记录完整日志
   - 包含真实的Token使用统计
   - 传递会话ID以便追踪
   - 只记录一次，避免重复

3. **接口扩展** (`src/lib/ai-providers/base.ts`)
   - 扩展ChatRequest接口添加sessionId字段
   - 支持从模板引擎传递会话信息

### 性能考虑

- **异步记录**：日志写入是异步的，不阻塞AI响应
- **单次记录**：每次AI回复只记录一次日志，避免重复I/O
- **错误处理**：日志记录失败不会影响主要功能
- **文件I/O**：使用Node.js的fs.promises进行非阻塞文件操作

## 示例场景

### 场景1：调试AI响应

当AI的响应不符合预期时，可以查看日志：

```bash
# 找到对应的会话
grep "sess_abc123" logs/prompts.log

# 查看完整的提示词和对话历史
```

### 场景2：分析Token使用

查看Token消耗情况：

```bash
# 统计总Token使用
grep "Token统计:" logs/prompts.log | awk '{sum += $NF} END {print "总Token:", sum}'

# 找出Token使用最多的请求
awk '/Token统计:/ {if($NF > max) {max = $NF; line = $0}} END {print line}' logs/prompts.log
```

### 场景3：监控API调用

实时监控API调用：

```bash
# 实时查看新请求
tail -f logs/prompts.log | while read line; do
  echo "[$(date)] $line"
done
```

## 最佳实践

1. **定期清理**：建议每周或每月清理一次旧日志
2. **监控大小**：当日志文件超过100MB时考虑轮转
3. **隐私保护**：注意日志中可能包含敏感信息，生产环境请做好访问控制
4. **分析工具**：可结合其他工具（如ELK stack）进行高级分析
5. **日志级别**：当前为INFO级别，生产环境可考虑添加DEBUG级别控制

## 故障排除

### 日志文件未创建

检查目录权限：
```bash
ls -la logs/
# 应该显示文件存在且有写入权限
```

### 日志记录失败

查看控制台错误：
```bash
npm run dev
# 查看是否有"Failed to log prompt"错误
```

### 文件过大

清理或轮转日志：
```bash
# 备份并清空
cp logs/prompts.log logs/prompts-backup.log
> logs/prompts.log
```

## 扩展功能

未来可以添加的功能：

- [ ] 日志级别控制（DEBUG/INFO/WARN/ERROR）
- [ ] 日志文件轮转
- [ ] 结构化日志（JSON格式）
- [ ] 远程日志传输
- [ ] 日志查询API
- [ ] 可视化分析面板

## 联系和支持

如果在使用过程中遇到问题，请：
1. 检查本文档的故障排除部分
2. 查看项目Issue列表
3. 提交新的Issue并附上相关日志

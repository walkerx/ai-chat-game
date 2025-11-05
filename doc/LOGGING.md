# 日志系统使用指南

## 概述

项目已集成 **Pino** 高性能结构化日志库，用于替换所有 `console.log` 调用。

## 主要特性

- ✅ **高性能**: 比 console.log 快 5-10 倍
- ✅ **结构化日志**: JSON 格式，便于搜索和分析
- ✅ **自动过滤敏感信息**: API keys、sessionId 等自动剔除
- ✅ **开发友好**: 开发环境自动美化输出
- ✅ **生产就绪**: 生产环境 JSON 格式，便于日志聚合

## 基础使用

```typescript
import { logger, createChildLogger } from './logger';

// 基本日志记录
logger.info({
  msg: '操作成功',
  action: 'createSession',
  sessionId: 'session_123',
  userId: 'user_456'
});

logger.debug({
  msg: '调试信息',
  action: 'getSession',
  sessionCount: 10
});

logger.error({
  msg: '发生错误',
  action: 'processTurn',
  error: error.message,
  stack: error.stack
});
```

## 日志级别

| 级别 | 用途 | 环境 |
|------|------|------|
| `info` | 一般信息 | 开发 + 生产 |
| `debug` | 调试信息 | 仅开发 |
| `warn` | 警告信息 | 开发 + 生产 |
| `error` | 错误信息 | 开发 + 生产 |

## 上下文日志

```typescript
import { createChildLogger } from './logger';

// 创建带上下文的子日志器
const gameLogger = createChildLogger({
  gameId: 'game_789',
  playerId: 'player_abc'
});

gameLogger.info({ msg: '玩家进入游戏' });
gameLogger.info({ msg: '玩家执行操作' });
```

## 最佳实践

### 1. 总是包含 `msg` 字段
```typescript
// ✅ 正确
logger.info({ msg: 'Session created', sessionId: '...' });

// ❌ 错误
logger.info({ sessionId: '...' });
```

### 2. 使用 `action` 字段标识操作类型
```typescript
logger.info({
  msg: '操作描述',
  action: 'createSession', // 操作类型
  // 其他数据...
});
```

### 3. 敏感信息会自动过滤
以下字段会自动从日志中移除：
- `req.headers.authorization`
- `req.headers.cookie`
- `*.apiKey`
- `OPENAI_API_KEY`
- `ANTHROPIC_API_KEY`
- `sessionId`
- `userId`
- `password`
- `token`

### 4. 错误日志包含堆栈跟踪
```typescript
logger.error({
  msg: 'Operation failed',
  action: 'processTurn',
  error: error.message,
  stack: error.stack, // 包含完整的堆栈跟踪
  context: { sessionId, turnCount }
});
```

## 环境配置

### 开发环境
- 级别: `debug`
- 输出: 美化的彩色格式
- 示例:
```json
[2024-01-15 10:30:45.123] INFO (game-engine): Session created
  action: "createSession"
  sessionId: "session_123"
  playerName: "Alice"
```

### 生产环境
- 级别: `info`
- 输出: JSON 格式
- 示例:
```json
{"level":30,"time":"2024-01-15T10:30:45.123Z","service":"ai-chat-game","msg":"Session created","action":"createSession","sessionId":"session_123"}
```

## 在游戏引擎中使用

```typescript
// 在 GameEngine 中
export class GameEngine {
  async createSession(template, playerName, userId) {
    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    logger.info({
      msg: 'Creating session',
      action: 'createSession',
      sessionId,
      playerName,
      userId,
      templateId: template.id,
    });

    // ... 创建逻辑

    logger.debug({
      msg: 'Session saved',
      action: 'saveSession',
      sessionId,
      sessionStoreSize: this.sessionStore.size,
    });
  }
}
```

## 性能建议

1. **使用合适的日志级别**
   - 生产环境避免使用 `debug`
   - 错误始终使用 `error`

2. **避免过度日志记录**
   - 只记录关键操作和错误
   - 不要在高频循环中记录日志

3. **结构化数据**
   - 使用对象而不是长字符串
   - 便于后续分析和查询

## 故障排查

### 查看日志
```bash
# 开发环境 - 实时查看美化日志
npm run dev

# 生产环境 - 查看 JSON 日志
tail -f logs/game-engine.log | jq .
```

### 过滤特定操作
```bash
# 查找所有 createSession 操作
cat logs/game-engine.log | jq 'select(.action == "createSession")'
```

## 相关文件

- `src/lib/logger.ts` - Logger 配置和导出
- 所有使用日志的模块已从 `console.log` 迁移

## 迁移完成状态

✅ `game-engine.ts` - 17 个 console.log 已替换
✅ `template-engine.ts` - 4 个 console.log 已替换
✅ 类型检查通过
✅ 构建成功

---

更多信息请参考 [Pino 官方文档](https://getpino.io/#/docs/api)

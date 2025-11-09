# CCV3 完整实现架构图

## 数据流图

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          CCV3 Character Card                                │
│                                                                             │
│  ┌──────────────────────┐  ┌──────────────────────┐  ┌──────────────────┐  │
│  │   Basic Fields       │  │  Extended Fields     │  │   Lorebook       │  │
│  │  - name              │  │  - creator_notes     │  │  - entries       │  │
│  │  - description       │  │  - nickname          │  │  - scan_depth    │  │
│  │  - personality       │  │  - source            │  │  - recursive     │  │
│  │  - scenario          │  │  - group_greetings   │  │  - decorators    │  │
│  │  - system_prompt     │  │  - timestamps        │  │  ✨              │  │
│  └──────────────────────┘  └──────────────────────┘  └──────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
                                    ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│                        PREPROCESSING LAYER                                   │
│                                                                             │
│  ┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐  │
│  │   Decorator      │     │      CBS          │     │   Nickname       │  │
│  │   Preprocessor   │     │   Preprocessor    │     │   Resolver       │  │
│  │                  │     │                  │     │                  │  │
│  │ • Extract @@     │     │ • {{random:}}    │     │ • {{char}}       │  │
│  │ • Validate       │     │ • {{roll:}}      │     │ • {{user}}       │  │
│  │ • Mark entries   │     │ • {{pick:}}      │     │ • {{<bot>}}      │  │
│  │                  │     │ • {{//}}         │     │ • nickname       │  │
│  └──────────────────┘     └──────────────────┘     └──────────────────┘  │
│            ↓                        ↓                        ↓            │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │           Filtered & Processed Lorebook Entries                    │  │
│  │  (Only matching entries with clean content)                        │  │
│  └────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
                                    ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│                         JINJA2 TEMPLATE LAYER                               │
│                    (@huggingface/jinja)                                     │
│                                                                             │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │  Template Composition                                                │  │
│  │                                                                       │  │
│  │  {{ system_prompt }}                                                 │  │
│  │                                                                       │  │
│  │  {% if personality %}                                                │  │
│  │  Personality: {{ personality }}                                       │  │
│  │  {% endif %}                                                          │  │
│  │                                                                       │  │
│  │  {% if lorebook %}                                                    │  │
│  │  Knowledge:                                                           │  │
│  │  {% for entry in lorebook %}                                         │  │
│  │    - {{ entry._cleanContent }}                                       │  │
│  │  {% endfor %}                                                        │  │
│  │  {% endif %}                                                          │  │
│  └────────────────────────────────────────────────────────────────────┘  │
│                                    ↓                                        │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │  Rendered Prompt (with variables substituted)                       │  │
│  │                                                                       │  │
│  │  You are Eleanor, a wise wizard.                                     │  │
│  │                                                                       │  │
│  │  Personality: Eleanor says: "__RANDOM_Hello_Greetings__", User!      │  │
│  │                                                                       │  │
│  │  Knowledge:                                                          │  │
│  │    - Dragons are ancient guardians...                               │  │
│  │    - Magic flows through all things...                              │  │
│  └────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
                                    ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│                        POSTPROCESSING LAYER                                 │
│                                                                             │
│  ┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐  │
│  │   CBS Function   │     │   Comment        │     │   Decorator      │  │
│  │   Executor       │     │   Remover        │     │   Applier        │  │
│  │                  │     │                  │     │                  │  │
│  │ • Resolve RANDOM │     │ • Remove {{//}}  │     │ • Apply depth    │  │
│  │ • Execute ROLL   │     │ • Remove comments│     │ • Apply after    │  │
│  │ • Deterministic  │     │ • Clean markup   │     │ • Apply constant │  │
│  │   PICK           │     │                  │     │                  │  │
│  └──────────────────┘     └──────────────────┘     └──────────────────┘  │
│            ↓                        ↓                        ↓            │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │            Final Prompt for AI Model                                │  │
│  │                                                                       │  │
│  │  You are Eleanor, a wise wizard.                                     │  │
│  │                                                                       │  │
│  │  Personality: Eleanor says: "Greetings", User!                       │  │
│  │                                                                       │  │
│  │  Knowledge:                                                          │  │
│  │    - Dragons are ancient guardians...                               │  │
│  │    - Magic flows through all things...                              │  │
│  │                                                                       │  │
│  │  The wizard appears. She rolls for power: 7                         │  │
│  └────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
```

## 组件架构图

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    CCV3 Prompt Renderer                                   │
│                           (Facade)                                        │
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │  renderCharacterCard(character, context) → string                │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                              │                                             │
│              ┌───────────────┴───────────────┐                         │
│              │                               │                         │
│              ↓                               ↓                         │
│  ┌─────────────────────────┐   ┌──────────────────────────┐           │
│  │  Preprocessing Layer    │   │  Postprocessing Layer    │           │
│  │                         │   │                          │           │
│  │  ┌───────────────────┐  │   │  ┌──────────────────┐   │           │
│  │  │ Decorator         │  │   │  │ CBS Function     │   │           │
│  │  │ Preprocessor      │  │   │  │ Executor         │   │           │
│  │  │                   │  │   │  │                  │   │           │
│  │  │ • extract()       │  │   │  │ • random()       │   │           │
│  │  │ • evaluate()      │  │   │  │ • roll()         │   │           │
│  │  │ • filter()        │  │   │  │ • pick()         │   │           │
│  │  └───────────────────┘  │   │  └──────────────────┘   │           │
│  │                         │   │                          │           │
│  │  ┌───────────────────┐  │   │  ┌──────────────────┐   │           │
│  │  │ CBS               │  │   │  │ Comment          │   │           │
│  │  │ Preprocessor      │  │   │  │ Remover          │   │           │
│  │  │                   │  │   │  │                  │   │           │
│  │  │ • nicknames()     │  │   │  │ • strip()        │   │           │
│  │  │ • convert()       │  │   │  │ • clean()        │   │           │
│  │  │ • mark()          │  │   │  │                  │   │           │
│  │  └───────────────────┘  │   │  └──────────────────┘   │           │
│  └─────────────────────────┘   └──────────────────────────┘           │
│              │                               │                         │
└──────────────┴───────────────────────────────┴─────────────────────────┘
                              │
                              ↓
              ┌──────────────────────────────────────┐
              │                                      │
              ↓                                      ↓
    ┌─────────────────────┐              ┌──────────────────────┐
    │  Jinja2 Template    │              │  Context Data        │
    │                     │              │                      │
    │  - Variables        │              │  - character         │
    │  - Conditions       │              │  - user              │
    │  - Loops            │              │  - turnCount         │
    │  - Filters          │              │  - chatHistory       │
    │                     │              │  - lorebook          │
    └─────────────────────┘              └──────────────────────┘
```

## CBS 函数执行流程

```
┌─────────────────────────────────────────┐
│  CBS Function Call in Template          │
│                                          │
│  {{ random('A,B,C') }}                   │
│  {{ roll('2d6') }}                       │
│  {{ pick('X,Y,Z', turn_count) }}         │
└──────────────┬──────────────────────────┘
               │
               ↓
┌─────────────────────────────────────────┐
│  PREPROCESSING                           │
│                                          │
│  1. Nickname Resolution                  │
│     {{char}} → "Eleanor"                 │
│     {{user}} → "Alex"                    │
│                                          │
│  2. CBS → Jinja2 Markers                 │
│     {{random:}} → __RANDOM_              │
│     {{roll:}} → __ROLL_                  │
│     {{pick:}} → __PICK_                  │
│                                          │
│  Result: "__RANDOM_A_B_C__"              │
└──────────────┬──────────────────────────┘
               │
               ↓
┌─────────────────────────────────────────┐
│  JINJA2 RENDERING                        │
│                                          │
│  Template renders with variables         │
│  substituted, but CBS markers remain     │
│                                          │
│  Output: "__RANDOM_A_B_C__"              │
└──────────────┬──────────────────────────┘
               │
               ↓
┌─────────────────────────────────────────┐
│  POSTPROCESSING                          │
│                                          │
│  1. Pattern Matching                     │
│     Match: __RANDOM_A_B_C__              │
│                                          │
│  2. Function Execution                   │
│     • Extract values: [A, B, C]          │
│     • Random selection: Math.random()    │
│     • Result: "B"                        │
│                                          │
│  3. Replacement                          │
│     "__RANDOM_A_B_C__" → "B"             │
│                                          │
│  Final Output: "B"                       │
└─────────────────────────────────────────┘
```

## 装饰器匹配流程

```
┌─────────────────────────────────────────┐
│  Lorebook Entry with Decorators         │
│                                          │
│  Keys: ["dragon", "magic"]               │
│  Content:                                │
│    Dragons are ancient beings.           │
│    @@depth 3                             │
│    @@constant false                      │
│    @@activate_after 5                    │
│                                          │
│  Enabled: true                           │
│  Constant: false                         │
└──────────────┬──────────────────────────┘
               │
               ↓
┌─────────────────────────────────────────┐
│  DECORATOR EXTRACTION                    │
│                                          │
│  Parse content line by line              │
│                                          │
│  Decorators found:                       │
│  • {name: "depth", value: "3"}           │
│  • {name: "constant", value: "false"}    │
│  • {name: "activate_after",              │
│     value: "5"}                          │
│                                          │
│  Clean content:                          │
│    "Dragons are ancient beings."         │
└──────────────┬──────────────────────────┘
               │
               ↓
┌─────────────────────────────────────────┐
│  DECORATOR EVALUATION                    │
│                                          │
│  Check against context:                  │
│  • turnCount: 7                          │
│  • activeGreetingIndex: 0                │
│  • userIconName: "default"               │
│                                          │
│  Evaluations:                            │
│  ✓ depth (3)       : 7 >= 3 → true      │
│  ✓ constant (false): false → true       │
│  ✓ activate_after  : 7 >= 5 → true      │
│                                          │
│  All decorators match! ✓                 │
└──────────────┬──────────────────────────┘
               │
               ↓
┌─────────────────────────────────────────┐
│  LOREBOOK ENTRY MATCHED                  │
│                                          │
│  Entry will be included in prompt        │
│                                          │
│  Content to inject:                      │
│    "Dragons are ancient beings."         │
│                                          │
│  Metadata:                               │
│  • score: 1.0                            │
│  • tokens: ~10                           │
│  • decorators: [depth, constant,         │
│                activate_after]           │
└─────────────────────────────────────────┘
```

## 文件结构图

```
src/lib/character/ccv3/
├── index.ts                           # 主入口
├── renderer/
│   ├── index.ts                       # CCV3PromptRenderer
│   ├── types.ts                       # 类型定义
│   └── utils.ts                       # 工具函数
├── preprocessing/
│   ├── index.ts
│   ├── decorator-preprocessor.ts       # 装饰器解析
│   ├── cbs-preprocessor.ts            # CBS 预处理
│   └── nickname-resolver.ts           # 昵称解析
├── postprocessing/
│   ├── index.ts
│   ├── cbs-executor.ts                # CBS 函数执行
│   ├── comment-remover.ts             # 注释移除
│   └── decorator-applier.ts           # 装饰器应用
├── jinja2/
│   ├── index.ts
│   ├── template-builder.ts            # 模板构建
│   └── context-builder.ts             # 上下文构建
└── tests/
    ├── unit/
    │   ├── decorator-preprocessor.test.ts
    │   ├── cbs-executor.test.ts
    │   └── template-builder.test.ts
    ├── integration/
    │   └── full-render.test.ts
    └── fixtures/
        ├── character-basic.json
        ├── character-with-cbs.json
        └── character-with-decorators.json
```

## 实施时间线

```
Week 1-2: 基础架构
│
├─ Day 1-2: CCV3PromptRenderer 核心类
├─ Day 3-4: CBSPreprocessor & CBSPostprocessor
├─ Day 5-6: Jinja2 模板构建
└─ Day 7: 测试与调试

Week 3-4: CBS 功能
│
├─ Day 8-10: 随机函数 (random, pick, roll)
├─ Day 11-12: 昵称系统 (char, user, <bot>)
├─ Day 13-14: 注释系统 (//, comment:)
└─ Day 14-15: 全面测试

Week 5-6: 装饰器系统
│
├─ Day 16-18: 装饰器预处理器
├─ Day 19-21: 核心装饰器 (depth, activate, constant)
├─ Day 22-24: 高级装饰器 (position, role, is_greeting)
└─ Day 25-28: 性能优化

Week 7: 高级特性
│
├─ Day 29-30: scan_depth 优化
├─ Day 31-32: recursive_scanning
├─ Day 33-34: CHARX 文件支持
└─ Day 35: 最终测试
```

## 关键优势

1. **轻量级** - 不需要完整的 Jinja2 实现
2. **可维护** - 清晰的分层架构
3. **可扩展** - 易于添加新功能
4. **高性能** - 最小化抽象层
5. **测试友好** - 每层可独立测试
6. **向后兼容** - 保持现有系统不变

---

**结论**：通过分层架构和预处理/后处理模式，我们可以用最少的复杂度实现完整的 CCV3 规范支持。

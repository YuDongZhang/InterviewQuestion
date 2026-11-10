# Java 知识学习内容源
#
# 格式说明（由 scripts/java/build-course.cjs 解析）：
#   @@J <seq> | <chapter> | <level> | <prereq>   开始一节
#   Q: / A: / D: / L: 各自单独一行，后面直到下一个标记都是该字段正文
#   Q=标题，A=参考答案，D=详解（GFM markdown，可含 ```mermaid / 代码块），L=动手验证（可选）
#   正文里不要出现以这些标记或 @@J 开头的独立行。
#
# 运行：npm run java:build   → 只替换 src/data/knowledge.json 的 java 数组
# 版本基线：Java 21 LTS；标注 Java 25 LTS 差异（截至 2026 年，25 是当前 LTS）。

@@J 0-1 | 第 0 章 · 导览 | 路线 |
Q:
这套 Java 课怎么学：8 章路线图、心智模型与验收标准
A:
**Java 的难点不在语法，在「编译器和 JVM 在你背后做了什么」。** 这套课不讲 `for` 循环怎么写，只讲那些「背了结论但说不出为什么」的地方：`==` 为什么有时相等、`HashMap` 为什么扩容就慢、`volatile` 到底保证了什么、一次 OOM 该怎么定位。

全课用一条主线串起来：**源码 → 字节码 → 类加载 → 运行时（内存 / GC / 并发）→ JIT 优化**。每节都给一个可以自己跑一遍的验证动作，判断标准写死，不靠「感觉懂了」。
D:
## 一、先建立一个三层心智模型

写 Java 时，你其实同时在和三个层次打交道。绝大多数「想不通」的问题，都是把某一层的行为错怪到了另一层：

```mermaid
flowchart TB
  A["① 语言层<br/>类型 / 泛型 / lambda / 语法糖"] --> B["② 字节码与类加载层<br/>class 文件 / 常量池 / 双亲委派"]
  B --> C["③ 运行时层<br/>堆与栈 / GC / JMM / JIT"]
  C -. "反作用于写法" .-> A
```

| 层 | 谁能看见 | 典型工具 | 典型问题 |
|---|---|---|---|
| 语言层 | 写源码的人 | IDE、`jshell` | 泛型为什么擦除、`record` 生成了什么 |
| 字节码层 | `javac` / 类加载器 | `javap -c -p`、`jdeps` | 重载选了哪个方法、桥方法从哪来 |
| 运行时层 | JVM | JFR、JConsole、`-Xlog:gc*`、JMH | 为什么卡、为什么 OOM、为什么优化没生效 |

**贯穿全课的判断法**：遇到结论先问「这是编译期决定的、类加载期决定的，还是运行期决定的」。比如 `String +` 在循环里变慢是**编译期**改写的问题；`synchronized` 的锁升级是**运行期**的问题；泛型取不到 `T.class` 是**编译期擦除**的问题。

## 二、8 章地图

| 章 | 主题 | 核心问题 | 学完能做到 |
|---|---|---|---|
| 0 | 导览 | 用什么模型读 Java | 把每个问题归到正确的层 |
| 1 | 类型与对象模型 | 装箱、String、值传递、equals 契约 | 解释 `==` 的一切怪现象，写出正确的相等性 |
| 2 | 面向对象与现代语法 | 动态分派、接口、record / sealed / 模式匹配 | 看懂 `javap` 里的方法调用指令，设计封闭层次 |
| 3 | 集合框架 | ArrayList / HashMap / fail-fast | 按数据规模和访问模式选容器，预判扩容成本 |
| 4 | 泛型、异常、反射 | 擦除与 PECS、资源关闭、动态代理 | 写出类型安全的泛型 API，知道反射的代价 |
| 5 | 并发编程 | JMM、锁、CAS、虚拟线程 | 说清一段代码「线程安全」的依据，不靠玄学 |
| 6 | JVM 内存与 GC | 对象布局、GC Roots、G1 / ZGC、OOM | 看懂 GC 日志，给出排查路径 |
| 7 | 字节码、类加载与 JIT | class 结构、双亲委派、内联 | 用 `javap` 验证猜测，知道基准测试怎么写才准 |
| 8 | 现代 Java 与结课 | 21 / 25 特性、Stream、自检清单 | 判断该用哪个 LTS，识别自己的知识空洞 |

顺序是刻意的：**1~4 章是语言与库（看得见的），5~6 章是运行时（看不见但决定线上表现），7 章回头用字节码把前六章的证据补齐，8 章收口到工程决策**。

## 三、前置关系

```mermaid
flowchart LR
  A["第 1 章<br/>类型与对象"] --> B["第 2 章<br/>面向对象"]
  A --> C["第 3 章<br/>集合框架"]
  B --> D["第 4 章<br/>泛型 / 反射"]
  C --> D
  D --> E["第 5 章<br/>并发"]
  E --> F["第 6 章<br/>内存与 GC"]
  F --> G["第 7 章<br/>字节码 / JIT"]
  G --> H["第 8 章<br/>结课"]
```

**不能跳的地方**：不搞懂对象布局（1 章）讲不清 `synchronized` 的锁标志位（5 章）；不搞懂引用与可达性（1 章）讲不清 GC Roots（6 章）；不搞懂方法调用（2 章）看不懂 `javap` 输出（7 章）。

## 四、三条学习规则

1. **不背结论，看证据。** `javap -c -p`、`-XX:+PrintFlagsFinal`、JFR、JMH 是这套课的「实验器材」。每条结论都尽量给一条能复现的命令。
2. **区分「规范保证」和「某个 JVM 的实现」。** 比如 JMM 的 happens-before 是规范保证，而「锁升级」是 HotSpot 的实现细节，换个 JVM 未必一样。面试答错最多的就是把实现细节当规范。
3. **每节做一次动手验证。** 只眼睛看过去，两周后剩下的只有形容词；亲手让 `contains` 返回 `false` 一次，会记很久。

## 五、版本口径（截至 2026 年）

- 新项目基线普遍是 **Java 21 LTS**（2023-09），**Java 25 LTS**（2025-09）是当前 LTS；Java 17 已进入维护期。
- 本套课代码以 **Java 21** 为基线，凡是 21 与 25 行为不同的地方（最典型：虚拟线程在 `synchronized` 里是否钉住载体线程）会单独标注。
- 三个容易记错的事实：虚拟线程在 **21 正式**（JEP 444），但 `synchronized` 阻塞会钉住载体线程，**JEP 491 在 24 修掉，25 是第一个没有这个缺陷的 LTS**；`ScopedValue` 在 **25 正式**；**结构化并发到 25 仍是预览**。字符串模板（String Templates）曾被预览后撤回，别写进生产代码。

## 六、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「Java 慢」是语言问题 | 混淆了启动、预热、稳态吞吐三件事 | JIT 预热后稳态吞吐很高；冷启动慢是 AOT / CDS 要解决的问题 |
| 「看懂 API 文档就会用」 | API 行为背后是数据结构与内存模型 | `HashMap` 用不好，根因常常是不懂哈希与扩容，不是不懂 `put` |
| 「并发问题加个 `volatile` 就好」 | volatile 只保证可见性与禁止特定重排序，不保证复合操作原子性 | `i++` 加 volatile 依然错，见 5-2 |

## 七、自检（先别看答案）

1. `Integer a = 1000; Integer b = 1000; a == b` 一定为 false 吗？
2. 一句 `list.add(x)` 的性能，可能由编译期、类加载期、运行期中哪几层共同决定？

### 参考答案（先自己想，再看下面）

1. **不「一定」**。`==` 比的是引用：缓存范围（默认 -128~127）外通常是两个对象而返回 false，但缓存上界可通过 `-XX:AutoBoxCacheMax` 调整，且若值来自同一个已装箱对象（如 `Integer b = a`）就相等。所以正确说法是「不该依赖 `==`，用 `equals`」。
2. **三层都有**：编译期决定泛型擦除与桥方法；类加载期决定 `ArrayList` 的实现类是否被替换 / agent 增强；运行期决定扩容、缓存命中、JIT 是否内联了 `add`。

---
L:
## 环境准备（10 分钟）

```bash
java -version        # 确认 JDK 21+；低于 21 后面虚拟线程一节跑不了
javap -version       # 第 7 章要用
jshell               # 交互式验证 1 章的小实验
```

**验收标准**：能说出本机 JDK 大版本号；在 `jshell` 里执行 `System.out.println(Integer.valueOf(127) == Integer.valueOf(127))` 并看到 `true`，再换成 `128` 看到 `false`。这两个结果不用现在解释，第 1 章会拆开讲。

@@J 1-1 | 第 1 章 · 类型与对象模型 | 入门 | 0-1
Q:
为什么 `Integer == 127` 相等、`== 128` 不等？装箱到底做了什么
A:
**`==` 对引用类型比的是「是不是同一个对象」，不是值。** 自动装箱调用 `Integer.valueOf(n)`，而它默认缓存了 **-128 ~ 127** 的 `Integer` 实例；范围内的值拿到的是同一个缓存对象，范围外每次都新建。所以比较值一律用 `equals`，或者先拆箱成基本类型。
D:
## 一、先分清两种类型系统

Java 不是「一切皆对象」：8 种基本类型存在栈帧的局部变量表 / 对象字段里，直接存值；引用类型存的是指向堆对象的指针（HotSpot 里叫 oop，开启压缩指针时 4 字节）。

| 基本类型 | 位宽 | 包装类 | 缓存 |
|---|---|---|---|
| `boolean` | 1（JVM 内部多按 int/byte 处理） | `Boolean` | 全部（TRUE / FALSE） |
| `byte` | 8 | `Byte` | 全部 256 个 |
| `short` | 16 | `Short` | -128~127 |
| `char` | 16 | `Character` | 0~127 |
| `int` | 32 | `Integer` | **-128~127，上界可调** |
| `long` | 64 | `Long` | -128~127 |
| `float` / `double` | 32 / 64 | `Float` / `Double` | 无缓存 |
| `void` | — | `Void` | — |

`Integer.valueOf(int)` 的核心逻辑（JDK 源码简化）：

```java
public static Integer valueOf(int i) {
    if (i >= IntegerCache.low && i <= IntegerCache.high)
        return IntegerCache.cache[i + (-IntegerCache.low)];
    return new Integer(i);
}
```

缓存上界由 `-XX:AutoBoxCacheMax=<n>` / `java.lang.Integer.IntegerCache.high` 控制，所以「128 一定不等」也不严谨——它取决于 JVM 参数。

## 二、把四种比较摆在一起看

```java
int    p = 1000, q = 1000;
Integer a = 1000, b = 1000;
Integer c = 127,  d = 127;

System.out.println(p == q);            // true  值比较
System.out.println(a == b);            // false 两个不同对象
System.out.println(a.equals(b));       // true  值比较
System.out.println(c == d);            // true  命中缓存，同一对象
System.out.println(a == p);            // true  一侧是基本类型 → 拆箱后值比较
```

**规则只有一条**：只要有一侧是基本类型，编译器就插入拆箱（`intValue()`），`==` 变成值比较；两侧都是包装类型，就按引用比较。

```mermaid
flowchart LR
  X["a == b"] --> Y{"两侧都是包装类型?"}
  Y -->|"是"| Z["比引用地址<br/>缓存命中才相等"]
  Y -->|"否，含基本类型"| W["插入 intValue()<br/>比数值"]
```

## 三、三个高频坑

**坑 1：null 拆箱 NPE。**

```java
Integer count = map.get("k");   // 可能 null
if (count == 0) { }            // 自动拆箱 → NullPointerException
```

写成 `Integer.valueOf(0).equals(count)` 或先判空。

**坑 2：三元运算符的类型提升。** 条件表达式要求两个分支类型统一，可能触发「拆箱 → 数值提升 → 再装箱」：

```java
Integer a = null;
Integer r = flag ? a : 0;   // 若 flag=false，0 被装箱；若表达式被提升为 int 且 a 为 null → NPE
```

更隐蔽的是 `Long v = flag ? 1L : 1;` 结果类型被统一成 `long`，容易和预期不符。**别在三元表达式里混用基本类型和包装类型**。

**坑 3：重载选择。** 重载解析优先「不装箱」的候选，且分阶段进行（先严格匹配，再允许装箱，最后才考虑可变参数）。

```java
void f(int x)      { System.out.println("int"); }
void f(Integer x)  { System.out.println("Integer"); }
f(1);              // int
f(Integer.valueOf(1)); // Integer
```

## 四、性能视角：装箱不是免费的

一个 `Integer` 对象在 HotSpot 上约 **16 字节**（12/8 字节对象头 + 4 字节 int 字段，按 8 字节对齐），外加引用本身 4 字节；而一个 `int` 就 4 字节。在 `List<Integer>` 里装 100 万个数，除了数组引用，还多出 100 万个堆对象、100 万次分配与后续 GC。这也是为什么高频数值场景要用 `int[]`、`IntStream` 或原始类型特化集合（如 fastutil / Eclipse Collections）。

但**不要因此写出「一律避免包装类」的结论**：泛型容器、可空语义、JDBC 映射都离不开包装类。判断依据是「这条路径上每秒分配多少」，不是「包装类不好」。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「`==` 比包装类的值」 | 只有两侧都是基本类型时才拆箱 | 两侧都是引用就比地址 |
| 「缓存范围永远是 -128~127」 | `IntegerCache.high` 可配置，其他包装类范围也不同 | 把它当实现细节，别写进逻辑 |
| 「用 `new Integer(1000)` 更好」 | 绕过缓存，一定产生新对象，且构造器早已被弃用 | 用 `valueOf` 或字面量赋值 |
| 「`equals` 也要注意类型」 | `Integer.equals` 里先判 `instanceof Integer` | `Integer(1).equals(Long(1))` 是 **false**，跨类型用 `.intValue()` 比 |

## 六、自检

1. `Long x = 100L; Long y = 100L; x == y` 结果？`long z = 100L; x == z` 呢？
2. 下面哪一行会抛异常？

```java
Integer a = null;
Object o = false ? a : 0;      // ①
Integer b = false ? a : 0;     // ②
```

### 参考答案（先自己想，再看下面）

1. 前者 **true**（Long 缓存 -128~127），后者 **true**（拆箱后数值比较）。两行答案不同，原因不同，面试要能分开讲。
2. **② 更危险**：② 的分支被统一为 `int`，`a` 需要拆箱，null 触发 NPE；① 的结果类型按引用规则处理，赋给 `Object` 得到装箱后的 `0`，不触发对 `a` 的拆箱。核心是「条件表达式先定类型，再决定要不要拆箱」。

---
L:
## 用 jshell 亲自验证

```java
Integer a = 1000, b = 1000;
System.out.println(a == b);              // false
System.out.println(a.equals(b));         // true
System.out.println(a == 1000);           // true（拆箱）
System.out.println(Integer.valueOf(127) == Integer.valueOf(127)); // true
```

再带参数重启一次，观察缓存上界的影响：

```bash
jshell -R-XX:AutoBoxCacheMax=2000
# 然后执行 Integer.valueOf(1000) == Integer.valueOf(1000) → true
```

**验收标准**：能解释这四行输出各自走的是「引用比较 / equals / 拆箱 / 缓存」中的哪一条；能说出 `-XX:AutoBoxCacheMax` 为什么能改变结果，以及为什么业务代码不该依赖它。

@@J 1-2 | 第 1 章 · 类型与对象模型 | 入门 | 1-1
Q:
String 为什么设计成不可变？`new String("abc")` 到底创建了几个对象
A:
**不可变换来四件事：线程安全、hashCode 可缓存、常量池可安全复用、作为参数传递时不会被偷偷改掉**（类加载路径、网络连接串、HashMap 的 key 都依赖这一点）。至于「几个对象」：字面量 `"abc"` 在字符串常量池里有一个；`new String("abc")` 一定会在堆上再新建一个；所以答案是**至少一个、通常两个**，但要先问「常量池里此前有没有」。
D:
## 一、不可变是怎么做到的

`String` 的 `value` 是 `private final`（Java 9 起为 `byte[]`，配合 `coder` 区分 LATIN1 / UTF-16），类本身是 `final`，没有任何方法会修改已发布的数组，构造时对传入数组做拷贝。

```java
// JDK 9+ 简化示意
public final class String {
    private final byte[] value;
    private final byte coder;      // 0 = LATIN1, 1 = UTF-16
    private int hash;              // 缓存，默认 0
}
```

**Compact Strings（Java 9）**：全是 Latin-1 字符时每字符只占 1 字节，纯英文文本内存直接减半。这解释了为什么「一个 char 两字节」在现代 JDK 上已经不准确。

四个收益拆开看：

| 收益 | 依赖的机制 | 反例 |
|---|---|---|
| 线程安全 | 状态发布后不再变化 | `StringBuilder` 需要外部同步 |
| hash 可缓存 | `hash` 字段一次算好 | 可变对象做 HashMap key 会「丢」 |
| 常量池复用 | 相同字面量指向同一实例 | 若可变，一处改动污染所有引用 |
| 安全 | 传参后引用仍可信 | `File` / 类名 / SQL 片段若被改会越权 |

## 二、常量池与 intern

```java
String a = "abc";                 // 常量池引用
String b = "abc";                 // 同一个引用
String c = new String("abc");     // 堆上新对象
String d = c.intern();            // 返回常量池里那个引用

System.out.println(a == b);       // true
System.out.println(a == c);       // false
System.out.println(a == d);       // true
```

**常量池在堆里**（Java 7 起从 PermGen 移到堆，Java 8 移除 PermGen 换成 Metaspace，类元信息在 Metaspace，字符串常量池仍在堆）。`intern()` 在现代 JDK 上是把「首次出现的实例引用」登记进池，不一定是复制对象，所以别用老资料里的「复制一份」来理解。

`intern()` 不是免费优化：池本身是哈希表，大量动态字符串 intern 会撑大它且回收依赖 GC。**只适合高重复度、生命周期长的枚举型字符串**。

## 三、`+` 拼接：编译器替你做了什么

```java
String s = "a" + "b" + "c";      // 编译期常量折叠 → "abc"，运行时零拼接
```

但一旦涉及变量，Java 9+ 用 `invokedynamic` + `StringConcatFactory` 生成拼接策略（Java 8 是编译期直接改写为 `StringBuilder`）。关键差别在**循环里**：

```java
// 坏：每轮都生成新的中间 String / builder，O(n²) 级别的拷贝
String s = "";
for (int i = 0; i < n; i++) s += i;

// 好：一个 builder，n 次 append，最后 toString 一次
StringBuilder sb = new StringBuilder();
for (int i = 0; i < n; i++) sb.append(i);
String s = sb.toString();
```

编译器只会对**单个表达式**做优化，跨循环迭代无法合并。用 `javap -c` 能看到循环体里反复出现拼接调用。

| 类型 | 可变 | 线程安全 | 场景 |
|---|---|---|---|
| `String` | 否 | 是（不可变） | 绝大多数场景、Map key、常量 |
| `StringBuilder` | 是 | 否 | 单方法内的局部拼接（默认选它） |
| `StringBuffer` | 是 | 是（方法 synchronized） | 几乎只在遗留 API 里遇到；别为「线程安全」主动选它 |

**注意**：`StringBuffer` 的同步只保证单次 `append` 原子，并不让「多次 append 组成的逻辑」原子，靠它做并发拼接本身就是设计错误。

## 四、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「`substring` 会共享原数组导致内存泄漏」 | 这是 **Java 7u6 之前**的行为 | 现代 JDK 会拷贝新数组 |
| 「`==` 不能比字符串，所以永远用 equals」 | 方向对但理由常错 | 同常量池引用时 `==` 恰好为 true，但这是巧合，不要依赖 |
| 「`String` 的 `+` 一定很慢」 | 单表达式被编译期优化 | 慢的是循环内反复拼接 |
| 「`isEmpty()` 与 `isBlank()` 一回事」 | `isEmpty` 只判长度为 0 | `"  ".isBlank()` 为 true，`isEmpty()` 为 false（Java 11+） |

## 五、自检

1. `String s = new String("abc");` 执行完，堆上至少有几个 String 对象？若这行之前已有别处用过 `"abc"` 呢？
2. 下面两段代码在 `n = 100000` 时复杂度差别是什么？为什么编译器救不了第一段？

```java
// A
String r = "";
for (int i = 0; i < n; i++) r += i;
// B
StringBuilder b = new StringBuilder();
for (int i = 0; i < n; i++) b.append(i);
```

### 参考答案（先自己想，再看下面）

1. 字面量 `"abc"` 在常量池里有一个；`new` 在堆上再建一个 → **两个**（首次出现时）。若此前已有 `"abc"` 字面量被加载，常量池对象已存在，这一行**只新建堆上那一个**。所以「几个对象」的正确回答是分情况 + 说明前提。
2. A 每轮生成新的不可变字符串并复制已有内容，累计拷贝量 O(n²)；B 是均摊 O(n)。编译器优化作用域是单个表达式，跨迭代无法把多次拼接合并成一个 builder。

---
L:
## 用 javap 看拼接

```java
// Concat.java
public class Concat {
    static String once(String x) { return "prefix-" + x; }
    static String loop(int n) {
        String s = "";
        for (int i = 0; i < n; i++) s += i;
        return s;
    }
}
```

```bash
javac Concat.java
javap -c -p Concat.class
```

**验收标准**：在 `once` 里只看到一次 `invokedynamic`（拼接引导方法），而在 `loop` 的循环体内看到**每轮都调用**拼接；能指着字节码说出「慢在哪一轮」。`javap` 的证据比印象可靠。

@@J 1-3 | 第 1 章 · 类型与对象模型 | 进阶 | 1-2
Q:
Java 到底是值传递还是引用传递？为什么重写 equals 必须重写 hashCode
A:
**只有值传递。** 传对象时，传的是「引用值的一份拷贝」：方法内能通过这份拷贝改到堆上的同一个对象，但把形参重新指向新对象，实参不会跟着变。

**equals 与 hashCode 必须成对**，因为 `HashMap` / `HashSet` 是先用 hashCode 定位桶、再用 equals 判等；只重写 equals 会让两个「逻辑上相等」的对象落进不同桶，出现 `set.contains(x) == false` 这种明明存进去却找不到的现象。
D:
## 一、值传递：一个能一次讲清的例子

```java
static void swap(Integer a, Integer b) { Integer t = a; a = b; b = t; }
static void mutate(List<String> l)     { l.add("changed"); }

Integer x = 1, y = 2;
swap(x, y);                 // x 仍是 1，y 仍是 2
List<String> list = new ArrayList<>();
mutate(list);               // list 里多了 "changed"
```

```mermaid
flowchart LR
  S["调用方栈帧<br/>x ──► 堆对象 A"] --> C["被调方栈帧<br/>a ──► 堆对象 A（拷贝的引用值）"]
  C --> M["l.add 顺着引用改 A<br/>调用方看得见"]
  C --> R["a = 新对象<br/>只改被调方栈帧的字，调用方看不见"]
```

「能改对象内容」不等于「引用传递」。判断标准只有一句：**把形参重新赋值，实参会不会变**。C++ 的 `&` / Pascal 的 `var` 才会变，Java 永远不会。

## 二、equals 的五条契约

重写 `equals` 必须满足（否则集合、排序、缓存的行为不可预测）：

| 契约 | 含义 |
|---|---|
| 自反性 | `x.equals(x)` 为 true |
| 对称性 | `x.equals(y)` 与 `y.equals(x)` 一致 |
| 传递性 | x=y、y=z ⇒ x=z |
| 一致性 | 参与比较的字段没变，多次调用结果不变 |
| 非空性 | `x.equals(null)` 为 false |

**对称性最容易在继承里被破坏**：父类用 `instanceof Parent`、子类又加了自己的字段判断，就可能出现 `parent.equals(child) == true` 而 `child.equals(parent) == false`。两种解法：

- 用 `getClass() != o.getClass()` 严格限定同类（适合实体 / 值对象）；
- 或者把相等性定义在「不可变基类」上，子类不新增相等性字段。

**别用可变字段参与 equals / hashCode**，这是下一节的坑。

## 三、hashCode 契约与 HashMap 的查找链路

规范只要求三点：同一对象（参与字段不变）多次调用返回相同值；`equals` 为 true 的两个对象 hashCode **必须相等**；`equals` 为 false 的对象 hashCode **不要求**不同（碰撞由桶内链表/树处理）。

```mermaid
flowchart LR
  A["get(key)"] --> B["hash(key.hashCode())<br/>定位桶下标"]
  B --> C{"桶内元素<br/>hashCode 相同?"}
  C -->|"否"| D["直接返回 null<br/>永远走不到 equals"]
  C -->|"是"| E["逐个 equals 比对"]
```

所以只重写 equals 的后果不是「性能差一点」，而是**定位到错误的桶，equals 根本没机会执行**。

## 四、一份能直接抄的正确实现

```java
public final class Money {
    private final long cents;
    private final String currency;

    public Money(long cents, String currency) {
        this.cents = cents;
        this.currency = Objects.requireNonNull(currency);
    }

    @Override public boolean equals(Object o) {
        if (this == o) return true;                       // 快路径
        if (o == null || getClass() != o.getClass()) return false;
        Money m = (Money) o;
        return cents == m.cents && currency.equals(m.currency);
    }

    @Override public int hashCode() { return Objects.hash(cents, currency); }
}
```

更省事的现代写法：直接用 **`record Money(long cents, String currency)`**，编译器自动生成 `equals` / `hashCode` / `toString` / 访问器，且字段天然 final（见 2-2）。

**注意 `Objects.hash(...)` 会创建 `Object[]`**，在极高频路径上有分配开销；此时手写 `31 * Long.hashCode(cents) + currency.hashCode()` 更合适。

## 五、可变 key：一个会「丢元素」的实验

```java
class Key { int id; Key(int id) { this.id = id; }
    @Override public boolean equals(Object o) { return o instanceof Key k && k.id == id; }
    @Override public int hashCode() { return id; } }

Set<Key> set = new HashSet<>();
Key k = new Key(1);
set.add(k);
k.id = 2;                       // 参与 hash 的字段变了
System.out.println(set.contains(k)); // false —— 桶号按 1 存，按 2 找
System.out.println(set.size());      // 仍是 1，对象还在，只是取不出/删不掉
```

**结论**：HashMap 的 key 必须不可变，或者至少「相等性相关字段」在入表后永不改变。这也是为什么 `String`、`Integer`、`record` 是天然的好 key。

## 六、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「Java 传对象是引用传递」 | 混淆了「引用值」和「引用本身」 | 拷贝的是引用值，重新赋值不影响实参 |
| 「hashCode 相同就是同一个对象」 | hashCode 只有 32 位，碰撞必然存在 | 先看 hashCode 分桶，再由 equals 定判 |
| 「`equals` 里用 `==` 比字段就行」 | 只适用于基本类型；引用字段会退化为地址比较 | 引用字段用 `Objects.equals` |
| 「只重写 hashCode 也能去重」 | 没有 equals 就用 Object 的地址比较 | 两个契约必须同时成立 |

## 七、自检

1. `equals` 用 `instanceof` 和用 `getClass()` 各会在什么场景出问题？
2. 一个对象 `hashCode` 返回常量 `1`，放进 `HashMap` 后功能还正常吗？性能呢？

### 参考答案（先自己想，再看下面）

1. `instanceof` 在**子类新增相等性字段**时会破坏对称性；`getClass()` 在**代理 / 子类增强**（如 Hibernate 懒加载代理、CGLIB）时可能把「逻辑上相等」的对象判为不等。选哪个取决于是否需要跨子类相等，一旦选定就要写进类的契约。
2. 功能**正常**（equals 仍会逐个比对），但所有元素落在同一个桶，查找退化为 O(n)；Java 8 起桶长度超过阈值会树化为红黑树，退化到 O(log n)。这正说明 hashCode 的契约是**正确性要求**，分布均匀是**性能要求**。

---
L:
## 让 contains 返回 false

把上面「可变 key」那段代码粘进 `jshell`，依次观察 `set.add(k)`、`k.id = 2`、`set.contains(k)`、`set.size()`、`set.remove(k)` 的返回值。

**验收标准**：能解释「元素还在，但 contains 和 remove 都失效」的完整链路（存时桶 = hash(1)，取时桶 = hash(2)），并说出一条工程规则：进集合的 key 用不可变字段或 `record`。

@@J 2-1 | 第 2 章 · 面向对象与现代语法 | 进阶 | 1-3
Q:
多态在字节码层是怎么实现的？重载和重写到底谁在编译期决定
A:
**重写走动态分派**：普通实例方法编译成 `invokevirtual`，运行期按对象**实际类型**从虚方法表里选目标。**重载是编译期静态绑定**：编译器只看声明类型，按「最具体且兼容」的候选选一个方法描述符，写死在字节码里。

另外两个反直觉的点：`super.m()`、私有方法、构造器用 `invokespecial`，不参与多态；**字段访问和静态方法永远静态绑定**，字段没有多态。
D:
## 一、五条调用指令

| 指令 | 绑定时机 | 典型用途 |
|---|---|---|
| `invokestatic` | 编译期 | 静态方法 |
| `invokespecial` | 编译期 | 构造器、私有方法、`super.m()` |
| `invokevirtual` | 运行期 | 普通实例方法（重写分派） |
| `invokeinterface` | 运行期 | 通过接口类型调用 |
| `invokedynamic` | 运行期首次执行 | lambda、字符串拼接、动态语言 |

HotSpot 为每个类维护 **vtable**（单继承的方法表），接口调用走 **itable** 搜索；JIT 会通过类型剖面把「实际只有一个实现」的虚调用**去虚拟化并内联**，并在出现新子类时**去优化**回退（第 7 章展开）。所以「虚调用一定慢」也是过时的结论。

## 二、一张图看懂「声明类型 vs 实际类型」

```mermaid
flowchart TB
  A["编译期<br/>Animal a = new Dog()"] --> B["声明类型 Animal<br/>决定能调用哪些方法、重载选哪个"]
  A --> C["实际类型 Dog<br/>决定 invokevirtual 最终落到哪个实现"]
  B --> D["javap 里写死的方法描述符"]
  C --> E["运行期查 vtable"]
```

## 三、把重载和重写放在同一段代码里

```java
class Animal { void eat(Animal a) { System.out.println("A-Animal"); } }
class Dog extends Animal {
    @Override void eat(Animal a) { System.out.println("Dog-Animal"); }
    void eat(Dog d)              { System.out.println("Dog-Dog");   }  // 重载，不是重写
}

Animal a = new Dog();
Animal p = new Dog();
a.eat(p);        // Dog-Animal
```

为什么不是 `Dog-Dog`：编译期 `a` 的声明类型是 `Animal`，候选只有 `eat(Animal)`；虽然实参 `p` 运行时是 `Dog`，但重载解析**不看运行期类型**。随后 `invokevirtual` 按 `a` 的实际类型 `Dog` 分派到 `Dog.eat(Animal)`。

**顺序记牢**：先编译期用声明类型做重载解析 → 再运行期用实际类型做重写分派。

## 四、字段没有多态

```java
class A { int x = 1; int f() { return x; } }
class B extends A { int x = 2; @Override int f() { return x; } }
A o = new B();
System.out.println(o.x);   // 1  ← 字段按声明类型静态解析（隐藏 hiding）
System.out.println(o.f()); // 2  ← 方法动态分派
```

这也解释了为什么**不要用 public 字段、不要重写父类字段名**：字段名相同只是两个互不相干的存储槽。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「多态是运行期决定调用哪个方法，所以重载也运行期选」 | 混了两步 | 重载编译期定描述符，重写运行期定实现 |
| 「`@Override` 是多态的开关」 | 注解只是编译期校验 | 去掉注解，只要是合法重写照样分派 |
| 「接口调用一定比类调用慢」 | 忽略 JIT 内联 | 单实现场景常被去虚拟化 |
| 「静态方法可以被重写」 | 静态绑定 | 子类同名静态方法只是**隐藏**，用引用调用会走声明类型那个 |

## 六、自检

1. `super.m()` 为什么编译成 `invokespecial`？如果改成 `invokevirtual` 会发生什么？
2. 下面输出什么？

```java
class P { static void s() { System.out.println("P"); } }
class C extends P { static void s() { System.out.println("C"); } }
P p = new C(); p.s();
```

### 参考答案（先自己想，再看下面）

1. `super` 的语义是「跳过当前类的重写，明确调用父类实现」，必须静态绑定；若用 `invokevirtual`，若子类还有更下层的重写就会再次分派，甚至递归回当前方法，`super` 就失去意义。
2. 输出 **`P`**。静态方法用 `invokestatic` 静态绑定，只看声明类型 `P`；而且用实例变量调静态方法本身就是该被 IDE 警告的写法。

---
L:
## 用 javap 验证

```java
// Dispatch.java
class Animal { void eat(Animal a) {} }
class Dog extends Animal { @Override void eat(Animal a) {} void eat(Dog d) {} }
public class Dispatch {
    public static void main(String[] args) {
        Animal a = new Dog(); Dog p = new Dog();
        a.eat(p);                 // 观察这条
        Dog d = new Dog(); d.eat(p);
    }
}
```

```bash
javac Dispatch.java && javap -c Dispatch.class
```

**验收标准**：在 `main` 里找到两处 `invokevirtual`，能指出两次调用的方法描述符分别是 `eat:(LAnimal;)V` 与 `eat:(LDog;)V`，并解释为什么 `a.eat(p)` 明明传的是 Dog 却选了 `Animal` 版本。

@@J 2-2 | 第 2 章 · 面向对象与现代语法 | 进阶 | 2-1
Q:
接口默认方法和抽象类怎么选？record / sealed / 模式匹配各自解决了什么问题
A:
**抽象类表达「是什么 + 共享状态」，接口表达「能做什么」。** 默认方法是为了**接口演化**（给老接口加新方法而不破坏所有实现类），不是给 Java 补多继承状态——接口依然不能持有实例字段。

`record` 把「不可变数据载体」从几十行模板压缩成一行；`sealed` 把继承层次**封闭成一个编译期已知的有限集合**；有了封闭集合，编译器才能对 `switch` 做**穷尽性检查**，模式匹配才有意义。三者是一条链，不是三个孤立语法糖。
D:
## 一、抽象类 vs 接口

| 维度 | 抽象类 | 接口 |
|---|---|---|
| 实例状态 | 可以有可实例字段 | 只能有 `public static final` 常量 |
| 继承数量 | 单继承 | 多实现 |
| 构造器 | 有 | 无 |
| 访问修饰符 | 任意 | 方法默认 public |
| 语义 | is-a、共享模板与状态 | can-do、能力契约 |
| 演化 | 加抽象方法会破坏子类 | 加 **default 方法**可不破坏实现类 |

**默认方法的三条冲突规则**（菱形继承）：

1. **类优先**：父类/超类的具体方法胜过任何接口的 default；
2. **子接口优先**：更具体的接口 default 胜过低层接口；
3. 若两条 default 无优先级关系，**实现类必须显式覆写**，用 `X.super.m()` 指定。

```java
interface A { default String m() { return "A"; } }
interface B { default String m() { return "B"; } }
class C implements A, B {
    @Override public String m() { return A.super.m() + "+C"; }  // 必须，否则编译失败
}
```

## 二、record 到底生成了什么

```java
public record Money(long cents, String currency) {
    public Money {                        // 紧凑构造器：参数校验写这里
        Objects.requireNonNull(currency);
    }
}
```

`javac` 生成：`final` 类（隐式继承 `java.lang.Record`）、每个组件一个 `private final` 字段、同名访问器（**不是** `getXxx`）、`equals` / `hashCode` / `toString`、全参构造器和紧凑构造器。

| 适合 | 不适合 |
|---|---|
| DTO、配置快照、Map key、复合主键、事件载荷 | JPA 实体（需要无参构造 + 可变字段） |
| 方法返回值、Stream 中间结果 | 需要继承或后续扩展字段的类 |
| 需要在 equals 上严格一致的值对象 | 有可变集合字段且不加防御性拷贝的场景 |

**注意**：record 的字段不可变，但如果组件本身是 `List` 之类的可变对象，内容仍可被改。要在紧凑构造器里 `list = List.copyOf(list)` 做防御性拷贝。

## 三、sealed + 模式匹配：让编译器替你兜底

```java
sealed interface Shape permits Circle, Rect {}
record Circle(double r) implements Shape {}
record Rect(double w, double h) implements Shape {}

static double area(Shape s) {
    return switch (s) {
        case Circle(var r)    -> Math.PI * r * r;
        case Rect(var w, var h) -> w * h;
        // 没有 default：编译器知道 Shape 只有两种实现，穷尽
    };
}
```

此时若新增 `permits Triangle`，**`area` 会编译失败**，而不是上线后走兜底分支吞掉新类型。这就是把「运行时遗漏」提前成「编译期错误」。

版本口径：`record` / `instanceof` 模式匹配 / `sealed` 在 **Java 16/17 正式**，`switch` 模式匹配与 record patterns 在 **Java 21 正式**；Java 25 里 primitive patterns 仍是预览、`_` 未命名变量已正式。

## 四、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「default 方法 = 多继承」 | 接口没有实例状态 | 只是行为复用，状态仍只能在类里 |
| 「record 就是 Lombok @Data」 | @Data 生成 setter、可变、可继承 | record 语义是**不可变值**，无 setter、final |
| 「sealed 限制越多越难扩展」 | 恰恰相反，新增子类型会得到编译期清单 | 编译器会列出所有漏改的 switch |
| 「switch 加 default 更安全」 | 在 sealed 穷尽 switch 里加了 default 会**关掉**穷尽性检查 | 新子类型会被 default 静默吞掉 |

## 五、自检

1. 一个 `record Point(int x, int y)` 作为 `HashMap` 的 key 安全吗？如果组件换成 `int[]` 呢？
2. 接口 `A` 与 `B` 都有同名 default 方法，实现类只继承 `A` 的写法该怎么写？为什么不能直接编译通过？

### 参考答案（先自己想，再看下面）

1. 组件是基本类型时**安全**（自动生成 equals/hashCode 且不可变）。换成 `int[]` 后，`equals` 退化为数组**引用比较**，且数组内容仍可从外部修改 → 既判错等，又可能改变相等性，是典型坏 key。应换成不可变 `List<Integer>` 并做 `List.copyOf`。
2. 必须在实现类里覆写并写 `return A.super.m();`。两条 default 没有优先级关系时，编译器拒绝「猜一个」，强制作者显式表达意图。

---
L:
## 编译期穷尽性实验

```java
sealed interface Shape permits Circle, Rect, Triangle {}
record Circle(double r) implements Shape {}
record Rect(double w, double h) implements Shape {}
record Triangle(double a, double b) implements Shape {}
// switch 只写 Circle / Rect 两个 case、不加 default，用 javac 编译
```

**验收标准**：看到编译错误「the switch statement does not cover all possible input values」；补上 `Triangle` 后编译通过。然后加一个 `default` 再删掉 `Triangle` 分支，确认错误消失——这就是「default 会关掉穷尽检查」的直接证据。

@@J 2-3 | 第 2 章 · 面向对象与现代语法 | 深入 | 2-2
Q:
lambda 里的 `this` 是谁？为什么捕获的局部变量必须 effectively final
A:
**lambda 没有自己的 `this`，`this` 指向外围对象**（匿名内部类才有自己的 this）。这是两者最实质的差别之一。

局部变量要求 final / effectively final，是因为 lambda 捕获的是**变量值的一份拷贝**：局部变量存在栈帧里，方法返回就消失；若允许两边各自修改同一名字，就会出现「改了哪一份」的语义分裂。字段不受此限制，因为字段通过 `this` 间接读堆，两边本来就是同一份。
D:
## 一、两种写法，两种对象模型

```java
class Outer {
    String name = "outer";
    void demo() {
        Runnable a = new Runnable() {
            @Override public void run() { System.out.println(this.getClass()); }
        };
        Runnable b = () -> System.out.println(this.name);
        a.run();  // Outer$1
        b.run();  // outer
    }
}
```

| 维度 | 匿名内部类 | lambda |
|---|---|---|
| `this` | 指向匿名类实例 | 指向外围对象 |
| 字节码 | 编译出 `Outer$1.class` | `invokedynamic` + 生成 `lambda$...` 私有方法，运行期由 `LambdaMetafactory` 构造 |
| 变量遮蔽 | 可以声明同名的局部变量 | 不能与外围局部变量重名 |
| 捕获 | 编译器生成 `val$x` 字段 | 由引导方法把捕获值作为参数传给生成的实例 |

**非捕获 lambda 会被缓存成单例**（同一个调用点反复返回同一实例），捕获型 lambda 每次执行调用点通常新建实例——除非被逃逸分析优化掉（见 6-2）。

## 二、为什么不能改捕获变量

```java
int count = 0;
list.forEach(x -> count++);   // 编译失败：must be final or effectively final
```

编译器给的理由是语言规则，背后的模型是：

```mermaid
flowchart LR
  S["栈帧局部变量 count<br/>方法结束即销毁"] -->|"值拷贝"| L["lambda 实例字段 arg$1<br/>可能活到方法返回之后"]
  L --> Q["若两边都能写<br/>谁是真值?"]
```

想累加，用**本来就活在堆上**的容器：`AtomicInteger`、`int[]`（单元素数组，不推荐但常见）、或直接用 `reduce` / 求和 Stream。**注意**：把变量改成 `AtomicInteger` 不是为了「绕过 final」，而是明确选择「共享可变堆状态」——并发下还要考虑线程安全。

**`effectively final` 的意思**：没有显式 `final`，但初始化后从未重新赋值，编译器照样认可。只要有一处 `count = ...` 或 `count++` 就不行。

## 三、字段为什么随便改

```java
class Counter {
    int n = 0;
    Runnable r = () -> n++;      // 合法
}
```

因为 `n` 不在栈帧里，lambda 实际捕获的是 `this`，`n++` 编译成对 `this.n` 的读写。**代价**：捕获 `this` 会让 lambda 持有整个外围对象，匿名回调注册到长生命周期组件时容易造成泄漏（Android 里尤其典型）。

## 四、方法引用的四种形态

| 写法 | 等价 lambda | 绑定 |
|---|---|---|
| `Class::staticMethod` | `(a,b) -> Class.m(a,b)` | 静态 |
| `obj::instanceMethod` | `(a) -> obj.m(a)` | 捕获指定对象 |
| `Class::instanceMethod` | `(o,a) -> o.m(a)` | 第一个参数当接收者 |
| `Class::new` | `(a) -> new Class(a)` | 构造引用 |

`list.stream().map(String::length)` 属于第三种：`String` 是接收者类型，流里的每个元素作为 `this`。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「lambda 就是匿名内部类的简写」 | 字节码、this、变量遮蔽规则都不同 | 是 `invokedynamic` 时代的独立机制 |
| 「捕获变量不能改，是因为线程安全」 | 规则与并发无关，单线程同样禁止 | 是栈帧生命周期与值拷贝语义 |
| 「`this::method` 不会泄漏」 | 它明确捕获了 `this` | 长生命周期回调里要用弱引用或静态内部类 |
| 「lambda 一定有对象分配」 | 非捕获型被缓存，捕获型可能被标量替换 | 分配与否由逃逸分析决定 |

## 六、自检

1. 在实例方法里写 `Runnable r = () -> System.out.println(this);`，打印的是 lambda 自己吗？
2. `String[] arr = {"a"}; Runnable r = () -> arr[0] = "b";` 合法吗？为什么？

### 参考答案（先自己想，再看下面）

1. 不是，打印的是外围对象。lambda 里没有独立的 `this` 绑定，词法作用域直接穿透到外围类。
2. **合法**。被捕获的是数组引用这份值（未重新赋值），改的是堆上数组的内容；final 约束的是「引用变量不能重新指向」，不是「堆对象不可变」。这也说明用数组绕开 final 只是语法技巧，语义上仍是共享可变状态。

---
L:
## 看清 lambda 的字节码

```java
public class Lambda {
    void f() {
        int k = 7;
        Runnable cap = () -> System.out.println(k);       // 捕获型
        Runnable plain = () -> System.out.println("hi");  // 非捕获型
    }
}
```

```bash
javac Lambda.java && javap -c -p Lambda.class
```

**验收标准**：找到 `invokedynamic` 调用点、看到 BootstrapMethods 里的 `LambdaMetafactory`，以及 `private void lambda$f$0(int)` 这个带捕获参数的生成方法；能说出为什么 `cap` 对应的生成方法签名里多了一个 `int` 参数。

@@J 3-1 | 第 3 章 · 集合框架 | 进阶 | 2-3
Q:
ArrayList 中间插入一定比 LinkedList 慢吗？为什么复杂度表会骗人
A:
**不一定，而且多数真实场景下 ArrayList 更快。** 教科书的 O(n) vs O(1) 只算了「移动元素 / 改指针」这一步，默认你**已经持有目标节点的引用**。按 `index` 插入时，LinkedList 得先从头部或尾部走 n/2 步找到节点，定位本身就是 O(n)；再加上每个节点是独立堆对象、遍历时指针跳跃导致缓存未命中，常数项差出好几倍。
D:
## 一、把「定位成本」算进去

| 操作 | ArrayList | LinkedList（按 index） | LinkedList（已持有节点/迭代器） |
|---|---|---|---|
| `get(i)` | O(1) | O(n) | O(1) |
| 头/尾插入 | 头 O(n) / 尾均摊 O(1) | O(n) 定位 + O(1) 改链 | O(1) |
| 中间插入 | O(n)（数组拷贝） | O(n) 定位 + O(1) 改链 | **O(1)** |
| 顺序遍历 | 连续数组，预取友好 | 指针跳跃，cache miss 多 | — |
| 每元素额外内存 | 1 个引用（压缩后 4B） | 节点对象头 + prev + next + item ≈ 24~32B | — |

**结论**：只有当代码里已经拿到 `ListIterator` 位置、并在同一处连续增删时，链表的 O(1) 才兑现。绝大多数业务代码是「按 id 查出来再改」或「整体遍历」，此时链表没有优势。

## 二、内存布局才是性能的主角

```mermaid
flowchart LR
  subgraph A["ArrayList"]
    direction LR
    a1["ref0"] --- a2["ref1"] --- a3["ref2"] --- a4["ref3"]
  end
  subgraph B["LinkedList"]
    direction LR
    n1["node0<br/>prev|item|next"] -.-> n2["node1<br/>prev|item|next"] -.-> n3["node2<br/>prev|item|next"]
  end
```

CPU 按 **64 字节缓存行**取内存：连续引用数组一次能预取十几个引用；链表每跳一个节点就可能是一次新的内存访问。另外每个节点都是一次分配，GC 也要逐个标记。所以「大 O 相同」时，常数往往决定结果。

## 三、ArrayList 的扩容机制

- 初始容量默认 **10**（无参构造是延迟分配，首次 add 才建数组）；
- 增长约 **1.5 倍**（`oldCapacity + (oldCapacity >> 1)`），通过 `Arrays.copyOf` 复制；
- 负载逼近时提前 `ensureCapacity(n)` 可以把「多次扩容 + 多次复制」压成一次。

```java
List<Row> rows = new ArrayList<>(expectedSize);   // 已知规模时务必显式给容量
```

**注意**：`new ArrayList<>(100)` 是「容量 100、size 0」，不是「有 100 个元素」；`size()` 仍是 0，`get(0)` 会抛异常。要预填元素得循环 add 或用 `Collections.nCopies`。

## 四、什么时候链表/双端队列真的合适

- **队头队尾增删**：优先 `ArrayDeque`，它是循环数组，内存连续且无节点开销；`LinkedList` 只是「也实现了 Deque」，并非更优选择。
- **已持有节点引用的批量拼接**：链表的 O(1)  splice 才有意义。
- **需要 `ListIterator` 在遍历中就地插入**：链表可用，但仍要评估缓存成本。

换句话说：`LinkedList` 在现代 JDK 里是一个「几乎总能用别的东西替代」的类，面试的价值主要是考你是否理解复杂度表的**前提假设**。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「频繁插入就用 LinkedList」 | 忽略定位 O(n) 与缓存 | 先问「怎么找到插入位置」 |
| 「ArrayList 扩容是 2 倍」 | 那是某些语言的实现 | JDK ArrayList 是约 1.5 倍；HashMap 才是 2 倍 |
| 「`new ArrayList<>(n)` 就有 n 个元素」 | 参数含义是容量 | size 仍为 0 |
| 「`Arrays.asList` 返回可增删的 List」 | 返回固定大小的数组视图 | `add/remove` 抛 `UnsupportedOperationException`，`set` 可以 |

## 六、自检

1. 一个「反复在第 0 位插入 10 万次」的场景，ArrayList 和 LinkedList 谁快？为什么？
2. 遍历 100 万个 Integer 并求和，两者差距主要来自哪两项？

### 参考答案（先自己想，再看下面）

1. 通常是 **LinkedList 更快**（如果用的是 `add(0, x)` 且实现走头插），因为它无需移动已有元素；但若是 `ArrayList` 且能改成尾部 add 再 `Collections.reverse`，或用 `ArrayDeque` 头插，结果会反转。答案的重点是「先明确 API 调用方式与定位成本」，不是背结论。
2. 一是**缓存局部性**（连续数组 vs 指针跳跃），二是**对象数量与 GC 压力**（链表 100 万个节点对象）。两者都与大 O 无关。

---
L:
## 数量级对比（演示用，非严谨基准）

```java
int n = 200_000;
List<Integer> a = new ArrayList<>(), l = new LinkedList<>();
long t = System.nanoTime();
for (int i = 0; i < n; i++) a.add(i);
long ta = System.nanoTime() - t;
t = System.nanoTime();
for (int i = 0; i < n; i++) l.add(i);
long tl = System.nanoTime() - t;
System.out.printf("array=%.1fms linked=%.1fms%n", ta/1e6, tl/1e6);
```

**验收标准**：能说出为什么这个实验**不能**当成性能结论（JIT 预热、GC 干扰、死代码消除、单次采样），并指出严谨做法要用 **JMH**（第 7 章会写）。这一步的目的只是让「数量级差异」变得可见。

@@J 3-2 | 第 3 章 · 集合框架 | 深入 | 3-1
Q:
HashMap 的哈希扰动、扩容与树化分别解决什么问题？为什么容量是 2 的幂
A:
**扰动（`h ^ (h >>> 16)`）**把高位信息混进低位，避免某些 hashCode 高位有区分度、低位全相同导致的集中碰撞；**扩容**在元素变多时把桶数组翻倍并重新分散，维持 O(1) 均摊查找；**树化**是极端碰撞下的兜底，把单个桶的查找从 O(n) 降到 O(log n)。

容量取 2 的幂，是为了用 `(n - 1) & hash` 一条位与代替取模，并让扩容时元素只需按「新增的那一位」拆成两组，不必重算哈希。
D:
## 一、put 的完整链路

```mermaid
flowchart TD
  A["put(key, value)"] --> B["hash = h ^ (h >>> 16)"]
  B --> C["i = (n - 1) & hash 定位桶"]
  C --> D{"桶为空?"}
  D -->|"是"| E["直接放新节点"]
  D -->|"否"| F{"首节点 hashCode/equals 相同?"}
  F -->|"是"| G["覆盖旧值"]
  F -->|"否"| H{"已是红黑树?"}
  H -->|"是"| I["树插入"]
  H -->|"否"| J["链表尾插；长度≥8 且 table≥64 则树化"]
  E --> K{"size > threshold?"}
  G --> K
  I --> K
  J --> K
  K -->|"是"| L["resize：容量 ×2，高低位拆分"]
```

## 二、三个数字要背，但更要懂前提

| 常量 | 值 | 含义 |
|---|---|---|
| `DEFAULT_INITIAL_CAPACITY` | 16 | 默认桶数组长度 |
| `DEFAULT_LOAD_FACTOR` | 0.75 | 到达 容量×0.75 就扩容 |
| `TREEIFY_THRESHOLD` | 8 | 单桶链表长度阈值 |
| `UNTREEIFY_THRESHOLD` | 6 | 树节点数降到这里退化回链表 |
| `MIN_TREEIFY_CAPACITY` | 64 | **表长不足 64 时优先扩容，不树化** |

`0.75` 是空间与时间的折中：太小浪费桶数组且扩容频繁，太大碰撞概率上升。统计上在良好哈希下桶内节点数近似泊松分布，长度达到 8 的概率极低——所以**触发树化往往意味着 hashCode 写得差，或者有人在构造碰撞攻击**。

`MIN_TREEIFY_CAPACITY = 64` 常被忽略：桶少时扩容比树化更便宜，一次扩容就可能把长链自然拆散。

## 三、扩容为什么不用重新算 hash

容量从 16 → 32 时，`(n-1)` 从 `0b1111` 变成 `0b11111`，只多了一位。每个元素的新位置只有两种可能：

- 新增位为 0 → 留在原下标 `j`；
- 新增位为 1 → 移到 `j + oldCap`。

JDK 8 的 `resize` 用「loHead / hiHead」两条链一次拆分完成，且**保持原有相对顺序**（这也是 Java 8 修掉 Java 7 头插导致扩容死链的关键改动之一）。

```java
// 构造时给足容量，避免运行期反复 resize
int expected = 100_000;
Map<String, Row> m = new HashMap<>((int)(expected / 0.75f) + 1);
```

**注意**：构造参数是「桶数组容量」，不是「能装多少元素」。想装 10 万个元素却写 `new HashMap<>(100000)`，运行时会分配到 131072 个桶（向上取 2 的幂），其实没问题；但写 `new HashMap<>(expected)` 又按 0.75 触发扩容，就会多一次 resize。

## 四、并发下会发生什么

`HashMap` **不是线程安全容器**：并发 put 可能丢数据、size 不准，Java 7 及以前头插扩容还可能形成环形链表导致 `get` 死循环。Java 8 改成尾插后死链消失，但**数据竞争依然存在**。

| 需求 | 选择 |
|---|---|
| 高并发读写 | `ConcurrentHashMap`（Java 8+ 用 CAS + synchronized 锁单个桶头节点） |
| 读多写极少 | `CopyOnWriteArrayList` / 不可变 Map + 原子替换 |
| 需要有序 | `TreeMap` / `LinkedHashMap`（后者可保持插入顺序、能做 LRU） |

**`ConcurrentHashMap` 的 key/value 不允许 null**，因为 `get` 返回 null 无法区分「不存在」和「值为 null」，并发场景下这个歧义会破坏 `containsKey` 的语义。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「链表到 8 就一定变红黑树」 | 还有 `MIN_TREEIFY_CAPACITY=64` 前置条件 | 表小的时候优先扩容 |
| 「初始容量设成元素个数就不会扩容」 | 阈值 = 容量 × 0.75 | 要除以负载因子并向上取整 |
| 「hashCode 返回常量只是慢一点」 | 所有元素进同一桶 | 功能正确，但查找退化；极端时树化兜底 |
| 「Java 8 的 HashMap 可以并发用了」 | 尾插只修了死链 | 仍然非线程安全 |

## 六、自检

1. 一个对象的 `hashCode()` 每次调用都返回随机值，放进 HashMap 会怎样？
2. 为什么 `ConcurrentHashMap` 不允许 `null` 值，而 `HashMap` 允许？

### 参考答案（先自己想，再看下面）

1. 存的时候按 hash1 进桶 A，取的时候按 hash2 去桶 B，`get` 返回 null；即使侥幸同桶，equals 也可能对不上。等于把 1-3 的「可变 key」问题放大到每次调用，元素会「存得进、找不到、删不掉」，且 `size` 持续增长。
2. 并发容器里 `get(k) == null` 必须能明确表示「没有这个键」；若允许 null 值，就得再查一次 `containsKey`，而这两步之间状态可能已变，无法给出原子语义。`HashMap` 单线程下可以用 `containsKey` 消歧，所以允许。

---
L:
## 观察扩容与桶分布

```java
import java.lang.reflect.*;
import java.util.*;
Map<Integer,Integer> m = new HashMap<>();
Field f = HashMap.class.getDeclaredField("table"); f.setAccessible(true);
for (int i = 1; i <= 100; i++) {
    m.put(i, i);
    Object[] tab = (Object[]) f.get(m);
    if (tab != null && Integer.bitCount(tab.length) == 1 && i % 16 == 0)
        System.out.println("size=" + i + " table=" + tab.length);
}
```

> JDK 9+ 需要 `--add-opens java.base/java.util=ALL-UNNAMED` 才能反射访问 `java.util` 内部字段。

**验收标准**：能看到 table 从 16 → 32 → 64 → 128 的翻倍过程，且发生在 size 越过 12 / 24 / 48 附近；能解释为什么每次都是 2 的幂，以及这一步为什么不需要重新计算每个 key 的 hashCode。

@@J 3-3 | 第 3 章 · 集合框架 | 进阶 | 3-2
Q:
为什么遍历时删除元素会抛 ConcurrentModificationException？`List.of()` 与 `Collections.unmodifiableList()` 一样吗
A:
**`modCount` 快照比对（fail-fast），而且它是「尽力而为」的检测，不是并发保证。** 单线程里在 `for-each` 中直接 `list.remove(x)` 同样会抛，因为迭代器的 `expectedModCount` 和集合的 `modCount` 对不上了；用 `iterator.remove()` 之所以安全，是它删除后会同步更新 expectedModCount。

**不一样**：`List.of()` 生成真正不可变、禁止 null、内容独立的集合；`Collections.unmodifiableList()` 只是原 list 的**只读视图**，持有原引用的人一改，视图内容跟着变。
D:
## 一、fail-fast 的机制

`ArrayList.Itr` 创建时记下 `expectedModCount = modCount`；每次 `next()` / `remove()` 前调用 `checkForComodification()`，两者不等就抛 `ConcurrentModificationException`。

```java
// ① 会抛
for (String s : list) if (s.isEmpty()) list.remove(s);

// ② 正确：迭代器自己删，会同步 expectedModCount
Iterator<String> it = list.iterator();
while (it.hasNext()) if (it.next().isEmpty()) it.remove();

// ③ 正确且最简洁
list.removeIf(String::isEmpty);

// ④ 倒序下标删除（仅限 ArrayList 这类随机访问 List）
for (int i = list.size() - 1; i >= 0; i--) if (list.get(i).isEmpty()) list.remove(i);
```

**「fail-fast」不等于「保证发现」**：规范明确说它是 best-effort，不保证在存在并发修改时一定抛（比如恰好在最后一次 `next` 之后修改）。所以不要拿它当同步机制，也不要写 `try/catch (ConcurrentModificationException)` 来「处理并发」。

并发遍历的正确选择：

| 容器 | 迭代器语义 | 代价 |
|---|---|---|
| `CopyOnWriteArrayList` | 快照迭代，遍历期间改集合不影响本次迭代 | 每次写复制整个数组，写多就贵 |
| `ConcurrentHashMap` | 弱一致，可能看到也可能看不到并发更新 | 不抛 CME，但 `size()` 只是估计 |
| 普通 `ArrayList` + 锁 | 强一致 | 遍历期间阻塞写 |

## 二、不可变集合的三层语义

| 写法 | 是否真正不可变 | 允许 null | 与原集合的关系 |
|---|---|---|---|
| `List.of(...)` / `Set.of(...)` / `Map.of(...)`（Java 9+） | **是**，内部紧凑存储 | 否，传 null 直接 NPE | 独立 |
| `Stream.toList()`（Java 16+） | 是 | 允许（不校验） | 独立 |
| `Collections.unmodifiableList(backing)` | **否**，只是视图 | 取决于 backing | 共享 backing，原引用改则视图变 |
| `List.copyOf(backing)`（Java 10+） | 是 | 否 | 拷贝一份，之后互不影响 |

```java
List<String> src = new ArrayList<>(List.of("a"));
List<String> view = Collections.unmodifiableList(src);
src.add("b");
System.out.println(view);          // [a, b] ← 只读视图「被改了」
```

**工程规则**：对外返回集合、或作为常量配置时，用 `List.copyOf` / `List.of`；别把 `unmodifiableList` 当成防御性拷贝。

## 三、Queue / Deque 选型

| 容器 | 结构 | 有序性 | 典型场景 |
|---|---|---|---|
| `ArrayDeque` | 循环数组 | 插入顺序 | **默认选它**做栈/队列，两端 O(1)，无节点开销 |
| `LinkedList` | 双向链表 | 插入顺序 | 需要 `List` + `Deque` 双身份时才考虑 |
| `PriorityQueue` | 二叉小顶堆 | 按 Comparator | Top-K、定时任务、Dijkstra；**遍历顺序不是排序顺序** |
| `ArrayBlockingQueue` | 有界数组 + 锁 | FIFO | 生产者-消费者，容量即背压 |
| `LinkedBlockingQueue` | 链表，可选有界 | FIFO | 默认无界时要小心内存 |

`PriorityQueue` 的两个高频坑：只保证 `poll()` 拿到最小元素，`iterator()` 遍历**不保证有序**；元素相等性不靠 `equals`，靠 `Comparator` 返回 0。

## 四、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「CME 说明有并发 bug」 | 单线程误用也会抛 | 它检测的是「迭代期间结构被改」 |
| 「`iterator.remove()` 是线程安全的」 | 只是同步了 modCount | 多线程仍需外部同步或并发容器 |
| 「unmodifiableList 就是不可变」 | 视图随 backing 变化 | 要 `List.copyOf` 才是快照 |
| 「`Set.of(a,b)` 允许重复元素」 | 创建时重复会抛 `IllegalArgumentException` | `Set.copyOf` 会静默去重，行为不同 |

## 五、自检

1. `CopyOnWriteArrayList` 的迭代器上调用 `remove()` 会怎样？
2. `PriorityQueue` 里放入 5 个不同元素，用 `for (x : pq)` 打印，结果有序吗？怎么才能有序取出？

### 参考答案（先自己想，再看下面）

1. 抛 `UnsupportedOperationException`。COW 迭代器基于不可变快照，不支持结构性修改；要改就改集合本身，且每次写会复制数组。
2. **不保证有序**，因为迭代器只是遍历堆的数组表示。要有序必须反复 `poll()`（会消耗队列），或把元素倒进数组后用 `Arrays.sort`。

---
L:
## 复现 fail-fast 与视图陷阱

```java
List<String> a = new ArrayList<>(List.of("a", "", "b"));
try { for (String s : a) if (s.isEmpty()) a.remove(s); }
catch (ConcurrentModificationException e) { System.out.println("CME 触发"); }
a.removeIf(String::isEmpty);
System.out.println(a);

List<String> src = new ArrayList<>(List.of("a"));
List<String> view = Collections.unmodifiableList(src);
src.add("b");
System.out.println(view);           // 观察只读视图跟着变
```

**验收标准**：能说出 CME 由哪两个字段比对触发、`removeIf` 为什么没事，以及为什么 `view` 打印出了 `[a, b]`。

@@J 4-1 | 第 4 章 · 泛型、异常、反射 | 深入 | 3-3
Q:
为什么取不到 `T.class`？`? extends` 和 `? super` 到底什么时候用
A:
**泛型是编译期的类型检查，运行期被擦除**：`List<String>` 和 `List<Integer>` 在 JVM 里都是 `List`，类型参数被擦到边界（通常是 `Object`），所以没有 `T.class`，也不能 `new T()`。

通配符方向记一句 **PECS**：**P**roducer 产出数据用 `? extends`（只读安全），**C**onsumer 接收数据用 `? super`（写入安全）。二者同时需要读写时，别用通配符，直接用精确类型 `T`。
D:
## 一、擦除做了什么

```java
// 源码
class Box<T extends Number> { T v; T get() { return v; } void set(T v) { this.v = v; } }
// 擦除后的等价形态（概念上）
class Box { Number v; Number get() { return v; } void set(Number v) { this.v = v; } }
```

编译器在**调用处**插入强制转换：`Box<Integer> b = ...; Integer x = b.get();` 编译成 `Number` 返回 + `checkcast Integer`。类型参数被擦到第一个边界，没写边界就是 `Object`。

**桥方法（bridge method）**：子类重写带泛型的方法时，擦除后签名对不上，编译器会生成一个合成桥方法转发：

```java
class IntBox extends Box<Integer> {
    @Override Integer get() { return 1; }
    // 编译器额外生成：Number get() { return get(); }（描述符不同，靠返回类型区分不了，
    // 实际用 ACC_BRIDGE + ACC_SYNTHETIC 标记的同名方法）
}
```

用 `javap -c -p IntBox.class` 能看到两个 `get()`，一个标了 bridge。

## 二、擦除带来的四个硬限制

| 限制 | 原因 |
|---|---|
| `new T()` / `new T[n]` 非法 | 运行期没有 T 的真实类型 |
| `instanceof List<String>` 非法 | 运行期无法区分；`instanceof List<?>` 合法 |
| `void f(List<String>)` 与 `void f(List<Integer>)` 不能共存 | 擦除后签名相同 |
| 泛型与基本类型不能直接搭配 | 需要装箱，见 1-1 |

**绕过擦除的常见手段**：传入 `Class<T>` 令牌（`T[] a = (T[]) Array.newInstance(clazz, n)`）；或者利用匿名子类保留泛型签名——Gson 的 `new TypeToken<List<String>>() {}` 就是靠 `getGenericSuperclass()` 拿到父类声明里的参数化类型。这也说明「擦除」不是「类型信息彻底消失」，**类签名里的泛型元数据仍在 class 文件里**，只是实例上不带。

## 三、PECS：从「谁读谁写」推方向

```java
// src 只被读取（生产者）→ extends；dst 只被写入（消费者）→ super
static <T> void copy(List<? extends T> src, List<? super T> dst) {
    for (T t : src) dst.add(t);
}
```

```mermaid
flowchart LR
  E["List<? extends Number><br/>可能是 List<Integer>"] --> R["读取：一定是 Number ✅"]
  E --> W["写入：不知道具体子类型 ❌ 只能 add(null)"]
  S["List<? super Integer><br/>可能是 List<Number>"] --> R2["写入 Integer ✅"]
  S --> R3["读取：只能当 Object ❌"]
```

**记忆法**：`extends` 上界确定「读出来至少是什么」，`super` 下界确定「写进去最多能是什么」。JDK 自己的签名就是范例：`Collections.copy(List<? super T>, List<? extends T>)`、`Stream.map(Function<? super T, ? extends R>)`。

## 四、不变、协变、逆变

```java
List<Integer> ints = new ArrayList<>();
// List<Number> nums = ints;            // 编译失败：泛型不协变
List<? extends Number> nums = ints;    // 可以
Object[] objs = new String[1];         // 数组协变，编译通过
objs[0] = 1;                          // 运行期 ArrayStoreException
```

**数组是协变的、泛型是不变的**，这是 Java 类型系统里一个历史妥协：数组带运行期类型检查所以能把错误推迟到运行时，泛型选择编译期就拦住。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「泛型信息运行期全没了」 | class 文件 Signature 属性保留声明信息 | 擦除的是实例的类型实参，不是所有元数据 |
| 「`List<?>` 等于 `List<Object>`」 | `List<Object>` 可以 add 任意对象 | `List<?>` 只能读成 Object，不能 add（除 null） |
| 「`? super` 是为了读取父类类型」 | super 保证的是写入 | 读出来一律只能当 Object |
| 「通配符越多 API 越通用」 | 返回值用通配符会逼调用方到处强转 | 返回值尽量给精确类型 |

## 六、自检

1. `List<? extends Number> l = new ArrayList<Integer>(); l.add(1.0);` 为什么编译不过？
2. 为什么 `Collections.max(List<T>)` 的签名里 `T extends Comparable<? super T>` 要用 `super`？

### 参考答案（先自己想，再看下面）

1. `? extends Number` 只说明「某种 Number 的子类型」，编译器无法确定是不是 `Double`；若允许写入，就可能把 Double 塞进 `ArrayList<Integer>`。读取则安全，因为任何子类型都能当 Number。
2. 因为一个类可以**继承父类的 Comparable 实现**（如 `class B extends A`，A 实现了 `Comparable<A>`），B 本身能与 A 比较但没实现 `Comparable<B>`。写成 `Comparable<? super T>` 才能容纳这种常见继承结构，否则大量现成类无法传入。

---
L:
## 亲眼看到桥方法

```java
class Box<T> { T get() { return null; } void set(T v) {} }
class IntBox extends Box<Integer> { @Override Integer get() { return 1; } }
```

```bash
javac Box.java && javap -c -p IntBox.class
```

**验收标准**：能看到两个 `get()`（一个 `Integer get()`、一个桥方法 `Object get()` 转发），并能解释「为什么 JVM 认为它们签名不同」（JVM 方法描述符包含返回类型，Java 源码层不允许仅靠返回类型重载）。

@@J 4-2 | 第 4 章 · 泛型、异常、反射 | 进阶 | 4-1
Q:
受检异常该不该用？try-with-resources 为什么不会把真正的异常弄丢
A:
**受检异常适合「调用方预期得到、且能恢复」的失败**（文件不存在、格式错误）；用非受检异常表达编程错误与不可恢复故障。现代 API 设计里受检异常在收缩，因为它会穿透每一层签名、破坏 lambda 与函数式接口的组合。

**try-with-resources 把 `close()` 抛出的异常挂到主体异常的 `suppressed` 列表里**，而不是覆盖它；手写 `finally` 则很容易让 close 异常把真正的根因冲掉。
D:
## 一、异常层次

```mermaid
flowchart TD
  T["Throwable"] --> E["Error<br/>OOM / StackOverflow / LinkageError"]
  T --> X["Exception"]
  X --> R["RuntimeException<br/>非受检：NPE / 非法参数 / 下标越界"]
  X --> C["其他 Exception<br/>受检：IOException / SQLException"]
```

**不要 catch `Error`**（少数框架在做 OOM 兜底时例外），也不要 `catch (Throwable)` 后吞掉；`Error` 表示 JVM 或资源层面的故障，恢复通常不可靠。

## 二、try-with-resources 编译成了什么

```java
try (InputStream in = new FileInputStream("a.txt")) {
    return read(in);
}
```

概念上等价于：

```java
InputStream in = new FileInputStream("a.txt");
Throwable primary = null;
try { return read(in); }
catch (Throwable t) { primary = t; throw t; }
finally {
    if (in != null) {
        if (primary != null) {
            try { in.close(); }
            catch (Throwable closeEx) { primary.addSuppressed(closeEx); }  // 关键
        } else in.close();
    }
}
```

多个资源按**声明的逆序**关闭。类只要实现 `AutoCloseable` 就能用；`close()` 声明抛受检异常时，编译器会要求调用方处理。

对比手写 `finally` 的两个经典坑：

```java
// 坑 1：finally 里的 return 覆盖 try 的返回值 / 吞掉异常
try { return 1; } finally { return 2; }   // 永远返回 2

// 坑 2：finally 抛异常覆盖主体异常
try { throw new IllegalStateException("根因"); }
finally { throw new RuntimeException("关闭失败"); }  // 只剩「关闭失败」
```

## 三、异常的性能成本

```java
throw new RuntimeException("bad");   // 构造时会 fillInStackTrace()，遍历栈帧
```

最贵的不是 `throw` 本身，而是**填充堆栈轨迹**。所以：

- **不要用异常做正常流程控制**（用返回值 / `Optional` / 状态对象）；
- 高频路径若确实要抛，可考虑无栈异常（`super(msg, cause, false, false)` 的 `RuntimeException` 受保护构造器，或重写 `fillInStackTrace`）——但会失去可诊断性，谨慎；
- HotSpot 有个优化叫 **fast throw**：反复抛同一个隐式异常（如同一处的 NPE）会复用不带堆栈的预分配实例，导致日志里突然「没有栈」。`-XX:-OmitStackTraceInFastThrow` 可关掉它以便排障。

## 四、工程约定

| 场景 | 做法 |
|---|---|
| 参数不合法 | `IllegalArgumentException` / `Objects.requireNonNull`，非受检 |
| 外部资源失败、调用方可重试 | 受检异常或自定义业务异常 |
| 包装底层异常 | `new MyException("保存用户 " + id, cause)`，**别丢 cause** |
| 日志 | 只在边界层打印一次，中间层只抛不打印，避免一份异常刷十行 |
| 事务 / 锁释放 | 放 `finally`；回滚失败要进 suppressed，别覆盖主异常 |

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「finally 一定最后执行」 | `System.exit`、JVM 崩溃、线程被杀时不执行 | 是语言保证，不是物理保证 |
| 「受检异常更安全」 | 常常被 `catch (Exception e) {}` 吞掉 | 强制处理 ≠ 正确处理 |
| 「catch 里 `throw e` 会保留原栈」 | 会，但 `throw new E(e)` 才叫包装 | 别写 `throw new E(e.getMessage())`，丢了 cause 和栈 |
| 「try-with-resources 只能用于 IO」 | 任何 `AutoCloseable` 都行 | 锁、事务上下文、MDC 清理都能用它做作用域 |

## 六、自检

1. `try (A a = ...; B b = ...) { ... }` 中 A 和 B 的关闭顺序？如果 A.close 抛异常、B.close 也抛，最后抛出的是哪个？
2. 为什么「用异常跳出深层循环」是不推荐的写法？

### 参考答案（先自己想，再看下面）

1. **逆序**：先 B 后 A。若主体无异常，B.close 的异常成为主异常，A.close 的异常挂到它的 suppressed 上（编译器生成的嵌套结构保证所有异常都不丢）。若主体已有异常，两个 close 异常都进 suppressed，抛出主体异常。
2. 每次都要 `fillInStackTrace()` 收集整条调用栈，成本高；更重要的是把「正常的控制流」藏在异常路径里，可读性和可维护性都变差。改为提取方法 + `return`，或用带标签的 `break`。

---
L:
## 把 suppressed 打出来

```java
class R implements AutoCloseable {
    private final String n; R(String n) { this.n = n; }
    @Override public void close() { throw new RuntimeException("close-" + n); }
}
try { try (R a = new R("A"); R b = new R("B")) { throw new RuntimeException("body"); }
} catch (RuntimeException e) {
    System.out.println("primary=" + e.getMessage());
    for (Throwable s : e.getSuppressed()) System.out.println("suppressed=" + s.getMessage());
}
```

**验收标准**：输出 `primary=body`，suppressed 里有 `close-B` 和 `close-A`（顺序体现逆序关闭）；能说出若改成手写 finally，为什么只会剩下一个异常。

@@J 4-3 | 第 4 章 · 泛型、异常、反射 | 深入 | 4-2
Q:
反射到底慢在哪？JDK 动态代理为什么只能代理接口
A:
**反射的开销不在「查一次 Method」，而在「每次调用都无法被 JIT 内联」**：参数要打包成 `Object[]`、要做访问控制与类型校验、调用目标运行期才知道。缓存 `Method` 并 `setAccessible(true)` 能省掉访问检查，但内联障碍仍在。

**JDK 动态代理在运行期生成一个实现了目标接口的 `$Proxy0` 类**，所有调用转发给 `InvocationHandler`；Java 单继承且生成的类已固定继承 `java.lang.reflect.Proxy`，所以无法再继承你的具体类——这就是「只能代理接口」的根本原因。CGLIB / Byte Buddy 走**生成子类**路线，因此能代理类，但 `final` 类与 `final` 方法无解。
D:
## 一、反射调用的成本拆分

```java
Method m = Target.class.getMethod("work", int.class);
m.setAccessible(true);                 // 跳过每次的访问检查
Object r = m.invoke(target, 42);       // 42 被装箱 + 打包成 Object[]；返回再拆箱
```

| 成本项 | 说明 | 怎么缓解 |
|---|---|---|
| 方法查找 | `getMethod` 每次遍历元数据 | 缓存 `Method` |
| 访问控制 | 每次 invoke 校验可见性 | `setAccessible(true)` |
| 参数装箱 / 数组分配 | `Object[]` 每次新建 | 无法避免，除非换调用方式 |
| **无法内联** | JIT 看不稳调用目标 | 用 `MethodHandle` / `LambdaMetafactory` / 生成代码 |

HotSpot 有 **inflation**：前若干次（默认阈值 15，由 `sun.reflect.inflationThreshold` 控制）走 native 版 `MethodAccessor`，之后动态生成一个字节码访问器，单次调用更快，但仍比直接调用慢一个数量级左右。

**三种替代方案**：

| 方式 | 特点 | 适用 |
|---|---|---|
| `Method.invoke` | 最灵活、最慢 | 低频配置驱动调用 |
| `MethodHandle`（Java 7+） | 有 `invokeExact`，JIT 可内联到常量句柄 | 框架热路径、动态语言运行时 |
| `LambdaMetafactory` | 把 MethodHandle 编成真正的接口实现 | 序列化框架、getter/setter 高频访问 |

## 二、注解的三种生命周期

| Retention | 保留到 | 读取方式 | 例子 |
|---|---|---|---|
| `SOURCE` | 源码 | 注解处理器（编译期） | `@Override`、`@SuppressWarnings` |
| `CLASS` | class 文件 | 字节码工具 | 编译期插桩、Lombok |
| `RUNTIME` | 运行期 | **反射** | `@Autowired`、`@Test`、Jackson 注解 |

**反射读注解是有代价的**，框架会在首次扫描后建缓存（Spring 的 `AnnotationMetadata`、MyBatis 的 Mapper 解析）。另外 Java 9 模块系统强封装后，对 JDK 内部成员 `setAccessible(true)` 会抛 `InaccessibleObjectException`，需要 `--add-opens`——这也是 Java 8 → 17/21 升级最常见的兼容性问题之一。

## 三、两种代理的生成物

```java
// JDK 动态代理
Hello proxy = (Hello) Proxy.newProxyInstance(
    Hello.class.getClassLoader(),
    new Class<?>[]{ Hello.class },
    (p, method, args) -> { System.out.println("before " + method.getName());
                           return null; });
```

```mermaid
flowchart LR
  C["调用方"] --> P["$Proxy0 implements Hello<br/>extends Proxy"]
  P --> H["InvocationHandler.invoke"]
  H --> T["目标对象（需自行持有）"]
```

```mermaid
flowchart LR
  C2["调用方"] --> S["CGLIB 生成的子类<br/>extends Target"]
  S --> I["MethodInterceptor.intercept"]
  I --> T2["super.method() 调原实现"]
```

| 维度 | JDK 动态代理 | CGLIB / Byte Buddy |
|---|---|---|
| 基础 | 接口 | 继承 |
| final 类 / 方法 | 无影响 | **不能代理** |
| 目标对象 | 需要单独传入 | 子类本身就是代理 |
| 类内部 `this.method()` 自调用 | 走不到 handler（同样） | 走子类重写，能拦到 |
| 额外依赖 | JDK 自带 | 第三方库 |

**Spring AOP 的默认策略**：有接口用 JDK 代理，没接口用 CGLIB（可强制 `proxyTargetClass=true`）。这也解释了一个高频 bug：**同一个类里方法 A 调用方法 B，B 上的 `@Transactional` 不生效**——因为自调用走的是 `this.B()`，没经过代理对象。

## 四、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「反射慢是因为每次查 Method」 | 缓存后仍慢 | 主因是内联障碍与参数打包 |
| 「`setAccessible(true)` 就安全了」 | 模块强封装会拒绝 | Java 9+ 需检查模块导出 / `--add-opens` |
| 「CGLIB 能代理任何类」 | final、私有方法、构造器都不行 | 走继承，受 Java 继承规则约束 |
| 「注解是运行期执行的」 | 注解只是元数据 | 行为来自读它的框架代码 |

## 五、自检

1. 为什么 `@Transactional` 加在 private 方法上不生效？
2. 一个 `final class Service` 想做 AOP，有哪些可行路径？

### 参考答案（先自己想，再看下面）

1. 两个原因叠加：代理（无论哪种）无法拦截 private 方法；且 Spring 的注解元数据扫描通常也只处理 public 方法。即使注解在 class 文件里存在，没有拦截点就不会有事务切面。
2. 提取接口让 JDK 代理生效；或改用 AspectJ 编译期/加载期织入（直接改字节码）；或把切面逻辑改成显式装饰器 / 模板方法。不能靠「换 CGLIB」解决 final 类。

---
L:
## 生成物与调用对比

```java
import java.lang.reflect.*;
class T { public int work(int x) { return x + 1; } }
public class ReflectDemo {
  public static void main(String[] a) throws Exception {
    T t = new T();
    Method m = T.class.getMethod("work", int.class);
    long s = System.nanoTime();
    for (int i = 0; i < 1_000_000; i++) t.work(i);
    long direct = System.nanoTime() - s;
    s = System.nanoTime();
    for (int i = 0; i < 1_000_000; i++) m.invoke(t, i);
    System.out.printf("direct=%.1fms reflect=%.1fms%n", direct/1e6, (System.nanoTime()-s)/1e6);
  }
}
```

**验收标准**：能看到数量级差异；并能说明这个数字**不能**当基准结论（无预热、无 JMH、JIT 可能把直接调用优化掉），严谨做法见第 7 章。再用 `-Dsun.reflect.inflationThreshold=0` 观察 inflation 的影响。

@@J 5-1 | 第 5 章 · 并发编程 | 进阶 | 4-3
Q:
线程池七个参数分别管什么？为什么 `Executors.newFixedThreadPool` 被明令慎用
A:
记住一条**扩容顺序**：提交任务时先补核心线程 → 再进队列 → 队列满了才扩到最大线程数 → 还不行就触发拒绝策略。所以 `newFixedThreadPool` 用的**无界 `LinkedBlockingQueue` 永远不满**，`maximumPoolSize` 形同虚设，请求堆积时不会扩线程，只会一路吃内存直到 OOM。

`newCachedThreadPool` 反过来：用 `SynchronousQueue`（不存任务）+ 最大线程数近似无限，突发流量会创建海量线程。两者都把「背压」这件事藏起来了，**生产环境应显式构造 `ThreadPoolExecutor`**。
D:
## 一、七个参数

| 参数 | 作用 |
|---|---|
| `corePoolSize` | 常驻线程数；默认即使空闲也不回收（可 `allowCoreThreadTimeOut`） |
| `maximumPoolSize` | 上限；**只有队列满了才生效** |
| `keepAliveTime` / `unit` | 超出 core 的空闲线程存活时间 |
| `workQueue` | 排队策略，决定扩容行为 |
| `threadFactory` | 建议自定义：**给线程起名字**、设 UncaughtExceptionHandler、设守护属性 |
| `handler` | 拒绝策略 |

```mermaid
flowchart TD
  A["submit(task)"] --> B{"workers < core?"}
  B -->|"是"| C["新建核心线程执行"]
  B -->|"否"| D{"队列能入?"}
  D -->|"是"| E["入队等待"]
  D -->|"否，已满"| F{"workers < max?"}
  F -->|"是"| G["新建非核心线程执行"]
  F -->|"否"| H["执行拒绝策略"]
```

## 二、队列决定性格

| 队列 | 行为 | 适用 |
|---|---|---|
| `LinkedBlockingQueue`（无界） | 永不触发扩容，max 无效 | 明确要削峰且能兜住内存时才用 |
| `ArrayBlockingQueue`（有界） | 满了扩到 max，再满就拒绝 | **通用推荐**，容量就是背压 |
| `SynchronousQueue` | 不存储，直接移交线程 | 高吞吐、任务短，配大 max |
| `PriorityBlockingQueue` | 按优先级出队 | 定时任务、优先级调度 |

四种拒绝策略：

| 策略 | 行为 |
|---|---|
| `AbortPolicy`（默认） | 抛 `RejectedExecutionException`，让调用方感知 |
| `CallerRunsPolicy` | 由提交线程自己跑，天然形成反压，且**不会丢任务** |
| `DiscardPolicy` | 静默丢弃，最危险 |
| `DiscardOldestPolicy` | 丢队列里最老的再重试，可能丢关键任务 |

`CallerRunsPolicy` 常被低估：它把压力回传给上游，比静默丢弃更可控；但要注意提交线程若是 IO 线程，会被业务任务拖住。

## 三、线程数怎么定

- **CPU 密集**：约 `Ncpu + 1`（留一个给偶发缺页）；
- **IO 密集**：`Ncpu × (1 + 等待时间 / 计算时间)`，等待占比越大线程越多；
- 混合型拆成两个池，避免互相饿死；
- **最终以压测为准**：看 CPU 利用率、队列长度、P99 延迟、GC 停顿，别只按公式上线。

容器化环境还要注意：老版本 JDK 不感知 cgroup，`Runtime.availableProcessors()` 会返回宿主机核数，导致池子过大；Java 10+ 默认容器感知，但也要确认 `-XX:ActiveProcessorCount` 与实际 CPU limit 一致。

## 四、可观测性与清理

```java
ThreadPoolExecutor pool = new ThreadPoolExecutor(
    8, 16, 60, TimeUnit.SECONDS,
    new ArrayBlockingQueue<>(200),
    new ThreadFactory() {
        private final AtomicInteger n = new AtomicInteger();
        @Override public Thread newThread(Runnable r) {
            Thread t = new Thread(r, "order-pool-" + n.incrementAndGet());
            t.setUncaughtExceptionHandler((th, e) -> log.error("uncaught", e));
            return t;
        }
    },
    new ThreadPoolExecutor.CallerRunsPolicy());
```

- `execute()` 抛出的异常会到 UncaughtExceptionHandler；`submit()` 会**把异常吞进 `Future`**，不 `get()` 就永远看不到。
- 池线程复用 → **ThreadLocal 必须 `remove()`**，否则跨请求串数据（用户身份串号是经典事故）。
- 监控 `getActiveCount()` / `getQueue().size()` / `getCompletedTaskCount()`，或继承 `beforeExecute` / `afterExecute`。
- 虚拟线程（Java 21+）场景**不要池化**：`Executors.newVirtualThreadPerTaskExecutor()`，需要限流用 `Semaphore`，别用固定池把便宜的线程又变回稀缺资源。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「队列满了才会用核心线程」 | 顺序反了 | 先补 core，再入队 |
| 「设了 maximumPoolSize 就能应对突发」 | 无界队列下它永不生效 | 队列容量和 max 要一起设计 |
| 「`submit` 里抛异常会打日志」 | 异常存进 Future | 用 `execute` 或务必 `Future.get()` |
| 「关闭用 `shutdownNow()` 就能停干净」 | 它只是 interrupt，任务需响应中断 | 配合 `awaitTermination` + 中断契约 |

## 六、自检

1. `core=2, max=8, queue 无界`，连续提交 100 个慢任务，最终会有几个工作线程？
2. 为什么 `CallerRunsPolicy` 能当作一种「限流」？

### 参考答案（先自己想，再看下面）

1. **2 个**。前两个建核心线程，其余 98 个全部进无界队列，`max=8` 永远不触发。这正是 `newFixedThreadPool` 在请求堆积时既不扩容也不失败、最后 OOM 的原因。
2. 队列和线程池都饱和后，任务由提交线程自己同步执行，提交速度被迫降到「单个任务执行速度」；上游因此变慢，压力自然回传，且任务不丢。前提是提交线程不是不能阻塞的关键线程。

---
L:
## 亲眼看到拒绝策略

```java
ThreadPoolExecutor p = new ThreadPoolExecutor(
    1, 1, 0, TimeUnit.MILLISECONDS,
    new ArrayBlockingQueue<>(1), new ThreadPoolExecutor.CallerRunsPolicy());
for (int i = 0; i < 4; i++) {
    final int k = i;
    p.execute(() -> { System.out.println(k + " on " + Thread.currentThread().getName());
                      try { Thread.sleep(200); } catch (InterruptedException e) {} });
}
p.shutdown();
```

**验收标准**：能看到至少一次任务打印出 `on main`（由提交线程执行），并能说出把队列换成无界 `LinkedBlockingQueue` 后行为如何变化、为什么那时反而更危险。

@@J 5-2 | 第 5 章 · 并发编程 | 深入 | 5-1
Q:
volatile 到底保证了什么？为什么 `volatile int i; i++` 依然是错的
A:
**volatile 保证两件事：可见性（写之后其他线程能读到新值）与禁止特定指令重排序（通过内存屏障），并建立 happens-before 关系。它不保证原子性。**

`i++` 是「读 i → 加 1 → 写回」三步，即使每次读写都立即对其他线程可见，两个线程仍可能同时读到同一个旧值、各自算出相同的新值，丢掉一次更新。要原子性得用 `AtomicInteger` / `LongAdder` / 锁。
D:
## 一、JMM 说的是「规范」，不是硬件接线图

JMM（JSR-133，Java 5 起）用**工作内存 / 主内存**的抽象定义线程间交互，它对应到真实硬件是寄存器、L1/L2 缓存、store buffer、写合并缓冲等，但**不是一一对应**。规范要回答的是「一次写什么时候必须对另一次读可见」，而不是「缓存行怎么同步」。

```mermaid
flowchart LR
  A["线程 A<br/>工作内存副本"] <-->|"8 条 happens-before 规则约束"| M["主内存（抽象）"]
  B["线程 B<br/>工作内存副本"] <--> M
```

**happens-before 规则清单**（不用背名字，要会用）：

| 规则 | 含义 |
|---|---|
| 程序顺序 | 单线程内前面的操作 hb 后面的操作 |
| volatile 变量 | 对 volatile 的**写** hb 后续对这个变量的**读** |
| 监视器锁 | 解锁 hb 之后对同一锁的加锁 |
| 传递性 | A hb B、B hb C ⇒ A hb C |
| `Thread.start()` / `join()` | start 之前的写对新线程可见；线程结束前的写对 join 之后可见 |
| 默认初始化 | 对象字段默认值 hb 构造器之外的任何访问 |

**没有 hb 关系，就没有可见性保证**——这是判断并发代码对错的总闸门。

## 二、volatile 的屏障语义

| 位置 | 插入的屏障（概念） | 效果 |
|---|---|---|
| volatile 写之前 | StoreStore | 之前的普通写不会重排到 volatile 写之后 |
| volatile 写之后 | StoreLoad | volatile 写不会与之后的读写重排 |
| volatile 读之后 | LoadLoad / LoadStore | 之后的普通读写不会重排到 volatile 读之前 |

所以 volatile 还能顺带解决**「状态标志 + 一组数据」的发布**问题：

```java
Map<String, String> config;          // 普通字段
volatile boolean ready = false;

// 写线程
config = loadConfig();               // ① 普通写
ready = true;                        // ② volatile 写，StoreStore 阻止 ① 排到后面

// 读线程
if (ready) {                         // ③ volatile 读
    use(config);                     // ④ 一定看到 ① 的结果（hb + 传递性）
}
```

## 三、DCL 单例为什么必须 volatile

```java
public class Singleton {
    private static volatile Singleton instance;   // 这个 volatile 不能去掉
    public static Singleton get() {
        if (instance == null) {
            synchronized (Singleton.class) {
                if (instance == null) instance = new Singleton();
            }
        }
        return instance;
    }
}
```

`new Singleton()` 概念上是三步：① 分配内存 → ② 初始化对象 → ③ 把引用赋给 `instance`。**② 和 ③ 可能被重排序**（编译器/JIT/CPU 都可能）。若另一个线程在 ③ 之后、② 之前看到 `instance != null`，就会拿到一个**尚未初始化完成**的对象。

volatile 写禁止 ②/③ 重排，保证「别的线程看到非空引用时，构造一定已完成」。Java 5 增强 volatile 语义之后 DCL 才真正成立，之前的双重检查是错误写法。

## 四、i++ 为什么救不回来

```java
volatile int i = 0;
// 两个线程各执行 10000 次 i++
// 结果通常远小于 20000
```

用 `AtomicInteger.incrementAndGet()`（CAS 循环）、`LongAdder`（分段累加，高竞争下更快）或 `synchronized`。**选择依据是「是否需要精确的瞬时读」**：`LongAdder.sum()` 在并发累加过程中不是原子快照，适合监控计数而非账户余额。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「volatile 是轻量级锁」 | 没有互斥 | 只管可见性与顺序，不管原子性 |
| 「volatile 修饰引用，对象内部字段也可见」 | volatile 只作用于**这个引用变量** | 对象内部字段仍需自己的同步 |
| 「x86 是强内存模型，不加 volatile 也没事」 | 编译器/JIT 仍会重排与缓存到寄存器 | 规范层面无 hb 就是不保证，换平台必炸 |
| 「long/double 读写一定原子」 | JLS 允许非 volatile 的 64 位值分两次写（现代 64 位 JVM 通常实现为原子） | 要规范级保证就加 volatile |

## 六、自检

1. 一个线程写 `volatile boolean stop = true`，另一个线程 `while (!stop) { }` 空循环，能否保证退出？
2. `volatile List<String> list` 能保证 `list.add(x)` 对其他线程可见且线程安全吗？

### 参考答案（先自己想，再看下面）

1. **能保证**（在正确实现上）：volatile 写 hb 后续 volatile 读，且 StoreLoad 屏障使写立即对其他核可见；空循环里每次都重新读主存，不会被优化成寄存器常量。这也是为什么「用普通 boolean 做停止标志」可能永远停不下来。
2. **都不能**。volatile 只保证 `list` 这个**引用**的可见性与赋值顺序，`add` 修改的是 ArrayList 内部数组，既无可见性保证也无互斥；要 `CopyOnWriteArrayList`、`Collections.synchronizedList` 或锁。

---
L:
## 复现丢更新

```java
class Counter { volatile int n = 0; void inc() { n++; } }
Counter c = new Counter();
Thread t1 = new Thread(() -> { for (int i=0;i<100000;i++) c.inc(); });
Thread t2 = new Thread(() -> { for (int i=0;i<100000;i++) c.inc(); });
t1.start(); t2.start(); t1.join(); t2.join();
System.out.println(c.n);   // 几乎总是 < 200000
```

把 `n++` 换成 `AtomicInteger.incrementAndGet()` 再跑一次。

**验收标准**：能解释丢失的更新发生在哪一步（两个线程同时读到相同旧值），并说出 volatile 在这里「做到了什么、没做到什么」。

@@J 5-3 | 第 5 章 · 并发编程 | 深入 | 5-2
Q:
synchronized 和 ReentrantLock 怎么选？「锁升级」是 Java 规范的一部分吗
A:
**默认用 `synchronized`**：语法简单、由 JVM 保证在异常时释放、Java 6 之后性能已大幅优化、JIT 能做锁消除/粗化。只有需要「可中断等待、尝试加锁带超时、公平策略、多个条件队列」时才换 `ReentrantLock`，且**必须在 `finally` 里 `unlock()`**。

**偏向锁 → 轻量级锁 → 重量级锁是 HotSpot 的实现细节，不是 JMM 规范**，换 JVM 就没这套东西；而且偏向锁在 JDK 15 默认关闭、后续版本已被移除。别把它当语言知识背。
D:
## 一、synchronized 落在哪里

```java
synchronized (obj) { ... }        // 编译成 monitorenter / monitorexit（含异常路径的第二个 monitorexit）
synchronized void f() { ... }     // 方法标志 ACC_SYNCHRONIZED，锁 this
static synchronized void g() { }  // 锁当前类的 Class 对象
```

锁信息写在对象头的 **Mark Word** 里（呼应 6-1）：不同锁状态下，同一块位域分别表示 hashCode / 偏向线程 ID / 指向栈中 Lock Record 的指针 / 指向 ObjectMonitor 的指针。这就是为什么「每个对象都能当锁」。

## 二、HotSpot 的优化阶梯（实现细节）

```mermaid
flowchart LR
  A["无锁"] --> B["偏向锁<br/>同一线程反复进入（JDK 15 起默认关闭）"]
  B -->|"出现竞争"| C["轻量级锁<br/>CAS + 自适应自旋，不阻塞"]
  C -->|"自旋失败 / 竞争加剧"| D["重量级锁<br/>ObjectMonitor，线程挂起进入 BLOCKED"]
```

还有两项 JIT 优化与锁本身无关、但常被一起问：

| 优化 | 条件 | 效果 |
|---|---|---|
| 锁消除 | 逃逸分析确认锁对象不会逃出线程 | 直接删掉同步，比如局部 `StringBuffer` |
| 锁粗化 | 连续多次对同一对象加解锁 | 合并成一次大范围的锁，减少开销 |

## 三、AQS 与 ReentrantLock

**AQS（`AbstractQueuedSynchronizer`）** 是 JUC 的地基：`volatile int state` + CAS 修改 + CLH 变体等待队列 + `LockSupport.park/unpark`。`ReentrantLock`、`CountDownLatch`、`Semaphore`、`FutureTask` 都建在它上面。

| 维度 | `synchronized` | `ReentrantLock` |
|---|---|---|
| 释放 | JVM 自动（异常也释放） | 必须 `finally { unlock(); }` |
| 可重入 | 是 | 是（state 计数） |
| 可中断 | 否 | `lockInterruptibly()` |
| 超时尝试 | 否 | `tryLock(timeout, unit)` |
| 公平性 | 无（不保证先到先得） | 可构造公平锁（吞吐更低） |
| 条件队列 | 一个（`wait/notify`） | 多个 `Condition`，可精确唤醒 |
| 可观测 | 有限 | `getHoldCount()` / `getQueueLength()` |

```java
lock.lock();
try { /* 临界区 */ }
finally { lock.unlock(); }        // 少这一行，异常时会永久死锁
```

**Condition 的价值**：一个锁上挂多个等待条件（如「队列非空」和「队列非满」），`notEmpty.signal()` 只唤醒等这个条件的线程，比 `notifyAll()` 精准。

## 四、虚拟线程时代的额外考量（21 vs 25）

Java 21 的虚拟线程若在 `synchronized` 块内发生**阻塞**，会**钉住（pin）载体线程**，使这个平台线程无法去跑别的虚拟线程；JEP 491 在 **Java 24** 修掉了这一限制，**25 是第一个没有该问题的 LTS**。

| 版本 | `synchronized` 阻塞 | 建议 |
|---|---|---|
| Java 21 LTS | 钉住载体线程 | I/O 密集路径改用 `ReentrantLock`，或用 JFR 的 `jdk.VirtualThreadPinned` 事件定位 |
| Java 25 LTS | 可正常卸载 | 保留 synchronized 也可以，但仍要注意临界区内别做长 IO |

这是一个**「实现细节影响架构决策」**的好例子：规范没变，只是 JVM 实现改了，代码的最佳实践就跟着变。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「synchronized 一定慢」 | Java 6 后优化充分，无竞争时接近零成本 | 先测，别凭印象换锁 |
| 「锁升级是 JMM 规定的」 | JMM 只定义 hb / 原子性 / 可见性 | 是 HotSpot 优化路径 |
| 「`wait()` 可以在任意地方调用」 | 必须先持有该对象的监视器 | 否则 `IllegalMonitorStateException` |
| 「公平锁更好」 | 公平 = 更多上下文切换、更低吞吐 | 只有确实需要避免饥饿时才开 |

## 六、自检

1. `synchronized` 方法里抛异常，锁会释放吗？换成 `ReentrantLock` 且没写 `finally` 呢？
2. 为什么 `wait()` 通常要放在 `while` 循环里而不是 `if`？

### 参考答案（先自己想，再看下面）

1. synchronized 由 JVM 在方法退出（正常或异常）时执行 `monitorexit`，**一定释放**；ReentrantLock 没有自动释放，异常跳过 `unlock()` 就会让 state 一直 > 0，其他线程永久阻塞。
2. 因为唤醒后条件**可能又被别的线程改回不成立**（虚假唤醒 + 竞争），`while` 会重新检查条件；`if` 只检查一次就往下走，典型的生产者-消费者越界 bug。

---
L:
## 观察线程状态

```java
Object lock = new Object();
Thread a = new Thread(() -> { synchronized (lock) { try { Thread.sleep(3000); } catch (Exception e) {} } });
Thread b = new Thread(() -> { synchronized (lock) { } });
a.start(); Thread.sleep(200); b.start(); Thread.sleep(200);
System.out.println("A=" + a.getState() + " B=" + b.getState());
```

**验收标准**：看到 `B=BLOCKED`（等监视器锁）；把 `synchronized` 换成 `ReentrantLock.lock()` 后再看，B 变成 `WAITING`（AQS 走 `LockSupport.park`）。能说出两种状态差异背后的机制差异。

@@J 5-4 | 第 5 章 · 并发编程 | 深入 | 5-3
Q:
CAS 的 ABA 怎么解？LongAdder 为什么更快？虚拟线程该什么时候用
A:
**ABA**：一个值从 A 被改成 B 又改回 A，CAS 只看「当前值等于 A」就会误判为没变过。解法是给值附加**版本号/时间戳**（`AtomicStampedReference`），或改用不需要「中途是否变过」语义的数据结构。

**LongAdder** 把竞争分散到多个 `Cell`：不同线程累加不同槽，读的时候求和；写吞吐大幅提升，代价是 `sum()` 不是原子快照，只适合统计计数。

**虚拟线程**适合 **I/O 密集、一请求一线程**的服务：阻塞时 JVM 自动卸载，用同步写法拿到接近响应式的并发能力；它**不会让 CPU 密集任务变快**，也**不要被池化**。
D:
## 一、CAS 与它的三个局限

```java
// 概念伪代码（真实由 CPU 的 cmpxchg 指令 + lock 前缀保证原子）
boolean cas(int expected, int update) {
    if (value == expected) { value = update; return true; }
    return false;
}
```

| 局限 | 说明 | 对策 |
|---|---|---|
| ABA | 值「变过又变回来」无法察觉 | `AtomicStampedReference`（带 stamp）、`AtomicMarkableReference` |
| 高竞争自旋 | 失败重试烧 CPU | `LongAdder` 分段、退避、或改用锁 |
| 只能管一个变量 | 无法原子更新两个字段 | 把状态合并到一个不可变对象，用 `AtomicReference` 整体替换 |

Java 9 起推荐用 **`VarHandle`** 代替直接使用 `sun.misc.Unsafe`，它提供细粒度的内存排序语义（`getVolatile` / `compareAndSet` / `getAcquire` 等）。

```java
AtomicStampedReference<Integer> ref = new AtomicStampedReference<>(100, 0);
int stamp = ref.getStamp();
ref.compareAndSet(100, 200, stamp, stamp + 1);   // 值相同但版本不同会失败
```

## 二、LongAdder 的分段思想

```mermaid
flowchart LR
  T1["线程 1"] --> C1["Cell[0]"]
  T2["线程 2"] --> C2["Cell[1]"]
  T3["线程 3"] --> C1
  B["base<br/>低竞争时直接用"] --- S["sum() = base + ΣCell"]
```

无竞争时只更新 `base`；检测到竞争（CAS base 失败）才初始化 `Cell[]`，按线程探针哈希到不同槽，扩容上限与 CPU 核数相关。

| 维度 | `AtomicLong` | `LongAdder` |
|---|---|---|
| 高竞争写吞吐 | 所有线程抢一个变量 | 分散到多槽，明显更快 |
| 精确瞬时读 | `get()` 是精确值 | `sum()` 在并发累加中**不是原子快照** |
| 内存 | 极小 | 多槽 + 伪共享填充（`@Contended`） |
| 适用 | 序列号、需要精确值的状态 | QPS 计数、监控指标、限流统计 |

## 三、并发容器一览

| 容器 | 关键机制 | 注意 |
|---|---|---|
| `ConcurrentHashMap`（Java 8+） | CAS 初始化/插入 + 只锁**单个桶头节点** | `size()` 是估计；复合操作用 `computeIfAbsent` 等原子方法 |
| `CopyOnWriteArrayList` | 写时复制整个数组 + volatile 引用替换 | 读无锁极快，写昂贵；迭代器是快照 |
| `ArrayBlockingQueue` | 一把锁 + 两个 Condition / 或双锁 | 有界，天然背压 |
| `ConcurrentLinkedQueue` | 无锁 CAS 链表 | `size()` 需要遍历，别在热路径调 |

**经典坑**：`if (!map.containsKey(k)) map.put(k, v);` 即使容器是 ConcurrentHashMap，这两步合起来仍不是原子的，要用 `putIfAbsent` / `computeIfAbsent`。

## 四、虚拟线程的正确用法（Java 21+）

```java
// 一任务一虚拟线程，不要池化
try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
    for (Request r : requests) executor.submit(() -> handle(r));
}

// 需要限流时用 Semaphore，而不是把虚拟线程塞进固定池
Semaphore limit = new Semaphore(64);
limit.acquire();
try { callRemote(); } finally { limit.release(); }
```

| 维度 | 平台线程 | 虚拟线程 |
|---|---|---|
| 调度者 | 操作系统 | JVM（挂载到载体线程） |
| 栈 | 固定大栈（MB 级） | 按需增长的连续堆栈，初始很小 |
| 阻塞代价 | 占用一个 OS 线程 | 阻塞时**卸载**，载体线程去跑别的虚拟线程 |
| 适合 | CPU 密集、少量长任务 | I/O 密集、海量并发请求 |

**版本差异（2026 口径）**：

| 能力 | Java 21 LTS | Java 25 LTS |
|---|---|---|
| 虚拟线程（JEP 444） | 正式 | 正式 |
| `synchronized` 阻塞钉住载体线程 | **会**（JEP 491 在 24 修复） | 不会 |
| `ScopedValue` | 预览 | **正式**，替代 ThreadLocal 做上下文传递 |
| 结构化并发 | 预览 | **仍是预览**，别当正式 API 写 |
| 分代 ZGC、紧凑对象头 | 分代 ZGC 可选 | 默认/正式，堆占用更低 |

**三个别踩的坑**：① 别池化虚拟线程（它们本就该廉价地按需创建）；② 别把 `ThreadLocal` 里塞大对象用于百万虚拟线程（改用 `ScopedValue`，25+）；③ 别指望它加速 CPU 密集计算，核数没变。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「CAS 无锁所以一定比 synchronized 快」 | 高竞争下自旋可能更慢 | 看竞争程度与临界区长度 |
| 「LongAdder 是 AtomicLong 的完全替代」 | sum 非精确快照 | 需要精确瞬时值就用 AtomicLong |
| 「虚拟线程 = 更快」 | 只提高 I/O 并发度 | 吞吐上限仍由 CPU / 下游决定 |
| 「结构化并发在 25 已正式」 | 到 25 仍是预览 | 预览 API 需要 `--enable-preview`，别进生产 |

## 六、自检

1. 一段无锁栈的 `pop()` 用 CAS 把 head 从 A 换成 A.next，为什么 ABA 会导致丢节点？
2. 把一个 CPU 密集的图像处理任务从 `newFixedThreadPool(8)` 改成虚拟线程执行器，吞吐量会提升吗？

### 参考答案（先自己想，再看下面）

1. 线程 1 读到 head=A、next=B 后被挂起；线程 2 弹出 A、B，又压回 A（复用对象）；线程 1 恢复后 CAS 看到 head 仍是 A，就把 head 设成它记下的 B——但 B 早已被弹出并可能在别处使用，栈结构被破坏。加版本号能让这次 CAS 失败。
2. **基本不会**，甚至可能因调度与栈管理略降。CPU 密集任务的并行度受核数限制，虚拟线程的价值在于「阻塞时释放载体线程」，而这里没有阻塞。应保留大小约等于核数的平台线程池。

---
L:
## 虚拟线程小实验（需 JDK 21+）

```java
long t = System.nanoTime();
try (var ex = Executors.newVirtualThreadPerTaskExecutor()) {
    List<Future<?>> fs = new ArrayList<>();
    for (int i = 0; i < 10_000; i++) fs.add(ex.submit(() -> {
        try { Thread.sleep(200); } catch (InterruptedException e) {}
    }));
    for (Future<?> f : fs) f.get();
}
System.out.printf("10000 个 200ms 睡眠任务耗时 %.2fs%n", (System.nanoTime()-t)/1e9);
```

**验收标准**：耗时应在秒级（远小于 10000 × 0.2s = 2000s 的串行时间），说明阻塞被卸载；再换成 `newFixedThreadPool(200)` 对比，能解释「为什么固定池需要 10 秒以上」。若用 Java 21，可开 JFR 观察 `jdk.VirtualThreadPinned` 事件。

@@J 6-1 | 第 6 章 · JVM 内存与 GC | 深入 | 5-4
Q:
一个 Java 对象在堆里长什么样？运行时数据区怎么划分
A:
**对象 = 对象头 + 实例数据 + 对齐填充。** 对象头含 **Mark Word**（hashCode、锁状态、GC 年龄等）与**类型指针**（指向类元数据），数组还多一个长度字段。HotSpot 开启压缩指针时普通对象头通常是 **12 字节**；Java 25 的紧凑对象头可压到 **8 字节**。

运行时数据区分两类：**线程私有**（程序计数器、虚拟机栈、本地方法栈，随线程生灭，不涉及 GC 根扫描之外的共享问题）与**线程共享**（堆、方法区/元空间、直接内存）。
D:
## 一、六块区域

```mermaid
flowchart TB
  subgraph P["线程私有（每条线程一份）"]
    PC["程序计数器<br/>当前字节码指令地址；唯一不会 OOM 的区域"]
    VS["虚拟机栈<br/>栈帧：局部变量表 / 操作数栈 / 动态链接 / 返回地址"]
    NS["本地方法栈<br/>native 方法"]
  end
  subgraph S["线程共享"]
    H["堆<br/>几乎所有对象实例；GC 的主战场"]
    M["方法区 → 元空间 Metaspace<br/>类元数据、常量池、静态变量；Java 8 起在**本地内存**"]
    D["直接内存 / 堆外<br/>DirectByteBuffer、Netty 池化缓冲"]
  end
```

| 区域 | 典型异常 | 常见根因 |
|---|---|---|
| 虚拟机栈 | `StackOverflowError` | 无限递归、栈帧过深 |
| 虚拟机栈（扩展） | `OutOfMemoryError` | 线程数 × `-Xss` 超出可用内存 |
| 堆 | `OutOfMemoryError: Java heap space` | 存活对象太多 / 内存泄漏 |
| 元空间 | `OutOfMemoryError: Metaspace` | 动态生成类过多、热部署未卸载 |
| 直接内存 | `OutOfMemoryError: Direct buffer memory` | NIO/网络框架未释放堆外缓冲 |

**记牢两个易错点**：① 字符串常量池在**堆**里（Java 7 起），类元信息才在**元空间**；② 局部变量表里存的是**基本值或引用**，对象本体始终在堆上（除非被 JIT 标量替换掉，见 6-2）。

## 二、Mark Word 的位复用

同一块 64 位（压缩后也可能更小）在不同锁状态下含义不同：

| 锁状态 | 主要存储 |
|---|---|
| 无锁 | hashCode、GC 分代年龄、偏向标记 |
| 偏向锁（旧版本） | 偏向线程 ID、epoch |
| 轻量级锁 | 指向栈中 Lock Record 的指针 |
| 重量级锁 | 指向 ObjectMonitor 的指针 |
| GC 标记 | 标记位 / 转发指针（不同收集器实现不同） |

这解释了三件此前埋过伏笔的事：**每个对象都能当锁**（5-3）、**hashCode 与偏向锁会互斥**（调过 `hashCode()` 的对象无法再偏向）、**GC 年龄占 4 位所以最大 15**。

## 三、压缩指针与紧凑对象头

```bash
java -XX:+PrintFlagsFinal -version | grep -i -E 'UseCompressedOops|UseCompressedClassPointers'
```

**CompressedOops**：对象按 8 字节对齐，地址低 3 位恒为 0，于是 32 位偏移量 × 8 可寻址 32GB 堆；堆小于该阈值时引用只占 4 字节。Java 25 的**紧凑对象头**进一步把对象头从 12 字节压到 8 字节，对小对象占比高的应用能省 10%~20% 堆内存。

**字段重排**：JVM 会按宽度重排字段（long/double → int → short/byte → 引用）以减少对齐空洞；父子类字段不会混排。伪共享场景可用 `@Contended`（需 `-XX:-RestrictContended`）做缓存行填充，`LongAdder` 的 Cell 就用了这个思路。

## 四、怎么看真实布局

```java
// 依赖 org.openjdk.jol:jol-core
System.out.println(ClassLayout.parseClass(MyObj.class).toPrintable());
System.out.println(GraphLayout.parseInstance(obj).totalSize());
```

没有 JOL 也能用「对象头 12B + 字段宽度 + 8 字节对齐」手算一个大概值，面试里够用。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「对象在栈上」 | 局部变量表存的是引用 | 对象在堆，JIT 标量替换是优化不是语义 |
| 「Java 8 还有永久代，字符串池在 PermGen」 | Java 7 移出、Java 8 删除 PermGen | 类元信息在元空间（本地内存），字符串池在堆 |
| 「`-Xss` 越大越好」 | 线程多时直接吃掉地址空间 | 总内存 ≈ 线程数 × 栈大小 + 堆 + 元空间 |
| 「静态变量在堆外」 | 静态引用字段随 Class 对象/镜像存放 | 引用的**对象**仍在堆里 |

## 六、自检

1. 一句 `Object o = new Object();` 至少占多少字节（HotSpot 64 位、压缩指针开启）？
2. 一个服务不断创建线程直到 `OutOfMemoryError: unable to create new native thread`，瓶颈在堆还是别的区域？

### 参考答案（先自己想，再看下面）

1. 对象本体：12B 头 + 0B 实例数据 → 按 8 字节对齐为 **16B**；再加局部变量表里的引用 4B（压缩指针）。Java 25 紧凑头下对象本体仍是 8B 对齐的 8B。
2. **不是堆**，是线程栈占用的本地内存 / 操作系统线程数限制。调小 `-Xss`、减少线程数或改用虚拟线程才是方向，调大 `-Xmx` 只会让情况更糟。

---
L:
## 打印关键 JVM 参数

```bash
java -XX:+PrintFlagsFinal -version | grep -i -E 'UseCompressedOops|UseCompressedClassPointers|ObjectAlignmentInBytes|MaxHeapSize'
```

**验收标准**：能说出 `UseCompressedOops=true` 的前提条件（堆小于约 32GB 且对齐为 8 字节），以及为什么「堆设到 40GB 反而可能更费内存」——压缩指针失效后所有对象引用从 4B 变 8B。

@@J 6-2 | 第 6 章 · JVM 内存与 GC | 深入 | 6-1
Q:
`new` 出来的对象一定在堆上吗？逃逸分析优化了什么
A:
**语义上在堆上，物理上不一定。** JIT 通过**逃逸分析**判定对象不会逃出当前方法或线程后，可以做**标量替换**（把对象字段拆散成局部变量/寄存器，对象根本不分配）、**锁消除**、**锁粗化**。HotSpot 实际主要靠标量替换，而不是 C++ 意义上真正的「栈上分配对象」。

未逃逸分析成功时走堆分配，且优先在线程私有的 **TLAB** 里用「指针碰撞」分配，避开全局分配锁。
D:
## 一、分配路径

```mermaid
flowchart TD
  A["new Object()"] --> B{"逃逸分析成功?<br/>（JIT 预热后才知道）"}
  B -->|"是"| C["标量替换<br/>字段变成局部变量，零分配"]
  B -->|"否"| D{"TLAB 剩余空间够?"}
  D -->|"是"| E["指针碰撞，bump top 指针<br/>无锁，极快"]
  D -->|"否"| F{"对象很大?"}
  F -->|"是，超过阈值"| G["直接进老年代<br/>-XX:PretenureSizeThreshold（部分收集器）"]
  F -->|"否"| H["申请新 TLAB / Eden 分配<br/>仍不够则触发 Young GC"]
```

**指针碰撞 vs 空闲列表**：堆内存规整（带压缩的收集器，如 Serial/ParNew/G1 的 Region 内）时只需移动一个分界指针；内存不规整（如 CMS 的标记-清除）时要维护空闲列表。这也是「复制算法快但要空间」的由来。

**TLAB（Thread Local Allocation Buffer）**：Eden 里给每条线程划的一小块私有区域。`-XX:+PrintTLAB` 能看到分配/浪费统计；小对象高频分配时，几乎全部落在 TLAB 里。

## 二、三种逃逸状态

| 状态 | 含义 | 可能的优化 |
|---|---|---|
| 不逃逸 | 只在方法内使用，没被返回/存字段 | 标量替换、锁消除、栈上分配（概念上） |
| 方法逃逸 | 作为返回值或被外部引用 | 不能标量替换，但仍可能锁粗化 |
| 线程逃逸 | 被其他线程可访问（赋给静态字段等） | 基本无优化 |

```java
// ① 局部 StringBuffer：不逃逸 → 锁消除（synchronized append 被删掉）
String concat(String a, String b) {
    return new StringBuffer().append(a).append(b).toString();
}

// ② 局部点对象：不逃逸 → 标量替换，x/y 直接进寄存器
int dist2() {
    Point p = new Point(3, 4);
    return p.x * p.x + p.y * p.y;
}

// ③ 存进静态字段：线程逃逸 → 必须真实分配
static Point last;
void save() { last = new Point(3, 4); }
```

**注意**：逃逸分析是 **C2 编译期**做的，解释执行阶段对象照常分配。所以「刚启动就采样 GC 次数」和「预热后采样」会得出不同结论——这正是 7-2 讲预热的原因。

## 三、锁消除与锁粗化

| 优化 | 触发 | 效果 |
|---|---|---|
| 锁消除 | 锁对象不逃逸，不可能有竞争 | 直接删掉 `monitorenter/exit` |
| 锁粗化 | 循环/连续代码反复对同一对象加解锁 | 合并成一次，减少开销 |
| 标量替换 | 对象可拆成独立字段 | 消除分配与后续 GC |

`-XX:+DoEscapeAnalysis`（默认开）可用 `-XX:-DoEscapeAnalysis` 关掉做对照实验。

## 四、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「Java 有栈上分配，所以局部对象不在堆」 | HotSpot 主要是标量替换 | 是「对象被拆没了」，不是「搬到栈」 |
| 「不 new 就没分配」 | 装箱、lambda 捕获、字符串拼接都可能分配 | 看字节码与 JFR 分配剖析 |
| 「关掉 TLAB 更快」 | 会退化成全局 CAS/锁分配 | 几乎总是更慢 |
| 「逃逸分析一定生效」 | 方法太大、路径太复杂、虚调用不确定都会放弃 | 是优化机会，不是保证 |

## 五、自检

1. 一个方法返回 `new ArrayList<>()`，JIT 能对它做标量替换吗？
2. 为什么 `StringBuffer` 在局部使用时几乎不比 `StringBuilder` 慢？

### 参考答案（先自己想，再看下面）

1. **不能**，对象作为返回值属于方法逃逸。但 JIT 仍可能对它内部不逃逸的部分做局部优化，或内联调用方后重新分析（内联后逃逸范围可能缩小）——这就是「内联能连锁解锁其他优化」的原因。
2. 因为 `StringBuffer` 的方法都是 synchronized，而局部对象不逃逸时 JIT 会做**锁消除**，把同步指令全部删掉，两者生成的机器码几乎一致。前提是该对象没有被发布出去。

---
L:
## 对照开关看分配

```java
// Alloc.java：循环 2000 万次创建局部小对象，统计耗时与 GC
public class Alloc {
    static class P { int x, y; P(int x, int y) { this.x=x; this.y=y; } }
    public static void main(String[] a) {
        long s = 0;
        for (int i = 0; i < 20_000_000; i++) { P p = new P(i, i+1); s += p.x + p.y; }
        System.out.println(s);
    }
}
```

```bash
javac Alloc.java
java -Xlog:gc -XX:+DoEscapeAnalysis Alloc.java
java -Xlog:gc -XX:-DoEscapeAnalysis Alloc.java
```

**验收标准**：开启逃逸分析时几乎没有 Young GC（标量替换生效），关闭后出现多次 GC；能解释「为什么解释执行阶段仍会分配」以及内联对逃逸范围的影响。

@@J 6-3 | 第 6 章 · JVM 内存与 GC | 深入 | 6-2
Q:
哪些对象算 GC Roots？四种引用怎么用？G1 和 ZGC 该怎么选
A:
**GC Roots 是「一定还活着」的起点**：栈帧局部变量表里的引用、方法区静态字段与常量、本地方法栈的 JNI 引用、活跃线程对象、被 synchronized 持有的锁对象、JVM 内部结构与已注册引用等。可达性分析就是从这些点出发做图遍历，走不到的判为可回收。

四种引用按强度递减：**强 → 软（内存不足才回收）→ 弱（下次 GC 就收）→ 虚（只用来收死亡通知）**。收集器选型上，**G1 是通用默认（可预测停顿）**，**ZGC 面向大堆与极低停顿**，代价是额外的读屏障/内存开销与峰值吞吐差异。
D:
## 一、可达性分析

```mermaid
flowchart TD
  R1["栈帧局部变量"] --> A["对象 A"]
  R2["静态字段"] --> C["对象 C"]
  A --> B["对象 B"]
  C --> D["对象 D"]
  X["对象 X"] -.-> Y["对象 Y"]
  style X fill:#ffe4e6
  style Y fill:#ffe4e6
```

X / Y 互相引用但没有 Root 能到达 → **一起回收**。这说明 Java **不用引用计数**（循环引用不会泄漏），而是图可达性。

**注意「回收」不等于「立刻消失」**：对象要经历「可达性分析 → 第一次标记 → 是否需要 finalize/清理 → 第二次标记 → 回收」，`finalize()` 早已被弃用（Java 9 标记 deprecated，后续版本移除），别再依赖它做资源释放，用 `AutoCloseable` + try-with-resources（4-2）。

## 二、四种引用

| 引用 | 回收时机 | 典型用途 | 注意 |
|---|---|---|---|
| 强 `Object o = new Object()` | 永不（只要可达） | 默认 | 静态集合缓存最容易造成泄漏 |
| 软 `SoftReference` | 内存不足、即将 OOM 前 | 内存敏感缓存 | 回收时机不可控，**别把缓存正确性交给 GC** |
| 弱 `WeakReference` | 下一次 GC 就收 | `WeakHashMap`、监听器表 | key 被收后 value 仍要清理 |
| 虚 `PhantomReference` | 对象已回收，仅收通知 | 堆外内存 / 资源清理 | 必须配 `ReferenceQueue`，`get()` 永远 null |

**ThreadLocal 泄漏的经典链路**：`ThreadLocalMap` 的 key 是**弱引用**，value 是强引用；key 被 GC 后留下 `key=null, value=大对象` 的条目，只要线程不死（线程池复用 → 永远不死）就一直占内存。**唯一可靠的做法是 `try/finally { tl.remove(); }`**。

## 三、分代与跨代引用

**弱分代假说**：绝大多数对象朝生夕死。于是堆分新生代（Eden + 2 个 Survivor）与老年代，Minor GC 只扫新生代，代价低。

问题：老年代对象可能引用新生代对象。若每次 Minor GC 全扫老年代就白干了，于是用**记忆集 / 卡表（Card Table）**把老年代划成 512B 的卡页，写屏障标记「脏卡」，Minor GC 只扫脏卡里的引用。G1 的 Remembered Set 是这套思路的 Region 化版本。

对象晋升：Eden → Survivor（每熬过一次 Minor GC 年龄 +1）→ 年龄达阈值（默认 15，Mark Word 只有 4 位）或 Survivor 放不下 → 老年代；大对象可能直接进老年代。

## 四、收集器对比

| 收集器 | 算法要点 | 停顿 | 适用 |
|---|---|---|---|
| Serial / Parallel | 复制 + 标记整理，全程 STW | 较长 | 小堆 / 批处理吞吐优先 |
| CMS | 标记-清除，并发 | 短但有碎片 / 并发失败 | **已被移除**（Java 14），别再选 |
| **G1**（Java 9 起默认） | Region 化 + 增量整理 + 可预测停顿模型 | 可控（`-XX:MaxGCPauseMillis`） | **绝大多数服务端默认** |
| **ZGC** | 着色指针 + 读屏障 + 并发整理 | 极低（毫秒级，与堆大小弱相关） | 大堆、延迟敏感 |
| Shenandoah | Brooks 指针 / 读屏障 + 并发整理 | 极低 | Red Hat 系发行版常见 |

G1 的关键概念：堆切成等大 Region（1~32MB），按回收收益排序选择回收集（Collection Set），Young GC + Mixed GC + 必要时 Full GC；超过 Region 一半的对象叫 **humongous object**，直接占连续 Region，是 G1 场景常见的调优痛点。

**2026 版本口径**：分代 ZGC 在 **Java 21** 引入（JEP 439），**Java 25** 起非分代 ZGC 被移除；紧凑对象头、分代 Shenandoah 在 25 成为正式特性。**结构化并发仍是预览**，与 GC 无关但常被一起问，别混。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「`System.gc()` 会立即回收」 | 只是建议，且常被 `-XX:+DisableExplicitGC` 忽略 | 别在业务代码里调 |
| 「引用计数，循环引用会泄漏」 | Java 用可达性分析 | A↔B 无 Root 时一起回收 |
| 「GC 频繁就是内存泄漏」 | 高分配率也会导致频繁 Young GC | 看**每次 GC 后老年代占用是否单调上升** |
| 「ZGC 一定比 G1 好」 | 读屏障、并发线程、内存预留都有成本 | 小堆 / 吞吐优先场景 G1 常更划算 |

## 六、自检

1. 两个对象互相引用、且没有任何外部引用，会被回收吗？
2. 老年代占用在每次 Full GC 后仍逐次抬高，说明什么？下一步看什么？

### 参考答案（先自己想，再看下面）

1. **会**。可达性分析从 GC Roots 出发，二者都不可达；引用计数法才会卡在「计数不为 0」。
2. 强烈提示**存活对象持续增长**（泄漏或缓存无界）。下一步 dump 堆，用 MAT 的 dominator tree 按「保留堆大小」排序，找最大的持有者并看 Path to GC Roots；同时检查静态集合、ThreadLocal、无界队列、类加载器泄漏。

---
L:
## 读懂 GC 日志

```bash
java -Xlog:gc*:file=gc.log:time,uptime,level,tags -Xmx64m YourApp
# 或简单观察
java -Xlog:gc -Xmx16m -version
```

**验收标准**：能从日志里认出 `Pause Young (G1 Evacuation Pause)` 这类条目，区分 `Eden: 8192K(8192K)->0B(…)` 与 `Heap: …->…` 的含义；说出「GC 后堆占用是否下降」为什么是判断泄漏的第一个指标。

@@J 6-4 | 第 6 章 · JVM 内存与 GC | 实战 | 6-3
Q:
线上 OOM 了，前十分钟该做什么
A:
**先分清是哪一类 OOM，再决定动作；并且先留证据、后恢复。** `Java heap space`、`Metaspace`、`Direct buffer memory`、`unable to create new native thread`、`StackOverflowError` 的根因完全不同，一律「调大 -Xmx」是最常见的错误反应。

标准顺序：**保住现场（堆 dump / GC 日志 / JFR / 线程栈）→ 恢复服务 → 离线分析支配树找持有者 → 修代码并加监控**。
D:
## 一、按错误类型分流

| 错误 | 直接方向 |
|---|---|
| `Java heap space` | 存活对象太多：泄漏、缓存无界、一次性载入大结果集 |
| `GC overhead limit exceeded` | 堆几乎满且 GC 收不回多少，本质仍是堆问题 |
| `Metaspace` | 类元数据膨胀：动态代理 / 脚本引擎 / 热部署未卸载类加载器 |
| `Direct buffer memory` | 堆外缓冲未释放：NIO、Netty、压缩/序列化库 |
| `unable to create new native thread` | 线程数或 `-Xss` 过大，看线程栈与虚拟线程 |
| `StackOverflowError` | 无限递归、深层解析 / 正则回溯 |
| `Requested array size exceeds VM limit` | 一次性申请超大数组 |

## 二、上线就该带上的参数

```bash
-XX:+HeapDumpOnOutOfMemoryError
-XX:HeapDumpPath=/data/dumps
-Xlog:gc*:file=/data/logs/gc-%t.log:time,uptime,level,tags:filecount=5,filesize=50m
-XX:StartFlightRecording=duration=30m,filename=/data/logs/app.jfr,settings=profile
```

**HeapDumpOnOutOfMemoryError 的开销几乎为零**（平时不 dump，只在 OOM 时写一次），没有理由不开。JFR 常开也很便宜（开销通常在 1%~2%），它能在事后回答「OOM 前谁在分配」。

## 三、排查流程

```mermaid
flowchart TD
  A["OOM 告警"] --> B["先摘流量 / 保留一台故障实例"]
  B --> C["拿证据：heap dump + GC 日志 + JFR + jstack"]
  C --> D{"错误类型?"}
  D -->|"heap"| E["MAT: dominator tree<br/>按 Retained Heap 排序"]
  D -->|"Metaspace"| F["看类加载器数量 / 重复类<br/>动态代理、热部署"]
  D -->|"Direct/线程"| G["NMT / jcmd / 线程栈<br/>查池化与释放"]
  E --> H["Path to GC Roots<br/>定位是谁一直持有"]
  F --> I["修代码 + 加类数/线程数监控"]
  G --> I
  H --> I
```

**现场命令**（优先 `jcmd`，它对运行期侵入比 `jmap -dump` 小）：

```bash
jps -l                                  # 找 pid
jcmd <pid> VM.native_memory summary      # 需开启 -XX:NativeMemoryTracking=summary
jcmd <pid> GC.heap_dump /data/dumps/h.hprof
jcmd <pid> Thread.print > /data/logs/threads.txt
jstat -gcutil <pid> 1000 10             # 各区占用与 GC 次数趋势
```

**注意**：在线上直接 `jmap -dump:live` 会触发一次 Full GC 并 STW，大堆可能卡几十秒；要么摘流量后做，要么用 JFR + 已有自动 dump。

## 四、MAT 里该看什么

| 视图 | 回答的问题 |
|---|---|
| Histogram | 哪一类对象数量/浅堆最多 |
| **Dominator Tree** | **谁真正「支配」了这些内存**（最有用） |
| Path to GC Roots | 这条引用链为什么没断（排除弱/软引用） |
| OQL | 按条件筛选，如 `SELECT * FROM java.util.HashMap WHERE size > 10000` |
| Leak Suspects | 自动报告，作为起点而非结论 |

## 五、常见根因清单

1. **静态集合当缓存**（`static Map` 只 put 不 remove）→ 用带上限与过期的 Caffeine；
2. **ThreadLocal 未 remove**（线程池复用，见 6-3）；
3. **无界队列**（线程池 / MQ 消费者，见 5-1）；
4. **监听器与回调未注销**（观察者模式持有整个对象图）；
5. **一次查询返回全表**、大 JSON/XML 反序列化、超大 `byte[]`；
6. **类加载器泄漏**：代理类反复生成、热部署后旧 ClassLoader 被 JNI/线程上下文引用；
7. **堆外内存**：`DirectByteBuffer` 依赖 Cleaner 回收，提前用 `-XX:MaxDirectMemorySize` 限住并显式释放。

## 六、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「先调大 -Xmx」 | 掩盖泄漏，只会延后发作并拉长 GC 停顿 | 先看「GC 后存活量是否增长」 |
| 「没有 dump 也能靠日志猜」 | 引用链猜不出来 | 现场证据优先级最高 |
| 「GC 日志占空间，线上别开」 | 文本量很小，可滚动 | 它是唯一能回答「什么时候开始恶化」的数据 |
| 「OOM 一定在堆」 | 还有元空间、堆外、线程栈 | 先看错误全文 |

## 七、自检

1. 服务每次 Full GC 后老年代从 200MB → 350MB → 500MB，CPU 也升高，你的前三步是什么？
2. `OutOfMemoryError: Metaspace` 但堆很空，最该怀疑哪类代码？

### 参考答案（先自己想，再看下面）

1. ① 摘一台实例留现场并确认自动 heap dump 已生成；② 看 GC 日志确认「回收后存活量单调上升」（排除只是高分配率）；③ MAT dominator tree + Path to GC Roots 定位持有者，同时用 JFR 看这段时间谁在分配。修代码后补上老年代存活量与缓存大小监控。
2. **运行期生成类**：CGLIB/动态代理反复生成、Groovy/JS 脚本引擎编译、表达式引擎、热部署后旧 ClassLoader 未卸载、大量 lambda 调用点（较少见）。看 `jcmd <pid> VM.classloader_stats` 与类加载数量趋势。

---
L:
## 受控 OOM 实验（别在生产跑）

```java
// Leak.java
import java.util.*;
public class Leak {
    static final List<byte[]> HOLD = new ArrayList<>();
    public static void main(String[] a) throws Exception {
        for (int i = 0; i < 10000; i++) { HOLD.add(new byte[1024 * 1024]); Thread.sleep(5); }
    }
}
```

```bash
javac Leak.java
java -Xmx64m -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=. -Xlog:gc*:file=gc.log Leak
```

**验收标准**：得到 `java_pid*.hprof` 与 gc.log；能从日志看出「每次 Full GC 后堆占用不下降」，并用任意 hprof 查看工具（MAT / VisualVM / JOverhead）找到 `Leak.HOLD` 这个静态字段是支配者。实验结束记得删掉 dump 文件。

@@J 7-1 | 第 7 章 · 字节码、类加载与 JIT | 高阶 | 6-4
Q:
class 文件里到底有什么？双亲委派保证了什么、什么时候必须打破
A:
**class 文件是一份紧凑的二进制表**：魔数 `CAFEBABE`、版本号、常量池、访问标志、类/父类/接口索引、字段表、方法表、属性表（`Code`、`LineNumberTable`、`Signature`、`RuntimeVisibleAnnotations` 等）。它不含注释、不含泛型实参（擦除，见 4-1），但**保留声明层面的泛型签名元数据**。

**双亲委派**保证「同一个全限定名由同一个定义加载器加载一次」，让 `java.lang.*` 无法被用户类冒充；在 **SPI（JDBC / ServiceLoader）、容器隔离、热部署** 这些场景必须打破它。
D:
## 一、class 文件结构

| 区块 | 内容 | 怎么看 |
|---|---|---|
| 魔数 + 版本 | `CAFEBABE`、major 版本（Java 21 = 65，Java 25 = 69） | `javap -verbose` 开头 |
| 常量池 | 字面量、类/方法/字段名与描述符、符号引用 | `#1 = Methodref ...` |
| 访问标志 | public / final / super / interface / annotation 等 | flags |
| 类索引 | this_class、super_class、interfaces | — |
| 字段表 / 方法表 | 名称、描述符、属性 | `javap -p` |
| 属性表 | `Code`（字节码 + 栈深 + 局部变量表）、`Exceptions`、`Signature`、`SourceFile` | `javap -c -v` |

描述符速记：`I`=int、`J`=long、`Ljava/lang/String;`=String、`[I`=int[]、`(ILjava/lang/String;)V` = 接收 (int, String) 返回 void。**JVM 的方法描述符包含返回类型**，这就是 4-1 里桥方法能共存的原因。

## 二、javap 该读哪几行

```bash
javap -c -p -v Target.class
```

- `Code: stack=2, locals=2, args_size=1`：操作数栈最大深度、局部变量槽数（实例方法 `args_size` 含 `this`）；
- 指令后缀：`iload/istore`（int）、`aload/astore`（引用）、`invokevirtual`、`areturn`；
- `LineNumberTable`：行号映射，异常栈里能定位到行就靠它；
- `LocalVariableTable`：调试时的变量槽信息（可用 `-g` 保留）；
- `Signature`：泛型声明信息（4-1 的 TypeToken 就靠它）。

## 三、类加载的生命周期

```mermaid
flowchart LR
  L["加载<br/>读字节流 → Class 对象"] --> V["验证<br/>格式 / 语义 / 字节码校验"]
  V --> P["准备<br/>静态字段赋**零值**，不是初始值"]
  P --> R["解析<br/>符号引用 → 直接引用（可能延迟到使用时）"]
  R --> I["初始化<br/>执行 &lt;clinit&gt;：静态赋值与静态块"]
```

**触发初始化的时机**：`new`、读写类的静态字段（非常量）、调用静态方法、反射、`Class.forName`（默认 initialize=true）、子类初始化触发父类、启动类。`ClassLoader.loadClass()` **默认只加载不初始化**；`Class.forName(name, false, loader)` 也一样。

常量 `static final int X = 1` 在编译期被内联进调用方（ConstantValue 属性），**访问它不会触发初始化**——这是常考的边界。

## 四、双亲委派

```java
protected Class<?> loadClass(String name, boolean resolve) {
    synchronized (getClassLoadingLock(name)) {
        Class<?> c = findLoadedClass(name);     // ① 已加载过？
        if (c == null) {
            try { c = parent.loadClass(name); } // ② 先委托父加载器
            catch (ClassNotFoundException e) { /* 父找不到 */ }
            if (c == null) c = findClass(name); // ③ 自己找
        }
        return c;
    }
}
```

```mermaid
flowchart TD
  A["Application ClassLoader<br/>classpath"] --> B["Platform / Extension"]
  B --> C["Bootstrap<br/>JDK 核心类"]
  C -->|"找不到"| B
  B -->|"找不到"| A
  A --> D["findClass 自己加载"]
```

**类的唯一性 = 全限定名 + 定义类加载器**。两个不同加载器加载的同名类，在 JVM 里是**两个不同的 Class**，互相赋值会抛 `ClassCastException: X cannot be cast to X`（看着一模一样，最容易懵的一类错误）。

## 五、什么时候打破

| 场景 | 做法 | 原因 |
|---|---|---|
| JDBC / SPI | **线程上下文类加载器** `Thread.currentThread().getContextClassLoader()` | 核心类（Bootstrap 加载）要反过来调用厂商实现类（App 加载） |
| Tomcat 多应用隔离 | WebAppClassLoader **先自己加载** `/WEB-INF/classes`，失败再委托 | 不同 Web 应用可以带不同版本的同名库 |
| OSGi / JPMS 模块层 | 按模块/包做精细委派 | 版本共存与依赖隔离 |
| 热部署 / 字节码增强 | 新建 ClassLoader 整批替换 | 类无法单独卸载，只能随加载器一起回收 |

## 六、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「`Class.forName` 与 `loadClass` 一样」 | 前者默认触发初始化 | JDBC 老代码用 forName 就是为了跑驱动静态注册块 |
| 「双亲委派是强制规范」 | 是 `ClassLoader.loadClass` 的默认实现 | 重写 `findClass` 保持委派，重写 `loadClass` 可打破 |
| 「类能单独卸载」 | 卸载单位是**类加载器** | 要连同它加载的所有类一起不可达 |
| 「静态字段在准备阶段赋初始值」 | 准备阶段只给零值 | `static int x = 5` 的 5 在初始化阶段写入 |

## 七、自检

1. `public static final String S = "abc";` 被另一个类引用，会触发前一个类的初始化吗？换成 `new String("abc")` 呢？
2. 父类加载器加载的类，能直接 `Class.forName` 到子类加载器里的类吗？

### 参考答案（先自己想，再看下面）

1. 编译期常量不会（值被内联到调用方常量池）；`new String("abc")` 不是编译期常量，会触发初始化。
2. **不能**，父加载器看不到子加载器的类（委托是单向向上）。SPI 场景正是靠线程上下文类加载器把「子加载器」临时塞进执行上下文，让核心代码反向加载实现类。

---
L:
## 读一份真实的 class 文件

```java
public class Target<T> {
    private int x = 5;
    public int add(int y) { return x + y; }
}
```

```bash
javac -g Target.java && javap -c -p -v Target.class
```

**验收标准**：能指出 major version、`Signature` 属性里的 `<T:Ljava/lang/Object;>`、`Code` 的 `stack/locals/args_size`，以及构造器里 `putfield` 对应 `x = 5` 出现在**实例初始化**而非 `<clinit>`。

@@J 7-2 | 第 7 章 · 字节码、类加载与 JIT | 高阶 | 7-1
Q:
为什么微基准必须预热？JIT 会把代码改成什么样
A:
**HotSpot 先解释执行，方法变热才交给 C1/C2 分层编译；编译依据的是运行时采集的类型剖面与分支频率。** 所以前几千次调用测的是解释器 + 编译开销，不是稳态性能。再加上死代码消除、常量折叠、循环展开、内联、GC 干扰，手写 `System.nanoTime()` 几乎必然给出错误结论——**用 JMH**。
D:
## 一、分层编译五层

| 层级 | 执行者 | 特点 |
|---|---|---|
| 0 | 解释器 | 启动快，收集剖面 |
| 1 | C1（无剖析） | 简单编译，方法不热 / C2 忙时 |
| 2 | C1（有限剖析） | 部分计数 |
| 3 | C1（全剖析） | 采集分支、类型、调用频率 |
| 4 | **C2** | 基于剖面做激进优化 |

热点判据：方法调用计数器 + 回边计数器（循环）；循环体热点走 **OSR（栈上替换）**，不必等方法返回就能切进编译版本。`-XX:+PrintCompilation` 能看到编译事件，`%` 标记表示 OSR。

## 二、JIT 会做哪些改写

| 优化 | 触发条件 | 效果 |
|---|---|---|
| 方法内联 | 方法小、调用点目标稳定 | 消除调用开销，**并解锁后续优化** |
| 去虚拟化 | 剖面显示只有一个实现 | 把 `invokevirtual` 变成直接调用（呼应 2-1） |
| 逃逸分析 | 对象不逃逸 | 标量替换 / 锁消除（呼应 6-2） |
| 循环展开 / 向量化 | 循环规整、无跨迭代依赖 | SIMD、减少分支 |
| intrinsic | 特定 JDK 方法 | `System.arraycopy`、`String.equals` 等换成手写汇编 |
| 死代码消除 | 结果未被使用 | **整段计算被删** |

**去优化（deoptimization）**：C2 依据「目前只见过一个实现」做了激进内联，之后加载了新子类，假设失效 → 编译版本标记 `made not entrant`，回退到解释器重新收集剖面。这体现了 JIT 的**投机性**。

## 三、手写基准的四个陷阱

```java
long t = System.nanoTime();
for (int i = 0; i < N; i++) foo(i);       // ① 无预热：测到解释 + 编译
System.out.println(System.nanoTime()-t);  // ② 结果没被使用 → 可能被整个消除
```

| 陷阱 | 表现 | JMH 的对策 |
|---|---|---|
| 无预热 | 前几次慢得离谱 | `@Warmup(iterations=5)` |
| 死代码消除 | 循环被删，耗时接近 0 | 返回给 `Blackhole` / 返回值 |
| 常量折叠 | 编译期算出结果 | `@State` 里放运行时输入 |
| GC / JIT 干扰 | 单次波动巨大 | `@Fork` 多 JVM、`@Measurement` 多次采样 |

## 四、一个最小可用的 JMH 基准

```java
@State(Scope.Thread)
@BenchmarkMode(Mode.AverageTime)
@OutputTimeUnit(TimeUnit.NANOSECONDS)
@Warmup(iterations = 5, time = 1)
@Measurement(iterations = 5, time = 1)
@Fork(2)
public class ConcatBenchmark {
    @Param({"10", "1000"}) private int n;

    @Benchmark public String builder(Blackhole bh) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < n; i++) b.append(i);
        return b.toString();
    }
}
```

**读结果看 `Score ± Error` 与单位**，别只看一个数；`±` 大说明环境不稳或有干扰。对比两个实现时要在**同一次运行、同一台机器**里比，跨次比较不可靠。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「预热 100 次就够了」 | 编译阈值与剖面采集按调用次数/时间，且方法大小不一 | 用 JMH 预热到分数稳定 |
| 「JIT 一定比 AOT 快」 | AOT（GraalVM native image）胜在冷启动，JIT 胜在稳态峰值 | 场景不同，见 8-1 |
| 「`-Xint` 能测出真实性能」 | 那是纯解释执行 | 只适合诊断编译问题 |
| 「看到 `made not entrant` 是出错」 | 是正常去优化 | 频繁发生才需要查类型剖面抖动 |

## 六、自检

1. 为什么「内联」被称为其他优化的**放大器**？
2. 基准里返回 `void` 且结果不消费，JIT 可能做什么？

### 参考答案（先自己想，再看下面）

1. 内联把被调用方法体摊进调用方，逃逸分析才能跨方法判断对象不逃逸、常量传播才能看到实参是常量、去虚拟化才能利用调用点的类型剖面。没有内联，这些优化都被方法边界挡住。
2. 死代码消除：若整个循环的计算结果不影响任何可观测行为，JIT 可能把循环整段删掉，测出来是一个接近 0 的假成绩。JMH 的 `Blackhole` 或返回基准结果就是为了让计算「可观测」。

---
L:
## 观察编译事件

```bash
java -XX:+PrintCompilation -XX:CompileThreshold=1000 Alloc 2>&1 | head -40
# 更推荐用 JFR 看编译与去优化事件
java -XX:StartFlightRecording=filename=jit.jfr,settings=profile,duration=30s YourApp
```

**验收标准**：能在输出里认出层级数字、`%`（OSR）、`made not entrant`（去优化）；能解释「为什么把 `ArrayList` 换成另一个实现后，原本很快的调用点突然变慢」（类型剖面变多 → 去虚拟化失效 → 去优化）。

@@J 8-1 | 第 8 章 · 现代 Java 与结课 | 实战 | 7-2
Q:
2026 年该选哪个 LTS？Stream 和 Optional 最容易用错在哪
A:
**新项目基线选 Java 21 或 25 LTS**；从 8/11 升级的两大真实成本是 `javax.* → jakarta.*`（Jakarta EE 9+ / Spring Boot 3+）与 JDK 内部 API 的强封装。Java 17 已进入维护期，不建议作为新项目起点。

**Stream** 的坑集中在：无限流没 `limit`、`parallelStream` 里改共享状态、把有副作用的逻辑塞进中间操作；**Optional** 是**返回值类型**，不该用作字段、方法参数或集合元素，且 `orElse` 的参数总会求值，惰性场景要用 `orElseGet`。
D:
## 一、LTS 现状（截至 2026 年）

| 版本 | 发布 | 关键能力 | 状态 |
|---|---|---|---|
| Java 8 | 2014-03 | lambda、Stream、默认方法 | 大量遗留系统，升级成本最高 |
| Java 11 | 2018-09 | HTTP Client、`var`、移除 Java EE 模块 | 维护期 |
| Java 17 | 2021-09 | record、sealed、switch 模式匹配（预览） | 维护期（Oracle Premier Support 到 2026-09） |
| **Java 21** | 2023-09 | **虚拟线程**、record patterns、switch 模式匹配、分代 ZGC、Sequenced Collections | 主流生产基线 |
| **Java 25** | 2025-09 | `ScopedValue` 正式、虚拟线程不再被 `synchronized` 钉住、紧凑对象头、Stream Gatherers、FFM API | 当前 LTS |

**21 与 25 最关键的一条差异**：Java 21 的虚拟线程在 `synchronized` 块内阻塞会**钉住载体线程**（JEP 491 在 Java 24 修复），所以 21 上的 I/O 密集路径应改用 `ReentrantLock`，或用 JFR 的 `jdk.VirtualThreadPinned` 事件定位；**25 是第一个没有该缺陷的 LTS**。

| 能力 | 21 | 25 |
|---|---|---|
| 虚拟线程 | 正式 | 正式，无 pinning |
| `ScopedValue` | 预览 | **正式** |
| 结构化并发 | 预览 | **仍是预览** |
| 分代 ZGC | 可选 | 默认方向；非分代 ZGC 移除 |
| 紧凑对象头 | 实验 | 正式 |
| String Templates | 预览 | **已撤回，别用** |

**升级顺序**：先升构建工具（Maven/Gradle、编译器插件）→ 升框架（Spring Boot 3 需 17+，注意 `jakarta` 改名）→ 补回被移除的 API（JAXB/JAX-WS 需加依赖）→ 检查深反射（`--add-opens` 只是临时手段，应升级依赖）→ 全量测试 + 压测对比 GC。

## 二、Stream 的正确心智

```mermaid
flowchart LR
  S["数据源"] --> I["中间操作（惰性）<br/>filter / map / sorted / distinct"]
  I --> T["终止操作<br/>collect / forEach / reduce / findFirst"]
  T --> R["真正开始遍历"]
```

- **没有终止操作，中间操作一行都不会执行**；
- `sorted` / `distinct` 是**有状态**操作，需要缓冲整个流，遇到无限流会挂住；
- 无限流必须配 `limit` 或 `takeWhile`（Java 9+）；
- **不要在 lambda 里改外部变量**（要么 `reduce`/`collect`，要么明确用线程安全容器）；
- `parallelStream` 用公共 ForkJoinPool，适合**无副作用、可切分、计算密集**的任务；I/O 密集或需要顺序保证的场景别用，且共享池会被别的任务污染；
- 数值流用 `IntStream` / `LongStream` 避免 1-1 讲的装箱开销；`Stream.toList()`（16+）返回不可变列表。

```java
// 坏：并行 + 共享可变 ArrayList
List<Integer> out = new ArrayList<>();
IntStream.range(0, 1000).parallel().forEach(out::add);   // 数据竞争 / 丢元素/异常

// 好：无副作用收集
List<Integer> out2 = IntStream.range(0, 1000).parallel().boxed().toList();
```

## 三、Optional 的边界

```java
Optional<String> name = find(id);
String a = name.orElse(loadDefault());     // ❌ 即使 name 有值，loadDefault() 也会被调用
String b = name.orElseGet(this::loadDefault); // ✅ 惰性
```

| 用法 | 是否推荐 |
|---|---|
| 方法返回值（可能没有结果） | ✅ 正途 |
| `orElseThrow()` 明确失败语义 | ✅ |
| `flatMap` 串联多层可空 | ✅ |
| 字段、方法参数、`List<Optional<T>>` | ❌ 增加嵌套、不可序列化、无收益 |
| 无 `isPresent` 直接 `get()` | ❌ 等于把 NPE 换个名字 |
| `if (opt.isPresent()) opt.get()` | ❌ 用 `ifPresent` / `map` / `orElse` |

## 四、其他顺手该换的现代写法

- 文本块（15+）、`switch` 表达式（14+）消除 fall-through 陷阱；
- `SequencedCollection`（21+）：`getFirst()/getLast()/reversed()` 统一 List / Deque / LinkedHashSet；
- `Stream Gatherers`（24+）写自定义中间操作（如滑动窗口）；
- `java.time` 取代 `Date`/`Calendar`（不可变、线程安全、时区明确）；
- 冷启动敏感场景可评估 **GraalVM native image / Project Leyden AOT 缓存**：以构建时长与峰值吞吐换启动速度，别默认套用。

## 五、常见误区

| 误区 | 为什么错 | 正确理解 |
|---|---|---|
| 「parallelStream 一定更快」 | 拆分/合并有成本，共享池有竞争 | 先测，且必须无副作用 |
| 「Optional 能消灭所有 NPE」 | 用错地方只会多一层包装 | 它是**返回值契约**，不是空值容器 |
| 「orElse 和 orElseGet 一样」 | 参数求值时机不同 | 有开销的默认值一律 `orElseGet` |
| 「升到 25 就能用结构化并发」 | 到 25 仍是预览 | 预览 API 别进生产 |

## 六、自检

1. `Stream.iterate(0, i -> i + 1).filter(i -> i % 2 == 0).limit(5).toList()` 会执行多少次 `filter`？
2. `Optional.ofNullable(x).orElse(expensive())` 里，`x` 非 null 时 `expensive()` 会执行吗？

### 参考答案（先自己想，再看下面）

1. 惰性 + 短路：`limit(5)` 是短路型有状态操作，取够 5 个偶数就停，`filter` 大约执行 10 次左右（具体取决于实现，重点是**不是无限次**）。若把 `limit` 去掉或换成 `sorted`，就会一直跑下去。
2. **会**。`orElse` 的参数是方法实参，调用前先求值；要用 `orElseGet(() -> expensive())` 才会惰性执行。

---
L:
## 验证两件事

```java
System.out.println("java.version = " + System.getProperty("java.version"));
// ① Stream 惰性：下面这行不会打印任何 filter 日志
Stream.of(1,2,3).filter(i -> { System.out.println("filter " + i); return true; });
// ② orElse 的饿汉求值
Optional.of("present").orElse(expensive());
static String expensive() { System.out.println("expensive 被调用了"); return "d"; }
```

**验收标准**：能解释「为什么第一行没输出」和「为什么 `expensive` 仍被调用」；再确认本机 JDK 大版本，并说出 21 与 25 在虚拟线程 pinning 上的差别。

@@J 8-2 | 第 8 章 · 现代 Java 与结课 | 路线 | 8-1
Q:
结课自检：怎么判断自己是真的懂了，而不是记住了结论
A:
**三条判据**：① 能把一个现象归到正确的层（编译期 / 类加载期 / 运行期）；② 能用工具复现证据（`javap`、GC 日志、JFR、JMH、`jshell`）；③ 能说出结论的**边界条件**（哪个版本、哪个 JVM、什么前提）。

下面 30 条按「一句话说清 + 能说出为什么」自测。答不出的条目回到对应章节点开详解和动手验证，不要靠背。
D:
## 一、三层复盘

```mermaid
flowchart TB
  A["编译期<br/>擦除 / 桥方法 / 重载解析 / 常量折叠 / 拼接改写"] --> D["能看懂 javap"]
  B["类加载期<br/>双亲委派 / 初始化时机 / 类唯一性"] --> D
  C["运行期<br/>对象布局 / GC / JMM / JIT / 反射"] --> E["能看懂 GC 日志、JFR、JMH"]
  D --> F["能解释现象"]
  E --> F
  F --> G["能说出边界条件与反例"]
```

## 二、30 条自检清单

**第 1 章 · 类型与对象模型**
1. `Integer` 缓存范围是多少，为什么不该依赖 `==`？
2. 两侧都是包装类型、一侧是基本类型时，`==` 分别做什么？
3. `String` 不可变带来的四个收益分别是什么？
4. Compact Strings 为什么能让纯英文字符串省一半内存？
5. 循环里 `s += i` 慢在哪一步，编译器为什么救不了？
6. 「值传递」的判断标准是哪一句话？
7. equals 五条契约里，继承最容易破坏哪一条？
8. 只重写 equals、不重写 hashCode，为什么 `contains` 会返回 false？

**第 2 章 · 面向对象与现代语法**
9. `invokespecial` 与 `invokevirtual` 的绑定时机差在哪？
10. 重载与重写的决策顺序是什么？
11. 字段有没有多态？为什么？
12. default 方法的三条冲突规则？
13. `record` 生成了哪些成员，为什么不适合做 JPA 实体？
14. sealed + 穷尽 switch 为什么不需要 default，加了 default 会怎样？

**第 3 章 · 集合框架**
15. ArrayList 与 LinkedList 的复杂度表忽略了哪两项成本？
16. HashMap 的 `hash()` 为什么要 `h ^ (h >>> 16)`？
17. 树化阈值 8 之外，还有哪个前置条件？
18. 扩容时为什么不用重算 hashCode？
19. fail-fast 靠哪两个字段比对，为什么说它是 best-effort？
20. `List.of()` 与 `Collections.unmodifiableList()` 的本质差别？

**第 4 章 · 泛型、异常、反射**
21. PECS 中 extends / super 分别保证「读」还是「写」？
22. 桥方法为什么能有两个同名 `get()`？
23. try-with-resources 靠什么机制不丢主体异常？
24. 反射慢的主因是查找 Method 还是无法内联？
25. JDK 动态代理为什么只能代理接口？

**第 5 章 · 并发编程**
26. 线程池的扩容顺序，无界队列为什么让 max 失效？
27. 列出至少四条 happens-before 规则。
28. DCL 单例去掉 volatile 会出什么事？
29. `LongAdder` 用精确性换了什么？
30. Java 21 与 25 在虚拟线程 `synchronized` pinning 上的差别？

> 计分建议：能「一句话答对 + 说出一个反例或边界」算通过；只能背结论算半分；答不出就回对应章节做一次 `L` 动手验证。**24/30 通过**即可认为这套课学完。

## 三、「似懂非懂」的四个信号

| 信号 | 说明 |
|---|---|
| 只会说「因为 JVM 做了优化」 | 说不出是什么优化、需要什么触发条件 |
| 把 HotSpot 实现细节当 Java 规范 | 如锁升级、偏向锁、fast throw |
| 结论没有前提 | 「LinkedList 插入快」「ZGC 更好」「synchronized 慢」 |
| 从没跑过验证命令 | 所有结论都来自博客，没有 `javap` / GC 日志 / JFR 证据 |

## 四、一条两小时复习路线

1. **20 分钟**：只看 0-1 的三层模型与 8 章地图，把每个自检条目归层；
2. **40 分钟**：重做 1-3、3-2、5-2、6-2、7-1 这五节的动手验证（它们分别对应编译期、数据结构、JMM、逃逸分析、字节码）；
3. **30 分钟**：用 `javap -c -p` 读一个自己写的类，把 `invokevirtual` / 桥方法 / `<clinit>` 都指出来；
4. **30 分钟**：跑一次 `-Xlog:gc` + JFR，回答「这个程序的对象活了多久」。
D:
## 五、两道综合题（不看答案先做）

**题 A**：一个服务上线后 P99 偶发 2 秒卡顿，CPU 不高、堆 32GB、G1、Young GC 频繁但 Full GC 很少，老年代缓慢增长。给出至少三条可能原因与对应的验证手段。

**题 B**：一段代码在单线程测试里正确、压测时出现偶发 `null`，代码里用了 `HashMap`、一个 `static List` 缓存和 `parallelStream`。指出三处风险，并说明各自属于哪一层（语言 / 库 / 运行时）。

### 参考答案（先自己想，再看下面）

**题 A**：① 大对象 / humongous allocation 导致的并发标记或疏散压力 → 看 GC 日志的 humongous 与 G1 停顿构成；② 元空间或堆外内存触发的意外 STW / Cleaner 压力 → `jcmd VM.native_memory` + NMT；③ 周期性缓存/定时任务制造大量短命大对象，TLAB 外分配与引用数组拷贝 → JFR 分配剖析 + `-XX:+PrintTLAB`；④ 别忘了非 GC 因素：JIT 去优化、锁竞争、安全点轮询（`-Xlog:safepoint`）、日志同步刷盘。老年代缓慢增长还要用 MAT 确认是否有泄漏，别把「高分配率」与「泄漏」混为一谈。

**题 B**：`HashMap` 并发写（库层：非线程安全容器，数据丢失/结构损坏）；`static List` 无界缓存（语言/设计层：强引用 + GC Roots 可达导致泄漏，见 6-3）；`parallelStream` 里写共享状态或依赖顺序（运行时/库层：公共 ForkJoinPool + 副作用，见 8-1）。另外若用了 `ThreadLocal` 传上下文且在线程池里没 remove，还会叠加跨请求串数据（5-1）。

---
L:
## 结课动作：给自己的知识地图打一次分

1. 新建一张表，三列：`现象 / 属于哪一层 / 用什么工具验证`；
2. 从 30 条清单里挑 10 条自己最没把握的填进去；
3. 对其中至少 3 条，真的跑一次命令（`javap`、`jshell`、`-Xlog:gc`、`jcmd` 任选），把输出贴进表；
4. 两周后重做一次，看能否不看笔记说出边界条件。

**验收标准**：能独立完成「现象 → 归层 → 工具 → 边界条件」这条链，而不是复述结论。到这一步，这套 Java 课的目标就算达成了。

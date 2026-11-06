/* Web3 独立教程 · 内容数据 2/4：安全、扩容、账户抽象 */
window.WEB3_PARTS = window.WEB3_PARTS || [];

window.WEB3_PARTS.push(
  {
    id: 's3',
    title: '第 3 阶段 · 安全与工程化',
    subtitle: '在链上，bug 是公开可执行的',
    sections: [
      {
        id: '3-1',
        title: '经典漏洞清单（一）：重入、权限、精度',
        level: '进阶',
        minutes: 18,
        summary: '绝大多数事故不是密码学被破解，而是调用顺序、权限判断和数值处理写错了。',
        points: [
          '重入（reentrancy）：合约先转账再改状态，对方在 fallback 里回调原函数，反复提款。防御三件套：Checks-Effects-Interactions 顺序、ReentrancyGuard、以及「先扣减再交互」。跨函数/跨合约的只读重入更隐蔽，别只盯着同一个函数。',
          '访问控制：initialize 未保护、函数忘了 onlyOwner、用 tx.origin 做鉴权（会被钓鱼合约绕过）、delegatecall 到不可信实现、把 msg.sender 当成真实用户而忽略中间路由合约。每个外部函数都要能回答「谁可以调、凭什么」。',
          '数值与精度：0.8 之前溢出、除法截断、先除后乘导致精度归零、不同代币 decimals 混用、价格用错方向（USD per token 与 token per USD）。金融逻辑必须写明单位、精度、舍入方向，并写死边界测试。',
          '外部调用假设：ERC-20 未必返回 bool、可能有手续费、可能 rebase；收到 ETH 的 fallback 可能失败；循环调用外部地址可能被 gas 耗尽拖死（DoS）。用 SafeERC20、pull over push、限制循环上界。',
          '自查模板：列一张表，逐函数写「前置条件 / 状态变更 / 外部交互 / 失败回滚 / 谁受益」。填不出来的格子就是风险点。'
        ],
        code: {
          lang: 'solidity',
          label: '错误 vs 正确：提款顺序',
          body: `// ✗ 危险：先给钱，后记账
function withdraw() external {
    uint256 amount = credit[msg.sender];
    (bool ok, ) = msg.sender.call{value: amount}("");   // 对方可在这里回调 withdraw
    require(ok);
    credit[msg.sender] = 0;                              // 已经来不及了
}

// ✓ 安全：Checks → Effects → Interactions
function withdraw() external nonReentrant {
    uint256 amount = credit[msg.sender];
    require(amount > 0, "nothing");        // Checks
    credit[msg.sender] = 0;                // Effects
    (bool ok, ) = msg.sender.call{value: amount}("");
    require(ok, "send failed");            // Interactions`
        },
        quiz: {
          q: '「Checks-Effects-Interactions」主要防的是哪一类问题？',
          options: ['整数溢出', '重入攻击', 'gas 价格过高', '区块重组'],
          answer: 1,
          why: '把状态变更放在外部调用之前，回调时账本已经是最新值，重复提款就不再成立。'
        }
      },
      {
        id: '3-2',
        title: '预言机、闪电贷与价格操纵',
        level: '进阶',
        minutes: 16,
        summary: '「链上能读到价格」不等于「价格可信」，很多攻击只是把喂价源在一个区块内搬歪。',
        points: [
          '预言机把链外数据写进链上。常见形态：中心化签名喂价、多签/委员会聚合、去中心化聚合网络（Chainlink 等）、以及 DEX 的链上价格。信任假设各不相同，必须写进设计文档。',
          '闪电贷允许在同一交易内借出巨额资产、只要结束前还清即可。它本身不是漏洞，却把「操纵价格所需的本金」降到接近零：攻击者可以借 → 拉偏 AMM 现货价 → 让依赖该价格的协议错误放贷/清算 → 归还。',
          '典型错误：直接读 AMM 的瞬时 reserve 比值当价格、用单一个 DEX、忽略 stale（陈旧）数据与心跳、没有处理极端行情下的边界。',
          '常用缓解：TWAP / 时间加权中位数、多源聚合与偏离阈值、价格更新新鲜度检查、对单笔/单区块影响设限、清算与抵押率留足缓冲、关键操作加最小延迟。没有银弹，只有与业务匹配的多层防御。',
          '测试方法：fork 主网，用 vm.deal / 闪电贷在测试里造出极端价格，断言协议在价格突变、喂价停更、多源分歧时不会超额放贷或错误清算（3-4 的 fork / invariant 测试）。'
        ]
      },
      {
        id: '3-3',
        title: '可升级合约：代理、存储布局与初始化',
        level: '进阶',
        minutes: 15,
        summary: 'DELEGATECALL 让逻辑可换，也意味着「写错一个 slot 顺序」就能永久毁掉资金。',
        points: [
          '透明代理（Transparent Proxy）、UUPS、Beacon、钻石（ERC-2535）是几种主流模式。核心都是：代理合约持有状态与地址，逻辑合约提供代码，调用经 delegatecall 在代理的存储上执行。',
          '存储冲突：代理自己的变量（实现地址、admin）与逻辑合约变量共用同一片 slot 空间。必须用「非结构化存储」（把关键变量放到哈希推导出的伪随机 slot，EIP-1967）或预留 storage gap，升级时绝不能重排、改类型、删变量，只能在末尾追加。',
          '初始化陷阱：代理不能用 constructor（构造时写的是逻辑合约自己的存储），必须用 initializer；忘记加 initializer 保护、实现合约没自毁/没初始化锁定、升级函数权限过大，都是历史事故的高频原因。',
          '治理风险同样致命：谁有权升级？是否有多签 + 时间锁 + 可观察的提案期？「可升级」本质上把不可篡改换成了对治理者的信任，必须在产品里向用户披露。',
          '工程规范：升级前跑存储布局 diff 工具、在 fork 上做一次完整升级演练、写死回滚方案、把新实现的 selector 冲突与 selfdestruct 风险过一遍。'
        ],
        refs: [{ label: 'EIP-1967 代理存储槽', url: 'https://eips.ethereum.org/EIPS/eip-1967' }]
      },
      {
        id: '3-4',
        title: '测试进阶：fuzz、invariant、fork 与覆盖率',
        level: '进阶',
        minutes: 15,
        summary: '单测证明「我写的路径能跑」，不变量测试证明「任意路径都不会破坏系统约束」。',
        points: [
          '层次：unit（具体输入 → 具体输出）→ fuzz（随机输入 → 属性成立）→ invariant（多步随机调用序列后，系统级约束仍成立）→ fork（在真实链状态上验证集成）→ 形式化验证（用数学证明关键性质）。',
          '先定义不变量：总供应量守恒、用户负债之和 ≤ 合约资产、任何人不能提出超过自己份额、清算后头寸恢复健康、管理员也不能绕过额度上限。写不出不变量，说明业务规则还没想清楚。',
          'Foundry invariant 测试用 handler 合约约束随机调用（限制金额上界、维持合理前置状态），否则大量随机序列一开局就 revert，等于没测。配合 vm.warp / vm.roll 让时间与区块也参与探索。',
          'fork 测试要固定区块号保证可复现；用它验证「与真实 USDC / 真实 DEX / 真实预言机连起来时行为是否一致」，很多 bug 只在真实代币的特殊行为下暴露。',
          'CI 门禁建议：forge test + coverage 阈值 + slither 静态分析 + 关键合约的 invariant 长跑（夜间任务）。覆盖率 100% 不等于安全，但缺口一定是不设防的地方。'
        ],
        code: {
          lang: 'solidity',
          label: '不变量测试的思路（伪代码）',
          body: `// 系统级约束：任何调用序列之后，金库资产 >= 所有用户债权之和
function invariant_assetsCoverLiabilities() public view {
    uint256 sum;
    for (uint256 i; i < actors.length; ++i) sum += vault.credit(actors[i]);
    assertGe(address(vault).balance, sum);
}

// handler 只产生「有意义」的随机动作，避免序列全是无效 revert
function deposit(uint96 amount) public {
    amount = uint96(bound(amount, 1, 10 ether));
    vm.deal(msg.sender, amount);
    vm.prank(msg.sender);
    vault.deposit{value: amount}();
}`
        }
      },
      {
        id: '3-5',
        title: 'Gas 优化：先测量，再动手',
        level: '进阶',
        minutes: 12,
        summary: '优化顺序永远是：减少 SSTORE → 减少拷贝 → 打包存储 → 最后才考虑内联汇编。',
        points: [
          '最贵的是写 storage（尤其从 0 到非 0）与新建合约；把不变的配置设 immutable / constant、把多次写入合并成一次、用事件替代仅给前端看的链上记录。',
          '存储打包：多个小整数（uint8/uint96/address/bool）按顺序放进同一个 32 字节 slot，读取一次就能用；但要权衡打包带来的掩码运算成本，且升级时不能随意重排。',
          '参数与内存：external 函数用 calldata 避免复制；短字符串/短错误用自定义 error；避免无界循环与随数组增长的内存扩张；缓存重复的 storage 读取到 memory。',
          '测量方法：forge test --gas-report、forge snapshot 做版本间 diff、用 debug_traceTransaction 看真实主网交易的 gas 分布。凭直觉改代码经常适得其反。',
          '别为了省 gas 牺牲可读性或安全：unchecked 块、汇编、去掉校验都要有明确证明和审计。L2 上 calldata 与存储成本结构不同，优化结论不能照搬 L1。'
        ]
      },
      {
        id: '3-6',
        title: '审计、形式化验证与上线流程',
        level: '进阶',
        minutes: 13,
        summary: '审计是「降低概率」，不是「出具安全证书」；流程设计比某一次报告更重要。',
        points: [
          '上线前清单：冻结代码版本 → 内部评审 → 静态分析（Slither）+ fuzz/invariant → 外部审计 → 修复并复审 → 测试网/小额灰度 → 时间锁升级 + 暂停开关 + 赏金计划 → 监控与应急预案。',
          '审计常见交付：发现清单按严重性分级、复现步骤、修复建议、复审结论。要读「范围」与「假设」——审计往往只覆盖指定 commit、指定合约，且会明确排除外部协议风险。',
          '形式化验证把关键性质写成规范再证明（如「只有 owner 能改实现地址」「总供应量恒等于各账户余额之和」），适合小而关键的模块；成本是建模与维护规范的人力。',
          '监控：异常大额提款、权限变更、upgrade 调用、预言机停更、异常 revert 率、TVL 突降。预案要提前写清「谁能按暂停、多久能升级、如何通知用户」，事故发生时现想一定来不及。',
          '复盘历史事故的价值在于模式识别：重入、预言机、私钥泄露、治理被接管、跨链桥验证缺失、升级引入回归——新项目往往只是换了个壳重复旧错误。'
        ]
      },
      {
        id: '3-7',
        title: 'MEV 与区块构建：谁决定了交易顺序',
        level: '进阶',
        minutes: 14,
        summary: '交易顺序本身是经济资源，理解它才能解释抢跑、三明治与 PBS 的设计动机。',
        points: [
          'MEV（最大可提取价值）：构建者通过插入、删除、重排交易获得的额外收益。常见形态：DEX 套利、清算、抢跑与三明治攻击、跨交易所价差。它不必然违法，但会直接损害普通用户的执行价格。',
          '机制链条：用户交易 → 公共 mempool / 私有 orderflow → 搜索者（searcher）构造 bundle → 构建者（builder）组装区块 → 提议者（proposer）选择收益最高的区块。PBS（提议者-构建者分离）把「造块」专业化，同时带来集中度与审查风险。',
          '以太坊路线图把它协议化：ePBS（EIP-7732）与 inclusion list / FOCIL 等机制，目的是把审查抵抗写进协议，而不是依赖构建者自律；这部分属于 2026 下半年 Glamsterdam 升级的主线之一。',
          '应用侧缓解：设置合理滑点与 deadline、用私有 RPC / 订单流拍卖、批量拍卖与统一清算价、把关键逻辑做成不依赖交易顺序（如 commit-reveal）、避免把敏感参数明文放进公共 mempool。',
          '对开发者的要求：设计协议时问一句「如果有人能看到并抢在我前面执行，会发生什么」。把「顺序敏感性」当成安全属性来评审，而不是上线后再补。'
        ]
      }
    ]
  },

  {
    id: 's4',
    title: '第 4 阶段 · 扩容与跨链',
    subtitle: '把执行搬走，把安全性留在结算层',
    sections: [
      {
        id: '4-1',
        title: '扩容三难与 Rollup 的基本想法',
        level: '进阶',
        minutes: 14,
        summary: 'L1 负责安全与数据可用，L2 负责便宜地执行；关键是把「执行结果」和「可验证性」分开。',
        points: [
          '扩容三难：去中心化、安全、吞吐难以同时拉满。提高区块大小能让节点门槛变高、验证者集中，因此以太坊选择「L1 保持可验证、把执行迁到 L2」的路线。',
          'Rollup 做法：在链下批量执行交易，把压缩后的交易数据（或状态差异）发布到 L1，把执行结果（状态根）提交给 L1 上的桥合约；L1 不重算每笔交易，但保留「判定结果是否合法」的能力。',
          '安全性来源不是「L2 跑得快」，而是：数据可获取（任何人能重建状态）+ 有证明机制（欺诈证明或有效性证明）+ 用户在紧急情况下能自行退出到 L1。三者缺一，安全性就退化成对运营方的信任。',
          '关键角色：sequencer（排序、给软确认）、proposer（提交状态根）、verifier/challenger（验证或挑战）、桥合约（保管 L1 资产）。中心化 sequencer 是当下多数 rollup 的现实，也是停机与审查风险点。',
          '体验差异：L2 的「软确认」很快，但真正的 L1 最终性要等数据发布与证明/挑战期完成；跨层提现的等待时间就来自这里。'
        ],
        quiz: {
          q: 'Rollup 的安全性最核心依赖什么？',
          options: [
            'sequencer 的服务器性能',
            'L2 代币的价格',
            '数据可用 + 可验证的证明机制 + 用户可强制退出',
            '前端页面做了多少缓存'
          ],
          answer: 2,
          why: '只要数据可得、结果可被证明或挑战、且用户能绕过运营方自行退出，运营方作恶就无法侵占资产。'
        }
      },
      {
        id: '4-2',
        title: 'Optimistic vs ZK Rollup',
        level: '进阶',
        minutes: 15,
        summary: '一个「默认可信、允许挑战」，一个「先出证明再接受」，差别全在证明成本与提现延迟。',
        points: [
          'Optimistic Rollup：先假定状态根正确，留出挑战期（常见数天），期间任何人可提交欺诈证明，通过链上重放争议片段来判定并罚没。优点是通用 EVM 兼容性好、证明成本低；缺点是提现延迟长、依赖至少一名诚实挑战者在线。',
          'ZK Rollup：每批状态转换附带有效性证明（SNARK / STARK），L1 合约验证通过才接受。优点是无挑战期、提现快、安全性不依赖在线监督；缺点是证明生成成本高、 circuits/zkEVM 工程复杂、对通用计算的支持仍在演进。',
          '欺诈证明的演化：从「重放整段交易」到多轮交互式二分定位单个争议指令（如 Arbitrum BoLD），再到支持多客户端与无需许可的 challenger，目标是降低链上成本与提高抗审查。',
          'ZK 侧的分层：证明系统（Groth16 / PLONK / STARK）、执行环境（zkVM、zkEVM type 1–4 的兼容度差异）、数据可用性（链上 calldata/blob 或外部 DA）。「zkEVM」这个词在不同项目里含义差别很大，读文档先确认它承诺的是「EVM 等价」还是「Solidity 可编译」。',
          '选型看什么：提现延迟容忍度、所需 EVM 等价程度、成本结构、去中心化程度、sequencer 与升级权限、逃生舱（escape hatch）是否真的可用。'
        ],
        table: {
          head: ['维度', 'Optimistic', 'ZK'],
          rows: [
            ['接受状态根', '先接受，挑战期内可被推翻', '验证有效性证明后才接受'],
            ['到 L1 的最终提现', '需等挑战期（天级）', '证明生成后即可（分钟~小时）'],
            ['主要成本', '链上争议重放 + 监督者在线', '链下证明生成 + 链上验证明'],
            ['通用 EVM 支持', '成熟', '持续演进，等价程度不一'],
            ['活跃性假设', '至少一个诚实挑战者', '证明者可用（可去中心化）']
          ]
        }
      },
      {
        id: '4-3',
        title: 'Blob、EIP-4844 与 PeerDAS',
        level: '进阶',
        minutes: 15,
        summary: '为 Rollup 单独开一条「便宜、短期保存」的数据通道，是这几年最实在的费用下降来源。',
        points: [
          'Dencun（2024-03）引入 EIP-4844「proto-danksharding」：新增携带 blob 的交易类型。blob 数据不进 EVM 执行环境、不能被合约直接读取，只在约 18 天后过期；L1 只承诺 blob 的 KZG commitment。Rollup 从昂贵的永久 calldata 改走 blob，主流 L2 费用因此大幅下降。',
          'KZG 承诺的价值：用很小的承诺与证明，就能验证「某个 blob 里某个点的数据」，这正是数据可用性采样（DAS）的基础。',
          'Fusaka（2025-12）以 PeerDAS（EIP-7594）为核心：验证者不必下载全部 blob，而是各自抽样一小部分并互相拼合，从而在节点带宽不暴涨的前提下提高 blob 吞吐；同时把默认 gas limit 提到 60M，并加入单交易 gas 上限等安全硬化。',
          '后续通过「Blob Parameter Only」小升级只调 target/max 参数（2025-12 与 2026-01 各一次），说明扩容进入「可微调旋钮」阶段，而不必每次都做硬分叉。',
          '理解要点：blob 便宜是因为「只承诺、不执行、会过期」；DA 的目标不是让所有人存下所有数据，而是让 anyone 能在需要时取回并验证，且节点不必变成数据中心机器。'
        ],
        refs: [
          { label: 'EIP-4844', url: 'https://eips.ethereum.org/EIPS/eip-4844' },
          { label: 'EIP-7594 PeerDAS', url: 'https://eips.ethereum.org/EIPS/eip-7594' }
        ]
      },
      {
        id: '4-4',
        title: '模块化区块链：执行 / 结算 / 共识 / DA 分层',
        level: '进阶',
        minutes: 13,
        summary: '把单体链拆成可替换的四层，团队可以按需求组合，代价是信任假设变多。',
        points: [
          '四层职责：执行（跑交易、算状态）、结算（验证证明、处理争议、托管桥）、共识（定序与最终性）、数据可用性（保证重建状态所需的数据拿得到）。单体链四层捆在一起，模块化则允许分别选供应商。',
          '组合示例：rollup 做执行 + 以太坊做结算/共识 + 专用 DA 层做数据；或者应用直接拥有自己的执行与排序（appchain / L3）。选择依据是安全预算、成本、主权与互操作需求。',
          '关键风险是「信任假设叠加」：用了外部 DA，就要评估它的采样与惩罚机制；用了外部 sequencer，就要评估停机与审查；用了第三方桥，就要评估验证方式。任何一层退化成「相信某公司不会作恶」，整体安全性就不再是 L1 级别。',
          'Sovereign rollup、based rollup（由 L1 提议者直接排序）等设计，都在重新分配这四层的控制权；based rollup 的价值是继承 L1 的活跃性与抗审查，代价是失去 sequencer 的快速软确认与 MEV 自主权。',
          '读白皮书的方法：先找「谁能在最坏情况下偷走资金 / 冻结资金」，再顺着这一条线看每一层的验证与退出机制，比看 TPS 数字有用得多。'
        ]
      },
      {
        id: '4-5',
        title: '跨链桥与消息传递的信任谱系',
        level: '进阶',
        minutes: 14,
        summary: '「跨链」没有魔法，本质是「在目标链上相信源链发生了某件事」，区别只在于谁来验证。',
        points: [
          '三种典型验证：① 外部验证者/多签（信任委员会）、② 轻客户端验证（在目标链验证源链共识或状态证明，信任假设最小但成本高）、③ 乐观验证（先接受，挑战期内存疑可举报）。还有基于哈希时间锁 / 原子交换的点对点方案。',
          '资产跨链的两种形态：lock-and-mint（源链锁、目标链铸造包装资产，桥被盗则包装资产脱锚）与 burn-and-mint / 原生发行（如官方跨链标准，减少包装层风险）。',
          '消息桥的难点是幂等与顺序：重复投递不能重复执行，跨链消息丢失要能重试，源链重组后目标链已执行的动作怎么办。工程上要有 nonce、重放保护、确认深度、失败回滚/补偿路径。',
          '桥是历史上损失最集中的地方，原因往往是：验证逻辑有缺陷、升级权限过大、签名密钥集中、对源链最终性判断错误、或者合约对「任意消息」开放了过高权限。',
          '设计建议：最小权限、可暂停、限额与速率限制、事件全量可索引、明确「最坏情况下损失上限」，并把第三方桥的信任假设写进产品披露。'
        ]
      },
      {
        id: '4-6',
        title: '链抽象、Intents 与 Solver',
        level: '进阶',
        minutes: 14,
        summary: '用户表达「我想要什么」，由求解器竞争决定「怎么跨几条链做到」。',
        points: [
          '痛点：用户要自己选链、备 gas、跨桥、切网络、多次授权。「链抽象」的目标是把这些实现细节藏起来，让用户看到统一余额与一次签名。',
          'Intent（意图）：用户签的不是具体交易，而是带约束的结果声明（例如「A 链上用不超过 X 的 USDC，换到 B 链上至少 Y 的资产，30 分钟内有效」）。Solver 竞争填充路径并承担执行风险，满足约束才拿到报酬。',
          '与命令式交易的区别：交易指定「怎么执行」，意图指定「结果必须满足什么」。好处是可组合、可跨链、可优化；代价是需要新的撮合/结算层、防止 solver 榨取（如滑点被吃掉）以及可验证的约束执行。',
          '支撑组件：智能账户（一次签名批量授权）、跨链消息与结算、统一余额与 gas 抽象（用任意代币付手续费）、以及可验证的填充合约。这也是第 5 阶段账户抽象与第 6 阶段机器支付能拼在一起的原因。',
          '风险提示：把复杂度藏到 UI 之下，也把信任假设藏了起来。任何「一键跨链」都要能回答：谁托管资金、失败怎么退、价格由谁决定、能不能审计路径。'
        ]
      }
    ]
  },

  {
    id: 's5',
    title: '第 5 阶段 · 账户抽象与新 UX',
    subtitle: '账户从「一把私钥」变成「一段可审计的策略代码」',
    sections: [
      {
        id: '5-1',
        title: 'ERC-4337：不改协议也能有智能账户',
        level: '进阶',
        minutes: 16,
        summary: '用一条平行的 UserOperation 流水线，把验证、打包、代付 gas 从协议层搬到应用层。',
        points: [
          '五个角色：Smart Account（账户合约，自定义 validateUserOp）、UserOperation（描述意图的伪交易对象）、Bundler（把多条 UserOp 打包成一笔普通交易）、EntryPoint（全局单例合约，统一校验与执行）、Paymaster（决定替谁代付 gas）。',
          '执行流程：用户签 UserOp → 发送到 bundler 的 mempool → bundler 打包调用 EntryPoint.handleOps → EntryPoint 对每个账户调 validateUserOp（验证签名/策略）→ 通过后执行 callData → 与 paymaster 结算 gas。',
          '带来的能力：gas 代付、一次签名批量调用（approve + swap 合并）、session key（限定时间/额度/合约的临时密钥）、社交恢复、passkey / WebAuthn 验证、按策略限制每日支出。',
          '约束与风险：验证阶段禁止读取可变外部状态（防止打包后失效），bundler 服务实际集中度较高，paymaster 需要防刷与资金监控，跨链地址一致性依赖 CREATE2 与相同 initcode。',
          '生态接口：ERC-7579 / ERC-6900 模块化账户、permissionless.js / ZeroDev / Alchemy Account Kit 等 SDK，把「选实现、选 bundler、选 paymaster」封装成几行配置。'
        ],
        refs: [{ label: 'ERC-4337 规范', url: 'https://eips.ethereum.org/EIPS/eip-4337' }],
        quiz: {
          q: 'ERC-4337 里 Paymaster 的作用是？',
          options: [
            '替用户保管私钥',
            '为符合条件的 UserOperation 代付 gas',
            '生成区块共识',
            '把合约代码升级到新版本'
          ],
          answer: 1,
          why: 'Paymaster 是一个合约，它在 validatePaymasterUserOp 里判断代付资格，并在执行后与 EntryPoint 结算 gas 费用。'
        }
      },
      {
        id: '5-2',
        title: '从 EIP-7702 到原生账户抽象',
        level: '进阶',
        minutes: 15,
        summary: 'Pectra 让普通 EOA 临时「借用」合约代码；再往前，协议层要直接把验证逻辑写进账户。',
        points: [
          'EIP-7702（Pectra，2025-05）：引入新的 set-code 交易类型，EOA 可以签署一次授权，把某个合约代码设为自己的临时执行逻辑。效果是现有地址不改、资金不迁移，就能获得批量调用、gas 代付、备用验证方式等能力。',
          '它和 ERC-4337 不是替代关系：4337 有成熟的 bundler/paymaster 生态与完整模块化账户，7702 提供更轻、更省 gas、无需额外内存池的路径。2026 年的常见做法是双模式——同一个地址既能发普通交易，也能走 UserOp。',
          'EIP-8141（原生账户抽象，正在讨论、被考虑纳入后续升级）：让账户自定义签名验证逻辑，用户可切换到抗量子签名而无需等一次全协议迁移。它把「账户是密钥对」这一假设从协议里彻底拿掉。',
          '迁移风险：7702 的 delegation 本质上让 EOA 运行第三方代码，恶意或存在漏洞的 delegate 合约会直接控制资产；签名授权必须校验 chainId、nonce、目标实现地址；钱包 UI 要把「你在授权什么」讲清楚。',
          '对 dApp 的影响：不要再假设 msg.sender 一定是 EOA、不要依赖 tx.origin、不要用「地址有没有代码」判断是否合约；前端要同时兼容普通交易与 UserOp 的回执语义。'
        ],
        refs: [
          { label: 'EIP-7702', url: 'https://eips.ethereum.org/EIPS/eip-7702' },
          { label: '以太坊路线图（官方）', url: 'https://ethereum.org/en/roadmap/' }
        ]
      },
      {
        id: '5-3',
        title: 'Passkey、Session Key 与恢复策略',
        level: '进阶',
        minutes: 12,
        summary: '把「用户体验」翻译成链上可执行的权限规则。',
        points: [
          'Passkey / WebAuthn：用设备安全芯片里的密钥对签名，用户按指纹即可，无需记助记词。链上验证需要支持 secp256r1（P-256）的预编译或合约验证器；Fusaka 也为移动设备常用曲线的签名验证改善了兼容性。',
          'Session Key：给某个临时密钥授予受限权限（只允许调用某合约的某方法、单笔/累计金额上限、有效期、可撤销）。适合游戏、订阅、高频交互，避免每次都弹钱包。',
          '社交恢复 / 守护人：指定若干守护地址或机构，达到阈值后可更换主密钥；要设计延迟期与可取消窗口，防止守护人合谋或设备同时被盗。',
          '策略代码化：把「谁能签、能签什么、最多损失多少、多久可撤销」写进账户的 validate 函数，而不是只在前端校验。前端校验永远可被绕过，链上校验才是边界。',
          '可用性权衡：恢复流程越宽松越容易被社工，越严格越容易把用户自己锁死。上线前用真实设备走一遍「换手机 / 丢设备 / 守护人失联」三条剧本。'
        ]
      },
      {
        id: '5-4',
        title: '智能账户的安全边界与选型',
        level: '进阶',
        minutes: 13,
        summary: '账户变成代码之后，钱包本身成了新的攻击面。',
        points: [
          '四类风险：账户实现/模块的合约漏洞、bundler 或 paymaster 的可用性与审查、跨链地址不一致导致资产发错、以及授权 UX 被钓鱼（用户看不懂自己签了什么）。',
          '选型清单：实现是否经过审计且被广泛部署、是否支持模块化标准（ERC-7579）、能否自建/切换 bundler、paymaster 有无防刷与额度、恢复与撤销是否可演练、失败时能否降级成普通 EOA 交易。',
          '与合规/业务的接口：企业场景常需要支出审批、角色分离、审计日志；这些正好可以用账户策略 + 事件日志实现，比链下审批表更可验证。',
          '测试建议：在 fork 上验证升级模块、session key 过期、限额触发、paymaster 余额耗尽、bundler 不可用时的降级路径。把「基础设施挂了」当成正常用例，而不是例外。',
          '一句话总结：账户抽象把「密钥管理问题」升级成「权限系统问题」——这正是后端工程师熟悉、也最容易低估的领域。'
        ]
      }
    ]
  }
);

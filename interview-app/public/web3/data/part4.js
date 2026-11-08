/* Web3 独立教程 · 内容数据 4/4：实战路线与附录 */
window.WEB3_PARTS = window.WEB3_PARTS || [];

window.WEB3_PARTS.push(
  {
    id: 's7',
    title: '第 7 阶段 · 实战与学习路线',
    subtitle: '三个可以在本地完成、能写进简历的作品',
    sections: [
      {
        id: '7-1',
        title: '项目 A：本地链上的代币 + 前端读写',
        level: '实战',
        minutes: 30,
        summary: '把第 2 阶段所有零件串成一条完整链路，全程零成本、可复现。',
        points: [
          '范围：Foundry 合约（继承 OpenZeppelin ERC-20）→ 单测 + fuzz + fork → Anvil 本地链部署 → 一个纯静态前端页面用 viem 连接本地 RPC 与浏览器钱包 → 显示余额、转账、订阅 Transfer 事件实时刷新。',
          '必须交付：部署脚本、ABI、合约地址、测试报告（含 coverage）、一份 README 写清「如何一条命令从零跑起来」。可复现性是这个项目真正的考点。',
          '进阶加分：加 permit（EIP-2612）签名授权、加 multicall 减少 RPC、用 simulateContract 提前展示 revert 原因、处理切链/拒绝签名/交易替换三种 UI 状态。',
          '验收自问：换一台机器、清空 node_modules 与本地链数据，README 能否让另一个人在 10 分钟内跑起来？如果不能，说明工程化还差一步。',
          '边界提醒：只用 Anvil 公开测试私钥与本地链，不连真实网络、不使用真实资产。'
        ],
        code: {
          lang: 'bash',
          label: '一条命令级别的项目骨架',
          body: `mkdir study-token && cd study-token
forge init --no-git .
forge install OpenZeppelin/openzeppelin-contracts
# 写 src/StudyToken.sol、test/StudyToken.t.sol、script/Deploy.s.sol
forge test -vvv && forge coverage
anvil &                                     # 本地链，端口 8545
forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 \\
  --private-key <ANVIL_PUBLIC_TEST_KEY> --broadcast
cast call <ADDR> "totalSupply()(uint256)" --rpc-url http://127.0.0.1:8545

# 前端（可用 CDN 引入 viem，或直接 npm + vite）
npm create vite@latest web -- --template vanilla-ts
npm i viem`
        }
      },
      {
        id: '7-2',
        title: '项目 B：事件索引器 + 数据看板',
        level: '实战',
        minutes: 28,
        summary: '亲手踩一遍重组、幂等、游标与 RPC 限流，才算真懂「链只是真相、索引是缓存」。',
        points: [
          '范围：用 viem 的 getLogs 从部署区块扫到最新 → 解码 Transfer 事件 → 写入 SQLite → 暴露一个简单 API → 前端展示持有人排行、转账时间序列、最近 20 笔。',
          '必须处理的四件事：① 按 confirmations 延迟入库，遇到重组回滚已写入记录；② 以 (blockNumber, logIndex) 做唯一键保证重放幂等；③ 存 raw log 原始表，派生表可随时重建；④ RPC 限流退避与断点续扫（记录 lastBlock）。',
          '验证方式：在 Anvil 上用 anvil_revert / 手动制造重组，检查看板数据能否自洽恢复；然后连续发 500 笔转账，检查游标不丢、不重。',
          '进阶加分：换成 Ponder / The Graph 的 schema 实现一版，对比「自建」与「框架」在开发体验、重建速度、可维护性上的差别，写进博客。',
          '这个项目能顺带把 2-8、4-1 的抽象概念全部变成可观察的数据，是面试里最有话可讲的一段经历。'
        ],
        code: {
          lang: 'js',
          label: '索引器主循环的骨架（伪代码）',
          body: `const SAFE = 6                       // 只处理落后最新区块 6 个的日志
let cursor = await db.getCursor()    // 断点续扫
while (true) {
  const head = await client.getBlockNumber()
  const to = head - BigInt(SAFE)
  if (to <= cursor) { await sleep(2000); continue }

  const logs = await client.getLogs({
    address: TOKEN, event: transferEvent,
    fromBlock: cursor + 1n, toBlock: to,
  })
  await db.transaction(async (tx) => {
    for (const log of logs) {
      const key = log.blockNumber + ':' + log.logIndex
      await tx.insertRawOrIgnore(key, log)       // 幂等
      await tx.applyTransfer(log.args)           // 更新派生表
    }
    await tx.setCursor(to)
  })
  // 检测到 chain reorg（父哈希变化）时，回滚 cursor 之后的派生表并重扫
}`
        }
      },
      {
        id: '7-3',
        title: '项目 C：x402 风格按次付费 API（纯本地模拟）',
        level: '实战',
        minutes: 30,
        summary: '不接触任何真实资产，用一个本地 HTTP 服务把 402 流程、签名校验与幂等完整跑通。',
        points: [
          '范围：Node 原生 http 服务暴露 /quote 端点；第一次请求返回 402 + 支付要求；客户端用本地生成的密钥对「金额 + 收款方 + nonce + 资源路径 + 过期时间」签名，放进 X-PAYMENT 重发；服务端校验签名、检查 nonce 未使用、返回数据与收据。',
          '教学重点：把「签名授权 → 服务端验证 → 幂等结算 → 交付资源」这条链走通，而不是接真实稳定币。可以用内存 Set 模拟已结算的 nonce，用一条 JSON 文件模拟账本。',
          '必须实现的防御：nonce 重放拒绝、过期时间校验、支付凭证与请求路径绑定（防止凭证挪用到别的接口）、金额下限与速率限制、结算失败时的明确错误码与可重试语义。',
          '进阶加分：加一个「Agent 客户端」——它先查询本地的 ERC-8004 风格身份/声誉注册表，再决定是否付费；再加策略模块限制每日累计支出，超额必须人工确认。这就把第 6 阶段的四个热点拼成了一个系统。',
          '交付：一份时序图、一份威胁模型（列出至少 5 种攻击与对应防御）、以及能一键运行的两个进程（server + client）。'
        ],
        code: {
          lang: 'js',
          label: '服务端 402 响应与校验（教学伪代码）',
          body: `// 第一次请求：不给数据，只给「怎么付」
res.writeHead(402, { 'Content-Type': 'application/json' })
res.end(JSON.stringify({
  x402Version: 1,
  accepts: [{
    scheme: 'exact', network: 'local-sim',
    maxAmountRequired: '1000',      // 最小单位整数
    resource: req.url, payTo: SERVER_ADDR,
    nonce: crypto.randomUUID(), expiresAt: Date.now() + 60_000,
  }]
}))

// 第二次请求：校验凭证后才交付
const payment = JSON.parse(req.headers['x-payment'])
assert(payment.resource === req.url)                 // 绑定资源
assert(payment.expiresAt > Date.now())              // 未过期
assert(!usedNonces.has(payment.nonce))              // 幂等：防重放
assert(verifySignature(payment, CLIENT_PUBKEY))     // 签名有效
usedNonces.add(payment.nonce)                       // 先记账再交付
res.writeHead(200, { 'X-PAYMENT-RESPONSE': receipt })
res.end(JSON.stringify({ data: '...' }))`
        },
        tip: '这段代码刻意不接链：教学目标是协议时序与防御，而不是转账实现。'
      },
      {
        id: '7-4',
        title: '8 周学习路线与里程碑',
        level: '实战',
        minutes: 10,
        summary: '每周一个可验证的产出，避免「看了很多、什么都没做出来」。',
        points: [
          '第 1 周：0-1 ~ 1-7。产出：能逐字段讲解一笔交易（含 logs、status、gasUsed），并画出从签名到确认的时序图。',
          '第 2 周：2-1 ~ 2-4。产出：手写一个最小 ERC-20（仅本地编译），写清楚 ABI 编码与 storage 布局。',
          '第 3 周：2-5 ~ 2-6 + 项目 A 前半。产出：Foundry 工程、4 条以上单测、1 条 fuzz、coverage 报告。',
          '第 4 周：2-7 ~ 2-8 + 项目 A 后半。产出：可运行前端 + 事件订阅，README 一键复现。',
          '第 5 周：3-1 ~ 3-4。产出：故意写一份含重入漏洞的合约，再用测试把它攻破并修复，提交两份 diff。',
          '第 6 周：3-5 ~ 5-4 + 项目 B。产出：索引器 + 一页「常见攻击与缓解」笔记；能口头讲清 Optimistic 与 ZK 的取舍。',
          '第 7 周：6-1 ~ 6-12。产出：挑一个热点（建议 x402 + Agent 权限），写一页架构评审，明确信任假设与失败路径。',
          '第 8 周：项目 C + 附录自检。产出：本地 402 服务、威胁模型、以及一份「我还能补什么」的清单。',
          '判断是否学到位：能独立读完一份 EIP、能指出一个新协议新增了哪些信任假设、能为一个设计写出至少 5 条不变量。做到这三点，后续新热点你自己就能拆。'
        ]
      }
    ]
  },

  {
    id: 'sa',
    title: '附录 · 速查',
    subtitle: '忘了就回来翻',
    sections: [
      {
        id: 'A-1',
        title: '术语表',
        level: '速查',
        minutes: 8,
        summary: '73 个高频术语，按字母顺序排列，可用上方输入框直接过滤。',
        points: ['点击目录可随时回来；搜索框也能直接搜术语。'],
        glossary: [
          ['Address', '由公钥哈希取末 20 字节得到的账户标识，链上状态以地址为键。'],
          ['ABI', '合约接口的二进制编解码规范；函数选择器是签名 Keccak 的前 4 字节。'],
          ['AMM / 恒定乘积', '自动做市商以 x·y=k 约束储备；输出由公式反解，价格冲击来自公式本身。'],
          ['AVS', '主动验证服务：DA 层、桥、预言机等复用一批可罚没抵押来约束验证者的服务。'],
          ['Babylon / EOTS', 'BTC 留在 L1 时间锁里提供可罚没质押；可提取一次性签名让双签暴露私钥。'],
          ['BitVM2', '用预签交易树 + 欺诈证明在比特币上裁决争议，假设至少一个诚实挑战者在线。'],
          ['Blob', 'EIP-4844 引入的临时数据块，供 rollup 发布数据，不进 EVM、约 18 天过期。'],
          ['Bootstrapping', '同态刷新密文以降低噪声，代价高；据此决定电路要不要控制乘法深度。'],
          ['BTCFi', '围绕比特币资产构建的质押、二层与桥接体系；核心约束是 UTXO 与脚本能力。'],
          ['Bundler', 'ERC-4337 中把多条 UserOperation 打包成一笔链上交易的角色。'],
          ['Calldata', '只读的交易输入区，external 函数参数直接从此读取最省 gas。'],
          ['Correlated Slashing', '多个服务共用同一 operator 或同一份抵押时，一次故障触发多组罚没的相关性风险。'],
          ['CEI', 'Checks-Effects-Interactions，防重入的调用顺序范式。'],
          ['Chain ID', 'EIP-155 引入的网络标识，防止交易跨链重放。'],
          ['Commitment', '对数据的短密码学承诺（如 KZG），可配合证明验证局部内容。'],
          ['Confidential Token', '余额与转账额加密的代币标准；比较类运算常配合输入合法性证明。'],
          ['Consensus', '让分布式节点就同一份历史达成一致的机制。'],
          ['CREATE2', '按工厂地址 + salt + initcode 确定性推导合约地址，用于跨链同址。'],
          ['DA / Data Availability', '数据可用性：保证重建状态所需数据能被取回与验证。'],
          ['DApp', '前端 + 合约 + 索引/ RPC 组成的去中心化应用。'],
          ['DELEGATECALL', '借用外部代码但在本合约存储与上下文执行，是代理模式的基石。'],
          ['DePIN', '去中心化物理基础设施网络，核心是链下服务的可验证计量。'],
          ['DID / VC', '去中心化标识与可验证凭证；链上只放标识、公钥与撤销信息。'],
          ['EntryPoint', 'ERC-4337 的全局单例合约，统一校验并执行 UserOperation。'],
          ['EIP / ERC', '以太坊改进提案 / 应用级标准（代币、接口等约定）。'],
          ['EOA', '外部拥有账户，由一把私钥控制，无合约代码。'],
          ['EVM', '以太坊虚拟机，256 位栈式、确定性执行环境。'],
          ['Finality', '最终性：状态回滚在经济上不可行，区别于「已被打包」。'],
          ['FHE', '全同态加密：第三方可在密文上计算；只买机密性，不自动保证结果正确。'],
          ['Flash Loan', '同一交易内借出并归还的原子借贷，常放大价格操纵类攻击。'],
          ['Gas', '计算与存储资源的计量单位；费用 = 用量 × 有效单价。'],
          ['Health Factor', '抵押价值 × 清算阈值 / 债务；小于 1 时账户可被清算，但不会自动执行。'],
          ['Invariant', '无论调用序列如何都必须成立的系统级性质，fuzz 测试的断言目标。'],
          ['Intent', '用户声明「想要的结果与约束」，由 solver 竞争决定执行路径。'],
          ['KZG Commitment', '多项式承诺，用于 blob 数据的紧凑验证与数据可用性采样。'],
          ['L2 / Rollup', '在链下批量执行、把数据与结果承诺到 L1 的扩容方案。'],
          ['Liquidation', '清算人代还债务并按折扣取走抵押的外部动作；需单独考虑激励与 gas。'],
          ['LRT / LST', '流动再质押凭证 / 流动性质押凭证；每多包一层就多一层合约与赎回队列。'],
          ['MEV', '通过插入/删除/重排交易可提取的价值，含套利、清算与抢跑。'],
          ['Mempool', '未被打包的待处理交易池，公开可见性带来抢跑问题。'],
          ['Merkle Root', '把一组交易压缩成一个摘要，支持 O(log n) 的包含性证明。'],
          ['MPC / 阈值签名', '把签名能力拆分到多方，链上仍表现为一次普通签名。'],
          ['Nonce', '发送方的递增序号，用于防重放与确定交易顺序。'],
          ['Noise Budget', 'FHE 密文可承受的噪声上限；加法缓增、乘法骤增，超出即解密失败。'],
          ['Ordinals', '把数据写入 taproot witness 并按 sat 编号；集合语义由链下索引器解释。'],
          ['Optimistic Rollup', '先接受状态根，挑战期内允许用欺诈证明推翻。'],
          ['Oracle', '把链外数据写入链上的机制；信任假设的核心来源。'],
          ['Passkey / WebAuthn', '设备安全芯片里的密钥对签名，替代助记词的登录方式。'],
          ['Paymaster', 'ERC-4337 中按策略替用户代付 gas 的合约。'],
          ['PBS / ePBS', '提议者-构建者分离；ePBS 指把它写进协议（EIP-7732）。'],
          ['PeerDAS', 'EIP-7594，验证者抽样验证 blob 数据以提升 DA 吞吐（Fusaka）。'],
          ['Permit / EIP-2612', '用签名代替一笔 approve 交易，减少交互次数。'],
          ['Reentrancy', '外部调用回调原函数导致状态被重复利用的漏洞。'],
          ['Restaking', '把已质押的 ETH 复用给额外服务；本金不变，但新增多组可被罚没的条件。'],
          ['RPC / JSON-RPC', '应用与节点通信的接口：eth_call、eth_getLogs、eth_sendRawTransaction 等。'],
          ['RWA', '现实世界资产代币化；难点在确权、托管、合规与数据可验证。'],
          ['Selector', '函数签名的 Keccak 前 4 字节，决定调用哪个函数。'],
          ['Sequencer', 'L2 上负责排序并给出软确认的角色，多数目前仍较中心化。'],
          ['Session Key', '带时限、额度与合约白名单的临时签名密钥。'],
          ['SSTORE', '写入合约存储的操作码，通常是 gas 开销的大头。'],
          ['State Root', '对世界状态的密码学承诺，写进区块头。'],
          ['Storage Slot', '合约存储中 32 字节为一槽，布局顺序在升级时不可打乱。'],
          ['TWAP', '时间加权平均价格，缓解单点瞬时价格操纵。'],
          ['Taproot', 'BIP-340/341：Schnorr 聚合 + MAST，把多分支解锁条件压成一个 root。'],
          ['TEE', '可信执行环境：靠硬件飞地隔离，信任芯片厂商、固件与抗侧信道能力。'],
          ['UserOperation', 'ERC-4337 的伪交易对象，描述账户要执行的动作。'],
          ['UTXO', '未花费交易输出；交易整体消耗旧输出并生成新输出，链上没有余额变量。'],
          ['UUPS / 透明代理', '两种主流可升级代理模式，均基于 DELEGATECALL。'],
          ['Viewing Key', '供审计方读取密文状态的查看密钥，与解密、花费权限分离。'],
          ['Validator / Slashing', 'PoS 验证者及其作恶时的罚没机制。'],
          ['x402', '用 HTTP 402 响应 + 稳定币授权实现按次付费的开放协议。'],
          ['ZK / zkEVM', '零知识证明 / 用有效性证明验证 EVM 执行的系统。'],
          ['zkVM', '通用计算的零知识虚拟机，可证明任意程序执行正确。']
        ]
      },
      {
        id: 'A-2',
        title: '最容易踩的坑（上线前逐条勾）',
        level: '速查',
        minutes: 6,
        summary: '这些不是理论，几乎每一条都对应过真实事故。',
        points: [],
        checklist: [
          '外部函数逐个回答「谁可以调、凭什么」，检查 initialize 是否有保护',
          '先改状态再外部调用；跨函数、跨合约的只读重入也评估过',
          '价格来源不是单一 AMM 瞬时值，检查过陈旧数据与偏离阈值',
          '所有金额用整数最小单位，明确 decimals、精度与舍入方向',
          '不假设所有 ERC-20 都返回 bool、都无手续费、都不会 rebase',
          '代理合约的存储布局跑过 diff，升级在 fork 上演练过并可回滚',
          '升级权限是多签 + 时间锁，且有可观察的提案期',
          '不依赖 tx.origin 鉴权，不假设 msg.sender 一定是 EOA',
          'fuzz / invariant 测试定义了真实不变量，handler 不会全靠 revert 蒙混',
          '有暂停开关、限额、监控告警与书面的应急预案',
          '跨链消息有 nonce 与重放保护，源链最终性判断写清楚',
          '前端处理了拒绝签名、切链、交易替换与链重组',
          '私钥/助记词/RPC key 没有进过 git、日志或前端代码',
          '索引器有确认深度、幂等键与游标，重组能回滚重扫',
          'Agent 类系统的权限由确定性策略引擎批准，而不是由提示词批准',
          '所有教学代码只在本地链跑过，没有用真实资产做实验'
        ]
      },
      {
        id: 'A-3',
        title: '官方资源清单',
        level: '速查',
        minutes: 5,
        summary: '优先读一手资料；二手文章只用来建立直觉。',
        points: [
          '协议与标准：EIPS 官网可按编号查 ERC/EIP 原文；以太坊官网 roadmap 页会随研究进展更新，尤其注意页面上的「可能变动」说明。',
          '开发文档：Solidity 文档（语言语义与 0.8 变更）、Foundry Book（测试与作弊码）、viem / wagmi 文档（前端类型化调用）、OpenZeppelin Contracts（生产级实现与升级插件）。',
          '安全：历史事故复盘、审计报告的「范围与假设」章节、Slither 静态分析文档、以及各协议的安全页。读漏洞复现比读概念更有效。',
          '前沿：协议规范仓库与官方博客（x402、ERC-8004、各 L2 文档）、以太坊研究论坛与路线图页面、以及 PQ 抗量子进展的公开跟踪页。',
          '阅读顺序建议：先看规范解决什么问题 → 再看接口/数据结构 → 最后看实现细节。遇到数字型宣传（TPS、规模），先找它的测量条件。'
        ],
        refs: [
          { label: 'EIP / ERC 规范总览', url: 'https://eips.ethereum.org/' },
          { label: '以太坊开发者文档', url: 'https://ethereum.org/en/developers/docs/' },
          { label: '以太坊官方路线图', url: 'https://ethereum.org/en/roadmap/' },
          { label: 'Solidity 文档', url: 'https://docs.soliditylang.org/' },
          { label: 'Foundry Book', url: 'https://book.getfoundry.sh/' },
          { label: 'OpenZeppelin Contracts', url: 'https://docs.openzeppelin.com/contracts/' },
          { label: 'viem 文档', url: 'https://viem.sh/' },
          { label: 'wagmi 文档', url: 'https://wagmi.sh/' },
          { label: 'EIP-4337 账户抽象', url: 'https://eips.ethereum.org/EIPS/eip-4337' },
          { label: 'EIP-4844 Blob 交易', url: 'https://eips.ethereum.org/EIPS/eip-4844' },
          { label: 'EIP-7594 PeerDAS', url: 'https://eips.ethereum.org/EIPS/eip-7594' },
          { label: 'ERC-8004 Trustless Agents', url: 'https://eips.ethereum.org/EIPS/eip-8004' }
        ]
      },
      {
        id: 'A-4',
        title: '结课自检：你能做到这些吗',
        level: '速查',
        minutes: 8,
        summary: '能独立做到下面大部分条目，就从「听说过」进入「能上手」了。',
        points: [],
        checklist: [
          '给你一个 tx hash，能说出调用了哪个函数、改了哪些状态、为什么失败',
          '能解释 Merkle 证明如何让轻节点不下载全量数据也能验证',
          '能说清 EVM 的 stack / memory / storage / calldata 差别与成本量级',
          '能独立写出并测试一个 ERC-20，包含权限、事件与边界用例',
          '能读懂 ABI 编码结果，知道 selector 是怎么来的',
          '能搭一个索引器并处理重组、幂等与断点续扫',
          '能列出至少 5 类合约漏洞，并写出对应的不变量测试',
          '能讲清 Optimistic 与 ZK Rollup 的证明机制差异与提现延迟来源',
          '能解释 blob / PeerDAS 为什么能让 L2 数据变便宜',
          '能画出 ERC-4337 的 UserOperation 全流程，并说明 EIP-7702 补了什么',
          '能描述 x402 的 402 时序，并指出至少 3 个服务端必须防的问题',
          '能为一个 AI Agent 钱包写出「谁能签 / 能签什么 / 最多损失多少 / 多久可撤销」',
          '能独立读完一份 EIP，并指出一个新设计新增了哪些信任假设',
          '看到任何「一键跨链 / 自动理财」方案，第一反应是找托管方与失败补偿路径'
        ],
        tip: '学完不必记住所有名词。真正留下来的是三个习惯：追问信任假设、追问失败路径、用测试把断言写下来。'
      }
    ]
  }
);

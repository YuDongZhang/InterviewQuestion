/* Web3 独立教程 · 内容数据 1/4
 * 普通 script 加载（非 ES module），因此 file:// 双击 index.html 也能读。
 * 数据结构约定见 app.js 顶部注释。
 */
window.WEB3_PARTS = window.WEB3_PARTS || [];

window.WEB3_PARTS.push(
  {
    id: 's0',
    title: '第 0 阶段 · 开始之前',
    subtitle: '先搞清楚这门课怎么学、边界在哪里',
    sections: [
      {
        id: '0-1',
        title: '这门课怎么学：七阶段路线图',
        level: '导览',
        minutes: 6,
        summary: '把 Web3 当成「分布式系统 + 密码学 + 金融工程 + 前端」的交叉学科，而不是一堆名词。',
        points: [
          '路线：导览 → 入门心智模型 → 合约开发 → 安全工程 → 扩容与跨链 → 账户抽象 → 2026 前沿 → 实战与自检。前四阶段是地基，后四阶段决定你能不能读懂当下的技术讨论。',
          '每个阶段都按「概念 → 机制 → 代码 → 失效模式」四层推进：只知道定义不算会，能说清楚一个设计在什么条件下会坏，才算真懂。',
          '建议节奏：8 周，每周 4–7 个小节 + 1 个动手实验（完整排期见 7-4）。所有实验都可以在本地链（Anvil / Hardhat Network）完成，不需要真实资产、不需要连主网。',
          '本教程是纯静态页面，左侧目录可任意跳转，顶部搜索可全文检索要点；读过的章节会记在本机浏览器里，刷新不丢。带自测题的章节建议先自己答一遍再看解析。',
          '配套能力：能读英文技术文档、会写一点 JavaScript/TypeScript、了解 HTTP 与数据库基础即可。Solidity 从零教，不需要提前会。'
        ],
        table: {
          head: ['阶段', '你会得到什么', '建议投入'],
          rows: [
            ['0–1 导览与心智模型', '能独立读懂一笔链上交易', '第 1–2 周'],
            ['2 合约开发', '能写、测、部署一个 ERC-20 并做前端', '第 3–4 周'],
            ['3–5 安全 / 扩容 / AA', '能评审常见设计取舍与风险', '第 5–6 周'],
            ['6 前沿', '能看懂 2026 年的协议与论文在解决什么', '第 7 周'],
            ['7 实战与自检', '一个可展示的作品 + 能力清单', '第 8 周']
          ]
        },
        tip: '如果你想先有个整体印象，直接跳到 6-1「2026 全景」看一遍，再回来从第 1 阶段顺读，效率会更高。'
      },
      {
        id: '0-2',
        title: '定位与边界：这是技术课，不是投资课',
        level: '导览',
        minutes: 5,
        summary: '只讲可验证的技术原理与工程实践，不涉及价格、收益、发行与交易引导。',
        points: [
          '本课程内容限定在：分布式账本的数据结构、密码学原语、共识机制、智能合约与 EVM、协议标准（ERC / EIP）、安全审计方法、扩容与互操作架构、以及 2026 年公开技术路线图中的新方向。',
          '不涉及也不提供：任何资产买卖建议、收益预期、发币与募资操作、规避监管的方法、对具体项目或代币的评价。看到「某协议处理了多少资金」这类数据，只当作工程规模的旁证，不当作推荐。',
          '在中国境内，虚拟货币相关业务活动属于被严格监管的范畴；本教程仅用于理解公开技术原理与软件工程方法，全部实验在本地沙箱完成。请把学习成果用在合规的技术工作上（联盟链、可验证计算、密码学工程、后端与前端能力）。',
          '关于时效性：协议升级、标准编号、路线图时间点会变。文中标注「截至 2026 年」的内容请以官方来源（ethereum.org、eips.ethereum.org、各协议规范仓库）为准；机制层面的原理通常更稳定。',
          '关于技术栈边界：本课程以以太坊 / EVM 为主线（Solidity、ERC/EIP、L2、账户抽象），因为它的标准文档最完整、本地可复现性最好。Solana、Move 系、Cosmos 与比特币 L2 等非 EVM 体系只在本教程明确对照的地方出现，不作为主线展开；但「信任假设、可验证性、失败补偿、权限边界」这四问在任何链上都通用，学完应能自行迁移。',
          '安全习惯从第一天就要建立：助记词与私钥只在本地测试环境生成；任何要求你粘贴私钥、签名不明消息的页面都视为攻击；本地测试私钥与真实资产严格隔离。'
        ],
        tip: '教程里的所有合约代码都是教学示例，未经审计，不要部署到任何真实网络。'
      }
    ]
  },

  {
    id: 's1',
    title: '第 1 阶段 · 入门心智模型',
    subtitle: '从「一台谁都能验证的计算机」开始',
    sections: [
      {
        id: '1-1',
        title: 'Web1 / Web2 / Web3：变了什么',
        level: '入门',
        minutes: 10,
        summary: 'Web3 的核心不是「上链」，而是把所有权与状态转移规则从平台手里搬到公开可验证的代码里。',
        points: [
          'Web1 是只读的静态网页，Web2 是平台提供账号与数据库的读写网络；两者共同点是：状态由服务器维护，用户只能信任运营方。Web3 增加的是「用户可独立验证的所有权与状态」。',
          '三个关键性质：可验证（任何人可重放计算并检查状态）、无需许可（不需要向平台申请账号即可调用）、可组合（一个合约的输出可以直接成为另一个合约的输入，无需签商务协议）。',
          '代价同样明确：状态全局复制导致吞吐低、写入昂贵；公开可验证与隐私天然冲突；不可篡改意味着 bug 也很难修复。后面所有扩容、ZK、代理升级的章节，本质都在处理这三个代价。',
          '一个好用的判断法：如果去掉区块链，用一台中心服务器 + 公开 API + 可审计日志就能达到同样效果，那大概率不需要链。链的价值出现在「互不信任的多方需要共享同一份状态」时。',
          '常见误解纠正：Web3 不等于去中心化一切（前端、RPC、索引层往往仍是中心化的）；也不等于「数据全上链」（昂贵且泄露隐私，链上通常只放承诺与最小状态）。'
        ],
        quiz: {
          q: '下面哪种场景最能体现区块链的不可替代价值？',
          options: [
            '公司内部员工考勤系统，只有 HR 能写',
            '个人博客，需要更快的全球 CDN 加速',
            '多个互不信任的机构共同维护同一份结算状态，且都要能独立验算',
            '一个需要高频写入的实时聊天室'
          ],
          answer: 2,
          why: '价值来自「互不信任的多方共享可验证状态」。前两个用中心化方案更简单，最后一个会被吞吐与成本卡住。'
        }
      },
      {
        id: '1-2',
        title: '区块链的数据结构：哈希、链、Merkle 树',
        level: '入门',
        minutes: 14,
        summary: '用「哈希指针」把区块串起来，用 Merkle 树把大量交易压缩成一个可证明的摘要。',
        points: [
          '密码学哈希（如 Keccak-256、SHA-256）把任意长度输入映射为定长摘要，具备抗碰撞、不可逆、雪崩效应。改一个比特，摘要完全不同——这是「篡改可检测」的基础。',
          '每个区块头包含父区块哈希，形成哈希指针链。要改第 N 块的历史，必须重算 N 之后所有块并让全网接受更长的链，这就是「越久越难改」的直觉来源。',
          'Merkle 树：把交易哈希两两配对再哈希，最终得到一个 Merkle Root 写进区块头。验证某笔交易是否存在只需 O(log n) 个兄弟哈希，轻节点因此不必下载全部交易。',
          '以太坊更进一步使用 Merkle Patricia Trie（MPT）来承诺世界状态、交易列表与收据，区块头里有 stateRoot / transactionsRoot / receiptsRoot 三个根。状态根让「某个账户此刻余额是多少」也能被简洁证明。',
          '工程含义：所谓「轻客户端」「状态证明」「跨链桥的证明验证」，都是围绕「如何用很小的证明让对方相信某个根下包含某条数据」展开的。'
        ],
        code: {
          lang: 'text',
          label: 'Merkle 证明的直觉（4 笔交易）',
          body: `        root = H(H12 + H34)
         /                \\
    H12 = H(h1+h2)     H34 = H(h3+h4)
     /      \\           /      \\
   h1       h2        h3       h4
  tx1      tx2       tx3      tx4

要证明 tx3 在 root 里，只需给出：h4、H12、tx3
验证者自算 h3=H(tx3) → H34=H(h3+h4) → root'=H(H12+H34)
root' == 区块头里的 root ⇒ 证明成立（无需下载 tx1/tx2/tx4）`
        },
        quiz: {
          q: 'Merkle Root 存在区块头里，主要解决了什么问题？',
          options: ['让交易加密不可读', '让轻节点用很小的证明验证某笔交易被包含', '提高区块的出块速度', '替代共识机制'],
          answer: 1,
          why: 'Merkle 证明把「包含性验证」的成本从下载全量数据降到对数级，是轻客户端与跨链证明的基础。'
        }
      },
      {
        id: '1-3',
        title: '密钥、签名、地址与助记词',
        level: '入门',
        minutes: 13,
        summary: '链上没有「账号密码」，只有「私钥签名 + 公钥可验证」；地址是公钥哈希的短形式。',
        points: [
          '非对称加密：私钥随机生成（以太坊常用 secp256k1 椭圆曲线），公钥由私钥推导，地址由公钥取 Keccak-256 后取末 20 字节得到。推导单向，地址无法反推私钥。',
          '签名 = 对「交易哈希」用私钥做 ECDSA 签名；节点用签名恢复出公钥并比对发送方地址，无需在网络上传输私钥。签名还绑定了 nonce、链 ID（EIP-155），因此不能跨链重放。',
          '助记词（BIP-39）是私钥种子的可读备份，配合 BIP-32 / BIP-44 派生路径可以从一组词生成海量地址：m/44\'/60\'/0\'/0/0 是以太坊常见路径。丢词 = 丢资产，泄露词 = 资产被搬空。',
          '「钱包」并不存储币，它存的是密钥 + 构造交易的工具。链上状态是「地址 → 余额/nonce/代码」的映射，钱包只是你的签名器。',
          '安全底线：私钥永不进前端日志、永不进 git、永不粘贴到网页；测试用 Anvil / Hardhat 公开的测试私钥只能用于本地链；生产环境考虑硬件钱包、多签或 MPC。'
        ],
        code: {
          lang: 'js',
          label: '用 viem 从私钥推导地址（概念演示，勿用真实密钥）',
          body: `import { privateKeyToAccount } from 'viem/accounts'

// 本地演示用密钥；真实密钥必须来自硬件/安全存储，绝不硬编码
const account = privateKeyToAccount('0x' + '11'.repeat(32))
console.log(account.address)          // 0x... 20 字节地址

const signature = await account.signMessage({ message: 'hello web3' })
// 节点侧可用 recoverMessageAddress 恢复签名者地址，全程不暴露私钥`
        },
        tip: '「签名一条消息」和「授权一份无限额度」是两回事。钱包弹窗里看到 setApprovalForAll / approve(uint256 max) 要格外警惕。'
      },
      {
        id: '1-4',
        title: '一笔交易的完整生命周期',
        level: '入门',
        minutes: 15,
        summary: '从签名到最终确认：nonce、gas、mempool、执行、收据、确认数。',
        points: [
          '交易字段（以太坊）：chainId、nonce、to、value、data（调用的 ABI 编码）、gasLimit、maxFeePerGas / maxPriorityFeePerGas（EIP-1559）、签名 v/r/s。nonce 是同一发送方的严格递增序号，用来防重放、定顺序。',
          'Gas 是计算量的计量单位：总费用 = 实际消耗 gas × 有效 gas 价格。EIP-1559 把价格拆成随拥堵调整的 baseFee（被销毁）与给打包者的 priorityFee（小费）；gasLimit 是上限，用不完退还，用尽则回滚但费用照付。',
          '流程：钱包构造并签名 → 通过 RPC（eth_sendRawTransaction）广播 → 节点校验后进 mempool 扩散 → 区块构建者按费排序打包 → EVM 逐条执行并更新世界状态 → 生成收据（状态、日志、gasUsed）→ 后续区块不断加深对它的确认。',
          '回滚语义：执行中任何 revert 会撤销本次调用产生的全部状态变更，但已消耗的 gas 不退。因此「先检查再转账」「把失败路径写清楚」是合约设计的基本功。',
          '最终性（finality）不等于「被打包」：PoS 以太坊需经过 epoch 检查点才达到经济最终性；不同链的重组窗口不同，交易所/桥的确认数就是据此设定的。'
        ],
        table: {
          head: ['字段', '作用', '填错的后果'],
          rows: [
            ['nonce', '顺序 + 防重放', '重复会替换/被丢弃，跳号会一直卡住'],
            ['gasLimit', '本次计算上限', '太低 → out of gas 回滚；过高不额外收费'],
            ['maxFeePerGas', '愿付的价格上限', '低于 baseFee → 长时间不被打包'],
            ['data', '调用哪个函数、传什么参数', '编码错 → 调用 fallback 或直接 revert'],
            ['chainId', '绑定具体网络', '缺失可能被引诱在别的链上重放']
          ]
        },
        refs: [{ label: 'EIP-1559 原始规范', url: 'https://eips.ethereum.org/EIPS/eip-1559' }]
      },
      {
        id: '1-5',
        title: '共识：PoW、PoS、分叉与最终性',
        level: '入门',
        minutes: 14,
        summary: '共识解决的不是「算得快」，而是「在有人作弊、网络延迟的条件下，大家如何认同一份历史」。',
        points: [
          '拜占庭容错问题：节点可能宕机、撒谎、被收买。共识协议要在一定的恶意比例下仍保证安全性（不确认冲突历史）与活性（持续出块）。',
          'PoW：用算力竞赛决定记账权，篡改历史需要重做累计工作量，安全性以能源消耗与硬件成本为锚。优点是简单、无需身份准入；缺点是能耗与确认慢。',
          'PoS：验证者质押资产获得出块/投票权，作恶会被罚没（slashing）。以太坊 2022 年 The Merge 完成切换，能耗下降约 99.95%；后续 Shapella（2023）开放提款。',
          '分叉（fork）是常态：网络延迟会短暂产生竞争分支，协议用「最长链 / 最重链 + 分叉选择规则」收敛。最终性指「回滚在经济上不可行」，PoS 通过检查点与 2/3 投票实现，与「概率性确认」不同。',
          '工程含义：不要把「看到交易出现在浏览器」当成不可撤销；涉及跨链、大额结算的流程必须等待目标链声明的最终性，并明确重组时的补偿路径。'
        ],
        quiz: {
          q: '关于「最终性」，下列说法正确的是？',
          options: [
            '交易被打包进区块就等于最终确认',
            '确认数越多，交易的执行结果可能不同',
            '最终性指回滚在经济上不可行，通常由检查点与投票保证',
            'PoW 与 PoS 的最终性模型完全相同'
          ],
          answer: 2,
          why: '打包只是「被包含」，重组仍可能推翻；PoS 的检查点最终性与 PoW 的概率性确认是两种不同的安全模型。'
        }
      },
      {
        id: '1-6',
        title: '节点、RPC 与区块浏览器：第一次动手',
        level: '入门',
        minutes: 12,
        summary: '你不需要自己跑全节点，但必须知道浏览器里每个字段是从哪个 RPC 方法来的。',
        points: [
          '节点种类：全节点保存区块并验证执行，归档节点额外保留全部历史状态（体积大、成本高），轻客户端只验证区块头与证明。执行客户端（Geth、Nethermind）与共识客户端（Prysm、Lighthouse）分离是合并后的架构。',
          'JSON-RPC 是应用层入口：eth_getBalance、eth_call（只读、不花钱、可模拟）、eth_sendRawTransaction、eth_getLogs（按事件过滤）、debug_traceTransaction（追踪内部调用）。生产环境通常用托管 RPC 提供商，本地开发用 Anvil。',
          '区块浏览器不是「另一个数据库」，它是节点数据 + 索引器 + 合约 ABI 解码后的展示层。看懂一笔交易：from/to、value、input data 解码后的函数与参数、Internal Txns、Logs、Gas Used、Status。',
          '动手实验：在 Anvil 本地链发起一笔转账，用 cast 或 curl 调 eth_getTransactionReceipt，把收据里的 logs、status、gasUsed 与浏览器界面逐项对照。这一步能把前面四节的名词全部落地。',
          '能力自检：给你一个 tx hash，你能说出它调用了哪个合约的哪个函数、改了哪些状态、有没有 emit 事件、为什么失败。做不到就回到 1-4。'
        ],
        code: {
          lang: 'bash',
          label: '本地链 + 一次 RPC 读取',
          body: `# 启动一条本地测试链（Foundry 自带，预置测试账号）
anvil

# 查余额（wei 为单位的十六进制）
curl -s -X POST http://127.0.0.1:8545 \\
  -H 'Content-Type: application/json' \\
  -d '{"jsonrpc":"2.0","method":"eth_getBalance",
       "params":["0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266","latest"],"id":1}'

# 只读调用合约（不产生交易、不花 gas）
cast call <CONTRACT> "totalSupply()(uint256)" --rpc-url http://127.0.0.1:8545`
        }
      },
      {
        id: '1-7',
        title: '钱包形态与密钥管理的工程取舍',
        level: '入门',
        minutes: 11,
        summary: 'EOA、合约钱包、多签、MPC、硬件钱包——不同形态在「谁保管密钥」和「谁能撤销」上做权衡。',
        points: [
          'EOA（外部拥有账户）：一个私钥控制一个地址，最简单也最脆弱；私钥丢了没有找回通道。合约账户（智能账户）把验证逻辑写成代码，可做批量、限额、恢复、passkey 登录——这是第 5 阶段的主角。',
          '多签（如 Safe）：M-of-N 签名才执行，适合团队金库，牺牲便捷换单点故障的消除。MPC / 阈值签名把密钥拆成多份分片，链上看起来仍是一次普通签名，适合托管与机构场景。',
          '硬件钱包把签名隔离在安全芯片里，私钥不出设备；但它只保护签名环节，不能阻止你签下一份恶意授权——「盲签」仍是主要攻击面。',
          '助记词备份的工程原则：离线、多份、防单点灾难（火灾/丢失）、不拍照不上传；测试与生产密钥彻底隔离，本地链用公开测试密钥即可。',
          '威胁建模顺序：先问「谁能签」→「能签什么」→「一次最多损失多少」→「多久能撤销」。第 5 阶段的智能账户和第 6 阶段的 Agent 钱包，都是把这四问写进代码。'
        ],
        table: {
          head: ['形态', '谁保管密钥', '主要优势', '主要风险'],
          rows: [
            ['EOA', '单把私钥', '最简单、无额外依赖', '丢失即永久失去，无找回通道'],
            ['智能账户', '合约里的验证逻辑', '批量、限额、恢复、passkey', '实现/模块本身成为新攻击面'],
            ['多签（Safe）', 'M-of-N 位签名人', '消除单点故障，适合团队', '签名人协同慢，配置错误会锁死资金'],
            ['MPC / 阈值签名', '多份密钥分片', '链上仍是普通签名，适合机构', '分片托管方与门限配置仍需信任'],
            ['硬件钱包', '安全芯片内', '私钥不出设备', '挡不住「盲签」恶意授权']
          ]
        }
      }
    ]
  },

  {
    id: 's2',
    title: '第 2 阶段 · 以太坊与合约开发',
    subtitle: '从状态机到能跑起来的 DApp',
    sections: [
      {
        id: '2-1',
        title: '以太坊是一台状态机，不是一个数据库',
        level: '基础',
        minutes: 14,
        summary: '世界状态 = 地址到账户的映射；每个区块是一批让状态发生确定性迁移的交易。',
        points: [
          '世界状态（world state）是「地址 → { nonce, balance, storageRoot, codeHash }」的映射，用 MPT 承诺成 stateRoot 放进区块头。同一批交易在任何节点上执行都必须得到同一个 stateRoot。',
          '两类账户：EOA（无代码、由私钥驱动）与合约账户（有代码、有独立存储）。合约不能主动运行，只能被交易或其他合约调用而「被唤醒」。',
          '合约存储是一个 2²⁵⁶ 槽位的键值表（slot 32 字节）；映射与动态数组的布局由 Solidity 规则决定。存储写入是最贵的操作之一，也是升级时最容易踩坑的地方（见 3-3）。',
          '确定性约束：EVM 里没有随机数、没有系统时间（只有区块时间戳，可被验证者小幅影响）、没有网络请求、没有浮点。所有输入必须来自交易或已有状态，否则不同节点会算出不同结果。',
          '为什么需要预言机：链上要读链外价格、天气、比赛结果，只能由外部把数据「写进来」。这引入了新的信任假设，也是无数安全事件的根源（3-2）。'
        ]
      },
      {
        id: '2-2',
        title: 'EVM 执行模型：栈、内存、存储、ABI',
        level: '基础',
        minutes: 15,
        summary: '理解 4 种数据位置，才能解释「为什么这么写会贵」「为什么 delegatecall 危险」。',
        points: [
          'EVM 是 256 位字长的栈式虚拟机：栈（临时、最多 1024 项）、memory（每次调用重新分配、按字节线性计费、函数参数与返回值经此传递）、storage（持久化、最贵）、calldata（只读输入、最便宜）。',
          'ABI 编码：函数调用被编码为 4 字节 selector（函数签名的 Keccak 前 4 字节）+ 按 32 字节对齐的参数。动态类型（string/bytes/数组）用偏移量指向数据区。eth_call 与交易里的 data 就是这串字节。',
          '三种调用语义：CALL（在被调用合约的上下文中执行，改它的存储）、DELEGATECALL（借用对方代码，但用本合约的存储与 msg.sender/msg.value）、STATICCALL（只读，任何状态写入都会 revert）。代理升级全部建立在 DELEGATECALL 之上。',
          'Gas 计价反映了资源占用：SSTORE（写新槽）最贵，CALL 涉及上下文切换，内存扩张按平方项增长。优化的本质是「少碰存储、少复制、少扩张内存」。',
          '回滚与日志：REVERT 会撤销状态但保留剩余 gas；事件（LOG）写进收据的 bloom filter，链上合约读不到日志，只有链下索引器能读——这决定了前后端架构。'
        ],
        table: {
          head: ['位置', '生命周期', '相对成本', '典型用途'],
          rows: [
            ['stack', '单条指令间', '最低', '运算中间值'],
            ['calldata', '本次调用，只读', '低', '外部传入参数'],
            ['memory', '本次调用结束即销毁', '中（扩张有平方项）', 'ABI 编解码、临时数组'],
            ['storage', '永久，随状态根承诺', '最高', '余额、配置、映射'],
            ['logs', '随收据保存，链上不可读', '中', '供前端/索引器订阅']
          ]
        },
        quiz: {
          q: 'DELEGATECALL 与普通 CALL 最关键的区别是？',
          options: [
            'DELEGATECALL 更省 gas',
            'DELEGATECALL 执行对方代码，但读写的是调用方自己的存储，msg.sender 保持不变',
            'DELEGATECALL 只能调用库合约，不能转账',
            'DELEGATECALL 会自动禁止状态写入'
          ],
          answer: 1,
          why: '正是这个「代码借用 + 上下文保留」让代理模式可行，也让「实现合约乱写 storage slot」会直接毁掉代理的状态。'
        }
      },
      {
        id: '2-3',
        title: 'Solidity 核心语法与惯用法',
        level: '基础',
        minutes: 16,
        summary: '类型、可见性、修饰器、错误、事件，以及 0.8 之后必须知道的变化。',
        points: [
          '值类型（uint256、address、bool、bytes32）与引用类型（数组、mapping、struct、string）；引用类型必须显式标注数据位置（memory / storage / calldata），这是新手最常编译报错的地方。',
          '可见性：public / external / internal / private；状态变量默认 internal。external 参数可直接在 calldata 读，通常比 public 更省 gas。view / pure / payable 是对「能否改状态、能否收 ETH」的静态承诺。',
          '0.8 起算术默认带溢出检查（溢出直接 revert），不再需要 SafeMath；但 unchecked 块可以手动跳过检查以省 gas，前提是你能证明边界安全。除法永远截断，且没有浮点——金融计算要显式定义精度与舍入方向。',
          '用自定义错误 error Xxx(uint256 got); 代替 require 字符串，能显著省部署与运行时 gas；用事件记录「发生了什么」，用 revert 表达「不允许」。收到 ETH 要走 receive / fallback，且要小心 gas 津贴。',
          '惯用法：Checks-Effects-Interactions（先校验、再改状态、最后外部调用）、pull over push（让用户来领取而不是合约批量转账）、不可信外部调用一律视为可能重入、地址零值与零额度校验。'
        ],
        code: {
          lang: 'solidity',
          label: '一个尽量贴近工程习惯的最小合约',
          body: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract Vault {
    error NotOwner();
    error ZeroAmount();
    error TransferFailed();

    address public immutable owner;
    mapping(address => uint256) public credit;
    event Deposited(address indexed from, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);

    constructor() { owner = msg.sender; }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    function deposit() external payable {
        if (msg.value == 0) revert ZeroAmount();
        credit[msg.sender] += msg.value;          // Effects 先做
        emit Deposited(msg.sender, msg.value);
    }

    function withdraw(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        credit[msg.sender] -= amount;             // 先扣减，防重入
        (bool ok, ) = msg.sender.call{value: amount}("");
        if (!ok) revert TransferFailed();        // Interactions 最后
        emit Withdrawn(msg.sender, amount);
    }

    function pause() external onlyOwner { /* 教学占位 */ }
}`
        }
      },
      {
        id: '2-4',
        title: '代币标准：ERC-20 / 721 / 1155 与授权模型',
        level: '基础',
        minutes: 13,
        summary: '标准不是「合约模板」，而是「所有钱包、交易所、索引器共同遵守的接口约定」。',
        points: [
          'ERC-20（同质化）：totalSupply / balanceOf / transfer / approve / allowance / transferFrom 加可选的 name、symbol、decimals。decimals 只是展示用，链上金额一律是最小单位整数。',
          'approve / transferFrom 是两阶段模型：用户先授权某合约可动用额度，之后该合约才能代扣。无限额授权（type(uint256).max）方便但危险，一旦合约被攻破额度即被清空；现代做法是按需授权、定期清理，或用 EIP-2612 permit 签名免交易授权。',
          'ERC-721（非同质化）：tokenId → owner，转账需 owner/approved 校验，safeTransferFrom 会检查接收方是否实现 IERC721Receiver，避免把 NFT 锁死在不会处理的合约里。',
          'ERC-1155 用 id → 地址 → 余额的二维表批量管理同质/非同质混合资产，一次批量转账省 gas，适合游戏与多品类场景；回调 IERC1155Receiver 同样是强制安全检查。',
          '注意「标准之外的坑」：有些代币转账不返回 bool、有转账税、可增发可黑名单、rebase 会改余额。写通用协议时不要假设所有 ERC-20 行为一致，必要时用白名单或 SafeERC20 包装。'
        ],
        table: {
          head: ['标准', '资产模型', '关键接口 / 回调', '最容易踩的坑'],
          rows: [
            ['ERC-20', '地址 → 余额（同质化）', 'approve / transferFrom / allowance', '无限额授权；部分代币不返回 bool、有转账税或 rebase'],
            ['ERC-721', 'tokenId → owner（非同质）', 'safeTransferFrom / IERC721Receiver', '用 transferFrom 会把 NFT 锁死在不会处理的合约里'],
            ['ERC-1155', 'id → 地址 → 余额（混合）', 'safeBatchTransferFrom / IERC1155Receiver', '批量回调必须校验，否则接收方状态与转账不一致']
          ]
        },
        refs: [
          { label: 'ERC-20 规范', url: 'https://eips.ethereum.org/EIPS/eip-20' },
          { label: 'ERC-721 规范', url: 'https://eips.ethereum.org/EIPS/eip-721' },
          { label: 'EIP-2612 permit', url: 'https://eips.ethereum.org/EIPS/eip-2612' }
        ]
      },
      {
        id: '2-5',
        title: '工具链：Foundry、Hardhat 与本地链',
        level: '基础',
        minutes: 12,
        summary: '2026 年新项目默认 Foundry：Solidity 写测试、速度快、自带 cast / anvil。',
        points: [
          'Foundry 四件套：forge（编译/测试/部署）、anvil（本地链）、cast（RPC 与编解码瑞士军刀）、chisel（Solidity REPL）。测试直接用 Solidity 写，不用在 JS 与合约之间来回切换上下文。',
          'Hardhat 适合以 TypeScript 为主的团队：合约、部署脚本、测试、任务全用 JS/TS，插件生态成熟；Hardhat Network 的 console.log 与 stack trace 对新手友好。',
          '本地链能力要会用三件事：fork 主网状态（在真实状态下复现问题）、作弊码（vm.warp 改时间、vm.prank 换调用者、vm.deal 发余额）、确定性测试（固定区块号，避免测试随时间变）。',
          '部署与验证：脚本化部署 → 记录地址与构造参数 → 在浏览器验证源码 → 把 ABI 交给前端。别手动在网页上点部署，无法复现也无法回滚。',
          '工程规范：锁死编译器版本、开启 viaIR 前先评估、把 slither / solhint / forge coverage 挂进 CI、部署清单与网络配置入库、测试私钥与真实密钥严格分开。'
        ],
        code: {
          lang: 'bash',
          label: '一个最小可复现的工作流',
          body: `forge init hello-web3 && cd hello-web3
forge build
forge test -vvv                       # -v 越多，失败时 trace 越详细
forge coverage
anvil --fork-url $RPC_URL --fork-block-number 21000000   # 复现某个历史状态
forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast`
        },
        refs: [{ label: 'Foundry Book', url: 'https://book.getfoundry.sh/' }]
      },
      {
        id: '2-6',
        title: '动手：写、测、部署第一个 ERC-20',
        level: '基础',
        minutes: 20,
        summary: '把「编译 → 单测 → fuzz → 部署 → 验证」完整跑一遍，比看十篇教程有用。',
        points: [
          '目标：一个固定供应量、只有 owner 能增发（教学用）、支持标准接口的代币；不要自己手写算术，直接继承经过审计的 OpenZeppelin 实现。',
          '测试要覆盖四类：正常路径（转账、授权、代扣）、边界（零额度、余额不足、自转账）、权限（非 owner 调用必须 revert）、事件（参数与 indexed 字段是否正确）。Foundry 用 vm.expectRevert 精确断言自定义错误。',
          '再补一条 fuzz 测试：让工具随机生成金额与地址，断言「任何转账前后总供应量不变」「任何账户余额不超过总供应量」。这类不变量是安全测试的起点（3-4 会展开）。',
          '部署到本地链后用 cast 调 totalSupply、balanceOf、transfer，并在区块浏览器（本地可用简单 UI 或 cast receipt）里对照 logs 与 status。',
          '交付标准：给出合约地址、ABI、4 条以上测试用例、一次 fork 测试截图/日志、以及一段能说明「为什么用 OZ 而不是自己写」的说明。'
        ],
        code: {
          lang: 'solidity',
          label: '合约与一条不变量测试（示意）',
          body: `// src/StudyToken.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract StudyToken is ERC20, Ownable {
    constructor(uint256 initial, address initialOwner)
        ERC20("Study Token", "STU") Ownable(initialOwner)
    { _mint(initialOwner, initial); }

    function mint(address to, uint256 amount) external onlyOwner { _mint(to, amount); }
}

// test/StudyToken.t.sol
import {Test} from "forge-std/Test.sol";
contract StudyTokenTest is Test {
    StudyToken token;
    address owner = address(0xBEEF);

    function setUp() public {
        vm.prank(owner);
        token = new StudyToken(1_000_000 ether, owner);
    }

    function testFuzz_transferKeepsTotalSupply(uint96 raw, address to) public {
        vm.assume(to != address(0));
        uint256 amount = bound(uint256(raw), 0, 1_000_000 ether);
        uint256 before = token.totalSupply();
        vm.prank(owner);
        token.transfer(to, amount);
        assertEq(token.totalSupply(), before);   // 转账不改变总供应量
    }
}`
        },
        tip: 'bound() 把随机值约束到合法范围，避免大量随机序列一开始就因余额不足而 revert——这是写 fuzz 测试的常见手法。'
      },
      {
        id: '2-7',
        title: '前端连接：viem / ethers / wagmi',
        level: '基础',
        minutes: 14,
        summary: '前端不碰私钥，只负责构造调用、请求签名、监听事件与处理链的不确定性。',
        points: [
          '分层：Provider/RPC（读链）、Signer/Connector（请求钱包签名）、Contract 实例（ABI 编解码）。2026 年 TypeScript 项目多用 viem（轻量、类型强）+ wagmi（React hooks + 钱包连接），ethers.js 仍广泛存在于老项目。',
          '读：readContract / multicall（把多次 eth_call 合并成一次 RPC）。写：先 simulateContract 预演（能提前拿到 revert 原因），再 writeContract 发交易，然后 waitForTransactionReceipt 等收据。',
          '状态管理必须覆盖：pending → included → reorg/replaced → confirmed；钱包可能切链、切账号、断连、拒绝签名；RPC 可能限流或返回过期数据。UI 上要显示 tx hash、可点浏览器链接，并允许加速/取消（同 nonce 替换）。',
          '可读性细节：金额用最小单位整数运算（ BigInt，不要 Number）、按 decimals 格式化展示、地址缩略显示但可复制全量、错误要解码自定义错误而不是把 hex 丢给用户。',
          '不要做的事：把私钥或助记词放前端、在前端拼「无限授权」、信任前端返回的链上结果做关键判定（必须以后端/链上复核）、把 RPC endpoint 的 API key 硬编码进公开仓库。'
        ],
        code: {
          lang: 'js',
          label: 'viem：预演 → 写入 → 等收据',
          body: `import { createPublicClient, createWalletClient, http, custom } from 'viem'
import { mainnet } from 'viem/chains'

const publicClient = createPublicClient({ chain: mainnet, transport: http() })
const walletClient = createWalletClient({ chain: mainnet, transport: custom(window.ethereum) })
const [account] = await walletClient.requestAddresses()

// 1) 先模拟，失败会在发交易前给出 revert 原因
const { request } = await publicClient.simulateContract({
  address: TOKEN, abi, functionName: 'transfer',
  args: [recipient, 100n], account,
})
// 2) 真正发送
const hash = await walletClient.writeContract(request)
// 3) 等收据，再更新 UI（并考虑重组与确认数）
const receipt = await publicClient.waitForTransactionReceipt({ hash, confirmations: 2 })`
        }
      },
      {
        id: '2-8',
        title: '事件、日志与索引器',
        level: '基础',
        minutes: 12,
        summary: '链上不提供查询语言，所有「列表 / 历史 / 统计」都要靠链下索引重建。',
        points: [
          '事件写入交易收据的 logs，包含 topics（最多 4 个：事件签名 + 3 个 indexed 参数）与 data（非 indexed 参数的 ABI 编码）。indexed 才能做高效过滤，但每个事件最多 3 个。',
          '合约自身读不到日志，因此「按地址列出全部 NFT」「显示历史成交」这类需求，必须用 eth_getLogs 拉取 + 解码 + 落库。这也是 The Graph / Ponder / SubQuery 等索引框架存在的原因。',
          '自建索引器的关键工程点：从哪个区块开始、按 confirmations 延迟处理以避开重组、如何记录游标与幂等重放、RPC 限流退避、补历史与实时订阅两条路径的合并。',
          'schema 设计建议：以 (blockNumber, logIndex) 作为唯一排序键，原始日志留一份不加工的 raw 表，派生表可随时重建——链是真相，索引只是缓存。',
          '调试技巧：先在区块浏览器看 Logs 的 topics/data，再用 decodeEventLog 对照 ABI；事件字段改了要同步所有下游索引器，否则前端会静默显示空数据。'
        ]
      },
      {
        id: '2-9',
        title: 'DeFi 基础机制：把协议当成带不变量的公开状态机',
        level: '进阶',
        minutes: 18,
        summary: 'AMM 是「按储备比例自动改价的兑换机」，借贷是「按价格不断重估的健康度状态机」，预言机是两者共同的输入。本节只讲状态、公式与失效模式，不涉及任何收益或参与建议。',
        points: [
          '先换一个心智模型：不要从「产品」看 DeFi，从「公开可调用的状态机」看。池子储备 (x, y)、每个账户的抵押与债务、清算阈值，都是链上 storage；每次交易是一次状态转移；协议的安全性等价于「无论调用序列如何，某些不变量始终成立」。',
          '恒定乘积 AMM：不变量是 x · y = k，手续费让 k 只增不减。用 dx 换出 dy 时，先扣手续费 dx_eff = dx · (1 - f)，再由 (x + dx_eff)(y - dy) = k 反解出 dy = y · dx_eff / (x + dx_eff)。池子的边际价格是 y / x，但大额交易一定拿到更差的成交价——这个差额叫价格冲击，是公式的必然结果，不是滑点设置问题。',
          '具体算一遍：池子 10 ETH / 20000 USDC，k = 200000，边际价 2000 USDC/ETH。投入 1 ETH、费率 0.3% 时 dx_eff = 0.997，dy = 20000 × 0.997 / 10.997 ≈ 1813.2 USDC，实际成交价 1813.2 而非 2000；换后 x = 11、y ≈ 18186.8，k ≈ 200054.6 > 200000，多出来的部分正是留在池中的手续费。',
          '借贷协议的状态机：用户存入抵押、按 LTV 借出，健康因子 HF = Σ(抵押价值 × 清算阈值) / 债务。HF < 1 时该账户「可被清算」——注意是「可被」，链上不会自动执行，必须有外部清算人发交易：代还部分债务、按折扣拿走抵押。工程上的难点是清算激励与 gas 的关系（仓位太小无人清算就会变成坏账）、价格剧烈波动时的级联清算、以及预言机延迟。',
          '预言机是两者的共同依赖，也是最常见的单点：AMM 的现货价可以在一笔交易内被闪电贷推高再还原，因此绝不能直接当作清算价格源。工程做法是 TWAP、多源聚合或带签名与轮次号的推送型预言机，并在合约里检查 updatedAt 是否过期、roundId 是否递增、偏差是否超阈值；价格源停更时要能安全暂停清算而不是用旧价继续跑。',
          '把不变量写成测试：k_after ≥ k_before、总债务 ≤ Σ(抵押 × LTV)、任何 HF < 1 的账户都能被清算、单次 swap 输出不超过储备。用 fuzz / invariant testing 随机生成调用序列去打破它们，比逐个用例测函数有效得多。第 3 阶段的闪电贷与预言机操纵攻击，本质就是「有人找到了能让不变量暂时失真的调用序列」。'
        ],
        table: {
          head: ['机制', '核心状态', '必须成立的不变量', '典型失效模式'],
          rows: [
            ['恒定乘积 AMM', '储备 (x, y)、费率 f', 'x · y = k 且 k 不减；输出 < 对应储备', '大额交易价格冲击、储备被掏空、四舍五入偏向攻击者'],
            ['超额抵押借贷', '每账户抵押 / 债务、HF', 'Σ 债务 ≤ Σ(抵押 × LTV)；HF < 1 必可清算', '预言机滞后、小仓位无人清算留坏账、级联清算'],
            ['预言机', '价格、轮次号、时间戳', '价格新鲜、不可被单笔交易改写', '现货价被闪电贷操纵、停更后沿用旧价'],
            ['清算器（链下）', '待清算列表、gas 预算', '激励 ≥ 成本时才会被执行', '网络拥堵时抢不到、MEV 抢跑、清算失败回滚']
          ]
        },
        code: {
          lang: 'js',
          label: '恒定乘积与健康因子：可直接复制到控制台复算',
          body: `// 1) 一次 swap 就是一次状态转移；纯函数，无副作用
function swap(x, y, dx, feeBps = 30) {
  const dxEff = dx * (10000 - feeBps) / 10000   // 先扣 0.3% 手续费
  const dy = y * dxEff / (x + dxEff)            // 由 (x+dxEff)(y-dy)=k 反解
  return { dy, x2: x + dx, y2: y - dy,
           kBefore: x * y, kAfter: (x + dx) * (y - dy) }
}
const r = swap(10, 20000, 1)
// dy ≈ 1813.2 USDC（边际价本是 2000 → 价格冲击 ≈ 9.3%）
// kAfter ≈ 200054.6 >= kBefore 200000，手续费留在池里

// 2) 借贷：HF < 1 只是「可被清算」，不会自动发生
function healthFactor(collateralUsd, debtUsd, threshold = 0.8) {
  return collateralUsd * threshold / debtUsd
}
healthFactor(10000, 7000)  // 1.14 → 正常
healthFactor(8500, 7000)   // 0.97 → 清算人可介入`
        },
        refs: [
          { label: 'Uniswap V2 恒定乘积与手续费推导（官方白皮书）', url: 'https://uniswap.org/whitepaper.pdf' },
          { label: 'Chainlink：推送型预言机的数据新鲜度与轮次', url: 'https://docs.chain.link/data-feeds' }
        ]
      }
    ]
  }
);

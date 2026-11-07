/* Web3 教程 · 第 1 阶段动画讲解
 *
 * 纯声明式 SVG 帧：元素上的 data-at / data-hi / data-err 决定它在第几步出现、高亮或报错。
 * 由本文件统一驱动，不依赖任何库、不依赖构建，file:// 双击 index.html 也能播放。
 * 颜色全部走 CSS 变量，浅色 / 深色主题自动跟随。
 */
(function () {
  'use strict';

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function R(x, y, w, h, cls) {
    return '<rect class="' + cls + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="9"/>';
  }
  function T(x, y, s, cls, size) {
    return '<text class="' + (cls || 'd-tx') + '" x="' + x + '" y="' + y + '"' +
      (size ? ' font-size="' + size + '"' : '') + '>' + esc(s) + '</text>';
  }
  function A(x1, y1, x2, y2, cls) {
    var ang = Math.atan2(y2 - y1, x2 - x1), L = 7;
    var bx = x2 - L * Math.cos(ang), by = y2 - L * Math.sin(ang);
    var p1x = bx - L * 0.55 * Math.sin(ang), p1y = by + L * 0.55 * Math.cos(ang);
    var p2x = bx + L * 0.55 * Math.sin(ang), p2y = by - L * 0.55 * Math.cos(ang);
    return '<path class="' + cls + '" d="M' + x1 + ' ' + y1 + ' L' + bx + ' ' + by + '"/>' +
      '<path class="' + cls + '" d="M' + p1x + ' ' + p1y + ' L' + x2 + ' ' + y2 + ' L' + p2x + ' ' + p2y + '"/>';
  }
  function C(x, y, r, cls) {
    return '<circle class="' + cls + '" cx="' + x + '" cy="' + y + '" r="' + r + '"/>';
  }
  function G(attrs, inner) { return '<g ' + attrs + '>' + inner + '</g>'; }
  function SVG(h, inner) {
    return '<svg class="demo-svg" viewBox="0 0 680 ' + h + '" role="img" preserveAspectRatio="xMidYMid meet">' + inner + '</svg>';
  }
  /* 一排小盒子 + 顺序箭头，第 1 阶段多台动画复用 */
  function chain(items, y, w, h, gap, cls) {
    var out = '';
    items.forEach(function (label, i) {
      var x = 25 + i * (w + gap);
      out += G('data-at="1"', R(x, y, w, h, cls || 'd-db') + T(x + w / 2, y + h / 2 + 5, label, 'd-tx d-center', 13));
      if (i < items.length - 1) out += G('data-at="1"', A(x + w + 3, y + h / 2, x + w + gap - 3, y + h / 2, 'd-la'));
    });
    return out;
  }

  var DEMOS = {};

  /* ---------- 1-1 所有权搬家 ---------- */
  (function () {
    var cols = [
      { x: 25, t: 'Web1', obj: '静态网页', note: '只能读', hi: 1 },
      { x: 245, t: 'Web2', obj: '平台服务器', note: '账号 + 数据库', hi: 2 },
      { x: 465, t: 'Web3', obj: '公开账本', note: '状态可独立核对', hi: 3 }
    ];
    var out = '';
    cols.forEach(function (c) {
      out += R(c.x, 35, 190, 175, 'd-frame');
      out += T(c.x + 95, 28, c.t, 'd-title d-center', 15);
      out += G('data-hi="' + c.hi + '"',
        C(c.x + 95, 72, 13, 'd-dot') + T(c.x + 95, 96, '你', 'd-ts d-center', 12) +
        R(c.x + 32, 108, 126, 42, 'd-db') + T(c.x + 95, 134, c.obj, 'd-tx d-center', 13) +
        A(c.x + 95, 86, c.x + 95, 106, 'd-ln') + T(c.x + 95, 172, c.note, 'd-ts d-center', 12));
      if (c.t === 'Web2') {
        out += G('data-at="2" data-until="2"', T(c.x + 95, 196, '状态由平台保管', 'd-ta d-center', 12));
      }
      if (c.t === 'Web3') {
        out += G('data-at="3"', A(c.x - 22, 130, c.x - 4, 130, 'd-flow') +
          T(c.x + 95, 196, '规则写在公开代码里', 'd-ta d-center', 12));
      }
    });
    out += G('data-at="4"',
      R(25, 226, 195, 28, 'd-pill') + T(122, 245, '可验证', 'd-ta d-center', 12) +
      R(242, 226, 195, 28, 'd-pill') + T(339, 245, '无需许可', 'd-ta d-center', 12) +
      R(459, 226, 195, 28, 'd-pill') + T(556, 245, '可组合', 'd-ta d-center', 12));
    out += G('data-at="5"', T(340, 268, '变化不是「上链」，而是所有权与状态规则从平台搬到可验证的代码', 'd-tok d-center', 12));

    DEMOS['1-1'] = [{
      id: 'ownership',
      title: '所有权搬家：Web1 → Web2 → Web3',
      caption: '看「谁保管状态」这一步怎么变',
      speed: 1700,
      steps: [
        '三代的共同点：都有一份「状态」，区别在于谁能写、谁能核对。',
        'Web1：静态网页只读，没有账号、没有用户状态，你只能看。',
        'Web2：平台提供账号和数据库，能读了，但状态写在平台服务器里，你得信任运营方。',
        'Web3：状态搬到公开账本，规则写成可重放的代码，用户自己能验证。',
        '由此带来三个新性质：可验证、无需许可、可组合（合约之间直接互相调用）。',
        '代价也要记住：全局复制 → 吞吐低、写入贵；公开 → 隐私难；不可篡改 → bug 难修。后面所有扩容 / ZK / 代理升级章节都在还这三笔债。'
      ],
      svg: SVG(280, out)
    }];
  })();

  /* ---------- 1-2a 哈希雪崩 + 链式失效 ---------- */
  (function () {
    var out = '';
    out += T(25, 22, '① 哈希的雪崩效应', 'd-title', 14);
    out += G('data-at="0" data-until="1"', R(25, 32, 225, 46, 'd-db') + T(38, 60, '转账 1 ETH 给 Alice', 'd-tx', 13));
    out += G('data-at="2"', R(25, 32, 225, 46, 'd-dba') + T(38, 60, '转账 2 ETH 给 Alice', 'd-ta', 13));
    out += A(256, 55, 306, 55, 'd-ln');
    out += R(310, 32, 120, 46, 'd-dba') + T(370, 60, 'Keccak-256', 'd-ta d-center', 12);
    out += A(434, 55, 476, 55, 'd-ln');
    out += G('data-at="1" data-until="1"', R(480, 32, 175, 46, 'd-dbok') + T(567, 60, '0xa71c…9f3b', 'd-tok d-center', 13));
    out += G('data-at="2"', R(480, 32, 175, 46, 'd-dbok') + T(567, 60, '0xf39b…21ce', 'd-tok d-center d-pulse', 13));
    out += G('data-at="2"', T(340, 96, '只改 1 个字符 → 摘要完全不同，看不出任何关联', 'd-ta d-center', 12));

    out += T(25, 128, '② 为什么改历史必须重算后面所有块', 'd-title', 14);
    var names = ['Block N-1', 'Block N', 'Block N+1', 'Block N+2'];
    names.forEach(function (name, i) {
      var x = 25 + i * 163;
      var errAt = i === 1 ? 4 : (i >= 2 ? 5 : null);
      var inner = R(x, 148, 140, 68, 'd-db') +
        T(x + 70, 171, name, 'd-tx d-center', 13) +
        T(x + 70, 192, 'prev: 0x…', 'd-ts d-center', 11) +
        T(x + 70, 209, 'tx root', 'd-ts d-center', 11);
      out += G('data-at="3"' + (errAt ? ' data-err="' + errAt + '"' : ''), inner);
      if (i < 3) {
        out += G('data-at="3"' + (i >= 1 ? ' data-err="5"' : ''), A(x + 143, 182, x + 160, 182, 'd-lok'));
      }
    });
    out += G('data-at="4"', T(340, 238, '篡改 Block N：它的哈希变了', 'd-terr d-center', 13));
    out += G('data-at="5"', T(340, 258, 'N+1 / N+2 里记的「父哈希」对不上，整条后续链作废', 'd-terr d-center', 13));
    out += G('data-at="6"', T(340, 278, '要让全网接受，必须重算之后所有块并拿出更长的链 —— 这就是「越久越难改」', 'd-tok d-center', 12));

    DEMOS['1-2'] = [{
      id: 'hash-chain',
      title: '哈希雪崩 → 篡改连锁失效',
      caption: '上半看哈希，下半看链式结构',
      speed: 1800,
      steps: [
        '输入一段交易内容，交给密码学哈希函数（这里用以太坊的 Keccak-256）。',
        '得到一个定长摘要 0xa71c…。哈希抗碰撞、不可逆，且对输入极其敏感。',
        '把「1 ETH」改成「2 ETH」，只动一个字符，摘要变成完全无关的 0xf39b… —— 雪崩效应，篡改一定会被发现。',
        '下面是 4 个连起来的区块：每个块头都记着父区块的哈希，形成「哈希指针链」。',
        '现在篡改 Block N 里的交易：这个块自身的哈希立刻变了。',
        'N+1 里存的还是旧的父哈希，对不上；N+2 同理，后面整条链全部失效（红色断线）。',
        '要伪造历史就得重算之后所有块，还得让全网接受更长的链。确认越久，成本越高。'
      ],
      svg: SVG(292, out)
    }];
  })();

  /* ---------- 1-2b Merkle 证明 ---------- */
  (function () {
    var out = '';
    var leaves = ['Tx0', 'Tx1', 'Tx2', 'Tx3'];
    var lx = [40, 190, 340, 490];
    /* 第 0 步引导：这台图形全部从第 1 步才点亮，避免首帧全白 */
    out += G('class="demo-intro" data-at="0" data-until="0"', T(340, 160, '点击「下一步」或等待自动播放，逐层看这张图 ↓', 'd-ts d-center', 12));
    leaves.forEach(function (t, i) {
      var hi = i === 2 ? ' data-hi="4"' : '';
      var sib = i === 3 ? ' data-hi="4"' : '';
      out += G('data-at="1"' + hi + sib, R(lx[i], 196, 120, 38, i === 2 ? 'd-dba' : 'd-db') +
        T(lx[i] + 60, 220, t, i === 2 ? 'd-ta d-center' : 'd-tx d-center', 13));
    });
    var mids = [{ x: 115, t: 'H01 = H(Tx0,Tx1)' }, { x: 415, t: 'H23 = H(Tx2,Tx3)' }];
    mids.forEach(function (m, i) {
      out += G('data-at="2"' + (i === 0 ? ' data-hi="4"' : ''), R(m.x, 128, 150, 38, 'd-db') +
        T(m.x + 75, 152, m.t, 'd-tx d-center', 11));
      out += G('data-at="2"', A(lx[i * 2] + 60, 194, m.x + 75, 168, 'd-ln') +
        A(lx[i * 2 + 1] + 60, 194, m.x + 75, 168, 'd-ln'));
    });
    out += G('data-at="3" data-hi="4"', R(265, 52, 150, 44, 'd-dbok') + T(340, 79, 'Merkle Root', 'd-tok d-center', 14));
    out += G('data-at="3"', A(190, 126, 320, 98, 'd-ln') + A(490, 126, 360, 98, 'd-ln'));
    out += G('data-at="3"', T(340, 116, '区块头里只放这 32 字节', 'd-ts d-center', 11));
    out += G('data-at="4"', T(340, 253, '验证 Tx2：只需 Tx3 + H01 两个兄弟哈希，一路算到 root 比对即可', 'd-ta d-center', 12));
    out += G('data-at="5"', T(340, 273, '复杂度 O(log n)：轻节点不下载全部交易，也能证明「这笔交易确实在块里」', 'd-tok d-center', 12));

    DEMOS['1-2'].push({
      id: 'merkle',
      title: 'Merkle 树：为什么轻节点不用下载全部交易',
      caption: '高亮的就是一条 proof 路径',
      speed: 1700,
      steps: [
        '一个区块里有成百上千笔交易，先把每笔交易各自取哈希，得到叶子节点 Tx0 ~ Tx3。',
        '把叶子两两配对再哈希，得到中间节点 H01、H23。',
        '继续往上哈希得到唯一的 Merkle Root，只把这 32 字节写进区块头。',
        '现在要证明 Tx2 在块里：只需给出兄弟节点 Tx3 和 H01（蓝色高亮），就能一路算出 root。',
        '验证者拿这两个兄弟哈希自己算一遍，和区块头里的 root 比对，相等即证明成立。',
        '路径长度是 log₂n：交易再多，证明也只有十几个哈希，这就是轻客户端 / 跨链证明的基础。'
      ],
      svg: SVG(286, out)
    });
  })();

  /* ---------- 1-3 密钥推导与签名 ---------- */
  (function () {
    var out = '';
    out += T(25, 22, '① 单向推导：从助记词到地址', 'd-title', 14);
    out += chain(['助记词', '种子', '私钥', '公钥', '地址'], 34, 105, 42, 27, 'd-db');
    out += G('data-at="2"', T(340, 98, '推导只能从左到右：地址无法反推公钥，更无法反推私钥', 'd-ta d-center', 12));
    out += G('data-at="3"', R(275, 34, 105, 42, 'd-hi') +
      T(340, 124, '私钥永远只留在本地，签名时才用，绝不发送', 'd-terr d-center', 12));

    out += T(25, 148, '② 签名与验签：私钥不出本地，节点也能确认发送方', 'd-title', 14);
    out += R(25, 162, 140, 40, 'd-db') + T(95, 187, '交易哈希', 'd-tx d-center', 13);
    out += G('data-at="3"', R(25, 212, 140, 40, 'd-dba') + T(95, 237, '本地私钥', 'd-ta d-center', 13));
    out += A(168, 182, 218, 196, 'd-ln') + A(168, 232, 218, 212, 'd-ln');
    out += G('data-at="4"', R(222, 184, 130, 46, 'd-dbok') + T(287, 212, '签名 v / r / s', 'd-tok d-center', 12));
    out += G('data-at="5"', A(355, 207, 405, 207, 'd-flow'));
    out += G('data-at="5"', R(410, 162, 160, 40, 'd-db') + T(490, 187, '广播交易 + 签名', 'd-tx d-center', 12));
    out += G('data-at="5"', T(490, 226, '（不含私钥）', 'd-ts d-center', 11));
    out += A(490, 204, 490, 224, 'd-ln');
    out += G('data-at="6"', R(410, 232, 245, 40, 'd-dbok') + T(532, 257, '节点恢复公钥 → 比对地址 ✓', 'd-tok d-center', 12));
    out += G('data-at="6"', T(200, 282, '签名还绑定 nonce 与 chainId（EIP-155），所以不能重放、不能跨链复用', 'd-ts', 11));

    DEMOS['1-3'] = [{
      id: 'keys-sign',
      title: '从助记词到地址，再走一遍签名验签',
      caption: '注意私钥在哪一步被「用掉」',
      speed: 1700,
      steps: [
        '链上没有账号密码，只有「私钥签名 + 公钥验证」。先看上半部分这条推导链。',
        'BIP-39 助记词 → 种子 → 私钥 → 公钥 → 地址；以太坊用 secp256k1，地址是公钥 Keccak-256 的末 20 字节。',
        '这条链是单向的：地址无法反推公钥，更无法反推私钥。',
        '私钥永远只留在本地，只在签名那一刻被使用，绝不会进入网络 —— 丢了没有任何找回通道。',
        '签名 = 对「交易哈希」做 ECDSA，得到 v / r / s，和交易一起打包。',
        '广播出去的只有交易 + 签名，不含私钥；节点靠密码学自己验证。',
        '节点从签名恢复出公钥、算出地址并与 from 比对。nonce + chainId（EIP-155）让它不能重放、不能跨链复用。'
      ],
      svg: SVG(294, out)
    }];
  })();

  /* ---------- 1-4 交易生命周期 ---------- */
  (function () {
    var out = '';
    var stops = [
      { x: 20, t: '钱包' }, { x: 150, t: 'mempool' }, { x: 285, t: '打包进块' },
      { x: 420, t: 'EVM 执行' }, { x: 555, t: '收据' }
    ];
    stops.forEach(function (s, i) {
      out += G('data-at="0" data-hi="' + (i + 1) + '"', R(s.x, 48, 105, 46, 'd-db') +
        T(s.x + 52, 77, s.t, 'd-tx d-center', 12));
      if (i < 4) out += G('data-at="0"', A(s.x + 108, 71, s.x + 127, 71, 'd-ln'));
    });
    out += G('data-at="1"', R(20, 112, 240, 34, 'd-pill') +
      T(140, 134, 'nonce · to · value · data · gasLimit', 'd-ta d-center', 11));
    out += G('data-at="2"', C(178, 102, 6, 'd-dot d-pulse') + C(194, 102, 6, 'd-dot') + C(210, 102, 6, 'd-dot'));
    out += G('data-at="2" data-until="2"', T(202, 165, '交易在内存池排队，等待打包者挑选', 'd-ts d-center', 12));
    out += G('data-at="3"', C(337, 102, 7, 'd-dot d-pulse'));
    out += G('data-at="3" data-until="3"', T(337, 165, '打包者按费用优先挑走交易，写进新区块', 'd-ta d-center', 12));
    out += G('data-at="4"', R(420, 112, 240, 20, 'd-db') + R(420, 112, 168, 20, 'd-dba') +
      T(540, 127, 'gasUsed 21,000 / limit 30,000', 'd-tx d-center', 10));
    out += G('data-at="5"', R(20, 190, 310, 52, 'd-db') +
      T(35, 212, 'baseFee × gas → 销毁', 'd-tx', 12) +
      T(35, 232, 'priorityFee × gas → 给打包者', 'd-tx', 12));
    out += G('data-at="5"', R(345, 190, 315, 52, 'd-db') +
      T(360, 212, '总费用 = 实际消耗 gas × 有效 gas 价格', 'd-ta', 12) +
      T(360, 232, 'gasLimit 是上限，没用完会退回', 'd-ts', 12));
    out += G('data-at="6"', R(20, 254, 640, 34, 'd-dbok') +
      T(340, 276, '收据 status=1 · gasUsed · logs；确认数 1 → 2 → 3 … 越积越难回滚', 'd-tok d-center', 12));

    DEMOS['1-4'] = [{
      id: 'tx-life',
      title: '一笔交易从签名到确认',
      caption: '沿五个站点看 gas 怎么被消耗',
      speed: 1700,
      steps: [
        '五个站点：钱包构造 → mempool 排队 → 打包进块 → EVM 执行 → 生成收据。',
        '钱包填好字段：chainId、nonce、to、value、data、gasLimit、maxFeePerGas / maxPriorityFeePerGas，然后签名。nonce 是同一地址的严格递增序号。',
        '签名后的交易广播进 mempool，和其他交易一起排队，等待打包者按出价挑选。',
        '打包者把它写进新区块；此时交易才第一次进入「链上状态」。',
        'EVM 逐条执行指令，每条都有 gas 定价。实际用量小于 gasLimit 的部分会退回，用完则 revert 但费用照收。',
        'EIP-1559 把价格拆成随拥堵自动调整的 baseFee（销毁）和给打包者的 priorityFee（小费）。',
        '执行完生成收据：status、gasUsed、logs。后续每多一个块就多一个确认，回滚成本越来越高。'
      ],
      svg: SVG(296, out)
    }];
  })();

  /* ---------- 1-5 共识与分叉 ---------- */
  (function () {
    var out = '';
    function blk(x, y, t, cls) { return R(x, y, 88, 42, cls || 'd-db') + T(x + 44, y + 27, t, 'd-tx d-center', 12); }
    out += G('data-at="0"', blk(20, 100, 'B0') + blk(130, 100, 'B1') + blk(240, 100, 'B2'));
    out += G('data-at="0"', A(110, 121, 128, 121, 'd-lok') + A(220, 121, 238, 121, 'd-lok'));
    out += G('data-at="1"', blk(360, 42, 'B3a', 'd-dba') + A(330, 112, 358, 66, 'd-la'));
    out += G('data-at="1"', blk(360, 158, 'B3b', 'd-db') + A(330, 130, 358, 176, 'd-ln'));
    out += G('data-at="1"', T(340, 24, '两个验证者几乎同时出块 → 短暂分叉', 'd-ts d-center', 12));
    out += G('data-at="2"', C(400, 32, 6, 'd-dot') + C(418, 32, 6, 'd-dot') + C(400, 212, 6, 'd-dot') +
      T(340, 232, '节点各自投票，网络延迟让两边都先有支持者', 'd-ts d-center', 12));
    out += G('data-at="3"', blk(480, 42, 'B4a', 'd-dbok') + A(450, 63, 478, 63, 'd-lok') +
      T(560, 32, '更长 / 更重', 'd-tok d-center', 12));
    out += G('data-at="4"', T(466, 172, '✕', 'd-terr d-center', 18) +
      T(455, 190, '孤块，交易回滚', 'd-terr', 12));
    out += G('data-at="5"', R(480, 108, 180, 52, 'd-dbok') +
      T(570, 130, 'FINALIZED', 'd-tok d-center', 15) +
      T(570, 149, '最终性：不能再回滚', 'd-tok d-center', 11));
    out += G('data-at="5"', T(340, 258, '共识解决的不是「算得快」，而是有人作弊 + 网络延迟时大家如何认同一份历史', 'd-ta d-center', 12));

    DEMOS['1-5'] = [{
      id: 'consensus',
      title: '分叉是常态，最终性才是终点',
      caption: '看短链怎么被抛弃',
      speed: 1700,
      steps: [
        '主链上 B0 → B1 → B2，每个块指向父块。',
        '网络延迟下两个验证者几乎同时出块，出现 B3a / B3b 两条竞争分支 —— 分叉是常态，不是故障。',
        '节点按自己先收到的块投票，两边暂时都有支持者。',
        '其中一条先长出 B4a，累计权重更高，节点按分叉选择规则切换到这条链。',
        '短链成为孤块，里面的交易回滚（重新回到 mempool 等待打包）。',
        'PoS 下验证者再对检查点投票，达到阈值即 finalized，此后要回滚就得付出罚没代价。PoW 则靠累计工作量，确认数越多越安全。'
      ],
      svg: SVG(272, out)
    }];
  })();

  /* ---------- 1-6 RPC 与区块浏览器 ---------- */
  (function () {
    var out = '';
    out += R(20, 30, 250, 200, 'd-frame') + T(145, 52, '区块浏览器（只是可视化）', 'd-title d-center', 12);
    var fields = ['账户余额', 'Gas Used', '事件 Logs', '交易详情 / Trace'];
    var methods = ['eth_getBalance', 'eth_call', 'eth_sendRawTransaction', 'eth_getLogs'];
    fields.forEach(function (f, i) {
      var y = 66 + i * 40;
      var fHi = i === 0 ? ' data-hi="1"' : (i === 3 ? ' data-hi="5"' : '');
      out += G('data-at="0"' + fHi,
        R(34, y, 222, 32, 'd-db') + T(45, y + 21, f, 'd-tx', 12));
      out += G('data-at="' + (i + 1) + '"', A(258, y + 16, 384, y + 16, 'd-flow'));
    });
    out += R(388, 30, 272, 200, 'd-frame') + T(524, 52, '执行节点 · JSON-RPC', 'd-title d-center', 12);
    methods.forEach(function (m, i) {
      var y = 66 + i * 40;
      var hiAt = i === 1 ? 2 : (i === 2 ? 3 : (i === 3 ? 4 : 0));
      out += G('data-at="0"' + (hiAt ? ' data-hi="' + hiAt + '"' : ''),
        R(402, y, 244, 32, 'd-db') + T(413, y + 21, m, 'd-tx', 11));
    });
    out += G('data-at="2" data-until="2"', T(340, 248, 'eth_call：只读、不花钱、可模拟 —— 调试合约首选', 'd-ta d-center', 12));
    out += G('data-at="3" data-until="3"', T(340, 248, 'eth_sendRawTransaction：写入，要签名、要 gas、要等确认', 'd-terr d-center', 12));
    out += G('data-at="4" data-until="4"', T(340, 248, 'eth_getLogs：按合约地址 + topic 过滤事件，索引服务的基础', 'd-ta d-center', 12));
    out += G('data-at="5" data-until="5"', T(340, 248, '浏览器里每个字段背后都是一次 RPC 调用；看懂方法，才看得懂数据', 'd-tok d-center', 12));

    DEMOS['1-6'] = [{
      id: 'rpc',
      title: '浏览器上的字段，是从哪个 RPC 方法来的',
      caption: '左字段 → 右方法',
      speed: 1700,
      steps: [
        '左边是区块浏览器的字段，右边是执行节点暴露的 JSON-RPC 方法。',
        '「账户余额」对应 eth_getBalance(address, block)；浏览器只是把返回值格式化。',
        'eth_call 是只读调用：在本地模拟执行，不产生交易、不花钱，调试合约最常用。',
        'eth_sendRawTransaction 才是写入：需要已签名的原始交易、消耗 gas，并等待打包确认。',
        'eth_getLogs 按地址和 topic 过滤事件日志，区块浏览器、索引器（The Graph 等）都建在它上面。',
        '自己动手时不必跑全节点，但要知道每个字段来自哪个方法，才能判断「这个数字准不准、是不是最新的」。'
      ],
      svg: SVG(262, out)
    }];
  })();

  /* ---------- 1-7 钱包形态 ---------- */
  (function () {
    var out = '';
    var cols = [
      { x: 18, t: 'EOA', d: '1 把私钥 = 1 个地址' },
      { x: 183, t: '合约钱包', d: '验证逻辑写成代码' },
      { x: 348, t: '多签 / MPC', d: 'M-of-N 才执行' },
      { x: 513, t: '硬件钱包', d: '签名隔离在芯片里' }
    ];
    cols.forEach(function (c) {
      out += R(c.x, 38, 149, 168, 'd-frame');
      out += T(c.x + 74, 30, c.t, 'd-title d-center', 13);
      out += G('data-at="0"', C(c.x + 74, 88, 16, 'd-dot') + T(c.x + 74, 122, c.d, 'd-ts d-center', 11));
    });
    out += G('data-at="1"', R(28, 142, 129, 50, 'd-db') + T(92, 163, '私钥丢了 = 资产没了', 'd-terr d-center', 11) +
      T(92, 181, '没有任何找回通道', 'd-terr d-center', 11));
    out += G('data-at="2"', R(193, 142, 129, 50, 'd-dba') + T(257, 163, '限额 · 社交恢复', 'd-ta d-center', 11) +
      T(257, 181, '批量 · passkey 登录', 'd-ta d-center', 11));
    out += G('data-at="3"', C(383, 168, 7, 'd-dot') + C(403, 168, 7, 'd-dot') + C(423, 168, 7, 'd-dot') +
      T(422, 190, '2 / 3 ✓', 'd-tok d-center', 11));
    out += G('data-at="4"', R(523, 138, 129, 58, 'd-dbok') + T(587, 158, '设备内签名', 'd-tok d-center', 11) +
      T(587, 177, '私钥不出设备', 'd-tok d-center', 11));
    out += G('data-at="5"', T(340, 232, '权衡始终围绕两件事：谁保管密钥？出了问题谁能撤销？', 'd-ta d-center', 12));
    out += G('data-at="5"', T(340, 254, '硬件钱包只保护签名环节 —— 盲签一份恶意授权，它照样会签', 'd-terr d-center', 12));

    DEMOS['1-7'] = [{
      id: 'wallets',
      title: '四种钱包，四种「谁保管密钥」的答案',
      caption: '从左到右看安全边界',
      speed: 1700,
      steps: [
        '四种形态：EOA、合约钱包（智能账户）、多签 / MPC、硬件钱包。差别不在界面，而在密钥放哪、谁能撤销。',
        'EOA：一个私钥控制一个地址，最简单也最脆弱 —— 私钥丢了没有任何找回通道。',
        '合约钱包把验证逻辑写成代码，可以做每日限额、社交恢复、批量交易、passkey 登录，是第 5 阶段账户抽象的主角。',
        '多签要 M-of-N 把钥匙齐了才执行（如 Safe 2/3），消除单点故障；MPC / 阈值签名把密钥拆片，链上看起来仍是一次普通签名。',
        '硬件钱包把签名隔离在安全芯片里，私钥不出设备，适合长期大额存放。',
        '但硬件钱包防不住「盲签」：你亲手签下一份恶意授权，设备照样执行。所以每次签名都要看清内容。'
      ],
      svg: SVG(268, out)
    }];
  })();

  /* ---------------- 播放引擎 ---------------- */
  var state = new Map();
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function total(el) { var st = state.get(el); return st ? st.demo.steps.length : 0; }

  function paint(el, step) {
    var st = state.get(el);
    if (!st) return;
    st.step = step;
    var svg = el.querySelector('.demo-svg');
    if (!svg) return;
    Array.prototype.forEach.call(svg.querySelectorAll('[data-at]'), function (n) {
      var at = Number(n.getAttribute('data-at'));
      var until = n.hasAttribute('data-until') ? Number(n.getAttribute('data-until')) : Infinity;
      n.classList.toggle('on', step >= at && step <= until);
    });
    Array.prototype.forEach.call(svg.querySelectorAll('[data-hi]'), function (n) {
      n.classList.toggle('is-hi', step === Number(n.getAttribute('data-hi')));
    });
    Array.prototype.forEach.call(svg.querySelectorAll('[data-err]'), function (n) {
      n.classList.toggle('is-err', step >= Number(n.getAttribute('data-err')));
    });
    var text = el.querySelector('.demo-step-text');
    if (text) text.textContent = st.demo.steps[step] || '';
    var no = el.querySelector('.demo-step-no');
    if (no) no.textContent = '第 ' + (step + 1) + ' / ' + st.demo.steps.length + ' 步';
    var count = el.querySelector('.demo-count');
    if (count) count.textContent = (step + 1) + ' / ' + st.demo.steps.length;
    Array.prototype.forEach.call(el.querySelectorAll('[data-demo-step]'), function (d) {
      d.classList.toggle('current', Number(d.getAttribute('data-demo-step')) === step);
    });
    var playBtn = el.querySelector('[data-demo-action="play"]');
    if (playBtn) playBtn.textContent = st.playing ? '⏸ 暂停' : '▶ 播放';
  }

  function pause(el) {
    var st = state.get(el);
    if (!st) return;
    clearInterval(st.timer);
    st.timer = null;
    st.playing = false;
  }
  function play(el) {
    var st = state.get(el);
    if (!st) return;
    pause(el);
    st.playing = true;
    st.timer = setInterval(function () {
      paint(el, (st.step + 1) % st.demo.steps.length);
    }, st.demo.speed || 1700);
    paint(el, st.step);
  }
  function setStep(el, step) {
    var n = total(el);
    if (!n) return;
    pause(el);
    paint(el, ((step % n) + n) % n);
  }

  function unmountAll() {
    state.forEach(function (st, el) {
      clearInterval(st.timer);
      var btn = el.querySelector('[data-demo-action="play"]');
      if (btn) btn.textContent = '▶ 播放';
    });
    state.clear();
  }

  function markup(secId) {
    var list = DEMOS[secId];
    if (!list || !list.length) return '';
    var html = '<h2 class="section-title">动画讲解 <span class="demo-title-hint">可播放 / 暂停 / 单步</span></h2>';
    list.forEach(function (d, i) {
      html += '<section class="demo" data-demo="' + esc(secId + ':' + i) + '">' +
        '<div class="demo-head"><b>' + esc(d.title) + '</b><span>' + esc(d.caption || '') + '</span></div>' +
        '<div class="demo-stage">' + d.svg + '</div>' +
        '<div class="demo-controls">' +
        '<button type="button" data-demo-action="play">▶ 播放</button>' +
        '<button type="button" data-demo-action="prev">‹ 上一步</button>' +
        '<button type="button" data-demo-action="next">下一步 ›</button>' +
        '<button type="button" data-demo-action="reset">↺ 重播</button>' +
        '<span class="demo-count">1 / ' + d.steps.length + '</span>' +
        '<span class="demo-dots">' + d.steps.map(function (_, k) {
          return '<button type="button" data-demo-step="' + k + '" aria-label="第 ' + (k + 1) + ' 步"></button>';
        }).join('') + '</span>' +
        '</div>' +
        '<div class="demo-step"><b class="demo-step-no"></b><span class="demo-step-text"></span></div>' +
        '</section>';
    });
    return html;
  }

  function mount(root, secId) {
    unmountAll();
    var list = DEMOS[secId] || [];
    Array.prototype.forEach.call(root.querySelectorAll('.demo'), function (el, i) {
      if (!list[i]) return;
      state.set(el, { demo: list[i], step: 0, playing: false, timer: null });
      paint(el, 0);
      if (!reduceMotion) play(el);
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-demo-action]');
    var dot = e.target.closest('[data-demo-step]');
    if (!btn && !dot) return;
    var el = (btn || dot).closest('.demo');
    if (!el || !state.has(el)) return;
    var st = state.get(el);
    if (dot) { setStep(el, Number(dot.getAttribute('data-demo-step'))); return; }
    var action = btn.getAttribute('data-demo-action');
    if (action === 'play') {
      if (st.playing) { pause(el); paint(el, st.step); }
      else play(el);
      var b = el.querySelector('[data-demo-action="play"]');
      if (b) b.textContent = st.playing ? '⏸ 暂停' : '▶ 播放';
    } else if (action === 'prev') setStep(el, st.step - 1);
    else if (action === 'next') setStep(el, st.step + 1);
    else if (action === 'reset') { setStep(el, 0); play(el); paint(el, 0); }
  });

  window.WEB3_DEMOS = DEMOS;
  window.WEB3_DEMO_API = { markup: markup, mount: mount, unmountAll: unmountAll };
})();

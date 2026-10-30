#!/usr/bin/env node
/**
 * 图表宽度体检：估算每张 mermaid flowchart 在「同一 rank」上的节点数量。
 *
 * 背景：mermaid 的 dagre 布局会把同一层的节点横向排开，实测超过 4 个节点
 * 就会超出卡片宽度被裁切。这里用「最长路径分层」粗略还原 rank，把宽图揪出来，
 * 避免靠逐张截图目检漏掉。
 *
 * 用法：node scripts/kotlin/figcheck.cjs [阈值]
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const DATA = path.join(ROOT, 'src', 'data', 'knowledge.json');
const LIMIT = Number(process.argv[2] || 4);
const DEPTH = Number(process.argv[3] || 4);

const data = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const items = data.kotlin || [];

/** 从 mermaid 源码里抽边和节点 */
function parseFlow(code) {
  const edges = [];
  const nodes = new Map(); // id -> label 长度
  const lines = code.split('\n').map((l) => l.trim()).filter(Boolean);
  const skip = /^(flowchart|graph|subgraph|end|classDef|class |style |linkStyle|direction|%%|sequenceDiagram|participant|note |state |section )/i;

  // 节点声明：A["x"] / B(x) / C{x} / D([x]) / E>]x]
  const declRe = /([A-Za-z_][\w]*)\s*(\[[^\]]*\]|\([^)]*\)|\{[^}]*\}|\(\[[^\]]*\]\)|\[\([^)]*\)\])/g;

  for (const line of lines) {
    if (skip.test(line)) continue;

    // 第一步：把标签内容记下来，并从行里剥掉，只留 "A --> B --> C" 的骨架。
    // 必须剥掉，否则标签里的标识符（getValue / apply / await / flow）会被当成节点。
    let skeleton = line.replace(declRe, (full, id, body) => {
      if (!nodes.has(id)) {
        const text = body.replace(/^[\[\(\{]+|[\]\)\}]+$/g, '').replace(/&quot;|"/g, '');
        nodes.set(id, text.replace(/<br\s*\/?>/gi, '').length);
      }
      return id;
    });
    // 箭头上的文字标签 -->|xxx| 也要剥掉
    skeleton = skeleton.replace(/\|[^|]*\|/g, '');

    // 第二步：在骨架上找边（支持链式 A --> B --> C）
    const parts = skeleton.split(/\s*(-{2,}>|={2,}>|-\.->|-{3}|={3})\s*/);
    if (parts.length < 3) {
      // 没有箭头，可能是单独的节点声明
      for (const t of skeleton.match(/[A-Za-z_][\w]*/g) || []) if (!nodes.has(t)) nodes.set(t, 0);
      continue;
    }
    let prev = null;
    for (let i = 0; i < parts.length; i++) {
      if (i % 2 === 0) {
        // 节点段，可能是 "A" 或 "A & B"
        const ids = (parts[i].match(/[A-Za-z_][\w]*/g) || []);
        for (const id of ids) if (!nodes.has(id)) nodes.set(id, 0);
        if (prev) for (const id of ids) if (id !== prev) edges.push([prev, id]);
        if (ids.length) prev = ids[ids.length - 1];
      }
    }
  }
  return { edges, nodes };
}

/** 最长路径分层（拓扑 + DP），环则跳过 */
function layer(edges, nodes) {
  const ids = [...nodes.keys()];
  const indeg = new Map(ids.map((i) => [i, 0]));
  const adj = new Map(ids.map((i) => [i, []]));
  for (const [a, b] of edges) {
    if (!adj.has(a) || !adj.has(b)) continue;
    adj.get(a).push(b);
    indeg.set(b, indeg.get(b) + 1);
  }
  const rank = new Map(ids.map((i) => [i, 0]));
  const q = ids.filter((i) => indeg.get(i) === 0);
  if (!q.length) return null; // 有环
  let seen = 0;
  const deg = new Map(indeg);
  while (q.length) {
    const n = q.shift();
    seen++;
    for (const nx of adj.get(n)) {
      rank.set(nx, Math.max(rank.get(nx), rank.get(n) + 1));
      deg.set(nx, deg.get(nx) - 1);
      if (deg.get(nx) === 0) q.push(nx);
    }
  }
  if (seen !== ids.length) return null; // 有环
  const buckets = new Map();
  for (const [id, r] of rank) {
    if (!buckets.has(r)) buckets.set(r, []);
    buckets.get(r).push(id);
  }
  return { rank, buckets };
}

let bad = 0;
let total = 0;
for (const it of items) {
  const blocks = [...(it.detail || '').matchAll(/```mermaid\n([\s\S]*?)```/g)];
  blocks.forEach((b, bi) => {
    const code = b[1];
    const kind = (code.trim().split('\n')[0] || '').trim();
    if (!/^(flowchart|graph)/i.test(kind)) return;
    total++;
    const { edges, nodes } = parseFlow(code);
    const lay = layer(edges, nodes);
    const tag = `${it.seq} 图${bi + 1}`;
    if (!lay) {
      console.log(`? ${tag} 含环或无法分层，跳过`);
      return;
    }
    const rows = [...lay.buckets.entries()].sort((a, b) => a[0] - b[0]);
    const nodesPerRank = Math.max(...rows.map((r) => r[1].length));
    const depth = rows.length;
    // 方向决定哪个是宽度：LR 的 rank 是列（越深越宽），TD 的 rank 是行（节点多才宽）
    const vertical = /^(flowchart|graph)\s+(TD|TB|BT)/i.test(kind);
    const width = vertical ? nodesPerRank : depth;
    const probs = [];
    if (width > LIMIT) {
      const detail = rows
        .filter((r) => r[1].length > 1)
        .map((r) => `rank${r[0]}: ${r[1].length}个 [${r[1].join(' ')}]`)
        .join(' | ');
      probs.push(
        vertical
          ? `TD 单行最多 ${nodesPerRank} 节点（${detail}）`
          : `LR 横排 ${depth} 列`
      );
    }
    if (probs.length) {
      bad++;
      console.log(`✗ ${tag} —— ${probs.join('；')}`);
    }
  });
}

console.log(`\n共检查 ${total} 张 flowchart，超宽 ${bad} 张（阈值 >${LIMIT} 节点/行）`);

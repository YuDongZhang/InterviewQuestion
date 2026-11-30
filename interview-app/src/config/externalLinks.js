// 独立教程 / 外部页面的侧栏入口。
//
// 这些页面不走 categories.json：没有数据分片、不参与 split-data 与 check-data 的分类校验，
// 也不参与 hash 直达逻辑。它们只是「挂在某个模式侧栏里的链接」，点开就是另一个页面。
// 这样新增一门独立课程不需要碰数据流水线。
//
// href 用 web3/index.html（相对路径）而不是 /web3/：Vite dev / preview 对 /web3/ 会走 SPA
// fallback 返回主应用首页，必须指向真实文件；相对路径在子目录部署、file:// 下同样能解析。
// 跳转方式由 Sidebar 决定：默认当前页，不用 target="_blank"，见该文件注释。
export const EXTERNAL_LINKS = [
  {
    id: 'ai-course',
    label: 'AI 教程',
    hint: '从入门到精通 · 独立页面（本页打开，Ctrl/⌘ + 点击可新开标签）',
    href: 'ai-course/index.html',
    set: 'knowledge',
  },
  {
    id: 'web3',
    label: 'Web3 教程',
    hint: '从入门到精通 · 独立页面（本页打开，Ctrl/⌘ + 点击可新开标签）',
    href: 'web3/index.html',
    set: 'knowledge',
  },
  {
    id: 'car-framework',
    label: '汽车 Framework 课',
    hint: '千里马课程顺序精讲 · 4 阶段 79 课 · 独立页面（本页打开，Ctrl/⌘ + 点击可新开标签）',
    href: 'car-framework/index.html',
    set: 'knowledge',
  },
];

export function externalLinksFor(setId) {
  return EXTERNAL_LINKS.filter((link) => link.set === setId);
}

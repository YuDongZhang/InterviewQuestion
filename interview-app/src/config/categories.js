// 分类清单的唯一真源：categories.json
// 前端（App / Sidebar）与构建脚本（scripts/split-data.cjs）都读它，
// 避免分类名散落在多个文件里各写一份。
import config from './categories.json';

export const SETS = config;
export const SET_IDS = Object.keys(config);

/** 侧栏要显示的分类（含纯组件分类，如 animations） */
export function sidebarCategories(setId) {
  const set = config[setId];
  if (!set) return [];
  return set.categories.filter((c) => !c.hidden);
}

/** 有数据文件的分类：只排除纯组件（animations）；hidden 只是侧栏不显示，文件照样存在 */
export function dataCategories(setId) {
  const set = config[setId];
  if (!set) return [];
  return set.categories.filter((c) => c.kind !== 'component');
}

/** 该分类是否走数据加载；animations 这类纯组件返回 false */
export function isDataCategory(setId, categoryId) {
  return dataCategories(setId).some((c) => c.id === categoryId);
}

/** 数据文件路径约定：public/data/<set>/<category>.json */
export function dataUrl(setId, categoryId) {
  return `/data/${config[setId].dir}/${categoryId}.json`;
}

export function categoryLabel(setId, categoryId) {
  const found = config[setId]?.categories.find((c) => c.id === categoryId);
  return found?.label || categoryId;
}

// 注意：flutter / framework / kotlin 在两个集合里同名。
// hash 直达沿用旧规则——优先落到「知识学习」，所以判定顺序必须是 knowledge 先。

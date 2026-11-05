// 数据层：按 (集合, 分类) 懒加载，一个分类一个请求。
// 之前两个大 JSON 被静态 import，2.9 MB 数据全塞进入口包；
// 现在进站只取当前分类，其余点开才 fetch。
import { dataUrl } from '../config/categories';

const cache = new Map();
const inflight = new Map();

const keyOf = (setId, categoryId) => `${setId}/${categoryId}`;

/** 同步取已缓存的数据；没加载过返回 undefined */
export function peek(setId, categoryId) {
  return cache.get(keyOf(setId, categoryId));
}

/** 写入缓存（本地编辑后立即生效，不必等网络） */
export function put(setId, categoryId, items) {
  cache.set(keyOf(setId, categoryId), items);
}

export function has(setId, categoryId) {
  return cache.has(keyOf(setId, categoryId));
}

export function clearCache() {
  cache.clear();
  inflight.clear();
}

/** 按需加载一个分类；并发请求同一个分类只会发一次 */
export function loadCategory(setId, categoryId) {
  const key = keyOf(setId, categoryId);
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  if (inflight.has(key)) return inflight.get(key);

  const request = fetch(dataUrl(setId, categoryId), { cache: 'no-cache' })
    .then((res) => {
      if (!res.ok) throw new Error(`加载失败：${setId}/${categoryId}（HTTP ${res.status}）`);
      return res.json();
    })
    .then((items) => {
      if (!Array.isArray(items)) throw new Error(`数据格式不对：${setId}/${categoryId} 不是数组`);
      cache.set(key, items);
      inflight.delete(key);
      return items;
    })
    .catch((err) => {
      inflight.delete(key);
      throw err;
    });

  inflight.set(key, request);
  return request;
}

/** 只提交被改的那一个分类，不再整包上传 */
export async function saveCategory(setId, categoryId, items) {
  put(setId, categoryId, items);

  const res = await fetch('/api/save-category', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ set: setId, category: categoryId, items }),
  });

  let payload = null;
  try {
    payload = await res.json();
  } catch {
    // 服务端没返回 JSON 时保持 payload 为 null
  }
  if (!res.ok) throw new Error(payload?.error || `保存失败（HTTP ${res.status}）`);
  return payload;
}

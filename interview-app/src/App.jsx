import React, { useCallback, useEffect, useState } from 'react';
import Sidebar from './components/Sidebar';
import QuestionList from './components/QuestionList';
import AnimationList from './components/AnimationList';
import AiCourseView from './components/AiCourseView';
import { isDataCategory } from './config/categories';
import { loadCategory, peek, put, saveCategory } from './data/store';

// 支持 #ai 直达、#sec-0-3 直达某一节、#demo-kv 直达某个演示，省得每次都点一遍侧栏
const hashRaw = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '';
const isSectionHash = /^sec-\d+-\d+$/.test(hashRaw);
const isDemoHash = /^demo-[\w-]+$/.test(hashRaw);
// flutter / framework / kotlin 在题库和知识库里同名，历史行为是优先落到「知识学习」，顺序不能反
const isKnowledgeHash = isDataCategory('knowledge', hashRaw);
const isQuestionsHash = isDataCategory('questions', hashRaw) || hashRaw === 'animations';
const startInKnowledge = isKnowledgeHash || isSectionHash || isDemoHash;
const startCategory = isSectionHash || isDemoHash ? 'ai' : hashRaw;
// 命中了某个分类就直接落到那个分类，没命中（比如空 hash）才退回默认的 android
const startHitCategory = startInKnowledge || isQuestionsHash;

const NEW_ITEM = { question: '新题目', answer: '', detail: '' };

/** 一个分类的数据：命中缓存同步出结果，没命中才发请求 */
function useCategory(setId, categoryId) {
  const key = `${setId}/${categoryId}`;
  const isData = isDataCategory(setId, categoryId);

  const [loaded, setLoaded] = useState({});
  const [failure, setFailure] = useState(null); // { key, message }
  const [retryToken, setRetryToken] = useState(0);

  // 这些都在渲染期算出来，不靠 effect 里 setState 同步状态
  const items = isData ? loaded[key] ?? peek(setId, categoryId) ?? null : null;
  const error = failure && failure.key === key ? new Error(failure.message) : null;
  const loading = isData && items === null && !error;

  useEffect(() => {
    if (!isData) return undefined;
    if (peek(setId, categoryId)) return undefined;

    let alive = true;
    loadCategory(setId, categoryId)
      .then((data) => {
        if (alive) setLoaded((prev) => ({ ...prev, [key]: data }));
      })
      .catch((err) => {
        if (alive) setFailure({ key, message: err.message });
      });
    return () => {
      alive = false;
    };
  }, [setId, categoryId, isData, key, retryToken]);

  const commit = useCallback(
    (next) => {
      put(setId, categoryId, next);
      setLoaded((prev) => ({ ...prev, [key]: next }));
    },
    [setId, categoryId, key]
  );

  const retry = useCallback(() => {
    setFailure(null);
    setRetryToken((n) => n + 1);
  }, []);

  return { items, commit, error, loading, retry };
}

function App() {
  const [mode, setMode] = useState(startInKnowledge ? 'knowledge' : 'questions');
  const [activeCategory, setActiveCategory] = useState(startHitCategory ? startCategory : 'android');
  const { items, commit, error, loading, retry } = useCategory(mode, activeCategory);

  // 增 / 删 / 改 / 批删 / 插入都走这一条路：改内存、写缓存、只提交这一个分类
  const mutate = useCallback(
    (updater) => {
      if (!items) return;
      const next = updater(items);
      commit(next);
      saveCategory(mode, activeCategory, next).catch((err) => {
        console.error('保存失败', err);
        alert(`保存失败：${err.message}`);
      });
    },
    [items, mode, activeCategory, commit]
  );

  const handleUpdateQuestion = (index, updated) =>
    mutate((list) => list.map((it, i) => (i === index ? updated : it)));

  const handleAddQuestion = () => mutate((list) => [{ ...NEW_ITEM }, ...list]);

  const handleInsertQuestion = (index) =>
    mutate((list) => {
      const next = [...list];
      next.splice(index + 1, 0, { ...NEW_ITEM });
      return next;
    });

  const handleDeleteQuestion = (index) => {
    if (!window.confirm('确定要删除这道题吗？')) return;
    mutate((list) => list.filter((_, i) => i !== index));
  };

  const handleBatchDelete = (indices) => {
    if (indices.length === 0) return;
    if (!window.confirm(`确定要删除选中的 ${indices.length} 道题目吗？`)) return;
    mutate((list) => list.filter((_, i) => !indices.includes(i)));
  };

  const renderContent = () => {
    if (error) {
      return (
        <div className="empty-state">
          <p>{error.message}</p>
          <button type="button" className="add-btn" onClick={retry} style={{ marginTop: '1rem' }}>
            重新加载
          </button>
        </div>
      );
    }
    if (activeCategory === 'animations') return <AnimationList />;
    if (loading && !items) return <div className="empty-state">加载中...</div>;
    if (activeCategory === 'ai') return <AiCourseView items={items || []} />;
    return (
      <QuestionList
        questions={items}
        category={activeCategory}
        onUpdateQuestion={handleUpdateQuestion}
        onAddQuestion={handleAddQuestion}
        onDeleteQuestion={handleDeleteQuestion}
        onBatchDelete={handleBatchDelete}
        onInsertQuestion={handleInsertQuestion}
      />
    );
  };

  return (
    <div className="app-container">
      <Sidebar
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        mode={mode}
        onSwitchMode={(newMode) => {
          if (newMode === mode) return;
          setMode(newMode);
          setActiveCategory(newMode === 'knowledge' ? 'flutter' : 'android');
        }}
      />
      <main className="main-content">{renderContent()}</main>
    </div>
  );
}

export default App;

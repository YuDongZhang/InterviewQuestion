import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import QuestionList from './components/QuestionList';
import AnimationList from './components/AnimationList';
import AiCourseView from './components/AiCourseView';
import defaultQuestionsData from './data/questions.json';
import defaultKnowledgeData from './data/knowledge.json';

const KNOWLEDGE_CATEGORIES = ['flutter', 'framework', 'kotlin', 'compose', 'go', 'ai', 'java'];

// 支持 #ai 直达、#sec-0-3 直达某一节、#demo-kv 直达某个演示，省得每次都点一遍侧栏
const hashRaw = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '';
const isSectionHash = /^sec-\d+-\d+$/.test(hashRaw);
const isDemoHash = /^demo-[\w-]+$/.test(hashRaw);
const startInKnowledge = KNOWLEDGE_CATEGORIES.includes(hashRaw) || isSectionHash || isDemoHash;
const startCategory = isSectionHash || isDemoHash ? 'ai' : hashRaw;

function App() {
  const [mode, setMode] = useState(startInKnowledge ? 'knowledge' : 'questions'); // 'questions' or 'knowledge'
  const [activeCategory, setActiveCategory] = useState(startInKnowledge ? startCategory : 'android');
  const [questionsData, setQuestionsData] = useState(defaultQuestionsData);
  const [knowledgeData, setKnowledgeData] = useState(defaultKnowledgeData);

  // Save to file system via API
  const saveQuestions = async (newData) => {
    console.log('Saving questions...', newData);
    try {
      const response = await fetch('/api/save-questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newData),
      });
      const result = await response.json();
      console.log('Save result:', result);
      if (!response.ok) {
        throw new Error(result.error || 'Failed to save');
      }
    } catch (error) {
      console.error('Failed to save questions:', error);
      alert('保存失败，请检查控制台');
    }
  };

  // Save knowledge to file system via API
  const saveKnowledge = async (newData) => {
    console.log('Saving knowledge...', newData);
    try {
      const response = await fetch('/api/save-knowledge', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newData),
      });
      const result = await response.json();
      console.log('Save result:', result);
      if (!response.ok) {
        throw new Error(result.error || 'Failed to save');
      }
    } catch (error) {
      console.error('Failed to save knowledge:', error);
      alert('保存失败，请检查控制台');
    }
  };

  const currentData = mode === 'questions' ? questionsData : knowledgeData;
  const currentQuestions = currentData[activeCategory] || [];

  const handleUpdateQuestion = (index, updatedQuestion) => {
    const newQuestions = [...currentQuestions];
    newQuestions[index] = updatedQuestion;
    if (mode === 'questions') {
      const newData = {
        ...questionsData,
        [activeCategory]: newQuestions
      };
      setQuestionsData(newData);
      saveQuestions(newData);
    } else {
      const newData = {
        ...knowledgeData,
        [activeCategory]: newQuestions
      };
      setKnowledgeData(newData);
      saveKnowledge(newData);
    }
  };

  const handleAddQuestion = () => {
    const newQuestion = {
      question: "新题目",
      answer: "",
      detail: ""
    };
    if (mode === 'questions') {
      const newData = {
        ...questionsData,
        [activeCategory]: [newQuestion, ...currentQuestions]
      };
      setQuestionsData(newData);
      saveQuestions(newData);
    } else {
      const newData = {
        ...knowledgeData,
        [activeCategory]: [newQuestion, ...currentQuestions]
      };
      setKnowledgeData(newData);
      saveKnowledge(newData);
    }
  };

  const handleDeleteQuestion = (index) => {
    if (window.confirm('确定要删除这道题吗？')) {
      const newQuestions = currentQuestions.filter((_, i) => i !== index);
      if (mode === 'questions') {
        const newData = {
          ...questionsData,
          [activeCategory]: newQuestions
        };
        setQuestionsData(newData);
        saveQuestions(newData);
      } else {
        const newData = {
          ...knowledgeData,
          [activeCategory]: newQuestions
        };
        setKnowledgeData(newData);
        saveKnowledge(newData);
      }
    }
  };

  const handleBatchDelete = (indices) => {
    if (indices.length === 0) return;
    if (window.confirm(`确定要删除选中的 ${indices.length} 道题目吗？`)) {
      const newQuestions = currentQuestions.filter((_, i) => !indices.includes(i));
      if (mode === 'questions') {
        const newData = {
          ...questionsData,
          [activeCategory]: newQuestions
        };
        setQuestionsData(newData);
        saveQuestions(newData);
      } else {
        const newData = {
          ...knowledgeData,
          [activeCategory]: newQuestions
        };
        setKnowledgeData(newData);
        saveKnowledge(newData);
      }
    }
  };

  const handleInsertQuestion = (index) => {
    const newQuestion = {
      question: "新题目",
      answer: "",
      detail: ""
    };
    const newQuestions = [...currentQuestions];
    newQuestions.splice(index + 1, 0, newQuestion);
    if (mode === 'questions') {
      const newData = {
        ...questionsData,
        [activeCategory]: newQuestions
      };
      setQuestionsData(newData);
      saveQuestions(newData);
    } else {
      const newData = {
        ...knowledgeData,
        [activeCategory]: newQuestions
      };
      setKnowledgeData(newData);
      saveKnowledge(newData);
    }
  };

  return (
    <div className="app-container">
      <Sidebar
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        mode={mode}
        onSwitchMode={(newMode) => {
          setMode(newMode);
          // Reset category when switching modes
          if (newMode === 'knowledge') {
            setActiveCategory('flutter');
          } else {
            setActiveCategory('android');
          }
        }}
      />
      <main className="main-content">
        {activeCategory === 'animations' ? (
          <AnimationList />
        ) : activeCategory === 'ai' ? (
          <AiCourseView items={currentQuestions} />
        ) : (
          <QuestionList
            questions={currentQuestions}
            category={activeCategory}
            onUpdateQuestion={handleUpdateQuestion}
            onAddQuestion={handleAddQuestion}
            onDeleteQuestion={handleDeleteQuestion}
            onBatchDelete={handleBatchDelete}
            onInsertQuestion={handleInsertQuestion}
          />
        )}
      </main>
    </div>
  );
}

export default App;

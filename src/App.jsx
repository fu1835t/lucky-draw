import { useEffect, useMemo, useState } from 'react';
import Navbar from './components/Navbar';
import ListManager from './components/ListManager';
import LuckyDraw from './components/LuckyDraw';
import AutoGrouping from './components/AutoGrouping';
import {
  createId,
  createMembersFromNames,
  loadAppState,
  saveAppState,
} from './utils/storage';

export default function App() {
  const [appState, setAppState] = useState(() => loadAppState());
  const [activeTab, setActiveTab] = useState('draw'); // 'lists' | 'draw' | 'group'

  useEffect(() => {
    saveAppState(appState);
  }, [appState]);

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-theme',
      appState.preferences.theme
    );
    document.documentElement.setAttribute(
      'data-stage',
      appState.preferences.stageMode ? 'true' : 'false'
    );
  }, [appState.preferences.theme, appState.preferences.stageMode]);

  const activeList = useMemo(
    () =>
      appState.lists.find((l) => l.id === appState.activeListId) ||
      appState.lists[0],
    [appState.lists, appState.activeListId]
  );

  const handleSelectList = (listId) => {
    setAppState((prev) => ({
      ...prev,
      activeListId: listId,
    }));
  };

  const handleCreateList = (name) => {
    const newList = {
      id: createId('list'),
      name,
      members: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setAppState((prev) => ({
      ...prev,
      activeListId: newList.id,
      lists: [...prev.lists, newList],
    }));
  };

  const handleRenameList = (listId, newName) => {
    setAppState((prev) => ({
      ...prev,
      lists: prev.lists.map((l) =>
        l.id === listId ? { ...l, name: newName, updatedAt: Date.now() } : l
      ),
    }));
  };

  const handleDuplicateList = (listId) => {
    setAppState((prev) => {
      const source = prev.lists.find((l) => l.id === listId);
      if (!source) return prev;
      const cloned = {
        id: createId('list'),
        name: `${source.name}（複本）`,
        members: createMembersFromNames(source.members.map((m) => m.name)).map(
          (m, idx) => ({ ...m, enabled: source.members[idx].enabled })
        ),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      return {
        ...prev,
        activeListId: cloned.id,
        lists: [...prev.lists, cloned],
      };
    });
  };

  const handleDeleteList = (listId) => {
    setAppState((prev) => {
      if (prev.lists.length <= 1) return prev;
      const nextLists = prev.lists.filter((l) => l.id !== listId);
      const nextActiveId =
        prev.activeListId === listId ? nextLists[0].id : prev.activeListId;
      const nextExcluded = { ...prev.excludedFromPoolIdsByList };
      delete nextExcluded[listId];
      const nextGrouping = { ...prev.groupingStateByList };
      delete nextGrouping[listId];

      return {
        ...prev,
        activeListId: nextActiveId,
        lists: nextLists,
        excludedFromPoolIdsByList: nextExcluded,
        groupingStateByList: nextGrouping,
      };
    });
  };

  const handleUpdateMembers = (listId, nextMembers) => {
    setAppState((prev) => {
      const validIds = new Set(nextMembers.map((m) => m.id));
      const existingExcluded = prev.excludedFromPoolIdsByList[listId] || [];
      return {
        ...prev,
        lists: prev.lists.map((l) =>
          l.id === listId
            ? { ...l, members: nextMembers, updatedAt: Date.now() }
            : l
        ),
        excludedFromPoolIdsByList: {
          ...prev.excludedFromPoolIdsByList,
          [listId]: existingExcluded.filter((id) => validIds.has(id)),
        },
      };
    });
  };

  const handleRecordDraw = (entry) => {
    setAppState((prev) => {
      const prevExcluded = prev.excludedFromPoolIdsByList[entry.listId] || [];
      const nextExcluded = entry.noRepeat
        ? Array.from(
            new Set([...prevExcluded, ...entry.winners.map((w) => w.id)])
          )
        : prevExcluded;

      return {
        ...prev,
        drawHistory: [entry, ...prev.drawHistory],
        excludedFromPoolIdsByList: {
          ...prev.excludedFromPoolIdsByList,
          [entry.listId]: nextExcluded,
        },
      };
    });
  };

  const handleRestoreWinner = (listId, historyId, winnerId) => {
    setAppState((prev) => {
      const prevExcluded = prev.excludedFromPoolIdsByList[listId] || [];
      return {
        ...prev,
        excludedFromPoolIdsByList: {
          ...prev.excludedFromPoolIdsByList,
          [listId]: prevExcluded.filter((id) => id !== winnerId),
        },
        drawHistory: prev.drawHistory
          .map((item) => {
            if (item.id !== historyId) return item;
            return {
              ...item,
              winners: item.winners.filter((w) => w.id !== winnerId),
            };
          })
          .filter((item) => item.winners.length > 0),
      };
    });
  };

  const handleResetPool = (listId) => {
    setAppState((prev) => ({
      ...prev,
      excludedFromPoolIdsByList: {
        ...prev.excludedFromPoolIdsByList,
        [listId]: [],
      },
    }));
  };

  const handleClearHistory = (listId) => {
    setAppState((prev) => ({
      ...prev,
      drawHistory: prev.drawHistory.filter((item) => item.listId !== listId),
      excludedFromPoolIdsByList: {
        ...prev.excludedFromPoolIdsByList,
        [listId]: [],
      },
    }));
  };

  const handleSaveGroups = (listId, groups) => {
    setAppState((prev) => ({
      ...prev,
      groupingStateByList: {
        ...prev.groupingStateByList,
        [listId]: { groups },
      },
    }));
  };

  const togglePreference = (key) => {
    setAppState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        [key]:
          key === 'theme'
            ? prev.preferences.theme === 'dark'
              ? 'light'
              : 'dark'
            : !prev.preferences[key],
      },
    }));
  };

  return (
    <div className="app-shell">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        lists={appState.lists}
        activeListId={activeList.id}
        onSelectList={handleSelectList}
        preferences={appState.preferences}
        onToggleTheme={() => togglePreference('theme')}
        onToggleSound={() => togglePreference('soundEnabled')}
        onToggleStageMode={() => togglePreference('stageMode')}
      />

      <main className="main-content">
        {activeTab === 'lists' && (
          <ListManager
            lists={appState.lists}
            activeList={activeList}
            onSelectList={handleSelectList}
            onCreateList={handleCreateList}
            onRenameList={handleRenameList}
            onDuplicateList={handleDuplicateList}
            onDeleteList={handleDeleteList}
            onUpdateMembers={handleUpdateMembers}
          />
        )}

        {activeTab === 'draw' && (
          <LuckyDraw
            activeList={activeList}
            excludedIds={appState.excludedFromPoolIdsByList[activeList.id] || []}
            drawHistory={appState.drawHistory}
            soundEnabled={appState.preferences.soundEnabled}
            onRecordDraw={handleRecordDraw}
            onRestoreWinner={handleRestoreWinner}
            onResetPool={handleResetPool}
            onClearHistory={handleClearHistory}
            onGoToLists={() => setActiveTab('lists')}
          />
        )}

        {activeTab === 'group' && (
          <AutoGrouping
            activeList={activeList}
            savedGroups={
              appState.groupingStateByList[activeList.id]?.groups || []
            }
            soundEnabled={appState.preferences.soundEnabled}
            onSaveGroups={handleSaveGroups}
            onGoToLists={() => setActiveTab('lists')}
          />
        )}
      </main>
    </div>
  );
}

import {
  Users,
  Sparkles,
  LayoutGrid,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Dices,
} from 'lucide-react';

const TABS = [
  { id: 'lists', label: '名單管理', icon: Users },
  { id: 'draw', label: '幸運抽籤', icon: Sparkles },
  { id: 'group', label: '自動分組', icon: LayoutGrid },
];

export default function Navbar({
  activeTab,
  onTabChange,
  lists,
  activeListId,
  onSelectList,
  preferences,
  onToggleTheme,
  onToggleSound,
  onToggleStageMode,
}) {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="brand">
          <div className="brand-badge" aria-hidden="true">
            <Dices size={20} />
          </div>
          <div>
            <div className="brand-title">幸運抽籤與自動分組</div>
            <div className="brand-subtitle">活動抽獎・課堂點名・團隊分組</div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="主要功能切換">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => onTabChange(tab.id)}
              >
                <Icon size={17} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="nav-actions">
          <label className="list-pill-select" title="切換當前使用名單">
            <span className="helper-text">名單</span>
            <select
              value={activeListId}
              onChange={(e) => onSelectList(e.target.value)}
              aria-label="切換當前使用名單"
            >
              {lists.map((list) => {
                const enabledCount = list.members.filter((m) => m.enabled).length;
                return (
                  <option key={list.id} value={list.id}>
                    {list.name}（{enabledCount}/{list.members.length}）
                  </option>
                );
              })}
            </select>
          </label>

          <button
            type="button"
            className={`icon-btn ${preferences.stageMode ? 'active' : ''}`}
            onClick={onToggleStageMode}
            title="切換投影舞台大字模式"
          >
            {preferences.stageMode ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            <span>投影模式</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleSound}
            title={preferences.soundEnabled ? '關閉音效' : '開啟音效'}
            aria-label={preferences.soundEnabled ? '關閉音效' : '開啟音效'}
          >
            {preferences.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            title={preferences.theme === 'dark' ? '切換為淺色模式' : '切換為深色模式'}
            aria-label={preferences.theme === 'dark' ? '切換為淺色模式' : '切換為深色模式'}
          >
            {preferences.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </div>
    </header>
  );
}

import { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Upload,
  FileSpreadsheet,
  Sparkles,
  Copy,
  Check,
  X,
  AlertTriangle,
  Search,
  UserCheck,
  UserX,
  Edit3,
} from 'lucide-react';
import {
  parseNamesInput,
  parseCsvNames,
  getDuplicateStats,
} from '../utils/random';
import {
  SAMPLE_LIST_TEMPLATES,
  createMembersFromNames,
  downloadCsv,
} from '../utils/storage';

export default function ListManager({
  lists,
  activeList,
  onSelectList,
  onCreateList,
  onRenameList,
  onDuplicateList,
  onDeleteList,
  onUpdateMembers,
}) {
  const [newListName, setNewListName] = useState('');
  const [editingListId, setEditingListId] = useState(null);
  const [editingNameDraft, setEditingNameDraft] = useState('');

  const [batchText, setBatchText] = useState('');
  const [singleName, setSingleName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFeedback, setStatusFeedback] = useState('');
  const fileInputRef = useRef(null);

  const members = activeList?.members || [];
  const enabledCount = useMemo(
    () => members.filter((m) => m.enabled).length,
    [members]
  );

  const { duplicateNames, extraCount } = useMemo(
    () => getDuplicateStats(members),
    [members]
  );

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => m.name.toLowerCase().includes(q));
  }, [members, searchQuery]);

  const showToast = (msg) => {
    setStatusFeedback(msg);
    window.setTimeout(() => {
      setStatusFeedback((curr) => (curr === msg ? '' : curr));
    }, 3200);
  };

  const handleCreateList = (e) => {
    e.preventDefault();
    const trimmed = newListName.trim() || `新名單 ${lists.length + 1}`;
    onCreateList(trimmed);
    setNewListName('');
    showToast(`已建立名單「${trimmed}」`);
  };

  const handleStartRename = (list, e) => {
    e.stopPropagation();
    setEditingListId(list.id);
    setEditingNameDraft(list.name);
  };

  const handleSaveRename = (listId) => {
    const trimmed = editingNameDraft.trim();
    if (trimmed) {
      onRenameList(listId, trimmed);
    }
    setEditingListId(null);
  };

  const handleAddSingle = (e) => {
    e.preventDefault();
    const trimmed = singleName.trim();
    if (!trimmed) return;
    onUpdateMembers(activeList.id, [...members, ...createMembersFromNames([trimmed])]);
    setSingleName('');
  };

  const handleBatchAdd = (replaceAll = false) => {
    const names = parseNamesInput(batchText);
    if (!names.length) {
      showToast('請先在文字框輸入至少一個名稱');
      return;
    }
    const added = createMembersFromNames(names);
    const nextMembers = replaceAll ? added : [...members, ...added];
    onUpdateMembers(activeList.id, nextMembers);
    setBatchText('');
    showToast(
      replaceAll
        ? `已取代為 ${added.length} 筆名單項目`
        : `已加入 ${added.length} 筆名單項目`
    );
  };

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const names = parseCsvNames(text);
      if (!names.length) {
        showToast('CSV 檔案中未讀取到有效名單內容');
        return;
      }
      const added = createMembersFromNames(names);
      onUpdateMembers(activeList.id, [...members, ...added]);
      showToast(`已從「${file.name}」匯入 ${added.length} 筆成員`);
    } catch {
      showToast('讀取 CSV 檔案失敗，請確認檔案格式為 UTF-8');
    } finally {
      e.target.value = '';
    }
  };

  const handleLoadSample = (template) => {
    const next = createMembersFromNames(template.names);
    onUpdateMembers(activeList.id, next);
    showToast(`已載入「${template.name}」`);
  };

  const handleDeduplicate = () => {
    const seen = new Set();
    const deduped = members.filter((m) => {
      const key = m.name.trim();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const removed = members.length - deduped.length;
    onUpdateMembers(activeList.id, deduped);
    showToast(`已移除 ${removed} 筆重複項目`);
  };

  const handleToggleMember = (memberId) => {
    onUpdateMembers(
      activeList.id,
      members.map((m) => (m.id === memberId ? { ...m, enabled: !m.enabled } : m))
    );
  };

  const handleDeleteMember = (memberId) => {
    onUpdateMembers(
      activeList.id,
      members.filter((m) => m.id !== memberId)
    );
  };

  const handleSetAllEnabled = (enabled) => {
    onUpdateMembers(
      activeList.id,
      members.map((m) => ({ ...m, enabled }))
    );
  };

  const handleClearMembers = () => {
    if (!members.length) return;
    onUpdateMembers(activeList.id, []);
    showToast('已清空目前名單內容');
  };

  const handleExportCsv = () => {
    if (!members.length) return;
    const rows = [
      ['姓名', '參與狀態'],
      ...members.map((m) => [m.name, m.enabled ? '參與' : '暫停']),
    ];
    downloadCsv(`${activeList.name || '名單'}.csv`, rows);
  };

  return (
    <div className="two-col-layout">
      {/* Left Sidebar: Multi-list management */}
      <aside className="card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">已儲存名單（{lists.length}）</h2>
        </div>

        <form onSubmit={handleCreateList} style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            className="input"
            placeholder="輸入新名單名稱（如：三年甲班）"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" title="建立新名單">
            <Plus size={16} />
            <span>新增</span>
          </button>
        </form>

        <div className="saved-lists">
          {lists.map((list) => {
            const active = list.id === activeList.id;
            const listEnabled = list.members.filter((m) => m.enabled).length;
            const isEditing = editingListId === list.id;

            return (
              <div
                key={list.id}
                className={`saved-list-item ${active ? 'active' : ''}`}
                onClick={() => !isEditing && onSelectList(list.id)}
              >
                <div className="saved-list-meta">
                  {isEditing ? (
                    <div
                      style={{ display: 'flex', gap: '6px', alignItems: 'center' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        className="input"
                        style={{ padding: '4px 8px', fontSize: '0.88rem' }}
                        value={editingNameDraft}
                        onChange={(e) => setEditingNameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRename(list.id);
                          if (e.key === 'Escape') setEditingListId(null);
                        }}
                        autoFocus
                      />
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ height: '28px', padding: '0 7px' }}
                        onClick={() => handleSaveRename(list.id)}
                        aria-label="確認重新命名"
                      >
                        <Check size={14} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="saved-list-name">{list.name}</span>
                      <span className="saved-list-count">
                        參與 {listEnabled} 人 / 共 {list.members.length} 人
                      </span>
                    </>
                  )}
                </div>

                {!isEditing && (
                  <div
                    style={{ display: 'flex', gap: '4px' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ height: '28px', padding: '0 7px' }}
                      onClick={(e) => handleStartRename(list, e)}
                      title="重新命名"
                    >
                      <Edit3 size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ height: '28px', padding: '0 7px' }}
                      onClick={() => {
                        onDuplicateList(list.id);
                        showToast(`已複製「${list.name}」`);
                      }}
                      title="複製這份名單"
                    >
                      <Copy size={13} />
                    </button>
                    {lists.length > 1 && (
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ height: '28px', padding: '0 7px', color: 'var(--danger)' }}
                        onClick={() => onDeleteList(list.id)}
                        title="刪除這份名單"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '14px' }}>
          <div className="control-label" style={{ marginBottom: '8px' }}>
            快速載入範例至目前名單
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {SAMPLE_LIST_TEMPLATES.map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                className="btn btn-sm"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => handleLoadSample(tpl)}
              >
                <Sparkles size={14} />
                <span>{tpl.name}</span>
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Right Workspace: Batch import + Member editor */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">{activeList.name} — 匯入與批次新增</h2>
              <span className="helper-text">
                支援換行、逗號（, / ，）、分號或 Tab 分隔；也可直接上傳 CSV 檔案。
              </span>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt,text/csv,text/plain"
                style={{ display: 'none' }}
                onChange={handleCsvUpload}
              />
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} />
                <span>匯入 CSV / TXT</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!members.length}
                onClick={handleExportCsv}
              >
                <FileSpreadsheet size={14} />
                <span>匯出 CSV</span>
              </button>
            </div>
          </div>

          <textarea
            className="textarea"
            placeholder={'請貼上名單，每行一位或以逗號分隔，例如：\n王小明\n陳小華\n林大雄'}
            value={batchText}
            onChange={(e) => setBatchText(e.target.value)}
          />

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              marginTop: '12px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleBatchAdd(false)}
              >
                <Plus size={16} />
                <span>附加至目前名單</span>
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => handleBatchAdd(true)}
              >
                <span>覆蓋目前名單</span>
              </button>
            </div>

            {statusFeedback && (
              <span className="badge badge-primary">{statusFeedback}</span>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 className="card-title">名單成員管理</h2>
              <span className="badge badge-success">
                啟用參與 {enabledCount} 人
              </span>
              <span className="badge">總計 {members.length} 筆</span>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!members.length}
                onClick={() => handleSetAllEnabled(true)}
              >
                <UserCheck size={14} />
                <span>全部啟用</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!members.length}
                onClick={() => handleSetAllEnabled(false)}
              >
                <UserX size={14} />
                <span>全部暫停</span>
              </button>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                disabled={!members.length}
                onClick={handleClearMembers}
              >
                <Trash2 size={14} />
                <span>清空名單</span>
              </button>
            </div>
          </div>

          {extraCount > 0 && (
            <div className="alert-banner" style={{ marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={18} color="var(--warning)" />
                <span>
                  偵測到 <strong>{extraCount}</strong> 筆重複名稱（已用黃色框線標示），抽籤與分組前建議先清理。
                </span>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={handleDeduplicate}
              >
                一鍵移除重複項目
              </button>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              gap: '10px',
              marginBottom: '14px',
              flexWrap: 'wrap',
            }}
          >
            <form
              onSubmit={handleAddSingle}
              style={{ display: 'flex', gap: '8px', flex: '1 1 240px' }}
            >
              <input
                type="text"
                className="input"
                placeholder="快速單筆新增成員姓名..."
                value={singleName}
                onChange={(e) => setSingleName(e.target.value)}
              />
              <button type="submit" className="btn">
                <Plus size={16} />
                <span>新增</span>
              </button>
            </form>

            <div style={{ position: 'relative', flex: '1 1 200px' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: '11px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                type="text"
                className="input"
                style={{ paddingLeft: '34px' }}
                placeholder="搜尋名單成員..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {filteredMembers.length === 0 ? (
            <div className="empty-state">
              {members.length === 0
                ? '目前名單尚未加入任何成員，可於上方貼上名單、匯入 CSV 或載入左側範例。'
                : '找不到符合搜尋條件的成員。'}
            </div>
          ) : (
            <div className="member-grid">
              {filteredMembers.map((member, index) => {
                const isDup = duplicateNames.has(member.name.trim());
                return (
                  <div
                    key={member.id}
                    className={`member-chip ${!member.enabled ? 'disabled' : ''} ${
                      isDup ? 'duplicate' : ''
                    }`}
                  >
                    <div className="member-name-wrap">
                      <span className="helper-text" style={{ minWidth: '20px' }}>
                        {index + 1}.
                      </span>
                      <span className="member-name-text" title={member.name}>
                        {member.name}
                      </span>
                      {isDup && (
                        <span className="badge badge-warning" style={{ padding: '1px 6px' }}>
                          重複
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        className={`toggle-switch ${member.enabled ? 'on' : ''}`}
                        onClick={() => handleToggleMember(member.id)}
                        title={member.enabled ? '點擊暫停參與（請假）' : '點擊恢復參與'}
                        aria-label={`${member.name} ${member.enabled ? '參與中' : '已暫停'}`}
                      >
                        <span className="toggle-thumb" />
                      </button>

                      <button
                        type="button"
                        className="leader-btn"
                        onClick={() => handleDeleteMember(member.id)}
                        title="刪除此成員"
                        aria-label={`刪除 ${member.name}`}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

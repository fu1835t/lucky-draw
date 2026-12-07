import { useMemo, useState } from 'react';
import {
  LayoutGrid,
  Shuffle,
  Crown,
  Copy,
  Check,
  Download,
  ArrowRightLeft,
  GripVertical,
  UserPlus,
} from 'lucide-react';
import { createRandomGroups, secureRandomInt } from '../utils/random';
import { downloadCsv } from '../utils/storage';
import { playGroupSound } from '../utils/sound';

export default function AutoGrouping({
  activeList,
  savedGroups,
  soundEnabled,
  onSaveGroups,
  onGoToLists,
}) {
  const [splitMode, setSplitMode] = useState('byCount'); // 'byCount' | 'bySize'
  const [groupCount, setGroupCount] = useState(4);
  const [groupSize, setGroupSize] = useState(4);
  const [remainderStrategy, setRemainderStrategy] = useState('distribute'); // 'distribute' | 'separate'

  const [dragState, setDragState] = useState(null); // { fromGroupId, memberId }
  const [dragOverGroupId, setDragOverGroupId] = useState(null);
  const [movingMember, setMovingMember] = useState(null); // { fromGroupId, memberId }
  const [copied, setCopied] = useState(false);

  const enabledMembers = useMemo(
    () => (activeList?.members || []).filter((m) => m.enabled),
    [activeList]
  );

  const memberById = useMemo(() => {
    const map = new Map();
    enabledMembers.forEach((m) => map.set(m.id, m));
    return map;
  }, [enabledMembers]);

  // Clean groups against currently enabled members
  const normalizedGroups = useMemo(() => {
    return (savedGroups || []).map((g) => {
      const validMemberIds = g.memberIds.filter((id) => memberById.has(id));
      const validLeaderId =
        g.leaderId && validMemberIds.includes(g.leaderId) ? g.leaderId : null;
      return {
        ...g,
        memberIds: validMemberIds,
        leaderId: validLeaderId,
      };
    });
  }, [savedGroups, memberById]);

  const assignedIdSet = useMemo(() => {
    const set = new Set();
    normalizedGroups.forEach((g) => g.memberIds.forEach((id) => set.add(id)));
    return set;
  }, [normalizedGroups]);

  const unassignedMembers = useMemo(
    () => enabledMembers.filter((m) => !assignedIdSet.has(m.id)),
    [enabledMembers, assignedIdSet]
  );

  const handleGenerateGroups = () => {
    if (!enabledMembers.length) return;
    const nextGroups = createRandomGroups(enabledMembers, {
      mode: splitMode,
      count: groupCount,
      size: groupSize,
      remainderStrategy,
    });
    setMovingMember(null);
    onSaveGroups(activeList.id, nextGroups);
    playGroupSound(soundEnabled);
  };

  const handleAssignRandomLeaders = () => {
    if (!normalizedGroups.length) return;
    const next = normalizedGroups.map((g) => {
      if (!g.memberIds.length) return { ...g, leaderId: null };
      const pickedId = g.memberIds[secureRandomInt(g.memberIds.length)];
      return { ...g, leaderId: pickedId };
    });
    onSaveGroups(activeList.id, next);
    playGroupSound(soundEnabled);
  };

  const handleToggleLeader = (groupId, memberId) => {
    const next = normalizedGroups.map((g) => {
      if (g.id !== groupId) return g;
      return {
        ...g,
        leaderId: g.leaderId === memberId ? null : memberId,
      };
    });
    onSaveGroups(activeList.id, next);
  };

  const handleRenameGroup = (groupId, nextName) => {
    const next = normalizedGroups.map((g) =>
      g.id === groupId ? { ...g, name: nextName } : g
    );
    onSaveGroups(activeList.id, next);
  };

  const moveMember = (fromGroupId, toGroupId, memberId) => {
    if (!fromGroupId || !toGroupId || fromGroupId === toGroupId) return;
    const next = normalizedGroups.map((g) => {
      if (g.id === fromGroupId) {
        return {
          ...g,
          memberIds: g.memberIds.filter((id) => id !== memberId),
          leaderId: g.leaderId === memberId ? null : g.leaderId,
        };
      }
      if (g.id === toGroupId) {
        return {
          ...g,
          memberIds: [...g.memberIds, memberId],
        };
      }
      return g;
    });
    onSaveGroups(activeList.id, next);
    setMovingMember(null);
  };

  const handleDistributeUnassigned = () => {
    if (!normalizedGroups.length || !unassignedMembers.length) return;
    const next = normalizedGroups.map((g) => ({
      ...g,
      memberIds: [...g.memberIds],
    }));

    unassignedMembers.forEach((m) => {
      // Find the group with fewest members
      let minIdx = 0;
      for (let i = 1; i < next.length; i += 1) {
        if (next[i].memberIds.length < next[minIdx].memberIds.length) {
          minIdx = i;
        }
      }
      next[minIdx].memberIds.push(m.id);
    });

    onSaveGroups(activeList.id, next);
    playGroupSound(soundEnabled);
  };

  const handleCopyText = async () => {
    if (!normalizedGroups.length) return;
    const text = normalizedGroups
      .map((g, idx) => {
        const title = g.name.trim() || `第 ${idx + 1} 組`;
        const lines = g.memberIds.map((id) => {
          const member = memberById.get(id);
          if (!member) return '';
          return id === g.leaderId ? `- ${member.name}（組長）` : `- ${member.name}`;
        }).filter(Boolean);
        return `【${title}】（${lines.length} 人）\n${lines.join('\n')}`;
      })
      .join('\n\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  const handleExportCsv = () => {
    if (!normalizedGroups.length) return;
    const rows = [['組別', '成員姓名', '備註']];
    normalizedGroups.forEach((g, idx) => {
      const title = g.name.trim() || `第 ${idx + 1} 組`;
      g.memberIds.forEach((id) => {
        const member = memberById.get(id);
        if (member) {
          rows.push([title, member.name, id === g.leaderId ? '組長' : '']);
        }
      });
    });
    downloadCsv(`${activeList.name || '分組'}_分組結果.csv`, rows);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top Controls Card */}
      <section className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2 className="card-title">自動分組設定</h2>
            <span className="badge badge-primary">
              參與分組共 {enabledMembers.length} 人
            </span>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!normalizedGroups.length}
              onClick={handleAssignRandomLeaders}
            >
              <Crown size={14} />
              <span>一鍵指定每組組長</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!normalizedGroups.length}
              onClick={handleCopyText}
            >
              {copied ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
              <span>{copied ? '已複製分組文字' : '複製文字'}</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!normalizedGroups.length}
              onClick={handleExportCsv}
            >
              <Download size={14} />
              <span>匯出 CSV</span>
            </button>
          </div>
        </div>

        <div className="controls-bar">
          <div className="control-field">
            <span className="control-label">分組依據</span>
            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${splitMode === 'byCount' ? 'active' : ''}`}
                onClick={() => setSplitMode('byCount')}
              >
                指定組數
              </button>
              <button
                type="button"
                className={`segmented-btn ${splitMode === 'bySize' ? 'active' : ''}`}
                onClick={() => setSplitMode('bySize')}
              >
                指定每組人數
              </button>
            </div>
          </div>

          {splitMode === 'byCount' ? (
            <div className="control-field" style={{ maxWidth: '130px' }}>
              <label className="control-label" htmlFor="group-count-input">
                要分幾組
              </label>
              <input
                id="group-count-input"
                type="number"
                className="input"
                min={1}
                max={Math.max(1, enabledMembers.length)}
                value={groupCount}
                onChange={(e) => setGroupCount(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>
          ) : (
            <div className="control-field" style={{ maxWidth: '130px' }}>
              <label className="control-label" htmlFor="group-size-input">
                每組幾人
              </label>
              <input
                id="group-size-input"
                type="number"
                className="input"
                min={1}
                max={Math.max(1, enabledMembers.length)}
                value={groupSize}
                onChange={(e) => setGroupSize(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>
          )}

          <div className="control-field">
            <span className="control-label">無法整除時</span>
            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${remainderStrategy === 'distribute' ? 'active' : ''}`}
                onClick={() => setRemainderStrategy('distribute')}
              >
                平均分散至各組
              </button>
              <button
                type="button"
                className={`segmented-btn ${remainderStrategy === 'separate' ? 'active' : ''}`}
                onClick={() => setRemainderStrategy('separate')}
              >
                餘數另成一組
              </button>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ marginLeft: 'auto', height: '42px', padding: '0 20px' }}
            disabled={!enabledMembers.length}
            onClick={handleGenerateGroups}
          >
            {normalizedGroups.length > 0 ? <Shuffle size={17} /> : <LayoutGrid size={17} />}
            <span>{normalizedGroups.length > 0 ? '重新隨機洗牌' : '開始自動分組'}</span>
          </button>
        </div>

        {normalizedGroups.length > 0 && (
          <div className="helper-text" style={{ marginTop: '10px' }}>
            提示：可直接拖曳成員卡片到其他組別，或點擊成員右側的移動圖示換組；點擊組別名稱即可修改組名。
          </div>
        )}
      </section>

      {normalizedGroups.length > 0 && unassignedMembers.length > 0 && (
        <div className="alert-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <UserPlus size={17} color="var(--warning)" />
            <span>
              名單中另有 <strong>{unassignedMembers.length}</strong> 位尚未分組的成員（
              {unassignedMembers.slice(0, 4).map((m) => m.name).join('、')}
              {unassignedMembers.length > 4 ? '…' : ''}）。
            </span>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={handleDistributeUnassigned}
            >
              平均補入現有組別
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={handleGenerateGroups}
            >
              全部重新分組
            </button>
          </div>
        </div>
      )}

      {/* Results Area */}
      {enabledMembers.length === 0 ? (
        <div className="empty-state">
          <div style={{ fontWeight: 700, marginBottom: '10px' }}>
            目前名單中沒有可參與分組的成員
          </div>
          <button type="button" className="btn btn-primary" onClick={onGoToLists}>
            前往名單管理新增或啟用成員
          </button>
        </div>
      ) : normalizedGroups.length === 0 ? (
        <div className="empty-state">
          <div style={{ fontWeight: 700, marginBottom: '6px' }}>
            尚未產生分組結果
          </div>
          <span className="helper-text">
            設定上方分組條件後，點擊「開始自動分組」即可隨機分配 {enabledMembers.length} 位成員。
          </span>
        </div>
      ) : (
        <div className="groups-grid">
          {normalizedGroups.map((group) => {
            const isDropTarget = dragOverGroupId === group.id;
            const canReceiveMoving =
              movingMember && movingMember.fromGroupId !== group.id;

            return (
              <div
                key={group.id}
                className={`group-card ${isDropTarget ? 'drag-over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverGroupId !== group.id) {
                    setDragOverGroupId(group.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverGroupId === group.id) {
                    setDragOverGroupId(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverGroupId(null);
                  if (dragState) {
                    moveMember(dragState.fromGroupId, group.id, dragState.memberId);
                    setDragState(null);
                  }
                }}
              >
                <div className="group-card-head">
                  <input
                    type="text"
                    className="group-name-input"
                    value={group.name}
                    onChange={(e) => handleRenameGroup(group.id, e.target.value)}
                    aria-label="編輯組別名稱"
                  />
                  <span className="badge">{group.memberIds.length} 人</span>
                </div>

                {canReceiveMoving && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() =>
                      moveMember(
                        movingMember.fromGroupId,
                        group.id,
                        movingMember.memberId
                      )
                    }
                  >
                    移入此組
                  </button>
                )}

                <div className="group-member-list">
                  {group.memberIds.length === 0 ? (
                    <div
                      className="helper-text"
                      style={{
                        padding: '16px 8px',
                        textAlign: 'center',
                        border: '1px dashed var(--border-color)',
                        borderRadius: '8px',
                      }}
                    >
                      可拖曳成員至此組
                    </div>
                  ) : (
                    group.memberIds.map((memberId) => {
                      const member = memberById.get(memberId);
                      if (!member) return null;
                      const isLeader = group.leaderId === memberId;
                      const isMovingThis =
                        movingMember?.memberId === memberId &&
                        movingMember?.fromGroupId === group.id;

                      return (
                        <div
                          key={memberId}
                          draggable
                          onDragStart={() =>
                            setDragState({ fromGroupId: group.id, memberId })
                          }
                          onDragEnd={() => {
                            setDragState(null);
                            setDragOverGroupId(null);
                          }}
                          className={`group-member-row ${isLeader ? 'is-leader' : ''} ${
                            isMovingThis ? 'is-moving' : ''
                          }`}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                            <GripVertical
                              size={14}
                              style={{ color: 'var(--text-muted)', flexShrink: 0 }}
                            />
                            <span
                              style={{
                                fontWeight: isLeader ? 700 : 600,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {member.name}
                            </span>
                            {isLeader && (
                              <span className="badge badge-warning" style={{ padding: '1px 7px' }}>
                                組長
                              </span>
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                            <button
                              type="button"
                              className={`leader-btn ${isLeader ? 'active' : ''}`}
                              onClick={() => handleToggleLeader(group.id, memberId)}
                              title={isLeader ? '取消組長身分' : '設為此組組長'}
                              aria-label={isLeader ? '取消組長身分' : '設為此組組長'}
                            >
                              <Crown size={15} />
                            </button>
                            <button
                              type="button"
                              className="leader-btn"
                              onClick={() =>
                                setMovingMember(
                                  isMovingThis
                                    ? null
                                    : { fromGroupId: group.id, memberId }
                                )
                              }
                              title="點擊移動至其他組別"
                              aria-label={`移動 ${member.name} 至其他組別`}
                            >
                              <ArrowRightLeft size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

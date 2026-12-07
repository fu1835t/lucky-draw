import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Sparkles,
  RotateCcw,
  Trash2,
  Download,
  Undo2,
  Disc3,
  Zap,
  AlertCircle,
} from 'lucide-react';
import SpinningWheel from './SpinningWheel';
import { pickRandomMembers, secureRandomInt } from '../utils/random';
import { createId, downloadCsv } from '../utils/storage';
import { playTickSound, playWinSound } from '../utils/sound';

const WHEEL_SPIN_MS = 3600;

export default function LuckyDraw({
  activeList,
  excludedIds,
  drawHistory,
  soundEnabled,
  onRecordDraw,
  onRestoreWinner,
  onResetPool,
  onClearHistory,
  onGoToLists,
}) {
  const [drawMode, setDrawMode] = useState('slot'); // 'slot' | 'wheel'
  const [drawCount, setDrawCount] = useState(1);
  const [noRepeat, setNoRepeat] = useState(true);
  const [prizeName, setPrizeName] = useState('');

  const [isDrawing, setIsDrawing] = useState(false);
  const [rollingNames, setRollingNames] = useState([]);
  const [latestWinners, setLatestWinners] = useState([]);
  const [latestPrizeLabel, setLatestPrizeLabel] = useState('');
  const [wheelRotation, setWheelRotation] = useState(0);

  const timersRef = useRef([]);

  const enabledMembers = useMemo(
    () => (activeList?.members || []).filter((m) => m.enabled),
    [activeList]
  );

  const excludedSet = useMemo(() => new Set(excludedIds || []), [excludedIds]);

  const availablePool = useMemo(() => {
    if (!noRepeat) return enabledMembers;
    return enabledMembers.filter((m) => !excludedSet.has(m.id));
  }, [enabledMembers, noRepeat, excludedSet]);

  const listHistory = useMemo(
    () => drawHistory.filter((item) => item.listId === activeList?.id),
    [drawHistory, activeList]
  );

  const clearAllTimers = () => {
    timersRef.current.forEach((id) => {
      window.clearTimeout(id);
      window.clearInterval(id);
    });
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearAllTimers();
  }, []);

  // Reset stage display when switching active list
  useEffect(() => {
    clearAllTimers();
    setIsDrawing(false);
    setRollingNames([]);
    setLatestWinners([]);
    setLatestPrizeLabel('');
  }, [activeList?.id]);

  const triggerConfetti = () => {
    try {
      confetti({
        particleCount: 85,
        spread: 72,
        origin: { y: 0.6 },
      });
    } catch {
      // Ignore confetti errors in non-canvas environments
    }
  };

  const finalizeDraw = (winners, labelText) => {
    setIsDrawing(false);
    setRollingNames([]);
    setLatestWinners(winners);
    setLatestPrizeLabel(labelText);
    playWinSound(soundEnabled);
    triggerConfetti();

    onRecordDraw({
      id: createId('draw'),
      listId: activeList.id,
      listName: activeList.name,
      prizeName: labelText,
      winners: winners.map((w) => ({ id: w.id, name: w.name })),
      timestamp: Date.now(),
      mode: drawMode,
      noRepeat,
    });
  };

  const handleStartDraw = () => {
    if (isDrawing || availablePool.length === 0) return;

    const requestedCount = Math.max(1, Number(drawCount) || 1);
    const actualCount = noRepeat
      ? Math.min(requestedCount, availablePool.length)
      : requestedCount;

    const winners = pickRandomMembers(availablePool, actualCount, !noRepeat);
    if (!winners.length) return;

    const labelText = prizeName.trim();
    setIsDrawing(true);
    setLatestWinners([]);
    setLatestPrizeLabel(labelText);

    if (drawMode === 'wheel') {
      const primaryWinner = winners[0];
      const winnerIdx = availablePool.findIndex((m) => m.id === primaryWinner.id);
      const sliceDeg = 360 / availablePool.length;
      const jitter = (Math.random() - 0.5) * sliceDeg * 0.5;
      const targetAngle = (winnerIdx + 0.5) * sliceDeg + jitter;
      const targetMod = (360 - (targetAngle % 360) + 360) % 360;
      const currentMod = ((wheelRotation % 360) + 360) % 360;
      const deltaMod = (targetMod - currentMod + 360) % 360;
      const nextRotation = wheelRotation + 360 * 5 + deltaMod;

      setWheelRotation(nextRotation);

      // Periodic tick sounds that slow down
      const tickOffsets = [150, 320, 500, 700, 930, 1200, 1520, 1900, 2350, 2880];
      tickOffsets.forEach((ms) => {
        const tid = window.setTimeout(() => playTickSound(soundEnabled), ms);
        timersRef.current.push(tid);
      });

      const endTid = window.setTimeout(() => {
        finalizeDraw(winners, labelText);
      }, WHEEL_SPIN_MS + 80);
      timersRef.current.push(endTid);
      return;
    }

    // Slot rolling animation with deceleration
    let step = 0;
    const totalSteps = 22;

    const runStep = () => {
      step += 1;
      const preview = [];
      for (let i = 0; i < actualCount; i += 1) {
        preview.push(availablePool[secureRandomInt(availablePool.length)].name);
      }
      setRollingNames(preview);
      playTickSound(soundEnabled);

      if (step >= totalSteps) {
        finalizeDraw(winners, labelText);
        return;
      }

      const progress = step / totalSteps;
      const delay = 55 + Math.floor(Math.pow(progress, 2.2) * 190);
      const tid = window.setTimeout(runStep, delay);
      timersRef.current.push(tid);
    };

    runStep();
  };

  const handleExportHistory = () => {
    if (!listHistory.length) return;
    const rows = [['時間', '名單名稱', '獎項／回合', '模式', '中獎成員']];
    listHistory.forEach((entry) => {
      const timeStr = new Date(entry.timestamp).toLocaleString('zh-TW', {
        hour12: false,
      });
      rows.push([
        timeStr,
        entry.listName,
        entry.prizeName || '一般抽籤',
        entry.mode === 'wheel' ? '幸運轉盤' : '滾動拉霸',
        entry.winners.map((w) => w.name).join('、'),
      ]);
    });
    downloadCsv(`${activeList.name || '抽籤'}_中獎紀錄.csv`, rows);
  };

  const formatTime = (ts) =>
    new Date(ts).toLocaleTimeString('zh-TW', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });

  return (
    <div className="draw-layout">
      {/* Left: Stage & Controls */}
      <section className="card stage-card">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2 className="card-title">幸運抽籤舞台</h2>
            <span className="badge badge-primary">
              待抽池 {availablePool.length} / 啟用 {enabledMembers.length} 人
            </span>
          </div>

          {noRepeat && excludedSet.size > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={isDrawing}
              onClick={() => onResetPool(activeList.id)}
            >
              <RotateCcw size={14} />
              <span>重置已抽出名單（{excludedSet.size}）</span>
            </button>
          )}
        </div>

        <div className="controls-bar">
          <div className="control-field">
            <span className="control-label">呈現模式</span>
            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${drawMode === 'slot' ? 'active' : ''}`}
                disabled={isDrawing}
                onClick={() => setDrawMode('slot')}
              >
                <Zap size={14} />
                <span>滾動拉霸</span>
              </button>
              <button
                type="button"
                className={`segmented-btn ${drawMode === 'wheel' ? 'active' : ''}`}
                disabled={isDrawing}
                onClick={() => setDrawMode('wheel')}
              >
                <Disc3 size={14} />
                <span>幸運轉盤</span>
              </button>
            </div>
          </div>

          <div className="control-field" style={{ maxWidth: '115px' }}>
            <label className="control-label" htmlFor="draw-count-input">
              每次抽出人數
            </label>
            <input
              id="draw-count-input"
              type="number"
              className="input"
              min={1}
              max={Math.max(1, availablePool.length)}
              value={drawCount}
              disabled={isDrawing}
              onChange={(e) => setDrawCount(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>

          <div className="control-field" style={{ flex: '1 1 180px' }}>
            <label className="control-label" htmlFor="prize-name-input">
              獎項／回合名稱（選填）
            </label>
            <input
              id="prize-name-input"
              type="text"
              className="input"
              placeholder="例如：頭獎、第一組報告..."
              value={prizeName}
              disabled={isDrawing}
              onChange={(e) => setPrizeName(e.target.value)}
            />
          </div>

          <div className="control-field">
            <span className="control-label">抽籤規則</span>
            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${noRepeat ? 'active' : ''}`}
                disabled={isDrawing}
                onClick={() => setNoRepeat(true)}
              >
                不重複中獎
              </button>
              <button
                type="button"
                className={`segmented-btn ${!noRepeat ? 'active' : ''}`}
                disabled={isDrawing}
                onClick={() => setNoRepeat(false)}
              >
                可重複抽
              </button>
            </div>
          </div>
        </div>

        {drawMode === 'wheel' && availablePool.length > 32 && (
          <div className="alert-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={17} color="var(--warning)" />
              <span>
                目前待抽人數為 {availablePool.length} 人，轉盤扇區較密集，建議切換「滾動拉霸」以獲得最佳視覺辨識度。
              </span>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              disabled={isDrawing}
              onClick={() => setDrawMode('slot')}
            >
              切換至滾動拉霸
            </button>
          </div>
        )}

        <div className="draw-arena">
          {enabledMembers.length === 0 ? (
            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
              <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                目前名單中沒有可參與抽籤的成員
              </div>
              <button type="button" className="btn btn-primary" onClick={onGoToLists}>
                前往名單管理新增或啟用成員
              </button>
            </div>
          ) : availablePool.length === 0 ? (
            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
              <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                所有成員皆已抽完
              </div>
              <span className="helper-text">
                目前設定為「不重複中獎」，請重置抽籤池或切換為「可重複抽」。
              </span>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onResetPool(activeList.id)}
              >
                <RotateCcw size={16} />
                <span>立即重置抽籤池</span>
              </button>
            </div>
          ) : (
            <>
              {drawMode === 'wheel' ? (
                <>
                  <SpinningWheel
                    items={availablePool}
                    rotation={wheelRotation}
                    isSpinning={isDrawing}
                    spinDurationMs={WHEEL_SPIN_MS}
                  />
                  {latestWinners.length > 0 && !isDrawing && (
                    <div style={{ textAlign: 'center', width: '100%' }}>
                      {latestPrizeLabel && (
                        <div className="badge badge-warning" style={{ marginBottom: '10px', fontSize: '0.9rem' }}>
                          {latestPrizeLabel}
                        </div>
                      )}
                      <div className="winners-showcase">
                        {latestWinners.map((w, idx) => (
                          <div key={`${w.id}-${idx}`} className="winner-pill">
                            {w.name}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div
                  className={`slot-window ${isDrawing ? 'spinning' : ''} ${
                    latestWinners.length > 0 && !isDrawing ? 'revealed' : ''
                  }`}
                >
                  {isDrawing ? (
                    <div className="winners-showcase">
                      {rollingNames.map((name, idx) => (
                        <div
                          key={idx}
                          className="slot-rolling-name"
                          style={{
                            fontSize:
                              rollingNames.length > 1
                                ? 'clamp(1.4rem, 2.8vw, 2.2rem)'
                                : undefined,
                          }}
                        >
                          {name}
                        </div>
                      ))}
                    </div>
                  ) : latestWinners.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center', width: '100%' }}>
                      {latestPrizeLabel && (
                        <span className="badge badge-warning" style={{ fontSize: '0.92rem' }}>
                          {latestPrizeLabel}
                        </span>
                      )}
                      {latestWinners.length === 1 ? (
                        <div className="slot-rolling-name" style={{ color: 'var(--primary)' }}>
                          {latestWinners[0].name}
                        </div>
                      ) : (
                        <div className="winners-showcase">
                          {latestWinners.map((w, idx) => (
                            <div key={`${w.id}-${idx}`} className="winner-pill">
                              {w.name}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                      準備就緒，點擊下方按鈕抽出 {Math.min(drawCount, availablePool.length)} 位幸運得主
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                className="btn btn-primary btn-lg"
                disabled={isDrawing || availablePool.length === 0}
                onClick={handleStartDraw}
              >
                <Sparkles size={20} />
                <span>{isDrawing ? '抽籤進行中...' : '開始抽籤'}</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Right: Draw History */}
      <aside className="card" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">中獎紀錄（{listHistory.length}）</h2>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!listHistory.length}
              onClick={handleExportHistory}
              title="匯出 CSV 紀錄"
            >
              <Download size={14} />
              <span>匯出</span>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              disabled={!listHistory.length || isDrawing}
              onClick={() => onClearHistory(activeList.id)}
              title="清除本名單紀錄"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        <span className="helper-text">
          若採「不重複中獎」，可點擊得主旁的復原按鈕將該成員放回抽籤池。
        </span>

        {listHistory.length === 0 ? (
          <div className="empty-state" style={{ padding: '28px 16px' }}>
            尚未有抽籤紀錄
          </div>
        ) : (
          <div className="history-list">
            {listHistory.map((entry, idx) => (
              <div key={entry.id} className="history-item">
                <div className="history-item-head">
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                    #{listHistory.length - idx}{' '}
                    {entry.prizeName ? `・${entry.prizeName}` : ''}
                  </span>
                  <span>
                    {entry.mode === 'wheel' ? '轉盤' : '拉霸'}・{formatTime(entry.timestamp)}
                  </span>
                </div>

                <div className="history-winners">
                  {entry.winners.map((w, wIdx) => {
                    const isExcluded = excludedSet.has(w.id);
                    return (
                      <span key={`${w.id}-${wIdx}`} className="history-winner-tag">
                        <span>{w.name}</span>
                        {isExcluded && (
                          <button
                            type="button"
                            className="leader-btn"
                            style={{ padding: '1px' }}
                            disabled={isDrawing}
                            onClick={() => onRestoreWinner(activeList.id, entry.id, w.id)}
                            title={`將「${w.name}」放回待抽池`}
                          >
                            <Undo2 size={13} />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}

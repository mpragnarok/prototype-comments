/* pc.js 5553c5b 2026-12-28T15:38:24Z */
const STYLES = `
/* ── prototype-comments ──────────────────────────── */

/* Auth Bar */
.pc-auth-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: 12px;
  padding-left: 12px;
  border-left: 1px solid #e5e7eb;
}
.pc-sign-in-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1.5px solid #e5e7eb;
  background: #fff;
  font-size: 12px;
  font-weight: 600;
  color: #374151;
  cursor: pointer;
  font-family: inherit;
  transition: all .15s;
  white-space: nowrap;
}
.pc-sign-in-btn:hover { background: #f9fafb; border-color: #9ca3af; }
.pc-user-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid #e5e7eb;
}
.pc-user-name {
  font-size: 12px;
  font-weight: 600;
  color: #374151;
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pc-comment-toggle {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1.5px solid #e5e7eb;
  background: #fff;
  font-size: 12px;
  font-weight: 600;
  color: #6b7280;
  cursor: pointer;
  font-family: inherit;
  transition: all .15s;
  white-space: nowrap;
}
.pc-comment-toggle.active {
  background: #0FA0A0;
  color: #fff;
  border-color: #0FA0A0;
}
.pc-comment-toggle:hover:not(.active) { background: #f0fdf9; border-color: #0FA0A0; color: #0FA0A0; }

/* Overlay (design mode) */
.pc-overlay {
  position: absolute;
  inset: 0;
  z-index: 200;
  pointer-events: none; /* overlay itself doesn't block clicks unless active */
  border-radius: inherit;
}
.pc-overlay.active {
  pointer-events: all;
  /* teal circle + white plus; fallback to crosshair */
  cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24'%3E%3Ccircle cx='12' cy='12' r='11' fill='%230FA0A0' opacity='.85'/%3E%3Cpath d='M12 7v10M7 12h10' stroke='%23fff' stroke-width='2.5' stroke-linecap='round'/%3E%3C/svg%3E") 12 12, crosshair;
}
/* Annotations inside overlay are always clickable regardless of overlay state */
.pc-overlay .pc-annotation {
  pointer-events: all !important;
  cursor: pointer;
}

/* Comment Annotation — 對話泡 bubble (方案 C)
   rounded-rect 比例（寬>高）+ 左下尾巴 → 單一數字也讀得出 speech bubble；不加白圈 */
.pc-annotation {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 30px;
  height: 22px;
  padding: 0 8px 1px;
  border-radius: 11px;                 /* 四角統一圓角；尾巴從底邊直線段長出 */
  background: #BA1A1A;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  font-family: monospace;
  cursor: pointer;
  z-index: 210;
  box-shadow: 0 2px 6px rgba(0,0,0,.3);
  transform: translate(-50%, -50%) scale(var(--pc-annotation-scale, 1));
  transform-origin: center;
  transition: transform .15s, opacity .15s;
  pointer-events: all;
}
.pc-annotation::before {                        /* 對話泡尾巴，左下角指向錨點 */
  content: '';
  position: absolute;
  bottom: -5px;
  left: 10px;
  width: 0; height: 0;
  border-left: 5px solid transparent;
  border-right: 6px solid transparent;
  border-top: 8px solid #BA1A1A;
}
.pc-annotation:hover { transform: translate(-50%, -50%) scale(calc(var(--pc-annotation-scale, 1) * 1.2)); }
/* 長按計時 / 拖曳中：停用 hover 放大，避免游標脫離 annotation 觸發 mouseleave 取消長按 */
.pc-annotation.pressing { transform: translate(-50%, -50%) scale(var(--pc-annotation-scale, 1)); }
.pc-annotation.moving { transform: translate(-50%, -50%) scale(var(--pc-annotation-scale, 1)); opacity: .7; cursor: grabbing; box-shadow: 0 4px 14px rgba(0,0,0,.4); }
.pc-annotation.resolved {
  background: #6b7280;                  /* gray-500：白字對比度 ~4.6:1 達 WCAG AA，一眼讀得出 ✓ */
  color: #fff;
  opacity: .80;                          /* 仍保留「已解決=次要、退到背景」語意，但不再糊掉 */
}
.pc-annotation.resolved::before { border-top-color: #6b7280; }
.pc-annotation.pc-annotation-edge::before { display: none; }   /* edge annotation 用 ::after 箭頭，不顯示泡泡尾巴 */
.pc-annotation-label { line-height: 1; display: inline-flex; align-items: center; gap: 1px; }
.pc-annotation-ic { flex: 0 0 16px; display: inline-flex; justify-content: center; overflow: hidden; }   /* icon 固定寬框(不縮不漲) → 💬/✓ 同寬，resolved 與未解決 annotation 對齊 */

/* B6: 「全部留言」導向同頁時，annotation 閃爍高亮讓留言「跳出來」 */
.pc-annotation.pc-annotation-flash { animation: pc-annotation-flash .55s ease 2; z-index: 211; }
@keyframes pc-annotation-flash {
  0%, 100% { transform: translate(-50%, -50%) scale(var(--pc-annotation-scale, 1)); box-shadow: 0 2px 6px rgba(0,0,0,.3); }
  50%      { transform: translate(-50%, -50%) scale(calc(var(--pc-annotation-scale, 1) * 1.5)); box-shadow: 0 0 0 4px rgba(186,26,26,.35), 0 2px 8px rgba(0,0,0,.35); }
}

/* Emoji reactions */
.pc-ci-reactions { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0 2px; align-items: center; }
.pc-reaction-chip {
  display: inline-flex; align-items: center; gap: 3px;
  padding: 2px 7px; border-radius: 12px; cursor: pointer;
  border: 1px solid #e5e7eb; background: #f8fafc; font-size: 12px; line-height: 1.4;
  font-family: inherit; transition: all .12s;
}
.pc-reaction-chip span { font-size: 11px; color: #64748b; font-weight: 600; }
.pc-reaction-chip:hover { border-color: #cbd5e1; }
.pc-reaction-chip.mine { background: #FFDAD6; border-color: #BA1A1A; }
.pc-reaction-chip.mine span { color: #BA1A1A; }
.pc-reaction-add {
  width: 22px; height: 22px; border-radius: 50%; cursor: pointer;
  border: 1px dashed #cbd5e1; background: #fff; font-size: 12px; line-height: 1;
  display: inline-flex; align-items: center; justify-content: center; opacity: .65;
}
.pc-reaction-add:hover { opacity: 1; border-color: #0FA0A0; }
.pc-emoji-picker {
  position: fixed; z-index: 2147483647; display: flex; gap: 2px;
  background: #fff; border: 1px solid #e5e7eb; border-radius: 10px;
  padding: 5px 7px; box-shadow: 0 6px 24px rgba(0,0,0,.16);
}
.pc-emoji-opt {
  border: none; background: none; cursor: pointer; font-size: 18px;
  width: 30px; height: 30px; border-radius: 7px; line-height: 1;
}
.pc-emoji-opt:hover { background: #f1f5f9; }
/* B5: 手機 tap reaction chip → 顯示誰按了 + toggle */
.pc-reaction-users {
  position: fixed; z-index: 2147483647;
  background: #fff; border: 1px solid #e5e7eb; border-radius: 10px;
  padding: 8px; box-shadow: 0 6px 24px rgba(0,0,0,.16);
  min-width: 140px; max-width: 230px;
}
.pc-reaction-users-row { display: flex; align-items: center; padding: 4px 5px; font-size: 13px; color: #334155; }
.pc-reaction-users-toggle {
  margin-top: 6px; width: 100%; box-sizing: border-box;
  border: 1px solid #e5e7eb; background: #f8fafc; color: #475569;
  border-radius: 7px; padding: 7px; cursor: pointer; font-family: inherit; font-size: 12px;
}
.pc-reaction-users-toggle:hover { border-color: #0FA0A0; color: #0FA0A0; }
.pc-reaction-users-toggle.mine { background: #FFDAD6; border-color: #BA1A1A; color: #BA1A1A; }

/* All-comments panel search */
.pc-panel-search { padding: 8px 12px 4px; }
.pc-panel-search-input {
  width: 100%; box-sizing: border-box; padding: 7px 10px;
  border: 1px solid #e5e7eb; border-radius: 8px; font-size: 13px;
  font-family: inherit; outline: none;
}
.pc-panel-search-input:focus { border-color: #0FA0A0; }
.pc-panel-toolbar { display: flex; align-items: center; gap: 8px; padding: 0 12px 8px; flex-wrap: wrap; }
.pc-panel-tagchips { display: flex; flex-wrap: wrap; gap: 4px; flex: 1; min-width: 0; }
.pc-panel-tagchip { font-size: 11px; padding: 3px 9px; border-radius: 12px; border: 1px solid #e5e7eb; background: #fff; color: #64748b; cursor: pointer; font-family: inherit; }
.pc-panel-tagchip:hover { border-color: #cbd5e1; }
.pc-panel-tagchip.active { background: #0FA0A0; border-color: #0FA0A0; color: #fff; }
.pc-panel-sort { font-size: 12px; padding: 4px 10px; border-radius: 8px; border: 1px solid #e5e7eb; background: #f8fafc; color: #475569; cursor: pointer; font-family: inherit; white-space: nowrap; }
.pc-panel-sort:hover { border-color: #0FA0A0; color: #0FA0A0; }

/* @mention */
.pc-mention { color: #0FA0A0; font-weight: 600; }
.pc-mention-pop {
  position: fixed; z-index: 2147483647; background: #fff;
  border: 1px solid #e5e7eb; border-radius: 8px; box-shadow: 0 6px 24px rgba(0,0,0,.16);
  max-height: 200px; overflow-y: auto; padding: 4px;
}
.pc-mention-opt {
  display: flex; align-items: center; gap: 8px; width: 100%;
  border: none; background: none; cursor: pointer; padding: 6px 8px;
  border-radius: 6px; font-size: 13px; font-family: inherit; text-align: left;
}
.pc-mention-opt:hover { background: #f1f5f9; }
.pc-mention-opt img, .pc-mention-ph { width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0; object-fit: cover; }
.pc-mention-ph { background: #e5e7eb; }

/* Note/eng reply threads (1-level nesting) */
.pc-note-replies { margin-left: 22px; padding-left: 10px; border-left: 2px solid #eef2f2; display: flex; flex-direction: column; gap: 6px; margin-top: 4px; }
.pc-reply-box { margin-top: 6px; }
.pc-panel-inline-thread { margin-top: 8px; padding-top: 8px; border-top: 1px dashed #e5e7eb; cursor: default; }
/* B10: root 控制項（reactions/resolve/回覆/決議）放 panel item 最外層，compact 扁平呈現、與摘要間以虛線分隔 */
.pc-panel-root-ctrl { margin-top: 6px; padding-top: 6px; border-top: 1px dashed #e5e7eb; cursor: default; }

/* Input Popover */
.pc-popover {
  position: fixed;
  z-index: 9999;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0,0,0,.16);
  padding: 12px;
  width: 260px;
  border: 1px solid #e5e7eb;
  /* [ADD 2026-06-16] 留言串太高時內部捲動，不要溢出視窗（之前在 live app 上 thread 會跑出框外）。
     box-sizing 確保 260px 含 padding，max-width 防止窄視窗水平溢出。 */
  box-sizing: border-box;
  max-width: calc(100vw - 20px);
  max-height: calc(100vh - 24px);
  overflow-y: auto;
}
/* 已解決留言：整個對話框轉灰，與灰色 annotation 語意一致 */
.pc-popover.resolved { background: #f3f4f6; }
.pc-popover-header {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
}
.pc-popover-avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  object-fit: cover;
}
.pc-popover-author {
  font-size: 12px;
  font-weight: 600;
  color: #374151;
  flex: 1;
}
.pc-popover-close {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  border: none;
  background: #f3f4f6;
  color: #6b7280;
  cursor: pointer;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.pc-textarea {
  width: 100%;
  min-height: 72px;
  border: 1.5px solid #e5e7eb;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 13px;
  color: #1f2937;
  resize: none;
  outline: none;
  font-family: inherit;
  line-height: 1.5;
}
.pc-textarea:focus { border-color: #0FA0A0; }
.pc-popover-actions {
  display: flex;
  gap: 6px;
  margin-top: 8px;
  justify-content: flex-end;
}
.pc-btn-cancel {
  padding: 6px 12px;
  border-radius: 7px;
  border: 1px solid #e5e7eb;
  background: #fff;
  color: #6b7280;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}
.pc-btn-submit {
  padding: 6px 14px;
  border-radius: 7px;
  border: none;
  background: #0FA0A0;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  transition: opacity .15s;
}
.pc-btn-submit:disabled { opacity: .5; cursor: default; }

/* Comment Thread (in popover) */
.pc-thread { display: flex; flex-direction: column; gap: 8px; margin-bottom: 8px; }
.pc-comment-item {
  display: flex;
  gap: 7px;
  align-items: flex-start;
}
.pc-ci-avatar {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  margin-top: 1px;
}
.pc-ci-body { flex: 1; }
.pc-ci-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 2px;
}
.pc-ci-author { font-size: 11px; font-weight: 700; color: #374151; }
.pc-ci-time { font-size: 10px; color: #9ca3af; }
.pc-ci-text { font-size: 12px; color: #374151; line-height: 1.5; }
.pc-ci-actions {
  display: flex;
  gap: 8px;
  margin-top: 3px;
}
.pc-ci-action {
  font-size: 10px;
  color: #9ca3af;
  cursor: pointer;
  background: none;
  border: none;
  padding: 0;
  font-family: inherit;
}
.pc-ci-action:hover { color: #374151; }
.pc-ci-action.resolve { color: #0FA0A0; }
.pc-ci-resolved-by { font-size: 10px; color: #9ca3af; align-self: center; }

/* 決議（採用/不採用/待議）UI 已從留言 overlay 移除 → 只在 report.html；此處不再需要 .pc-ci-dec-* */

/* Note Comment Badge */
.pc-note-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 10px;
  font-weight: 700;
  color: #0FA0A0;
  background: rgba(15,160,160,.1);
  border-radius: 999px;
  padding: 1px 6px;
  margin-left: 6px;
  cursor: pointer;
  flex-shrink: 0;
  transition: background .15s;
}
.pc-note-badge:hover { background: rgba(15,160,160,.2); }
.pc-note-comment-btn {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 10px;
  font-weight: 600;
  color: #9ca3af;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0 4px;
  font-family: inherit;
  margin-left: auto;
  flex-shrink: 0;
  opacity: 0.3;
  transition: color .15s, opacity .15s;
}
.pc-note-comment-btn:hover { color: #0FA0A0; }
.eng-note-row:hover .pc-note-comment-btn,
.dev-note-v2:hover .pc-note-comment-btn { opacity: 1; }
.pc-note-thread {
  display: none;
  flex-direction: column;
  gap: 6px;
  padding: 8px 12px 10px 28px;
  border-top: 1px solid #f3f4f6;
  background: #fafafa;
}
.pc-note-thread.open { display: flex; }
.pc-note-input-wrap {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  margin-top: 6px;
}
.pc-note-textarea {
  flex: 1;
  min-height: 52px;
  border: 1.5px solid #e5e7eb;
  border-radius: 8px;
  padding: 6px 8px;
  font-size: 12px;
  color: #1f2937;
  resize: none;
  outline: none;
  font-family: inherit;
  line-height: 1.5;
}
.pc-note-textarea:focus { border-color: #0FA0A0; }
.pc-note-submit {
  padding: 6px 10px;
  border-radius: 7px;
  border: none;
  background: #0FA0A0;
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  align-self: flex-end;
}
.pc-note-submit:disabled { opacity: .5; }

/* ── Global Comment Panel ────────────────────────────────────── */
.pc-panel {
  position: fixed;
  top: 0;
  right: 0;
  width: 320px;
  height: 100vh;
  background: #fff;
  border-left: 1px solid #e5e7eb;
  box-shadow: -4px 0 24px rgba(0,0,0,.1);
  z-index: 8900;
  display: flex;
  flex-direction: column;
  transform: translateX(100%);
  transition: transform .25s cubic-bezier(.4,0,.2,1);
  font-family: inherit;
}
.pc-panel.open { transform: translateX(0); }

.pc-panel-header {
  display: flex;
  align-items: center;
  padding: 14px 16px 12px;
  border-bottom: 1px solid #f3f4f6;
  flex-shrink: 0;
}
.pc-panel-title {
  font-size: 14px;
  font-weight: 700;
  color: #111827;
  flex: 1;
}

.pc-panel-tabs {
  display: flex;
  gap: 4px;
  padding: 10px 12px 8px;
  border-bottom: 1px solid #f3f4f6;
  flex-shrink: 0;
}
.pc-panel-tab {
  padding: 4px 12px;
  border-radius: 999px;
  border: 1.5px solid #e5e7eb;
  background: #fff;
  font-size: 11px;
  font-weight: 600;
  color: #6b7280;
  cursor: pointer;
  font-family: inherit;
  transition: all .15s;
}
.pc-panel-tab.active {
  background: #0FA0A0;
  border-color: #0FA0A0;
  color: #fff;
}
.pc-panel-tab:hover:not(.active) { border-color: #0FA0A0; color: #0FA0A0; }

.pc-panel-list {
  flex: 1;
  min-height: 0;                      /* flex child must shrink so overflow-y can scroll */
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  padding: 8px 0;
}
.pc-panel-empty {
  padding: 32px 16px;
  text-align: center;
  font-size: 13px;
  color: #9ca3af;
}

.pc-panel-item {
  padding: 10px 16px;
  border-bottom: 1px solid #f9fafb;
  cursor: pointer;
  transition: background .1s;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pc-panel-item:hover { background: #f9fafb; }
.pc-panel-item.resolved { opacity: .6; }

.pc-panel-top-row {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.pc-panel-chip {
  font-size: 10px;
  font-weight: 700;
  color: #0FA0A0;
  background: rgba(15,160,160,.1);
  padding: 1px 6px;
  border-radius: 4px;
  text-transform: uppercase;
  letter-spacing: .5px;
}
.pc-panel-num {
  font-size: 11px;
  font-weight: 700;
  color: #374151;
}
.pc-panel-resolved-badge {
  font-size: 10px;
  color: #10b981;
  font-weight: 600;
}

.pc-panel-meta {
  display: flex;
  align-items: center;
  gap: 5px;
}
.pc-panel-excerpt {
  font-size: 12px;
  color: #374151;
  line-height: 1.5;
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}
.pc-panel-reply-count {
  font-size: 10px;
  color: #9ca3af;
}

/* Annotation visibility toggle */
.pc-annotations-hidden .pc-annotation { display: none !important; }

/* Edge-docked annotations (off-screen content) */
.pc-annotation.pc-annotation-edge { opacity: .75; }
.pc-annotation.pc-annotation-edge-top::after,
.pc-annotation.pc-annotation-edge-bottom::after {
  content: '';
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  width: 0; height: 0;
  border-left: 4px solid transparent;
  border-right: 4px solid transparent;
}
.pc-annotation.pc-annotation-edge-top::after {
  bottom: calc(100% + 2px);
  border-bottom: 5px solid #0FA0A0;
}
.pc-annotation.pc-annotation-edge-bottom::after {
  top: calc(100% + 2px);
  border-top: 5px solid #0FA0A0;
}

/* Help button */
.pc-help-btn {
  width: 24px; height: 24px;
  border-radius: 50%;
  border: 1.5px solid #e5e7eb;
  background: #fff;
  color: #6b7280;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all .15s;
}
.pc-help-btn:hover { border-color: #0FA0A0; color: #0FA0A0; }

/* Help modal */
.pc-help-modal {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,.45);
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.pc-help-box {
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 12px 40px rgba(0,0,0,.2);
  width: 100%;
  max-width: 360px;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.pc-help-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px 12px;
  font-size: 14px;
  font-weight: 700;
  color: #111827;
  border-bottom: 1px solid #f3f4f6;
  flex-shrink: 0;
}
.pc-help-close { flex-shrink: 0; }
.pc-help-body {
  overflow-y: auto;
  padding: 12px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.pc-help-section { display: flex; flex-direction: column; gap: 3px; }
.pc-help-title { font-size: 12px; font-weight: 700; color: #1f2937; }
.pc-help-desc { font-size: 12px; color: #4b5563; line-height: 1.6; }
.pc-help-desc kbd {
  display: inline-block;
  padding: 0 4px;
  border-radius: 4px;
  border: 1px solid #d1d5db;
  background: #f9fafb;
  font-size: 10px;
  font-family: monospace;
}

/* Annotation relocation — drag state */
@keyframes pc-annotation-pulse {
  from { box-shadow: 0 2px 8px rgba(15,160,160,.5), 0 0 0 3px #0FA0A0; }
  to   { box-shadow: 0 2px 8px rgba(15,160,160,.8), 0 0 0 6px rgba(15,160,160,.3); }
}
.pc-annotation.moving {
  animation: pc-annotation-pulse .6s ease-in-out infinite alternate;
  z-index: 220;
  transition: none !important;
}
body.pc-dragging, body.pc-dragging * { cursor: grabbing !important; }

/* Auth bar responsive — mobile: floating pill above bottom nav */
@media (max-width: 767px) {
  #pc-auth-mobile-wrap .pc-auth-bar { gap: 4px; border-left: none; margin-left: 0; padding-left: 0; }
  #pc-auth-mobile-wrap .pc-user-name { display: none; }
  .pc-signin-text { display: none; }
  #pc-auth-mobile-wrap .pc-sign-in-btn { padding: 6px 8px; }

  /* All-comments panel: full-width + dynamic viewport height so the list scrolls
     (100vh is taller than the visible area on mobile → bottom was unreachable) */
  .pc-panel {
    width: 100vw;
    height: 100dvh;
    max-height: 100dvh;
  }
}
`;

function createStore(fb, db, projectId) {
  const col = () => fb.collection(db, 'prototype-comments', projectId, 'comments');
  const ref = id => fb.doc(db, 'prototype-comments', projectId, 'comments', id);

  return {
    query:     (...constraints) => fb.query(col(), ...constraints),
    subscribe: (q, onChange, onErr) => fb.onSnapshot(
      q,
      snap => onChange(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      onErr
    ),
    save:   data => fb.addDoc(col(), { ...data, createdAt: fb.serverTimestamp() }),
    update: (id, data) => fb.updateDoc(ref(id), data),
    remove: id => fb.deleteDoc(ref(id)),
  };
}

// 團隊模式：向量繪圖物件的 Firestore store（draw-tooling plan §4.6）。
// 與 comments 同 `projectId`，存在子集合 `prototype-comments/{projectId}/drawings`。
// 與 createStore 的差異：
//   - 用 setDoc 以「繪圖物件自己的 id」當 Firestore doc id → de-dupe / update / remove 全靠同一把 id，
//     teammate 同步與本地 echo 都好對齊（不會因 auto-id 產生重複）。
//   - **只存向量 strokes JSON**：呼叫端（draw-layer）負責用 drawingToDoc() 剝掉 imageRef/PNG dataURL，
//     PNG 永不進 Firestore（需要時前端從向量即時重畫）。
function createDrawingStore(fb, db, projectId) {
  const col = () => fb.collection(db, 'prototype-comments', projectId, 'drawings');
  const ref = id => fb.doc(db, 'prototype-comments', projectId, 'drawings', id);

  return {
    query:     (...constraints) => fb.query(col(), ...constraints),
    // comments 的 subscribe 收外部 query；drawings 直接訂閱整個集合（呼叫端只要 onChange/onErr）。
    subscribe: (onChange, onErr) => fb.onSnapshot(
      fb.query(col()),
      snap => onChange(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      onErr
    ),
    // drawObj 須已是向量精簡 doc（drawingToDoc 產物）；setDoc by id → upsert。
    save:   drawObj => fb.setDoc(ref(drawObj.id), { ...drawObj, updatedAt: fb.serverTimestamp() }),
    update: (id, patch) => fb.updateDoc(ref(id), { ...patch, updatedAt: fb.serverTimestamp() }),
    // 軟刪除（墓碑）：不真的刪 doc，改寫 {deleted:true, deletedAt}，讓其他 client 的舊快照
    // 回寫無法復活已刪項（render/合併時墓碑優先）。setDoc by id → upsert（doc 不存在也安全）。
    // deletedAt 用 client 端 Date.now()（非 serverTimestamp）→ 跨 client 可直接比較新舊、且可即時讀。
    tombstone: id => fb.setDoc(ref(id), { id, deleted: true, deletedAt: Date.now(), updatedAt: fb.serverTimestamp() }),
    // 硬刪除：真正移除 doc。保留給維護腳本 / compact（清理過期墓碑）用，日常刪除走 tombstone。
    remove: id => fb.deleteDoc(ref(id)),
  };
}

function createNoteModule({
  store, getCurrentUser, getScreenId, engNoteSelector, getComments, noteKey, el, timeAgo,
  buildCommentItem, attachMentions,
}) {

  function getNoteComments(tag, text) {
    const key = noteKey(tag, text);
    return getComments().filter(c => c.type === 'note' && c.noteKey === key);
  }

  function renderNoteThread(threadEl, tag, text) {
    threadEl.innerHTML = '';
    const nc = getNoteComments(tag, text);
    const refresh = () => renderNoteThread(threadEl, tag, text);
    const user = getCurrentUser();
    const roots = nc.filter(c => !c.parentId);
    const repliesOf = id => nc.filter(c => c.parentId === id);

    const saveReply = parentId => async body => {
      await store.save({
        type: 'note', screenId: getScreenId(), noteKey: noteKey(tag, text), noteTag: tag, noteText: text,
        parentId, body,
        authorUid: user.uid, authorName: user.displayName || user.email, authorPhoto: user.photoURL || '', resolved: false,
      });
    };

    roots.forEach((c, i) => {
      threadEl.appendChild(buildCommentItem(c, i === 0, {
        onResolve: resolved => store.update(c.id, { resolved }),
        onDelete:  ()       => store.remove(c.id),
        onDeleteThread: ()  => Promise.all(getNoteComments(tag, text).map(t => store.remove(t.id))),
        onEdit:    body     => store.update(c.id, { body, edited: true }),
        onReact:   r        => store.update(c.id, { reactions: r }),
        onReply:   user ? saveReply(c.id) : null,
        onUpdated: refresh,
      }));
      const reps = repliesOf(c.id);
      if (reps.length) {
        const indent = el('div', 'pc-note-replies');
        reps.forEach(r => {
          indent.appendChild(buildCommentItem(r, false, {
            onDelete:  ()    => store.remove(r.id),
            onEdit:    body  => store.update(r.id, { body, edited: true }),
            onReact:   rr    => store.update(r.id, { reactions: rr }),
            // D1: replies 不可再回覆 — 不傳 onReply
            onUpdated: refresh,
          }));
        });
        threadEl.appendChild(indent);
      }
    });

    if (user) {
      const wrap = el('div', 'pc-note-input-wrap');
      const ta = el('textarea', 'pc-note-textarea', { placeholder: '留言…（@ 可標記人）' });
      if (attachMentions) attachMentions(ta);
      const btn = el('button', 'pc-note-submit', { disabled: '' });
      btn.textContent = '送出';
      ta.addEventListener('input', () => { btn.disabled = !ta.value.trim(); });
      btn.onclick = async () => {
        const body = ta.value.trim();
        if (!body) return;
        btn.disabled = true;
        await store.save({
          type:        'note',
          screenId:    getScreenId(),
          noteKey:     noteKey(tag, text),
          noteTag:     tag,
          noteText:    text,
          body,
          authorUid:   user.uid,
          authorName:  user.displayName || user.email,
          authorPhoto: user.photoURL || '',
          resolved:    false,
        });
        ta.value = '';
        btn.disabled = true;
      };
      wrap.appendChild(ta);
      wrap.appendChild(btn);
      threadEl.appendChild(wrap);
    } else {
      const hint = el('p', 'pc-ci-time');
      hint.textContent = '請先登入才能留言';
      hint.style.padding = '4px 0';
      threadEl.appendChild(hint);
    }
  }

  function injectNoteUI(rowEl, tag, text) {
    if (rowEl.dataset.pcInjected) return;
    rowEl.dataset.pcInjected = '1';

    const btn = el('button', 'pc-note-comment-btn');
    btn.innerHTML = '💬 留言';
    rowEl.appendChild(btn);

    const badge = el('span', 'pc-note-badge');
    badge.style.display = 'none';
    rowEl.appendChild(badge);

    const thread = el('div', 'pc-note-thread');
    rowEl.after(thread);

    function updateBadge() {
      const nc = getNoteComments(tag, text);
      if (nc.length > 0) {
        const t = `💬 ${nc.length}`;
        if (badge.textContent !== t) badge.textContent = t;
        badge.style.display = 'inline-flex';
      } else {
        badge.style.display = 'none';
      }
    }

    function toggleThread() {
      const open = thread.classList.toggle('open');
      if (open) renderNoteThread(thread, tag, text);
    }

    btn.onclick   = toggleThread;
    badge.onclick = toggleThread;

    rowEl.dataset.pcTag  = tag;
    rowEl.dataset.pcText = text;

    updateBadge();
    return { updateBadge };
  }

  function injectAll() {
    const injectedKeys = new Set();

    document.querySelectorAll(engNoteSelector).forEach(row => {
      const tag  = row.dataset.tag  || row.querySelector('[data-tag]')?.dataset.tag
                || row.querySelector('.snc-tag, .tag')?.textContent?.trim() || '';
      const text = row.dataset.text || row.querySelector('.note-text, p, span:not(.snc-tag):not(.tag)')?.textContent?.trim() || '';
      if (tag || text) {
        const k = noteKey(tag, text);
        if (!injectedKeys.has(k)) { injectNoteUI(row, tag, text); injectedKeys.add(k); }
      }
    });

    document.querySelectorAll('.dev-note-v2').forEach(row => {
      const tag  = row.dataset.tag  || row.querySelector('[data-tag]')?.dataset.tag
                || row.querySelector('.dn-tag-v2, .snc-tag, .tag')?.textContent?.trim() || '';
      const text = row.dataset.text || row.querySelector('p, .note-body')?.textContent?.trim()
                || Array.from(row.children).find(s => !s.classList.contains('dn-tag-v2'))?.textContent?.trim() || '';
      if (tag || text) {
        const k = noteKey(tag, text);
        if (!injectedKeys.has(k)) { injectNoteUI(row, tag, text); injectedKeys.add(k); }
      }
    });
  }

  function refresh({ updateThreads = false } = {}) {
    document.querySelectorAll('[data-pc-injected]').forEach(row => {
      const tag  = row.dataset.pcTag  || '';
      const text = row.dataset.pcText || '';
      const nc   = getNoteComments(tag, text);
      const badge = row.querySelector('.pc-note-badge');
      if (badge) {
        if (nc.length > 0) {
          const t = `💬 ${nc.length}`;
          if (badge.textContent !== t) badge.textContent = t;
          badge.style.display = 'inline-flex';
        } else {
          badge.style.display = 'none';
        }
      }
      if (updateThreads) {
        const thread = row.nextElementSibling;
        if (thread?.classList.contains('open')) {
          renderNoteThread(thread, tag, text);
        } else if (thread?.classList.contains('pc-note-thread')) {
          thread.replaceChildren(); // 收合的不留舊內容，打開時會重畫
        }
      }
    });
  }

  return { injectAll, refresh };
}

/**
 * draw/constants — 繪圖層共用常數與純資料衍生的小工具（圖示 / 筆刷 / 快捷鍵 / 環境判斷）。
 * 皆無 DOM／closure 依賴，可單獨載入與單測。由 draw-layer.js 聚合後對外 re-export。
 */

// ── 常數 ────────────────────────────────────────────────────────────────────
const DRAW_MODES = ['note', 'draw', 'move', 'off']; // move＝元件拖曳模式（拖真實 DOM 元件到想要的位置）
const DRAW_TOOLS = ['select', 'rect', 'diamond', 'ellipse', 'arrow', 'line', 'pencil', 'text'];
const DEFAULT_DRAW_STYLE = { color: '#E5484D', strokeWidth: 2, fill: 'none', fontSize: 16 };
// Excalidraw/Figma 風格預設色（8 色）＋ picker 另附 <input type=color> 自訂任意 hex。
const DRAW_COLORS = ['#1e1e1e', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5', '#0c8599', '#868e96'];

// 繪圖層 chrome（選取疊層 / 紀錄列 / 標籤）的語意色。SVG presentation 屬性吃不到 CSS var()，
// 故渲染端在 JS 集中於此，與 draw/styles.js 的 --pc-* CSS token 同源（值需一致）。
// ⚠️ 與 DRAW_COLORS（使用者筆刷 8 色）分屬兩事：這裡是工具本身的介面色，不是內容色。
const DRAW_UI_COLORS = {
  selection: '#635a8f',              // 選取框 / marquee / 端點 / 縮放把手（= --pc-accent）
  selectionTint: 'rgba(99,90,143,.08)', // marquee 拖選填色（= --pc-accent-rgb @ .08）
  sent: '#0d7a4f',                   // 已送出決策紀錄列色（= --pc-success）
  labelBg: '#ffffff',                // 標籤底
  labelInk: '#1e1e1e',               // 標籤文字
  onDark: '#e5e7eb',                 // 深色工具列上的線粗示意 dot（= --pc-on-dark）
};
const DRAW_STROKE_WIDTHS = [1, 2, 4, 6]; // thin → bold
const DRAW_FONT_SIZES = [12, 16, 20, 28]; // 文字工具字體大小選項（px）
const DRAW_HEAD_MODES = ['none', 'end', 'start', 'both']; // 端點箭頭：無/終點/起點/雙向
// line/arrow 的端點箭頭：依 style.heads；未設時 arrow→終點、line→無（向後相容）。
function arrowHeads(o) {
  if (!o || (o.tool !== 'arrow' && o.tool !== 'line')) return { start: false, end: false };
  const mode = (o.style && o.style.heads) || (o.tool === 'arrow' ? 'end' : 'none');
  return { start: mode === 'start' || mode === 'both', end: mode === 'end' || mode === 'both' };
}
const MIN_DRAW_SIZE_PCT = 1; // 縮放最小尺寸（% 座標）

const SVG_NS = 'http://www.w3.org/2000/svg';
const HANDLE_FIXED = { nw: 'se', ne: 'sw', se: 'nw', sw: 'ne' };

// Material Icons 官方 24px path data（與 MUI 同一套圖示，inline SVG，不引 React/@mui）。
const ICON_PATHS = {
  select: 'M21 3L3 10.53v.98l6.84 2.65L12.48 21h.98L21 3z',                                   // near_me
  ellipse: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z', // circle (outlined)
  arrow: 'M6 6v2h8.59L5 17.59 6.41 19 16 9.41V18h2V6z',                                        // arrow_outward
  pencil: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z', // edit
  text: 'M5 4v3h5.5v12h3V7H19V4z',                                                             // title
  rect: 'M18 4H6c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 14H6V6h12v12z', // crop_square
  diamond: 'M12 2L22 12 12 22 2 12z',                                                          // 菱形（Material 無乾淨菱形，自繪）
  line: 'M19 13H5v-2h14v2z',                                                                   // remove (horizontal bar)
  front: 'M3 13h2v-2H3v2zm0 4h2v-2H3v2zm2 4v-2H3c0 1.1.89 2 2 2zM3 9h2V7H3v2zm12 12h2v-2h-2v2zm4-18H9c-1.11 0-2 .9-2 2v10c0 1.1.89 2 2 2h10c1.11 0 2-.9 2-2V5c0-1.1-.89-2-2-2zm0 12H9V5h10v10zm-8 6h2v-2h-2v2zm-4 0h2v-2H7v2z', // flip_to_front（置頂）
  back: 'M9 7H7v2h2V7zm0 4H7v2h2v-2zm0-8c-1.11 0-2 .9-2 2h2V3zm4 12h-2v2h2v-2zm6-12v2h2c0-1.1-.9-2-2-2zm-6 0h-2v2h2V3zM9 17v-2H7c0 1.1.89 2 2 2zm10-4h2v-2h-2v2zm0-4h2V7h-2v2zm0 8c1.1 0 2-.9 2-2h-2v2zM5 7H3v12c0 1.1.89 2 2 2h12v-2H5V7zm10-2h2V3h-2v2zm0 12h2v-2h-2v2z', // flip_to_back（置底）
  // move_up / move_down：左側上/下箭頭 + 右側堆疊列 → 一眼讀作「在圖層堆疊中上/下移一層」，與 flip 置頂/底明顯區隔。
  forward: 'M9 4L5 8h3v6h2V8h3zM15 5h6v2h-6zM15 9h6v2h-6zM15 13h6v2h-6zM15 17h6v2h-6z',           // move_up（上移一層）
  backward: 'M9 20l-4-4h3v-6h2v6h3zM15 5h6v2h-6zM15 9h6v2h-6zM15 13h6v2h-6zM15 17h6v2h-6z',        // move_down（下移一層）
  delete: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',       // delete
  undo: 'M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z', // undo
  redo: 'M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z', // redo
  lineWeight: 'M3 17h18v-2H3v2zm0 3h18v-1H3v1zm0-7h18v-3H3v3zm0-9v4h18V4H3z',                    // line_weight
  close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z', // close
  colorize: 'M20.71 5.63l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-3.12 3.12-1.93-1.91-1.41 1.41 1.42 1.42L3 16.25V21h4.75l8.92-8.92 1.42 1.42 1.41-1.41-1.92-1.92 3.12-3.12c.4-.4.4-1.03.01-1.4zM6.92 19L5 17.08l8.06-8.06 1.92 1.92L6.92 19z', // colorize（吸管）
  brush: 'M7 14c-1.66 0-3 1.34-3 3 0 1.31-1.16 2-2 2 .92 1.22 2.49 2 4 2 2.21 0 4-1.79 4-4 0-1.66-1.34-3-3-3zm13.71-9.37l-1.34-1.34c-.39-.39-1.02-.39-1.41 0L9 12.25 11.75 15l8.96-8.96c.39-.39.39-1.02 0-1.41z', // brush（麥克筆）
  highlighter: 'M17.75 7L14 3.25l-10 10V17h3.75l10-10zm2.96-2.96c.39-.39.39-1.02 0-1.41L18.37.29c-.2-.2-.45-.29-.71-.29s-.51.1-.7.29L15 2.25 18.75 6l1.96-1.96zM0 20h24v4H0z', // border_color（螢光筆）
  send: 'M2.01 21L23 12 2.01 3 2 10l15 2-15 2z', // send（送給 AI）
  help: 'M11 18h2v-2h-2v2zm1-16C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-2.21 0-4 1.79-4 4h2c0-1.1.9-2 2-2s2 .9 2 2c0 2-3 1.75-3 5h2c0-2.25 3-2.5 3-5 0-2.21-1.79-4-4-4z', // help_outline（使用說明）
  comment: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12z', // chat_bubble_outline（留言模式）
  note: 'M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z', // note（便利貼角標）
  move: 'M10 9h4V6h3l-5-5-5 5h3v3zm-1 1H6V7l-5 5 5 5v-3h3v-4zm14 2l-5-5v3h-3v4h3v3l5-5zm-9 3h-4v3H8l5 5 5-5h-3v-3z', // open_with（四向箭頭＝元件拖曳）
};

// 一個 Material 圖示 → inline SVG 字串（currentColor → 跟著 active/hover 文字色變化）。
function icon(name, size = 20) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" aria-hidden="true"><path d="${ICON_PATHS[name]}"/></svg>`;
}

// 筆刷類型（自由筆 pencil 的 brushType）。
const DRAW_BRUSHES = ['pen', 'marker', 'highlighter'];
const BRUSH_LABELS = { pen: '鋼筆', marker: '麥克筆', highlighter: '螢光筆' };
const BRUSH_ICON = { pen: 'pencil', marker: 'brush', highlighter: 'highlighter' };

// 各筆刷的渲染參數（純資料，可單測）：
//   fill=true → 變寬度填充外框（pen/marker，頭尾漸細）；fill=false → 等寬描邊（highlighter，半透明）。
//   widthMul = 相對 strokeWidth 的倍率；taperFrac = 頭尾各佔幾成做漸細；minScale = 端點最小寬度比例。
const BRUSH_RENDER = {
  pen: { fill: true, widthMul: 1.8, taperFrac: 0.18, minScale: 0, opacity: 1, blend: 'normal' },
  marker: { fill: true, widthMul: 3.2, taperFrac: 0.12, minScale: 0.5, opacity: 1, blend: 'normal' },
  highlighter: { fill: false, widthMul: 5, taperFrac: 0, minScale: 1, opacity: 0.4, blend: 'multiply' },
};
function brushStyle(brushType) { return BRUSH_RENDER[brushType] || BRUSH_RENDER.pen; }

// ── 鍵盤快捷鍵（Excalidraw 風格：數字 + 字母都可）────────────────────────────────
// 值為工具名（DRAW_TOOLS）或 'eyedropper'。鍵一律小寫；diamond(3)/image(9) 尚未實作故略過。
const TOOL_SHORTCUTS = {
  1: 'select', v: 'select',
  2: 'rect', r: 'rect',
  3: 'diamond', d: 'diamond',
  4: 'ellipse', o: 'ellipse',
  5: 'arrow', a: 'arrow',
  6: 'line', l: 'line',
  7: 'pencil', p: 'pencil',
  8: 'text', t: 'text',
  c: 'comment', // 指元件留言（無數字鍵；數字 1–8 已滿、9 留給未實作 image）
  i: 'eyedropper',
};
// 工具的中文標籤與主要字母提示（tooltip / aria）。
const TOOL_LABELS_ZH = { select: '選取', ellipse: '橢圓', arrow: '箭頭', pencil: '自由筆', text: '文字', rect: '矩形', diamond: '菱形', line: '直線', comment: '指元件' };
const TOOL_KEY = { select: 'V', rect: 'R', diamond: 'D', ellipse: 'O', arrow: 'A', line: 'L', pencil: 'P', text: 'T', comment: 'C' };

// key（單鍵）→ 工具名 / 'eyedropper' / null。大小寫不敏感。純函式。
function resolveShortcut(key) {
  if (key == null) return null;
  return TOOL_SHORTCUTS[String(key).toLowerCase()] || null;
}
// 用實體按鍵位置（e.code）解析快捷鍵：注音/非英文輸入法會把 e.key 變成組字字元，
// 但 e.code 仍是 "KeyR"/"Digit2"，據此映回原本的 TOOL_SHORTCUTS。
function resolveShortcutByCode(code) {
  if (typeof code !== 'string') return null;
  if (/^Digit[1-9]$/.test(code)) return resolveShortcut(code.slice(5));
  if (/^Key[A-Z]$/.test(code)) return resolveShortcut(code.slice(3).toLowerCase());
  return null;
}

// localhost / 本機環境判斷（繪圖是 dev-time 工具，只在本機掛入口；線上不顯示）。
function isLocalEnv(hostname) {
  return hostname === 'localhost' || hostname === '127.0.0.1'
      || hostname === '0.0.0.0' || hostname === '::1' || hostname === '';
}
// enableDraw 解析：'auto'(預設)=只 localhost；true=永遠；false=永不。
function shouldEnableDraw(mode, hostname) {
  if (mode === true) return true;
  if (mode === false) return false;
  return isLocalEnv(hostname); // 'auto' 或 undefined
}

/**
 * draw/geometry — 座標換算、幾何 bbox/平移/縮放重映射、自由筆平滑、端點吸附、
 * 群組運算、marquee 與命中測試（hit-test）。皆為無 DOM／無 closure 的純函式，
 * 沿用 viewport-% 座標慣例，可單測。由 draw-layer.js 聚合後對外 re-export。
 */

// px → viewport-%（沿用 index.js overlay click 的 toFixed(2) 慣例）。
function pxToPct(px, total) {
  if (!total) return 0;
  return parseFloat(((px / total) * 100).toFixed(2));
}

// viewport-% → px。
function pctToPx(pct, total) {
  return (pct / 100) * total;
}

// 視窗座標 (clientX/Y) → 相對 rect 的 % 點。自由畫＝固定畫布座標，不接 scroll anchor。
function clientToPct(clientX, clientY, rect) {
  return {
    x: pxToPct(clientX - rect.left, rect.width),
    y: pxToPct(clientY - rect.top, rect.height),
  };
}

// 兩個 % 點 → bounding box：{x,y}=左上、{w,h}=尺寸，皆為 %。
function rectFromPoints(a, b) {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(b.x - a.x),
    h: Math.abs(b.y - a.y),
  };
}

// 菱形（rhombus）四頂點：內接於 bbox（上、右、下、左中點）。純函式，px 或 % 皆可。
function diamondPoints(box) {
  return [
    [box.x + box.w / 2, box.y],
    [box.x + box.w, box.y + box.h / 2],
    [box.x + box.w / 2, box.y + box.h],
    [box.x, box.y + box.h / 2],
  ];
}

// 貼圖初始幾何（% 座標）：自然像素尺寸等比縮到 ≤ maxFrac 畫布，置於 atPoint 中心（無則畫布中心），夾進畫布。
// 純函式 → {x,y,w,h}（%）。等比在「像素空間」計算後再換成 %，確保視覺長寬比正確。
function imageGeom(natW, natH, canvasW, canvasH, atPoint, maxFrac = 0.6) {
  const r2 = n => parseFloat(n.toFixed(2));
  const CW = canvasW || 1, CH = canvasH || 1;
  const scale = Math.min(1, (maxFrac * CW) / (natW || 1), (maxFrac * CH) / (natH || 1)); // 等比、不放大
  // 單一參考軸：px → % 兩軸皆除以「寬」（與 render 一致）；置中用真實畫布中心 px。
  const wPx = natW * scale, hPx = natH * scale;
  const wPct = (wPx / CW) * 100;
  const hPct = (hPx / CW) * 100;
  const cxPx = atPoint ? (atPoint.x / 100) * CW : CW / 2;
  const cyPx = atPoint ? (atPoint.y / 100) * CW : CH / 2;
  const fullH = (CH / CW) * 100; // 可視畫布高在「寬-%」下的範圍
  let x = ((cxPx - wPx / 2) / CW) * 100;
  let y = ((cyPx - hPx / 2) / CW) * 100;
  x = Math.max(0, Math.min(x, 100 - wPct));        // 夾進畫布（寬）
  y = Math.max(0, Math.min(y, fullH - hPct));      // 夾進可視畫布（高）
  return { x: r2(x), y: r2(y), w: r2(wPct), h: r2(hPct) };
}
// 一次拖曳（起點 a、終點 b）→ 某工具的幾何（box 類 / 端點類）。pencil 另走累點邏輯。
function geomFromDrag(tool, a, b) {
  if (tool === 'ellipse' || tool === 'rect' || tool === 'diamond') return rectFromPoints(a, b);
  if (tool === 'arrow' || tool === 'line') return { from: { ...a }, to: { ...b } };
  return { x: b.x, y: b.y }; // text 等：落點即位置
}

// 抽稀：丟掉與上一個保留點距離 < minDist 的密集點（保留首尾），讓平滑曲線乾淨。
function thinPoints(points, minDist) {
  if (!points || points.length <= 2) return (points || []).slice();
  const out = [points[0]];
  let last = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const dx = points[i][0] - last[0], dy = points[i][1] - last[1];
    if (dx * dx + dy * dy >= minDist * minDist) { out.push(points[i]); last = points[i]; }
  }
  out.push(points[points.length - 1]);
  return out;
}

// 自由筆平滑（Excalidraw 風格手繪感）：二次貝茲「中點平滑」——
// 每段以「採樣點」當控制點、以「相鄰兩採樣點的中點」當端點 → 連續、無稜角。
// 純函式：input 為 px 點陣列 [[x,y]…]，回傳 SVG <path> 的 d 字串（M … Q … L …）。
function freehandPath(points, minDist = 1.5) {
  const pts = thinPoints(points, minDist);
  const r = n => Math.round(n * 100) / 100;
  if (pts.length === 0) return '';
  const p0 = pts[0];
  if (pts.length === 1) return `M ${r(p0[0])} ${r(p0[1])}`;                              // 單點 → round cap 顯示一個點
  if (pts.length === 2) return `M ${r(p0[0])} ${r(p0[1])} L ${r(pts[1][0])} ${r(pts[1][1])}`; // 兩點 → 直線
  let d = `M ${r(p0[0])} ${r(p0[1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const xc = (pts[i][0] + pts[i + 1][0]) / 2;
    const yc = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q ${r(pts[i][0])} ${r(pts[i][1])} ${r(xc)} ${r(yc)}`;
  }
  const last = pts[pts.length - 1];
  return d + ` L ${r(last[0])} ${r(last[1])}`; // 收尾接到最後一個採樣點
}

// 漸細係數：t（0..1 弧長位置）→ 0..1。頭尾各佔 taperFrac 從 0 線性升到 1，中段恆 1。
function taperScale(t, taperFrac = 0.15) {
  const f = taperFrac <= 0 ? 1e-4 : taperFrac;
  if (t < f) return t / f;
  if (t > 1 - f) return (1 - t) / f;
  return 1;
}

// 每個中心線點的線寬（依弧長位置漸細）。純函式，供 taperedOutline 與單測使用。
function outlineWidths(points, baseWidth, opts = {}) {
  const taperFrac = opts.taperFrac ?? 0.15;
  const minScale = opts.minScale ?? 0;
  const pts = thinPoints(points, 0.5);
  const n = pts.length;
  if (n === 0) return [];
  if (n === 1) return [baseWidth];
  const len = [0];
  let total = 0;
  for (let i = 1; i < n; i++) { total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); len.push(total); }
  if (!total) total = 1;
  return len.map(L => baseWidth * (minScale + (1 - minScale) * taperScale(L / total, taperFrac)));
}

// 頭尾漸細的「填充外框」path（pen/marker 用）：沿中心線兩側依 outlineWidths 偏移，
// 去程走一側、回程走另一側、封閉成多邊形。純函式 → SVG <path> 的 d（M…L…Z）。
function taperedOutline(points, baseWidth, opts = {}) {
  const pts = thinPoints(points, 0.5);
  const r = v => Math.round(v * 100) / 100;
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) { // 單點 → 圓點
    const rad = baseWidth / 2, [x, y] = pts[0];
    return `M ${r(x - rad)} ${r(y)} a ${r(rad)} ${r(rad)} 0 1 0 ${r(2 * rad)} 0 a ${r(rad)} ${r(rad)} 0 1 0 ${r(-2 * rad)} 0 Z`;
  }
  const widths = outlineWidths(points, baseWidth, opts);
  const left = [], right = [];
  for (let i = 0; i < n; i++) {
    const dir = pointDir(pts, i);
    const nx = -dir.y, ny = dir.x; // 法線
    const w = widths[i] / 2;
    left.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
    right.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  let d = `M ${r(left[0][0])} ${r(left[0][1])}`;
  for (let i = 1; i < n; i++) d += ` L ${r(left[i][0])} ${r(left[i][1])}`;
  for (let i = n - 1; i >= 0; i--) d += ` L ${r(right[i][0])} ${r(right[i][1])}`;
  return d + ' Z';
}
// 第 i 點的單位切線（用前後鄰點方向）。
function pointDir(pts, i) {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const m = Math.hypot(dx, dy) || 1;
  return { x: dx / m, y: dy / m };
}

// 任一物件 → 其 % bounding box（選取框 / 命中測試 / 縮放重映射用）。
// resolve(o)（選用）：回傳 arrow/line 解析後端點 {from,to}（el/obj anchor）。不傳則用 geom。
function geomBBox(o, resolve) {
  const g = o.geom;
  if (!g) return { x: 0, y: 0, w: 0, h: 0 }; // 防呆：非繪圖 doc（無 geom）→ 空框，不參與命中/標籤定位（避免讀 g.x crash）
  if (o.tool === 'ellipse' || o.tool === 'rect' || o.tool === 'diamond' || o.tool === 'image') return { x: g.x, y: g.y, w: g.w, h: g.h };
  if (o.tool === 'arrow' || o.tool === 'line') { const e = resolve ? resolve(o) : g; return rectFromPoints(e.from, e.to); }
  if (o.tool === 'pencil') {
    const xs = g.points.map(p => p[0]), ys = g.points.map(p => p[1]);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }
  if (o.tool === 'comment') return { x: g.x, y: g.y, w: g.w || 0, h: g.h || 0 }; // [fix2] 元件外框尺寸，不套 text 小框估算
  const w = Math.max(4, (o.text ? o.text.length : 1) * 1.2); // text：估一個可命中的框
  return { x: g.x, y: g.y - 2.5, w, h: 3.5 };
}

// 綁定標籤的錨點（% 座標）：line/arrow 取兩端中點；其餘取 bbox 中心。隨 geom 重算 → 跟著物件移動/縮放。
function labelAnchor(o, resolve) {
  if (o.tool === 'arrow' || o.tool === 'line') {
    const e = resolve ? resolve(o) : o.geom;
    return { x: (e.from.x + e.to.x) / 2, y: (e.from.y + e.to.y) / 2 };
  }
  const b = geomBBox(o, resolve);
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
}

// 平移物件幾何（移動）。回傳新 geom，不改入參。
function translateGeom(o, dx, dy) {
  const g = o.geom;
  if (o.tool === 'arrow' || o.tool === 'line')
    return { from: { x: g.from.x + dx, y: g.from.y + dy }, to: { x: g.to.x + dx, y: g.to.y + dy } };
  if (o.tool === 'pencil') return { points: g.points.map(([x, y]) => [x + dx, y + dy]) };
  if (o.tool === 'ellipse' || o.tool === 'rect' || o.tool === 'diamond' || o.tool === 'image') return { x: g.x + dx, y: g.y + dy, w: g.w, h: g.h };
  return { x: g.x + dx, y: g.y + dy }; // text
}

// 把幾何從 oldBox 等比重映射到 newBox（縮放）。回傳新 geom。
function remapGeom(o, oldBox, newBox) {
  const sx = oldBox.w ? newBox.w / oldBox.w : 0;
  const sy = oldBox.h ? newBox.h / oldBox.h : 0;
  const mx = x => newBox.x + (x - oldBox.x) * sx;
  const my = y => newBox.y + (y - oldBox.y) * sy;
  const g = o.geom;
  if (o.tool === 'arrow' || o.tool === 'line')
    return { from: { x: mx(g.from.x), y: my(g.from.y) }, to: { x: mx(g.to.x), y: my(g.to.y) } };
  if (o.tool === 'pencil') return { points: g.points.map(([x, y]) => [mx(x), my(y)]) };
  if (o.tool === 'ellipse' || o.tool === 'rect' || o.tool === 'diamond' || o.tool === 'image') return { x: newBox.x, y: newBox.y, w: newBox.w, h: newBox.h };
  return { x: mx(g.x), y: my(g.y) }; // text
}

function boxCorner(box, name) {
  const c = {
    nw: { x: box.x, y: box.y },
    ne: { x: box.x + box.w, y: box.y },
    se: { x: box.x + box.w, y: box.y + box.h },
    sw: { x: box.x, y: box.y + box.h },
  };
  return c[name];
}

// 拖某角 handle → 新 box：對角固定、拖到點 p，最後夾住最小尺寸。
function resizeBBox(oldBox, handle, p, minSize = MIN_DRAW_SIZE_PCT) {
  const fixed = boxCorner(oldBox, HANDLE_FIXED[handle] || 'nw');
  const box = rectFromPoints(fixed, p);
  if (box.w < minSize) box.w = minSize;
  if (box.h < minSize) box.h = minSize;
  return box;
}

// 設定箭頭/線段的端點（immutable）。which ∈ 'from'|'to'。回傳新 geom，不改入參。
function setEndpoint(geom, which, p) {
  return { ...geom, [which]: { x: p.x, y: p.y } };
}

// ── Batch 4 純函式：端點吸附 + element/object anchor 解析 ──────────────────────
// 吸附閾值（host rect %）。約等於 800px 寬畫布上 ~20px。改這裡即可調整吸附靈敏度。
const SNAP_THRESHOLD_PCT = 2.5;

// rect {x,y,w,h}（% 空間）→ 8 個吸附點：4 邊中點 + 4 角，各標 ref。
function rectAnchorPoints(rect) {
  const { x, y, w, h } = rect;
  return [
    { x: x + w / 2, y, ref: 'top' },
    { x: x + w, y: y + h / 2, ref: 'right' },
    { x: x + w / 2, y: y + h, ref: 'bottom' },
    { x, y: y + h / 2, ref: 'left' },
    { x, y, ref: 'tl' },
    { x: x + w, y, ref: 'tr' },
    { x: x + w, y: y + h, ref: 'br' },
    { x, y: y + h, ref: 'bl' },
  ];
}

// p {x,y} → rect 邊界上最近點。外部點 → clamp 到邊界；內部點 → 投影到最近的一條邊。
function nearestPointOnRect(p, rect) {
  const { x, y, w, h } = rect;
  const inside = p.x > x && p.x < x + w && p.y > y && p.y < y + h;
  if (!inside) {
    return { x: Math.max(x, Math.min(p.x, x + w)), y: Math.max(y, Math.min(p.y, y + h)) };
  }
  const dl = p.x - x, dr = x + w - p.x, dt = p.y - y, db = y + h - p.y;
  const m = Math.min(dl, dr, dt, db);
  if (m === dl) return { x, y: p.y };
  if (m === dr) return { x: x + w, y: p.y };
  if (m === dt) return { x: p.x, y };
  return { x: p.x, y: y + h };
}

// 其他畫圖物件（arrow/line）的端點 → 吸附候選，標上可建 obj anchor 的 objId/which。
const SNAP_SHAPE_TOOLS = ['rect', 'ellipse', 'diamond', 'image'];
function objectSnapPoints(objects, exceptId) {
  const pts = [];
  (objects || []).forEach(o => {
    if (o.id === exceptId) return;
    if (o.tool === 'arrow' || o.tool === 'line') { // line/arrow → 兩端點（鎖 which）
      pts.push({ x: o.geom.from.x, y: o.geom.from.y, objId: o.id, which: 'from' });
      pts.push({ x: o.geom.to.x, y: o.geom.to.y, objId: o.id, which: 'to' });
    } else if (SNAP_SHAPE_TOOLS.includes(o.tool)) { // 形狀 → bbox 8 錨點（鎖 relX/relY，隨形狀移動）
      const bbox = geomBBox(o);
      rectAnchorPoints(bbox).forEach(pt => {
        const rel = anchorRel(pt, bbox);
        pts.push({ x: pt.x, y: pt.y, objId: o.id, relX: rel.relX, relY: rel.relY });
      });
    }
  });
  return pts;
}

// p → candidates 中閾值內最近者 {point, cand}；皆超過閾值 → null。
function nearestSnap(p, candidates, threshold = SNAP_THRESHOLD_PCT) {
  let best = null, bestD = threshold;
  (candidates || []).forEach(c => {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d <= bestD) { bestD = d; best = c; }
  });
  return best ? { point: { x: best.x, y: best.y }, cand: best } : null;
}

// p(%) 在 elRect(%) 內的相對位置 0..1（除以零時回 0）。
function anchorRel(p, elRect) {
  return {
    relX: elRect.w ? (p.x - elRect.x) / elRect.w : 0,
    relY: elRect.h ? (p.y - elRect.y) / elRect.h : 0,
  };
}

// el anchor + elRect(%) → 絕對 % 點（anchorRel 的逆運算）。
function resolveAnchorPoint(anchor, elRect) {
  return {
    x: elRect.x + (anchor.relX || 0) * elRect.w,
    y: elRect.y + (anchor.relY || 0) * elRect.h,
  };
}

// 解析單一端點：有 el anchor → getRectPct(selector) 換算；有 obj anchor → 查目標物件端點；
// 無 anchor 或解析失敗 → 回 geom fallback。seen 防 obj anchor 互鎖造成無限遞迴。
function resolveOneEnd(o, which, getRectPct, objects, seen) {
  const anchor = o.endAnchors && o.endAnchors[which];
  const fallback = o.geom[which];
  if (!anchor) return fallback;
  if (anchor.kind === 'el') {
    const elRect = getRectPct && getRectPct(anchor.selector);
    return elRect ? resolveAnchorPoint(anchor, elRect) : fallback;
  }
  if (anchor.kind === 'obj') {
    if (!objects || seen.has(anchor.objId)) return fallback;
    const target = objects.find(t => t.id === anchor.objId);
    if (!target) return fallback;
    seen.add(o.id);
    if (anchor.relX != null) return resolveAnchorPoint(anchor, geomBBox(target)); // 鎖到形狀 bbox 相對位置
    const ends = resolveEndpoints(target, getRectPct, objects, seen);             // 鎖到 line/arrow 端點
    return ends[anchor.which] || fallback;
  }
  return fallback;
}

// 解析 arrow/line 物件的兩端 → {from,to}。供 render/geomBBox/labelAnchor 注入。
function resolveEndpoints(o, getRectPct, objects, seen = new Set()) {
  return {
    from: resolveOneEnd(o, 'from', getRectPct, objects, seen),
    to: resolveOneEnd(o, 'to', getRectPct, objects, seen),
  };
}

// 把某一端的 anchor 併入 endAnchors（immutable）。anchor 為 falsy → 清掉該端；
// 兩端皆空 → 回 undefined（物件不再帶 endAnchors）。
function mergeEndAnchor(prev, which, anchor) {
  const next = { ...(prev || {}) };
  if (anchor) next[which] = anchor; else delete next[which];
  return Object.keys(next).length ? next : undefined;
}

// ── Batch 3 純函式：持久群組（groupId）───────────────────────────────────────
// 指定 ids 設上新的 groupId（immutable）。不在 ids 中的物件保持不變。
function assignGroupId(objects, ids, gid) {
  const idSet = new Set(ids);
  return objects.map(o => idSet.has(o.id) ? { ...o, groupId: gid } : o);
}

// 指定 ids 清除 groupId（immutable）。不在 ids 中的物件保持不變。
function clearGroupId(objects, ids) {
  const idSet = new Set(ids);
  return objects.map(o => {
    if (!idSet.has(o.id)) return o;
    const next = { ...o };
    delete next.groupId;
    return next;
  });
}

// 將選取展開：若選取的物件屬於某群組，展開為所有群組成員 id（去重、依 objects 順序）。
function expandSelectionToGroups(objects, selectedIds) {
  const groupIds = new Set();
  selectedIds.forEach(id => {
    const o = objects.find(x => x.id === id);
    if (o && o.groupId) groupIds.add(o.groupId);
  });
  if (!groupIds.size) return selectedIds.slice();
  const expanded = new Set(selectedIds);
  objects.forEach(o => { if (o.groupId && groupIds.has(o.groupId)) expanded.add(o.id); });
  return objects.filter(o => expanded.has(o.id)).map(o => o.id);
}

// 回傳屬於同一 groupId 的所有物件 id。
function groupMembers(objects, gid) {
  return objects.filter(o => o.groupId === gid).map(o => o.id);
}

// 兩個 box（{x,y,w,h}）是否相交（marquee 命中測試用）。
function rectsIntersect(a, b) {
  return !(a.x > b.x + b.w || a.x + a.w < b.x || a.y > b.y + b.h || a.y + a.h < b.y);
}

// marquee（橡皮筋框）→ 命中的物件 id（bbox 與框相交者）。純函式。
function marqueeSelect(objects, mrect) {
  return objects.filter(o => rectsIntersect(geomBBox(o), mrect)).map(o => o.id);
}

// 點到線段最短距離（% 空間）。
function distPointToSegment(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
// 點到折線最短距離（pencil 的 points，[x,y][]）；空回 Infinity。
function polylineDist(p, points) {
  if (!points || !points.length) return Infinity;
  if (points.length === 1) return Math.hypot(p.x - points[0][0], p.y - points[0][1]);
  let m = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = { x: points[i - 1][0], y: points[i - 1][1] }, b = { x: points[i][0], y: points[i][1] };
    m = Math.min(m, distPointToSegment(p, a, b));
  }
  return m;
}
function pointNearPolyline(p, points, tol) { return polylineDist(p, points) <= tol; }
// 點到多邊形邊最短距離（pts＝[{x,y}] 依序，閉合）。
function polygonDist(p, pts) {
  let m = Infinity;
  for (let i = 0; i < pts.length; i++) m = Math.min(m, distPointToSegment(p, pts[i], pts[(i + 1) % pts.length]));
  return m;
}
function pointNearPolygon(p, pts, tol) { return polygonDist(p, pts) <= tol; }
// 點到橢圓外框的近似距離（radial 偏離 1 換回 % 距離）。
function ellipseOutlineDist(p, b) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, rx = b.w / 2, ry = b.h / 2;
  if (rx <= 0 || ry <= 0) return Math.hypot(p.x - cx, p.y - cy);
  const k = Math.hypot((p.x - cx) / rx, (p.y - cy) / ry); // =1 在外框上
  return Math.abs(k - 1) * Math.min(rx, ry);
}
function pointNearEllipseOutline(p, b, tol) { return ellipseOutlineDist(p, b) <= tol; }
// 外框形狀（fill:none 的 rect/diamond）的外框頂點。
function shapeOutlinePts(o, b) {
  return o.tool === 'diamond'
    ? [{ x: b.x + b.w / 2, y: b.y }, { x: b.x + b.w, y: b.y + b.h / 2 }, { x: b.x + b.w / 2, y: b.y + b.h }, { x: b.x, y: b.y + b.h / 2 }]
    : [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y }, { x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y + b.h }];
}
function isOutlinedShape(o) {
  return (o.tool === 'rect' || o.tool === 'ellipse' || o.tool === 'diamond')
    && !(o.style && o.style.fill && o.style.fill !== 'none');
}
// 點到物件的「命中距離」(% 空間)；> tol 視為未命中回 Infinity。
// 細線(arrow/line/pencil)＝實際幾何距離；外框形狀＝外框線距離（大空白內部不蓋底下物件）；
// 填充形狀 / image / text＝bbox 內部回 0（實心命中）。ends＝解析後端點（選用）。
// hitTest 用此「距離」取最近者，解決細線穿過外框形狀邊緣時誤選形狀的問題。
function objHitDist(o, p, tol, ends) {
  if (o.tool === 'arrow' || o.tool === 'line') {
    const e = ends || o.geom;
    const d = distPointToSegment(p, e.from, e.to);
    return d <= tol ? d : Infinity;
  }
  if (o.tool === 'pencil') {
    const d = polylineDist(p, o.geom.points);
    return d <= tol ? d : Infinity;
  }
  const b = geomBBox(o);
  if (isOutlinedShape(o)) {
    const d = o.tool === 'ellipse' ? ellipseOutlineDist(p, b) : polygonDist(p, shapeOutlinePts(o, b));
    return d <= tol ? d : Infinity;
  }
  const inside = p.x >= b.x - tol && p.x <= b.x + b.w + tol && p.y >= b.y - tol && p.y <= b.y + b.h + tol;
  return inside ? 0 : Infinity;
}
// 點是否命中物件（boolean 包裝，向後相容）。
function pointHitsObject(o, p, tol, ends) { return objHitDist(o, p, tol, ends) !== Infinity; }

/**
 * draw/selectors — P4 結構化匯出：CSS selector 擷取、精簡 JSON export、
 * 標注簽章（sig）與側邊面板 row 資料。純函式（唯一 DOM 依賴為讀取 element 屬性/位置，
 * 無 closure 狀態）。由 draw-layer.js 聚合後對外 re-export。
 */

// ── P4 結構化匯出（selector 擷取 + 精簡 JSON）────────────────────────────────────
// `data-fb-id` 排第一：它存在的唯一理由就是「回饋要錨在這裡」，動它的人知道自己在動什麼。
// 其餘幾個是測試用的識別碼——測試一重構就會改名，只是沒有更好的東西時的替代品。
const ANCHOR_DATA_ATTRS = ['data-fb-id', 'data-testid', 'data-test', 'data-cy', 'data-id'];
function cssEscape(s) {
  if (typeof CSS !== 'undefined' && CSS.escape) return CSS.escape(s);
  return String(s).replace(/[^a-zA-Z0-9_-]/g, '\\$&'); // node fallback（無 CSS API）
}
function nthOfType(el) {
  const parent = el.parentElement || el.parentNode;
  if (!parent || !parent.children) return null;
  const same = [...parent.children].filter(c => c.tagName === el.tagName);
  if (same.length <= 1) return null;
  return same.indexOf(el) + 1;
}
/**
 * 這個 selector 是否唯一指回同一個元素。
 *
 * 沒有這道驗證的話，id 與 data-* 這兩條捷徑會靜默出錯：MUI 的每個圖示都自帶
 * `data-testid="ReplayIcon"` 這種名字，同一頁往往有好幾個——標注會錨到第一個，
 * 也就是**別人身上**，而且完全不會報錯。重複的 id 同理（HTML 沒人強制唯一）。
 */
function resolvesTo(sel, el) {
  const doc = el.ownerDocument;
  if (!doc || !doc.querySelectorAll) return true;   // 非瀏覽器環境（單測）不擋
  try {
    const found = doc.querySelectorAll(sel);
    return found.length === 1 && found[0] === el;
  } catch { return false; }                          // escape 不掉的字元 → 當作不可用
}

// DOM 元素 → 穩定 CSS selector（id 優先 → data-* → nth-of-type 路徑）。
// 每條捷徑都必須 querySelector round-trip 回同一個元素才採用，否則往下一種退。
function cssSelectorFor(el) {
  if (!el || !el.tagName) return null;
  if (el.id) {
    const byId = '#' + cssEscape(el.id);
    if (resolvesTo(byId, el)) return byId;
  }
  for (const attr of ANCHOR_DATA_ATTRS) {
    const v = el.getAttribute && el.getAttribute(attr);
    if (!v) continue;
    const byAttr = `[${attr}="${cssEscape(v)}"]`;
    if (resolvesTo(byAttr, el)) return byAttr;
  }
  const parts = [];
  let cur = el;
  while (cur && cur.tagName) {
    const tag = cur.tagName.toLowerCase();
    if (tag === 'html' || tag === 'body') break;
    if (cur.id) {
      const byId = '#' + cssEscape(cur.id);
      if (resolvesTo(byId, cur)) { parts.unshift(byId); break; }
    }
    const hit = cur.getAttribute
      && ANCHOR_DATA_ATTRS.map(a => [a, cur.getAttribute(a)]).find(([a, x]) => x && resolvesTo(`[${a}="${cssEscape(x)}"]`, cur));
    if (hit) { parts.unshift(`[${hit[0]}="${cssEscape(hit[1])}"]`); break; }
    const n = nthOfType(cur);
    parts.unshift(n ? `${tag}:nth-of-type(${n})` : tag);
    cur = cur.parentElement || cur.parentNode;
  }
  return parts.length ? parts.join(' > ') : null;
}

// DrawObject[] → 精簡結構化匯出（省 token；只含有意義欄位）。純函式。
function buildExport(objects, viewport = {}) {
  return {
    viewport: { w: viewport.w || 0, h: viewport.h || 0 },
    annotations: (objects || []).map(o => {
      const a = { id: o.id, tool: o.tool };
      if (o.anchor != null) a.selector = o.anchor;
      const text = (o.label != null && o.label !== '') ? o.label : (o.text != null ? o.text : null);
      if (text != null) a.text = text;
      if (o.style && o.style.color) a.color = o.style.color;
      if (o.imageRef != null) a.image = true; // 標記有圖（dataURL 不塞進精簡 JSON）
      a.geom = o.geom;
      return a;
    }),
  };
}

// ── P6 側邊標注紀錄面板：row 資料（純函式，可單測）─────────────────────────────────
// 每個工具的友善預設標籤（物件無 label/text 時，面板顯示這個 → 比 'ellipse' 易讀）。
const ANNOTATION_TOOL_LABELS = {
  ellipse: '圈選', arrow: '箭頭', line: '直線', rect: '矩形', diamond: '菱形',
  pencil: '手繪', text: '文字', image: '參考圖', comment: '指元件',
};
// 指元件 comment 的畫布外框幾何：每幀用 anchor selector 重解析底層元件 rect（隨元件移位/捲動跟著貼）；
// 無 anchor 或解析失敗（元件消失）→ 退回建立時存的 o.geom。純函式（getRect 注入，可單測）。
function commentViewGeom(o, getRect) {
  if (o && o.anchor) {
    const r = getRect(o.anchor);
    if (r) return r;
  }
  return o ? o.geom : undefined;
}
// DrawObject[] → 側邊「標注紀錄」面板的 row 資料。純函式：
//   text：label（綁定標籤）優先 → text（文字工具）→ 工具友善預設（圈選/箭頭…）。
//   selector：取 anchor（elementFromPoint 擷取的元件），無則 null。
//   color：取 style.color。icon：對映合法的工具圖示名（無對應者退回 'rect'）。
// 標注內容簽章：捕捉「送出時會帶的使用者可見內容」。改幾何/文字/顏色/錨點 → 簽章變 → 視為未送。
function annotationSig(o) {
  return JSON.stringify({ tool: o.tool, geom: o.geom, text: o.text, label: o.label, anchor: o.anchor, style: o.style });
}
// 決定（在 AI 方案卡上選的選項）進佇列的簽章：改選不同選項 → 簽章變 → 回未送。
function decisionSig(d) {
  return JSON.stringify({ replyId: d.replyId, optionId: d.optionId, optionLabel: d.optionLabel });
}
function noteSig(n) {
  // attachments 只在有附件時進簽章（undefined 會被 JSON.stringify 略過）→ 沒附件的舊註記簽章不變、不會被誤判成未送。
  const atts = Array.isArray(n.attachments) && n.attachments.length ? n.attachments.map(a => a.path || a.url) : undefined;
  return JSON.stringify({ text: n.text, sel: n.sel, objId: n.objId, range: n.range, attachments: atts });
}
// 元件位移紀錄簽章：改拖曳量（dx/dy）或換元件（sel）→ 簽章變 → 視為未送（與 annotationSig 同語意）。
function moveSig(m) {
  return JSON.stringify({ sel: m.sel, dx: m.dx, dy: m.dy });
}
// 程式碼範圍註記的顯示標籤：`path:startLine–endLine`（單行退化成 `path:line`）。
// en-dash（–, U+2013）與 GitHub 行號範圍一致。純函式，供標注紀錄列與卡片標題共用。
function rangeLabel(range) {
  if (!range || range.path == null) return null;
  const { path, startLine, endLine } = range;
  return endLine != null && endLine !== startLine
    ? `${path}:${startLine}–${endLine}`
    : `${path}:${startLine}`;
}
// sentSigs＝{objId: 上次成功送出時的簽章}；row.sent＝目前簽章與已送簽章相符（送出後沒再改）。
function annotationRows(objects, sentSigs) {
  return (objects || []).map(o => {
    const text = (o.label != null && o.label !== '') ? o.label
      : (o.text != null && o.text !== '') ? o.text
      : (ANNOTATION_TOOL_LABELS[o.tool] || o.tool);
    return {
      id: o.id,
      tool: o.tool,
      icon: ICON_PATHS[o.tool] ? o.tool : 'rect', // 面板圖示用（image 無專屬圖示 → 退回方框）
      text,
      selector: o.anchor != null ? o.anchor : null,
      color: (o.style && o.style.color) || null,
      sent: !!(sentSigs && sentSigs[o.id] === annotationSig(o)),
      archived: !!o.hidden, // 送出後收納中（畫布隱藏）→ 面板顯示「還原到畫布」
      groupId: o.groupId || null,
    };
  });
}

/**
 * draw/model — 繪圖物件的資料模型與純資料運算：z-order 重排、樣式套用、
 * command apply/invert 與 undo/redo 堆疊、物件 id 產生、序列化／反序列化（含 Firestore drawingToDoc）。
 * 無 DOM／無 closure 依賴，可單測。由 draw-layer.js 聚合後對外 re-export。
 */

// z-order：把 id 在 id 陣列中往前/後/頂/底重排（陣列尾＝最上層）。回傳新陣列。
function reorderIds(ids, id, op) {
  const i = ids.indexOf(id);
  if (i < 0) return ids.slice();
  const next = ids.slice();
  next.splice(i, 1);
  if (op === 'front') next.push(id);
  else if (op === 'back') next.unshift(id);
  else if (op === 'forward') next.splice(Math.min(i + 1, next.length), 0, id);
  else if (op === 'backward') next.splice(Math.max(i - 1, 0), 0, id);
  else next.splice(i, 0, id);
  return next;
}

// 多選 z-order：整組一起移動，保留它們彼此的相對順序。回傳新 id 陣列。
function reorderMany(ids, selectedIds, op) {
  const selSet = new Set(selectedIds);
  const sel = ids.filter(id => selSet.has(id)); // 依現有 z 順序保相對序
  if (!sel.length) return ids.slice();
  const rest = ids.filter(id => !selSet.has(id));
  if (op === 'front') return [...rest, ...sel];
  if (op === 'back') return [...sel, ...rest];
  if (op === 'forward') return shiftGroup(ids, selSet, +1);
  if (op === 'backward') return shiftGroup(ids, selSet, -1);
  return ids.slice();
}
// 把選取群組整體往 dir（+1 上 / -1 下）移一步，群組成員不互相穿越。
function shiftGroup(ids, selSet, dir) {
  const arr = ids.slice();
  if (dir > 0) {
    for (let i = arr.length - 2; i >= 0; i--) {
      if (selSet.has(arr[i]) && !selSet.has(arr[i + 1])) { const t = arr[i]; arr[i] = arr[i + 1]; arr[i + 1] = t; }
    }
  } else {
    for (let i = 1; i < arr.length; i++) {
      if (selSet.has(arr[i]) && !selSet.has(arr[i - 1])) { const t = arr[i]; arr[i] = arr[i - 1]; arr[i - 1] = t; }
    }
  }
  return arr;
}

// 顏色/筆粗套用（純）：依 tool/selectedIds 決定「只設預設」或「同時改選取的所有物件」。
// 回傳 { defaultStyle, objects, cmds }；eyedropper 與 picker 共用同一路徑。
function applyStylePatch({ tool, selectedIds, objects, defaultStyle }, patch) {
  const nextDefault = { ...defaultStyle, ...patch };
  // 有選取就套到選取物件（不限 select 工具）：剛建立的物件會 auto-select，
  // 此時按顏色/筆寬/字級應「即時換」到該物件，同時更新預設供下一個物件用。
  const sel = new Set(selectedIds || []);
  if (!sel.size) return { defaultStyle: nextDefault, objects, cmds: [] };
  const cmds = [];
  const nextObjects = objects.map(o => {
    if (!sel.has(o.id)) return o;
    const before = { style: { ...o.style } };
    const after = { style: { ...o.style, ...patch } };
    cmds.push({ type: 'update', id: o.id, before, after });
    return { ...o, ...after };
  });
  return { defaultStyle: nextDefault, objects: nextObjects, cmds };
}

// EyeDropper API 偵測（feature-detect；可注入 win 以利單測）。
function eyedropperSupported(win = (typeof window !== 'undefined' ? window : undefined)) {
  return !!win && typeof win.EyeDropper === 'function';
}

function reindexByIds(objects, ids) {
  const map = {};
  objects.forEach(o => { map[o.id] = o; });
  return ids.map(id => map[id]).filter(Boolean);
}

// ── undo/redo command（純：apply 正向、invert 反向；皆回傳新陣列）─────────────
// cmd 形狀：
//   { type:'create', obj }
//   { type:'delete', obj, index }
//   { type:'update', id, before, after }   // patch（{geom} / {style}）→ 涵蓋 move/resize/style
//   { type:'reorder', before:[ids], after:[ids] }
function applyCommand(objects, cmd) {
  if (cmd.type === 'create') return objects.concat(cmd.obj);
  if (cmd.type === 'delete') return objects.filter(o => o.id !== cmd.obj.id);
  if (cmd.type === 'update') return objects.map(o => (o.id === cmd.id ? { ...o, ...cmd.after } : o));
  if (cmd.type === 'reorder') return reindexByIds(objects, cmd.after);
  if (cmd.type === 'batch') return cmd.cmds.reduce((objs, c) => applyCommand(objs, c), objects);
  if (cmd.type === 'deleteMany') {
    const ids = new Set(cmd.items.map(it => it.obj.id));
    return objects.filter(o => !ids.has(o.id));
  }
  return objects;
}

function invertCommand(objects, cmd) {
  if (cmd.type === 'create') return objects.filter(o => o.id !== cmd.obj.id);
  if (cmd.type === 'delete') {
    const next = objects.slice();
    next.splice(Math.min(cmd.index, next.length), 0, cmd.obj);
    return next;
  }
  if (cmd.type === 'update') return objects.map(o => (o.id === cmd.id ? { ...o, ...cmd.before } : o));
  if (cmd.type === 'reorder') return reindexByIds(objects, cmd.before);
  if (cmd.type === 'batch') return cmd.cmds.slice().reverse().reduce((objs, c) => invertCommand(objs, c), objects);
  if (cmd.type === 'deleteMany') {
    const next = objects.slice();
    cmd.items.slice().sort((a, b) => a.index - b.index) // 由小到大插回 → 原索引正確
      .forEach(it => { next.splice(Math.min(it.index, next.length), 0, it.obj); });
    return next;
  }
  return objects;
}

// undo/redo 指標堆疊（純邏輯，無 DOM）：push 清空 redo；undo/redo 在兩堆間搬。
function makeUndoStack() {
  const undo = [], redo = [];
  return {
    push(cmd) { undo.push(cmd); redo.length = 0; },
    undo() { if (!undo.length) return null; const c = undo.pop(); redo.push(c); return c; },
    redo() { if (!redo.length) return null; const c = redo.pop(); undo.push(c); return c; },
    canUndo: () => undo.length > 0,
    canRedo: () => redo.length > 0,
  };
}

function normalizeStyle(style = {}) {
  const out = {
    color: style.color || DEFAULT_DRAW_STYLE.color,
    strokeWidth: style.strokeWidth ?? DEFAULT_DRAW_STYLE.strokeWidth,
    fill: style.fill || DEFAULT_DRAW_STYLE.fill,
    fontSize: style.fontSize || DEFAULT_DRAW_STYLE.fontSize, // 文字工具字體大小（px）
  };
  if (style.brushType) out.brushType = style.brushType; // 自由筆刷類型（pen/marker/highlighter）
  if (style.heads) out.heads = style.heads; // line/arrow 端點箭頭模式（none/end/start/both）
  return out;
}

let _idSeq = 0;
function nextDrawId() { return 'd' + (++_idSeq); }
function nextGroupId() { return 'g' + (++_idSeq); }
// 還原既有資料（localStorage / 團隊同步）後，把計數器推進到已用過的最大序號，
// 避免新物件 / 新註記拿到與還原物件相同的 id（撞 id → 兩列共用 sendUnchecked/selection，
// 表現為「勾一個全選」「新增註記自動被群組」）。接受 id 與 groupId 字串陣列。
function bumpIdSeq(ids) {
  for (const id of ids) {
    const m = /^[dg](\d+)$/.exec(String(id));
    if (m && +m[1] > _idSeq) _idSeq = +m[1];
  }
}

// 組裝一個 DrawObject（plan §4.2 子集：id/tool/geom/style[/text]）。
// z 由繪圖層在 commit 時依 DOM 順序戳上（stampZ），純函式不負責。
function makeDrawObject({ id, tool, geom, style, text, imageRef, endAnchors, screenId, hidden, archivedAt, n } = {}) {
  const obj = { id: id || nextDrawId(), tool, geom, style: normalizeStyle(style) };
  if (text != null) obj.text = text;
  if (imageRef != null) obj.imageRef = imageRef; // image 物件的 dataURL（P3）/ 本機路徑（P4）
  if (endAnchors != null) obj.endAnchors = endAnchors; // arrow/line 端點 element/object 硬鎖
  if (screenId != null) obj.screenId = screenId; // 決策 A：標注所屬頁面/screen（未傳＝全域，向後相容全畫）
  if (n != null) obj.n = n; // 框號（AI 訊息紀錄啟用時才給）
  if (hidden) obj.hidden = true; // 送出後「收納」：從畫布隱藏、仍留標注紀錄（可還原）
  if (archivedAt != null) obj.archivedAt = archivedAt; // 收納時間戳（ms）
  return obj;
}

// 精簡序列化（之後匯出給 AI 用）。z 若已戳上則一併輸出。
function serializeDrawObject(obj) {
  const out = { id: obj.id, tool: obj.tool, geom: obj.geom, style: obj.style };
  if (obj.n != null) out.n = obj.n;
  if (obj.text != null) out.text = obj.text;
  if (obj.label != null && obj.label !== '') out.label = obj.label; // 綁定標籤
  if (obj.anchor != null) out.anchor = obj.anchor;                  // elementFromPoint selector
  if (obj.imageRef != null) out.imageRef = obj.imageRef;            // 貼圖 dataURL/路徑
  if (obj.z != null) out.z = obj.z;
  if (obj.groupId != null) out.groupId = obj.groupId;
  if (obj.endAnchors != null) out.endAnchors = obj.endAnchors; // 端點硬鎖（有才帶）
  if (obj.screenId != null) out.screenId = obj.screenId;       // 頁面/screen 歸屬（有才帶）
  if (obj.hidden) out.hidden = true;                           // 送出後收納：畫布隱藏狀態（可還原）
  if (obj.archivedAt != null) out.archivedAt = obj.archivedAt; // 收納時間戳
  return out;
}

// ── 本機持久化純函式（dev 模式；可單測）──────────────────────────────────────
// 序列化 objects → plain doc 陣列（跳過 image：dataURL 輕易超出 localStorage 配額，
// 與 §4.6 vectors-only 哲學一致；code comment: images 不走本機持久化）。
function serializeObjectsForLocal(objects) {
  return objects.filter(o => o.tool !== 'image').map(serializeDrawObject);
}
// plain doc 陣列 → DrawObject[]（類似 rehydrateDrawing，供 initDrawLayer 初始載入）。
function hydrateObjectsFromLocal(docs) {
  if (!Array.isArray(docs)) return [];
  return docs.map(doc => {
    const obj = makeDrawObject({ id: doc.id, tool: doc.tool, geom: doc.geom, style: doc.style, text: doc.text, screenId: doc.screenId, hidden: doc.hidden, archivedAt: doc.archivedAt, n: doc.n });
    if (doc.label != null) obj.label = doc.label;
    if (doc.anchor != null) obj.anchor = doc.anchor;
    if (doc.endAnchors != null) obj.endAnchors = doc.endAnchors;
    if (doc.groupId != null) obj.groupId = doc.groupId;
    return obj;
  });
}

// 團隊模式 Firestore 文件序列化（純函式，可單測）。
// 與 serializeDrawObject 的關鍵差異：**故意不輸出 imageRef / PNG dataURL**
//（plan §4.6：PNG 永不進 Firestore；image 物件於 sync 層整顆跳過，這裡即使被呼叫也保證無 dataURL）。
// 只保留向量欄位：id / tool / geom / style（＋有意義時的 text / label / anchor / z）。
function drawingToDoc(obj) {
  const doc = { id: obj.id, tool: obj.tool, geom: obj.geom, style: obj.style };
  if (obj.n != null) doc.n = obj.n;
  if (obj.text != null) doc.text = obj.text;                       // 文字工具內容
  if (obj.label != null && obj.label !== '') doc.label = obj.label; // 綁定標籤
  if (obj.anchor != null) doc.anchor = obj.anchor;                 // elementFromPoint selector
  if (obj.z != null) doc.z = obj.z;                                // z-order
  if (obj.groupId != null) doc.groupId = obj.groupId;              // 群組 id
  if (obj.endAnchors != null) doc.endAnchors = obj.endAnchors;     // 端點硬鎖（有才帶）
  if (obj.screenId != null) doc.screenId = obj.screenId;          // 頁面/screen 歸屬（有才帶）
  if (obj.hidden) doc.hidden = true;                              // 送出後收納：畫布隱藏狀態（可還原，經同一 PUT 通道存檔）
  if (obj.archivedAt != null) doc.archivedAt = obj.archivedAt;    // 收納時間戳
  return doc; // 注意：不含 imageRef / dataURL（PNG 永不進 Firestore）
}

// ── 墓碑（tombstone）：刪除改標記，不真的移除紀錄 ──────────────────────────────────
// 根因：多寫入者（多分頁 / 並發 client）各自持有整份 store 再整份回寫，A 端刪掉的項目
// 被 B 端的舊快照回寫「復活」。改法＝刪除寫入 {deleted:true, deletedAt} 墓碑；render /
// 清單過濾墓碑；合併時墓碑優先（同 id：deletedAt 最新者贏，且墓碑壓過遠端非刪 doc）。
// 墓碑集合形狀：{ [id]: deletedAt(ms) }。以下皆純函式，可單測。

// 30 天：compact（清理）時，早於此的墓碑可安全丟棄（久到不再有舊快照能回寫復活）。
const TOMBSTONE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

// 合併兩份墓碑集合 → 聯集；同 id 取較新的 deletedAt（最新者贏）。回傳新物件，不改入參。
function mergeTombstones(a, b) {
  const out = {};
  for (const src of [a, b]) {
    if (!src) continue;
    for (const id in src) {
      const at = Number(src[id]) || 0;
      if (!(id in out) || at > out[id]) out[id] = at;
    }
  }
  return out;
}

// 某 id 是否已被墓碑標記（deletedAt 為真值）。
function isTombstoned(tombstones, id) {
  return !!(tombstones && tombstones[id]);
}

// 從帶 .id 的項目陣列（objects / notes / docs）濾掉已墓碑者。回傳新陣列。
function filterTombstoned(items, tombstones) {
  if (!Array.isArray(items)) return [];
  if (!tombstones) return items.slice();
  return items.filter(it => !(it && isTombstoned(tombstones, it.id)));
}

// compact：丟棄早於 maxAgeMs 的墓碑（now - deletedAt > maxAgeMs）。回傳新物件。
// 只提供函式、不自動排程（由維護腳本 / 呼叫端決定何時跑）。
function compactTombstones(tombstones, now = Date.now(), maxAgeMs = TOMBSTONE_MAX_AGE_MS) {
  const out = {};
  if (!tombstones) return out;
  for (const id in tombstones) {
    const at = Number(tombstones[id]) || 0;
    if (now - at <= maxAgeMs) out[id] = at;
  }
  return out;
}

/**
 * draw/dom — 建立 SVG／HTML 元素的小工具（draw 前綴避免 bundle 時與 index.js 同名 top-level 衝突）。
 * 由 render / toolbar / record-panel 與 draw-layer.js 共用。
 */

// ── DOM helpers（draw 前綴避免 bundle 時與 index.js 同名 top-level 衝突）────────
function drawSvgEl(tag, attrs = {}) {
  const n = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => { n.setAttribute(k, String(v)); });
  return n;
}
function drawHtmlEl(tag, cls) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  return n;
}

/**
 * draw/styles — 繪圖層的 CSS（DRAW_STYLES 常數）與注入函式 injectDrawStyles。
 * 一次性以 <style id="pc-draw-styles"> 注入 document.head；與 src/styles.js（留言層樣式）分屬不同層。
 */

const DRAW_STYLES = `
/* ── 語意色 token（design system）：draw 引擎 chrome 用色集中於此，逐處以 var() 取用。
   ⚠️ 筆刷 8 色調色盤（DRAW_COLORS，draw/constants.js）＝功能性使用者色盤，不在此收斂、原值不動。
   純白 #fff、繪圖內容色 #E5484D（文字工具 ink）、彩虹自訂色 swatch，以及陰影/遮罩 rgba 效果值
   維持字面值（非品牌色，收斂無益且易致視覺漂移）。 */
:root {
  /* accent — 系統主色（violet：選取/啟用/連結/紀錄強調） */
  --pc-accent: #635a8f;
  --pc-accent-strong: #4d4670;
  --pc-accent-ring: #6b4fb5;         /* spotlight 聚焦環 */
  --pc-accent-rgb: 99, 90, 143;      /* rgba() 淡色底用 */
  /* status */
  --pc-danger: #BA1A1A;              /* 自繪物件高亮（紅） */
  --pc-danger-rgb: 186, 26, 26;
  --pc-danger-ink: #b91c1c;          /* danger 按鈕文字/邊框 */
  --pc-danger-hover: #d64545;        /* 移除鈕 hover */
  --pc-success: #0d7a4f;             /* 已送出 */
  --pc-success-rgb: 22, 163, 74;
  --pc-warning: #B7791F;             /* 已排佇列（琥珀） */
  --pc-warning-ink: #9a6a00;         /* 未送出文字 */
  --pc-warning-rgb: 183, 121, 31;
  /* 深色 surface（工具列/選單/help/context/fab/popover） */
  --pc-surface-dark: #1e1e1e;
  --pc-surface-dark-hover: #333;
  --pc-border-dark: #444;
  --pc-divider-dark: #3a3a3a;
  --pc-on-dark: #e5e7eb;
  --pc-on-dark-muted: #9aa0a6;
  /* 淺色 surface / neutral ramp（便利貼卡＋側欄抽屜，沿用留言層 slate） */
  --pc-surface-note: #fffdf7;
  --pc-surface-muted: #f8fafc;
  --pc-ink: #1f2937;
  --pc-ink-strong: #111827;
  --pc-ink-2: #475569;
  --pc-ink-3: #6b7280;
  --pc-slate: #1e293b;
  --pc-muted: #94a3b8;
  --pc-border: #cbd5e1;
  --pc-border-2: #e2e8f0;
  --pc-border-3: #eef2f6;
}

/* width/height:100% 不可省：<svg> 是 replaced element，預設 intrinsic 300×150，
   只給 inset:0 不會撐滿 host → 超出 300px 的點會穿到底下的 app（pointerdown 收不到）。 */
#pc-draw { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 220; pointer-events: none; }
#pc-draw.pc-draw-active { pointer-events: auto; cursor: crosshair; }
#pc-draw.pc-draw-select { cursor: default; }
/* ── 元件拖曳層（move 模式：抓真實 DOM 元件拖到想要的位置，位移落成可讀回的紀錄）──
   啟用時整層吃指標抓取；hover 高亮候選元件，拖曳中元件本體加 grabbing outline。 */
.pc-move-layer { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 226; pointer-events: none; }
.pc-move-layer.pc-move-active { pointer-events: auto; cursor: grab; }
.pc-move-layer.pc-move-active:active { cursor: grabbing; }
.pc-move-hl { position: absolute; pointer-events: none; box-sizing: border-box; border-radius: 6px; z-index: 1;
  outline: 2px dashed var(--pc-accent); outline-offset: 1px; background: rgba(var(--pc-accent-rgb), .06); }
.pc-move-hl-label { position: absolute; top: -20px; left: 0; background: var(--pc-accent); color: #fff;
  font-size: 11px; font-weight: 600; padding: 1px 7px; border-radius: 5px; white-space: nowrap; }
/* 拖曳中的真實元件：加輪廓 + 半透明，讓使用者看得出「正在被搬的是這一顆」。ghost 觀感靠 opacity。 */
.pc-move-dragging { outline: 2px solid var(--pc-accent) !important; outline-offset: 2px; opacity: .85 !important; cursor: grabbing !important; }
/* ── 元件註記層（note 模式：hover 框元件 → 點選 → 對元件下 prompt，AI 回方案卡）── */
.pc-note-layer { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 225; pointer-events: none; }
.pc-note-layer.pc-note-active { pointer-events: auto; cursor: crosshair; }
/* hover 高亮框（inspect 式虛線）：DOM 元件 teal、自繪物件 red */
.pc-note-hl { position: absolute; pointer-events: none; box-sizing: border-box; border-radius: 6px; z-index: 1; }
.pc-note-hl.is-dom { outline: 2px dashed var(--pc-accent); outline-offset: 1px; background: rgba(var(--pc-accent-rgb), .06); }
.pc-note-hl.is-obj { outline: 2px dashed var(--pc-danger); outline-offset: 1px; background: rgba(var(--pc-danger-rgb), .06); }
.pc-note-hl-label { position: absolute; top: -20px; left: 0; background: var(--pc-accent); color: #fff;
  font-size: 11px; font-weight: 600; padding: 1px 7px; border-radius: 5px; white-space: nowrap; }
.pc-note-hl.is-obj .pc-note-hl-label { background: var(--pc-danger); }
/* 元件上的留言標記：持續實線外框（貼齊元件、零間隙）+ 角落圓 badge（violet=DOM、red=自繪）。
   badge 騎在框左上「角」外側（不落在框內緣）→ 不覆蓋元件內容；外框 pointer-events:none 讓底層仍可
   被 hover/點選下一則 note，只有 badge 可點。系統色改用 violet（避免與 Jubo teal 品牌色打架）。 */
.pc-note-mark { position: absolute; box-sizing: border-box; pointer-events: none; z-index: 2;
  border: 2px solid var(--pc-accent); border-radius: 6px; }
.pc-note-mark.is-obj { border-color: var(--pc-danger); }
.pc-note-mark.is-point { border: none; width: 0; height: 0; } /* 無法解析範圍 → 只剩 badge */
.pc-note-tab { position: absolute; left: 0; top: 0; transform: translate(-50%, -50%);
  pointer-events: auto; cursor: pointer; display: flex; align-items: center; justify-content: center;
  width: 21px; height: 21px; border-radius: 50%; background: var(--pc-accent); color: #fff;
  font-size: 11px; font-weight: 700; line-height: 1; border: 2px solid #fff;
  box-shadow: 0 1px 4px rgba(0,0,0,.3); }
.pc-note-mark.is-obj .pc-note-tab { background: var(--pc-danger); }
.pc-note-tab:hover { filter: brightness(1.1); }
.pc-note-card.is-focused { box-shadow: 4px 4px 0 rgba(17,24,39,.9); border-color: var(--pc-ink-strong); }
.pc-note-mark.is-dim { opacity: 0.4; }
/* spotlight：聚焦某則 note 時，用超大 box-shadow 把四周罩暗、只留目標元件亮著 + 亮環（Driver.js/Shepherd 式）。
   外框內側透明 → 底層元件透出來仍是亮的；四周 rgba 暗罩由 noteLayer(inset:0) 裁切。 */
.pc-note-mark.is-spotlight { box-shadow: 0 0 0 3px var(--pc-accent-ring), 0 0 0 9999px rgba(15,23,42,.55); }
.pc-note-mark.is-spotlight.is-obj { box-shadow: 0 0 0 3px var(--pc-danger), 0 0 0 9999px rgba(15,23,42,.55); }
/* 貼元件的對話卡：中性墨黑「手繪便利貼」皮（辨識度靠形/描邊/陰影，不靠色 → 疊任何頁面都不撞色）。
   prompt 在上、AI 方案卡在下；左上小尾巴指向被標元件。 */
.pc-note-card {
  position: absolute; transform: translate(10px, 8px); pointer-events: auto; z-index: 3;
  background: var(--pc-surface-note); color: var(--pc-ink); border: 2px solid var(--pc-ink); border-radius: 13px 9px 15px 8px; width: 232px;
  box-shadow: 3px 3px 0 rgba(31,41,55,.85); font-size: 13px; line-height: 1.5; overflow: visible;
}
.pc-note-card::after { /* 指向元件的小尾巴（左上 → 指向卡片上方的錨點）*/
  content: ''; position: absolute; left: 18px; top: -11px; width: 0; height: 0;
  border-width: 0 9px 11px 9px; border-style: solid; border-color: transparent transparent var(--pc-ink) transparent;
}
.pc-note-card-head { display: flex; align-items: center; justify-content: space-between; gap: 6px;
  background: transparent; border-bottom: 1px dashed var(--pc-border); padding: 8px 11px 6px; font-size: 11.5px; font-weight: 700; color: var(--pc-ink); }
.pc-note-card-head .pc-n-target { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pc-note-card-head button { border: none; background: transparent; color: var(--pc-ink-3); font-size: 13px; cursor: pointer; padding: 0 2px; line-height: 1; }
.pc-note-card-body { padding: 9px 11px 11px; }
.pc-note-card textarea {
  width: 100%; box-sizing: border-box; resize: none; min-height: 50px; max-height: 220px; overflow-y: auto;
  border-radius: 8px 6px 9px 5px; border: 1.5px solid var(--pc-ink); background: #fff; color: var(--pc-ink);
  padding: 6px 8px; font: inherit; font-size: 12.5px;
}
.pc-note-prompt-text { white-space: pre-wrap; word-break: break-word; background: #fff; color: var(--pc-ink);
  border: 1.5px solid var(--pc-ink); border-radius: 8px 6px 9px 5px; padding: 7px 9px; font-size: 12.5px; }
.pc-note-prompt-lbl { font-size: 10px; font-weight: 700; color: var(--pc-ink-3); margin-bottom: 2px; }
.pc-note-row { display: flex; gap: 6px; justify-content: flex-end; margin-top: 8px; }
.pc-note-row button { border: 1.5px solid var(--pc-ink); border-radius: 8px 6px 9px 5px; padding: 4px 12px; font-size: 12px; cursor: pointer; color: #fff; background: var(--pc-ink-strong); }
.pc-note-row button.ghost { background: #fff; color: var(--pc-ink); }
.pc-note-row button.danger { background: #fff; color: var(--pc-danger-ink); border-color: var(--pc-danger-ink); }
.pc-note-reply-slot { margin-top: 9px; }
.pc-note-expand { margin-top: 8px; font-size: 11.5px; color: var(--pc-ink); font-weight: 700; cursor: pointer; background: none; border: none; padding: 0; text-decoration: underline; }
/* ── 註記卡附件（只有 consumer 傳 uploadAttachment 才會出現）：迴紋針在按鈕列左邊、附件在輸入框下方 ── */
.pc-note-card-body { position: relative; } /* 拖曳遮罩以卡片內容區為定位基準 */
.pc-note-row .spacer { flex: 1; }
.pc-note-row button:disabled { opacity: .45; cursor: not-allowed; }
/* 迴紋針縮小放在標題列右上角：圖示 13px，但按鈕本身仍有 24×24 可點範圍（負 margin 不撐高標題列） */
.pc-attach-corner { margin-left: auto; display: inline-flex; align-items: center; gap: 1px; }
.pc-note-card-head button.pc-attach-btn { display: inline-grid; place-items: center; width: 24px; height: 24px; margin: -4px 0; padding: 0; border-radius: 6px; color: var(--pc-ink-3); transition: color 120ms, background-color 120ms; }
.pc-note-card-head button.pc-attach-btn:hover:not(:disabled) { color: var(--pc-ink-strong); background: rgba(0,0,0,.06); }
.pc-note-card-head button.pc-attach-btn:focus-visible { outline: 2px solid var(--pc-accent); outline-offset: 1px; }
.pc-note-card-head button.pc-attach-btn:disabled { opacity: .4; cursor: not-allowed; }
.pc-attach-btn svg { width: 13px; height: 13px; }
.pc-attach-corner { flex: none; }
.pc-attach-count { white-space: nowrap; font-size: 10.5px; font-weight: 600; color: var(--pc-ink-3); font-variant-numeric: tabular-nums; }
/* 輸入中縮圖可點放大 */
.pc-att-thumb.is-zoom { cursor: zoom-in; }
.pc-att-thumb.is-zoom:focus-visible { outline: 2px solid var(--pc-accent); outline-offset: 1px; }
.pc-att-lightbox { position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center; padding: 24px; box-sizing: border-box;
  background: rgba(15,23,42,.72); backdrop-filter: blur(6px); cursor: zoom-out; animation: pc-att-lb-in 200ms cubic-bezier(.16,1,.3,1); }
.pc-att-lightbox img { max-width: min(92vw, 1100px); max-height: 88vh; object-fit: contain; border-radius: 8px; background: #fff; box-shadow: 0 18px 60px rgba(0,0,0,.45); cursor: default; animation: pc-att-lb-img 240ms cubic-bezier(.16,1,.3,1); }
.pc-att-lightbox-x { position: absolute; top: 14px; right: 14px; width: 36px; height: 36px; border-radius: 50%; border: none; background: rgba(255,255,255,.16); color: #fff; font-size: 15px; cursor: pointer; }
.pc-att-lightbox-x:hover { background: rgba(255,255,255,.28); }
.pc-att-lightbox-x:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
@keyframes pc-att-lb-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes pc-att-lb-img { from { opacity: 0; transform: scale(.94); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .pc-att-lightbox, .pc-att-lightbox img { animation: none; } }
@media (prefers-reduced-transparency: reduce) { .pc-att-lightbox { backdrop-filter: none; background: rgba(15,23,42,.92); } }
.pc-attach-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 7px; }
.pc-attach-list:empty, .pc-att-err-slot:empty { display: none; }
.pc-att-thumb { position: relative; width: 52px; height: 52px; box-sizing: border-box; border: 1.5px solid var(--pc-ink); border-radius: 7px 5px 8px 4px; background: #fff; }
.pc-att-thumb .img { position: absolute; inset: 2px; border-radius: 4px; overflow: hidden; }
.pc-att-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.pc-att-thumb.is-uploading .img { opacity: .55; }
.pc-att-thumb .pc-att-bar { position: absolute; left: 5px; right: 5px; bottom: 5px; margin: 0; }
.pc-att-x { position: absolute; top: -7px; right: -7px; width: 18px; height: 18px; border-radius: 50%; box-sizing: border-box;
  border: 1.5px solid var(--pc-ink); background: #fff; color: var(--pc-ink); font-size: 10px; line-height: 1;
  display: grid; place-items: center; cursor: pointer; padding: 0; font-family: inherit; }
.pc-att-x:hover { background: var(--pc-ink-strong); color: #fff; }
.pc-att-file { position: relative; display: flex; align-items: center; gap: 6px; min-width: 0; max-width: 100%; flex: 1 1 100%; box-sizing: border-box;
  border: 1.5px solid var(--pc-ink); border-radius: 7px 5px 8px 4px; background: #fff; padding: 5px 24px 5px 7px; }
.pc-att-file .ico { flex: none; width: 22px; height: 26px; box-sizing: border-box; border: 1.5px solid var(--pc-ink-2); border-radius: 2px 6px 2px 2px;
  font-size: 7.5px; font-weight: 800; color: var(--pc-ink-2); display: grid; place-items: end center; padding-bottom: 2px; letter-spacing: .02em; }
.pc-att-file .meta { min-width: 0; flex: 1; line-height: 1.3; }
.pc-att-file .nm { font-size: 11.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block; }
.pc-att-file .sz { font-size: 10.5px; color: var(--pc-ink-3); }
.pc-att-file .pc-att-x { top: 50%; right: 4px; transform: translateY(-50%); }
.pc-att-file.is-uploading .sz { color: var(--pc-accent); }
.pc-att-file.is-failed { border-color: var(--pc-danger-ink); }
.pc-att-file.is-failed .sz { color: var(--pc-danger-ink); font-weight: 600; }
.pc-att-file .retry { border: none; background: none; padding: 0; font: inherit; font-size: 10.5px; color: var(--pc-danger-ink); text-decoration: underline; cursor: pointer; font-weight: 700; }
.pc-att-bar { height: 3px; background: var(--pc-border-3); border-radius: 2px; margin-top: 3px; overflow: hidden; }
.pc-att-bar i { display: block; height: 100%; width: 40%; background: var(--pc-accent); animation: pc-att-indet 1.1s ease-in-out infinite; }
@keyframes pc-att-indet { from { transform: translateX(-100%); } to { transform: translateX(250%); } }
/* 只有剛加進來的那一個淡入；之後重畫（別的附件傳完）不再重播，免得整排閃一下 */
.pc-attach-list .is-new { animation: pc-att-in 180ms cubic-bezier(.16,1,.3,1); }
@keyframes pc-att-in { from { opacity: 0; transform: scale(.92); } to { opacity: 1; transform: none; } }
.pc-note-card.is-dragover { border-color: var(--pc-accent); }
.pc-drop-veil { position: absolute; inset: 4px; border: 2px dashed var(--pc-accent); border-radius: 9px 7px 10px 6px; z-index: 2;
  background: #f1eff8; display: grid; place-items: center; line-height: 1.35; text-align: center; pointer-events: none;
  color: var(--pc-accent-strong); font-weight: 700; font-size: 12.5px; padding: 8px; }
.pc-drop-veil small { display: block; font-weight: 400; color: var(--pc-ink-2); font-size: 11px; }
.pc-att-err { display: flex; gap: 6px; align-items: flex-start; margin-top: 7px; padding: 6px 8px; font-size: 11.5px; line-height: 1.45;
  color: var(--pc-danger-ink); background: rgba(var(--pc-danger-rgb), .06); border: 1.5px solid var(--pc-danger-ink); border-radius: 7px 5px 8px 4px; }
.pc-att-err b { font-weight: 700; }
.pc-att-err button { margin-left: auto; flex: none; border: none; background: none; color: var(--pc-danger-ink); font: inherit; font-weight: 700; cursor: pointer; padding: 0; }
.pc-note-prompt-att { white-space: normal; display: flex; flex-wrap: wrap; gap: 6px; margin-top: 7px; padding-top: 7px; border-top: 1px dashed var(--pc-border); }
.pc-note-prompt-att .pc-att-thumb { width: 46px; height: 46px; }
.pc-note-prompt-att .pc-att-thumb.is-link { cursor: zoom-in; }
.pc-note-prompt-att .pc-att-file { padding-right: 7px; }
.pc-note-prompt-att .pc-att-file.is-link { cursor: pointer; }
.pc-att-thumb .img.is-empty { background: var(--pc-border-3); } /* 網址不安全／讀不到 → 灰底占位 */
@media (prefers-reduced-motion: reduce) {
  .pc-attach-list .is-new, .pc-att-bar i { animation: none; }
}
/* 兩段式：放大成置中大面板（複雜圖文好讀） */
.pc-note-backdrop { position: fixed; inset: 0; background: rgba(15,23,42,.45); z-index: 2147483646; }
.pc-note-panel { position: fixed; left: 50%; top: 50%; transform: translate(-50%,-50%); z-index: 2147483647;
  background: #fff; color: var(--pc-ink); border-radius: 14px; width: min(560px, 92vw); max-height: 84vh; overflow: hidden;
  display: flex; flex-direction: column; box-shadow: 0 24px 60px rgba(0,0,0,.4); }
.pc-note-panel-head { display: flex; align-items: center; justify-content: space-between; padding: 13px 16px;
  border-bottom: 1px solid #eef0f2; font-weight: 700; color: var(--pc-accent-strong); }
.pc-note-panel-head button { border: none; background: transparent; font-size: 18px; color: var(--pc-muted); cursor: pointer; }
.pc-note-panel-body { padding: 16px; overflow-y: auto; }
/* ── 宿主頁面的裸 button 規則不能漏進繪圖介面 ──────────────────────────────────────
   設計稿常寫 button{padding:9px 14px;min-height:40px;…}、button:active{transform:scale(.97)}。
   各按鈕 class 沒設的屬性會吃到它：工具鈕變 34×40、裡面 20px 的圖示被左右內距壓成 6px 寬。
   做法分兩層，都用 revert 退回瀏覽器預設，不另訂新視覺：
   1. 一般狀態：特異度 (0,0,2)，贏過宿主的 button (0,0,1)，輸給本檔每條 class 規則 (0,1,0)。
   2. hover/active：宿主的 button:hover (0,1,1) 本來就贏過 class 規則，所以這層要 (0,1,2)；
      為了不蓋掉本檔按鈕自己的樣式，下面每條按鈕 class 規則都同時寫成 .x, .x:is(:hover, :active)，
      把 hover/active 時的特異度拉到 (0,2,0)。新增按鈕 class 時要照這個寫法。 */
html :where(.pc-draw-toolbar, .pc-draw-context, .pc-draw-rec-drawer, .pc-draw-help-modal, .pc-draw-reply-layer) button,
html button:where(.pc-draw-rec-tab, .pc-draw-fab, .pc-draw-feedback-box, .pc-agent-strip, .pc-agent-resolved-chip) {
  padding: revert; margin: revert; width: revert; height: revert; min-width: revert; min-height: revert;
  border: revert; border-radius: revert; background: revert; color: revert; font: revert;
  letter-spacing: revert; text-transform: revert; text-shadow: revert; box-shadow: revert;
  transform: revert; transition: revert; opacity: revert; filter: revert; cursor: revert; appearance: revert;
}
html :where(.pc-draw-toolbar, .pc-draw-context, .pc-draw-rec-drawer, .pc-draw-help-modal, .pc-draw-reply-layer) button:is(:hover, :active),
html button:where(.pc-draw-rec-tab, .pc-draw-fab, .pc-draw-feedback-box, .pc-agent-strip, .pc-agent-resolved-chip):is(:hover, :active) {
  background: revert; color: revert; border-color: revert; box-shadow: revert; transform: revert; opacity: revert; filter: revert;
}
.pc-draw-selection rect[data-handle] { cursor: nwse-resize; }
.pc-draw-toolbar {
  position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%);
  z-index: 2147483600; display: flex; align-items: center; justify-content: center; gap: 4px;
  /* 窄視窗（工具鈕多於一排放不下）→ 換行成多排置中，不溢出視窗（否則最右側鈕跑到畫面外點不到）。
     width:max-content 不能拿掉：left:50% 的 fixed 元素自動寬度最多只到「視窗寬－left」＝半個視窗，
     沒有它，視窗窄於工具列兩倍寬（約 1800px）就會被擠成兩排，最後一排常只剩收合鈕。
     border-box：max-width 要把 padding 算進去，否則換排時實際寬度多 12px，抽屜開時會貼到抽屜邊。 */
  box-sizing: border-box; width: max-content; flex-wrap: wrap; max-width: calc(100vw - 16px);
  background: var(--pc-surface-dark); padding: 6px; border-radius: 12px;
  box-shadow: 0 6px 24px rgba(0,0,0,.35); font-family: system-ui, -apple-system, sans-serif;
}
/* 標注紀錄抽屜（300px＋1px 邊框，貼右緣）打開時，工具列改在抽屜左邊剩下的區域置中。
   不這樣做，視窗窄於約 1500px 時工具列右段（移動、收合鈕）會被抽屜蓋住點不到。
   用 % 不用 vw：fixed 元素的 % 不含捲軸寬，跟抽屜的 right:0 對齊。窄於 640px 抽屜佔掉大半畫面，維持全寬置中。 */
@media (min-width: 640px) {
  .pc-draw-toolbar.pc-draw-beside-record { left: calc((100% - 301px) / 2); max-width: calc(100% - 301px - 16px); gap: 2px; }
  .pc-draw-toolbar.pc-draw-beside-record .pc-draw-sep { margin: 0; }
}
.pc-draw-tool, .pc-draw-tool:is(:hover, :active) {
  position: relative;
  width: 34px; height: 34px; border: none; border-radius: 8px; cursor: pointer;
  background: transparent; color: var(--pc-on-dark); font-size: 16px; line-height: 1;
  display: flex; align-items: center; justify-content: center; transition: background .12s;
}
.pc-draw-tool:hover { background: var(--pc-surface-dark-hover); }
/* 只有「目前工具」該highlight。滑鼠點過/快捷鍵切換後殘留的瀏覽器 focus 外框會讓上一個工具看起來也被選 →
   滑鼠 focus 不顯外框（鍵盤 Tab 導覽的 :focus-visible 仍保留，維持無障礙）。 */
.pc-draw-tool:focus:not(:focus-visible) { outline: none; }
.pc-draw-tool.active { background: var(--pc-accent); color: #fff; }
.pc-draw-tool svg { display: block; }
/* 常駐數字快捷鍵徽章（Excalidraw 風格，右下角、不擋點擊、不位移圖示） */
.pc-draw-kbd {
  position: absolute; right: 3px; bottom: 1px; pointer-events: none;
  font: 9px/1 system-ui, -apple-system, sans-serif; color: rgba(229,231,235,.55);
}
.pc-draw-tool.active .pc-draw-kbd { color: rgba(255,255,255,.7); }
.pc-draw-help-btn, .pc-draw-help-btn:is(:hover, :active) { font-weight: 700; font-size: 17px; }
/* 快捷鍵／使用說明 modal */
.pc-draw-help-modal {
  position: fixed; inset: 0; z-index: 2147483602; display: flex;
  align-items: center; justify-content: center; background: rgba(0,0,0,.5);
  font-family: system-ui, -apple-system, sans-serif;
}
.pc-draw-help-box {
  width: 340px; max-width: 88vw; max-height: 80vh; overflow: auto;
  background: var(--pc-surface-dark); color: var(--pc-on-dark); border-radius: 12px;
  box-shadow: 0 12px 40px rgba(0,0,0,.5);
}
.pc-draw-help-hd {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 14px; border-bottom: 1px solid var(--pc-surface-dark-hover); font-weight: 600;
}
.pc-draw-help-x, .pc-draw-help-x:is(:hover, :active) { background: transparent; border: none; color: #aaa; font-size: 15px; cursor: pointer; line-height: 1; }
.pc-draw-help-body { padding: 12px 14px; }
.pc-draw-help-sec-t { font-size: 12px; color: var(--pc-on-dark-muted); margin: 14px 0 6px; }
.pc-draw-help-sec-t:first-child { margin-top: 0; }
.pc-draw-help-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 14px; }
.pc-draw-help-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; padding: 3px 0; }
.pc-draw-help-row kbd, .pc-draw-help-desc kbd {
  font: 11px/1 ui-monospace, monospace; background: var(--pc-surface-dark-hover); color: var(--pc-on-dark);
  border-radius: 4px; padding: 3px 6px; border: 1px solid var(--pc-border-dark); white-space: nowrap;
}
.pc-draw-help-desc { font-size: 12px; color: #c5c9ce; line-height: 1.6; }
.pc-draw-help-link {
  display: inline-block; margin-top: 12px; color: var(--pc-accent); font-size: 13px; text-decoration: none;
}
.pc-draw-help-link:hover { text-decoration: underline; }
/* 收合 FAB（off 模式時取代整條工具列的右下小圓鈕） */
.pc-draw-collapsed { display: none !important; }
.pc-draw-fab, .pc-draw-fab:is(:hover, :active) {
  position: fixed; right: 20px; bottom: 20px; z-index: 2147483600;
  width: 48px; height: 48px; border-radius: 50%; border: none; cursor: pointer;
  background: var(--pc-surface-dark); color: var(--pc-on-dark); box-shadow: 0 6px 24px rgba(0,0,0,.35);
  display: none; align-items: center; justify-content: center;
}
.pc-draw-fab.show { display: flex; }
.pc-draw-fab:hover { background: var(--pc-accent); color: #fff; }
.pc-draw-fab svg { width: 22px; height: 22px; }
/* 回饋匣（opt-in feedbackBox）：右下常駐單鍵，打包標註＋決策一次送出。
   放 bottom:80px 讓開它時（draw/note 模式）避開底部置中工具列，收合成 FAB 時也不疊到 FAB（right/bottom:20）。 */
.pc-draw-feedback-box, .pc-draw-feedback-box:is(:hover, :active) {
  position: fixed; right: 20px; bottom: 80px; z-index: 2147483601;
  border: none; border-radius: 999px; cursor: pointer;
  padding: 11px 20px; font-size: 14px; font-weight: 700; line-height: 1;
  font-family: system-ui, -apple-system, sans-serif;
  background: var(--pc-accent); color: #fff;
  box-shadow: 0 6px 24px rgba(0,0,0,.28);
  transition: background .12s, opacity .12s;
}
.pc-draw-feedback-box:hover { background: var(--pc-accent-strong); }
.pc-draw-feedback-box.is-empty { background: var(--pc-surface-dark); opacity: .55; cursor: default; }
.pc-draw-feedback-box.is-sent { background: #2f9e44; }
.pc-draw-sep { width: 1px; height: 22px; background: var(--pc-divider-dark); margin: 0 2px; }
/* 顏色/線粗收進 popover，避免 pill 過長溢出 */
.pc-draw-menu { position: relative; display: flex; align-items: center; }
.pc-draw-cur-color { width: 18px; height: 18px; border-radius: 50%; border: 2px solid #555; display: block; }
.pc-draw-popover {
  position: absolute; bottom: calc(100% + 10px); left: 50%; transform: translateX(-50%);
  display: none; flex-wrap: wrap; gap: 8px; width: 152px; box-sizing: border-box;
  background: var(--pc-surface-dark); padding: 10px; border-radius: 10px; box-shadow: 0 6px 24px rgba(0,0,0,.4);
}
.pc-draw-popover-width { width: auto; flex-wrap: nowrap; }
.pc-draw-menu.open .pc-draw-popover { display: flex; }
.pc-draw-swatch, .pc-draw-swatch:is(:hover, :active) {
  width: 22px; height: 22px; border-radius: 50%; padding: 0; cursor: pointer;
  border: 2px solid transparent;
}
.pc-draw-swatch.active { border-color: #fff; box-shadow: 0 0 0 1px var(--pc-accent); }
/* 第 9 顆：彩虹圓 + 「+」，明確邀請「挑自己的顏色」 */
.pc-draw-custom-swatch {
  position: relative; display: flex; align-items: center; justify-content: center;
  border-color: #fff; cursor: pointer; overflow: hidden;
  background: conic-gradient(#f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00);
}
.pc-draw-custom-swatch::after {
  content: '+'; font: bold 15px system-ui, sans-serif; color: #fff;
  text-shadow: 0 0 2px rgba(0,0,0,.7); line-height: 1; pointer-events: none;
}
.pc-draw-color-custom {
  position: absolute; inset: 0; width: 100%; height: 100%;
  opacity: 0; padding: 0; border: none; cursor: pointer;
}
.pc-draw-width, .pc-draw-width:is(:hover, :active) {
  width: 30px; height: 30px; border: none; border-radius: 8px; cursor: pointer;
  background: transparent; display: flex; align-items: center; justify-content: center;
}
.pc-draw-width:hover { background: var(--pc-surface-dark-hover); }
.pc-draw-width.active { background: var(--pc-accent); }
.pc-draw-disabled, .pc-draw-disabled:is(:hover, :active) { opacity: .35; cursor: not-allowed; }
.pc-draw-eyedropper, .pc-draw-eyedropper:is(:hover, :active) { color: var(--pc-on-dark); }
/* 右鍵 context menu */
.pc-draw-context {
  position: fixed; z-index: 2147483601; display: none; flex-direction: column;
  min-width: 132px; padding: 4px; background: var(--pc-surface-dark); border-radius: 8px;
  box-shadow: 0 6px 24px rgba(0,0,0,.4); font-family: system-ui, -apple-system, sans-serif;
}
.pc-draw-context.open { display: flex; }
.pc-draw-context-item, .pc-draw-context-item:is(:hover, :active) {
  display: flex; align-items: center; gap: 8px; width: 100%;
  padding: 6px 8px; border: none; border-radius: 6px; cursor: pointer;
  background: transparent; color: var(--pc-on-dark); font-size: 13px; text-align: left;
}
.pc-draw-context-item:hover { background: var(--pc-accent); color: #fff; }
.pc-draw-context-item svg { flex: none; }
.pc-draw-text-input {
  position: absolute; z-index: 230; width: auto !important; min-width: 80px; max-width: 60vw;
  box-sizing: content-box; font: 14px system-ui, sans-serif;
  color: #E5484D; background: rgba(255,255,255,.92); border: 1px solid #E5484D;
  border-radius: 4px; padding: 2px 4px; outline: none;
}
/* ── P6 側邊「標注紀錄」面板（右緣 tab + 抽屜，沿用 spec-overlay 互動）──────────────
   position:fixed + 高 z-index；pointer-events 只在面板本身（tab/drawer），不擋畫布。
   預設 drawer 關閉（off by default）→ comment-only/一般使用不被打擾，靠 tab 才打開。 */
.pc-draw-rec-tab, .pc-draw-rec-tab:is(:hover, :active) {
  position: fixed; top: 62%; right: 0; transform: translateY(-50%); z-index: 2147483603;
  display: none; border: none; cursor: pointer; background: var(--pc-accent); color: #fff;
  padding: 14px 7px; border-radius: 10px 0 0 10px; box-shadow: -2px 0 12px rgba(0,0,0,.2);
  writing-mode: vertical-rl; font: 700 12px/1 system-ui, -apple-system, sans-serif; letter-spacing: 2px;
  transition: background .15s;
}
.pc-draw-rec-tab:hover { background: var(--pc-accent-strong); }
.pc-draw-rec-tab.show { display: block; }
.pc-draw-rec-drawer {
  position: fixed; top: 0; right: 0; bottom: 0; z-index: 2147483602;
  width: 300px; max-width: 90vw; background: #fff; border-left: 1px solid var(--pc-border-2);
  display: flex; flex-direction: column; box-shadow: -2px 0 16px rgba(0,0,0,.12);
  transform: translateX(100%); transition: transform .22s ease;
  font-family: system-ui, -apple-system, sans-serif;
}
.pc-draw-rec-drawer.open { transform: translateX(0); }
.pc-draw-rec-hd { display: flex; align-items: center; gap: 8px; padding: 12px 14px; border-bottom: 1px solid var(--pc-border-3); }
.pc-draw-rec-hd-title { color: var(--pc-accent); font-weight: 700; font-size: 13px; }
.pc-draw-rec-count { background: rgba(var(--pc-accent-rgb), .12); color: var(--pc-accent-strong); border-radius: 9px;
  font-size: 10px; padding: 1px 7px; line-height: 16px; }
.pc-draw-rec-close, .pc-draw-rec-close:is(:hover, :active) { margin-left: auto; border: none; background: none; cursor: pointer;
  color: var(--pc-muted); font-size: 18px; line-height: 1; padding: 2px 4px; }
.pc-draw-rec-close:hover { color: var(--pc-ink-2); }
.pc-draw-rec-list { padding: 10px; overflow-y: auto; flex: 1; background: var(--pc-surface-muted); }
.pc-draw-rec-row {
  display: flex; align-items: center; gap: 9px; width: 100%; box-sizing: border-box; text-align: left;
  background: #fff; border: 1px solid var(--pc-border-3); border-radius: 7px; padding: 8px 10px;
  margin-bottom: 8px; cursor: pointer; box-shadow: 0 1px 2px rgba(0,0,0,.04);
}
.pc-draw-rec-row:last-child { margin-bottom: 0; }
.pc-draw-rec-row:hover { border-color: var(--pc-accent); }
.pc-draw-rec-row.selected { border-color: var(--pc-accent); background: rgba(var(--pc-accent-rgb), .08); box-shadow: 0 0 0 1px var(--pc-accent); }
.pc-draw-rec-icon { flex: none; width: 22px; height: 22px; display: flex; align-items: center; justify-content: center; color: var(--pc-ink-2); }
.pc-draw-rec-icon svg { display: block; }
.pc-draw-rec-swatch { flex: none; width: 12px; height: 12px; border-radius: 50%; border: 1px solid rgba(0,0,0,.15); }
.pc-draw-rec-group { flex: none; font-size: 11px; line-height: 1; opacity: .75; }
.pc-draw-rec-row.is-grouped { border-left: 2px solid var(--pc-accent); }
.pc-draw-rec-body { min-width: 0; flex: 1; }
.pc-draw-rec-status { flex: none; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 999px; white-space: nowrap; }
.pc-draw-rec-status.is-sent { color: var(--pc-success); background: rgba(var(--pc-success-rgb), .12); }
.pc-draw-rec-status.is-unsent { color: var(--pc-warning-ink); background: rgba(var(--pc-warning-rgb), .14); }
.pc-draw-rec-check { flex: none; width: 16px; height: 16px; margin: 0; cursor: pointer; accent-color: var(--pc-accent); }
.pc-draw-rec-all-wrap { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: var(--pc-ink-2); cursor: pointer; user-select: none; }
.pc-draw-rec-all { width: 14px; height: 14px; margin: 0; cursor: pointer; accent-color: var(--pc-accent); }
/* AI 方案卡層：錨定在標注旁。容器不吃指標，卡片本身吃。 */
.pc-draw-reply-layer { position: absolute; inset: 0; pointer-events: none; z-index: 2147483640; }
.pc-draw-reply-card { position: absolute; pointer-events: auto; max-width: 300px; transform: translate(12px, 12px);
  background: #fff; border: 1.5px solid var(--pc-accent); border-radius: 10px; padding: 10px 12px;
  box-shadow: 0 6px 24px rgba(var(--pc-accent-rgb), .22); font: 13px/1.5 system-ui, -apple-system, sans-serif; color: var(--pc-slate); }
.pc-draw-reply-head { font-size: 11px; font-weight: 700; color: var(--pc-accent-strong); margin-bottom: 4px; display: flex; align-items: center; justify-content: space-between; }
.pc-draw-reply-close, .pc-draw-reply-close:is(:hover, :active) { border: none; background: transparent; color: var(--pc-muted); font-size: 13px; line-height: 1; cursor: pointer; padding: 0 2px; }
.pc-draw-reply-close:hover { color: var(--pc-ink-2); }
.pc-draw-rec-remove, .pc-draw-rec-remove:is(:hover, :active) { flex: none; border: none; background: transparent; color: #b0bcc8; font-size: 12px; line-height: 1; cursor: pointer; padding: 2px 4px; }
.pc-draw-rec-remove:hover { color: var(--pc-danger-hover); }
/* 篩選列（全部／待送／已送／有回覆）：只改看得到哪幾列，不改送出範圍。 */
.pc-draw-rec-filters { display: flex; gap: 5px; padding: 8px 10px 0; background: var(--pc-surface-muted); }
.pc-draw-rec-filter, .pc-draw-rec-filter:is(:hover, :active) { flex: none; cursor: pointer; font: 600 10.5px/1 inherit; padding: 4px 9px; border-radius: 999px;
  border: 1px solid var(--pc-border-3); background: #fff; color: var(--pc-ink-2); }
.pc-draw-rec-filter:hover { border-color: var(--pc-accent); color: var(--pc-accent-strong); }
.pc-draw-rec-filter.is-on { background: var(--pc-accent); border-color: var(--pc-accent); color: #fff; }
/* 已送出的列留在清單上、視覺變淡；從畫布隱藏的再淡一階。 */
.pc-draw-rec-row.is-sent-row { background: var(--pc-surface-muted); }
.pc-draw-rec-row.is-hidden-row { opacity: .58; }
/* 眼睛鈕：切換這一筆在畫布上顯示/隱藏（與送出勾選框是兩件事）。 */
.pc-draw-rec-eye, .pc-draw-rec-eye:is(:hover, :active) { flex: none; border: none; background: transparent; cursor: pointer; font-size: 13px; line-height: 1;
  padding: 2px 4px; border-radius: 5px; opacity: .85; }
.pc-draw-rec-eye:hover { background: rgba(var(--pc-accent-rgb), .12); opacity: 1; }
.pc-draw-rec-eye.is-off { opacity: .35; text-decoration: line-through; }
/* AI 回覆氣泡：接在它回應的那一列下面，縮排 + 左側細線，讀起來是一條對話串。 */
.pc-draw-rec-reply { margin: -2px 0 8px 26px; padding: 7px 10px; border-left: 2px solid var(--pc-accent);
  background: #fff; border-radius: 0 8px 8px 0; }
.pc-draw-rec-reply-tag { display: block; font-size: 9.5px; font-weight: 700; letter-spacing: .04em; color: var(--pc-accent-strong); margin-bottom: 2px; }
.pc-draw-rec-reply-text { color: var(--pc-slate); font-size: 11.5px; line-height: 1.55; white-space: pre-wrap; word-break: break-word; }
.pc-draw-rec-orphan-hd { margin: 10px 0 6px; font-size: 10px; font-weight: 700; letter-spacing: .03em; color: var(--pc-muted); }
.pc-draw-reply-text { margin-bottom: 8px; white-space: pre-wrap; }
.pc-draw-reply-opts { display: flex; flex-wrap: wrap; gap: 6px; }
.pc-draw-reply-opts.is-rich { flex-direction: column; flex-wrap: nowrap; gap: 8px; }
.pc-draw-reply-opt { padding: 6px 10px; border: 1px solid var(--pc-accent); border-radius: 7px; background: rgba(var(--pc-accent-rgb), .08);
  color: var(--pc-accent-strong); font-size: 12px; font-weight: 600; cursor: pointer; }
.pc-draw-reply-opt:hover { background: var(--pc-accent); color: #fff; }
.pc-draw-reply-opts.is-rich .pc-draw-reply-opt { background: var(--pc-surface-muted); color: var(--pc-slate); }
.pc-draw-reply-opts.is-rich .pc-draw-reply-opt:hover { background: #eef7f7; border-color: var(--pc-accent-strong); color: var(--pc-slate); }
.pc-draw-reply-opt-label { font-weight: 700; color: var(--pc-accent-strong); font-size: 13px; }
.pc-draw-reply-opt-desc { font-weight: 400; color: var(--pc-ink-2); font-size: 12px; margin-top: 2px; }
.pc-draw-reply-preview { margin: 6px 0 0; padding: 6px 8px; background: #fff; border: 1px solid var(--pc-border-2); border-radius: 6px;
  font: 11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; color: #334155; white-space: pre; overflow-x: auto; }
/* 真實 UI 預覽：用頁面全域樣式渲染。pointer-events:none → 戳不會誤觸；margin 歸零避免卡片內過寬留白。 */
.pc-draw-reply-mock { margin: 6px 0; padding: 8px; background: #fff; border: 1px dashed var(--pc-border); border-radius: 6px; pointer-events: none; }
.pc-draw-reply-mock .field, .pc-draw-reply-mock fieldset { margin: 0 !important; }
.pc-draw-reply-choose { margin-top: 8px; width: 100%; padding: 6px 10px; border: none; border-radius: 7px;
  background: var(--pc-accent); color: #fff; font-size: 12px; font-weight: 700; cursor: pointer; }
.pc-draw-reply-choose:hover { background: var(--pc-accent-strong); }
.pc-draw-reply-chosen { color: var(--pc-success); font-weight: 700; font-size: 12px; }
.pc-draw-reply-rechoose { margin-top: 6px; padding: 3px 10px; border: 1px solid var(--pc-border); border-radius: 6px;
  background: #fff; color: var(--pc-ink-2); font-size: 12px; cursor: pointer; }
.pc-draw-reply-rechoose:hover { border-color: var(--pc-accent); color: var(--pc-accent-strong); background: #f4fbfb; }
.pc-draw-rec-text { color: var(--pc-slate); font-size: 12px; font-weight: 600; white-space: pre-wrap; word-break: break-word;
  overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; }
.pc-draw-rec-sel { margin-top: 2px; color: var(--pc-accent-strong); font: 10px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pc-draw-rec-empty { color: var(--pc-muted); font-size: 12px; text-align: center; padding: 28px 12px; line-height: 1.6; }
/* ── 抽屜 footer：「送給 AI（N）」主要送出按鈕（teal 主色）── */
.pc-draw-rec-footer { padding: 10px 14px; border-top: 1px solid var(--pc-border-3); background: #fff; }
.pc-draw-rec-send-btn, .pc-draw-rec-send-btn:is(:hover, :active) {
  width: 100%; padding: 8px; border: none; border-radius: 7px; cursor: pointer;
  background: var(--pc-accent); color: #fff; font: 600 13px/1.4 system-ui, -apple-system, sans-serif;
  transition: background .12s, opacity .12s;
}
.pc-draw-rec-send-btn:disabled { opacity: .5; cursor: not-allowed; }
.pc-draw-rec-send-btn:not(:disabled):hover { background: var(--pc-accent-strong); }
/* AI 未連線、已排佇列：用琥珀色與「已送達」的綠/teal 區隔，讓使用者一眼看出差異。 */
.pc-draw-rec-send-btn.pc-draw-rec-queued { background: var(--pc-warning); }
.pc-draw-rec-send-btn.pc-draw-rec-queued:disabled { opacity: .85; }

/* ── AI 訊息紀錄（draw/agent-log.js）。只有 consumer 呼叫 setAgentLog 之後才有這些元素。 ──
   AI 做事＝主色紫；輪到她＝琥珀。 */
.pc-agent-ui { font-family: system-ui, -apple-system, "PingFang TC", sans-serif; font-variant-numeric: tabular-nums; }
.pc-agent-ui ::selection { background: rgba(var(--pc-accent-rgb), .18); }
.pc-agent-ui button:focus-visible, button.pc-agent-ui:focus-visible { outline: 2px solid var(--pc-accent); outline-offset: 2px; }
.pc-agent-badge { display: inline-block; min-width: 18px; box-sizing: border-box; padding: 0 6px; border-radius: 10px;
  background: var(--pc-danger); color: #fff; font-size: 12px; line-height: 18px; font-weight: 700; text-align: center; }
.pc-agent-badge:empty { display: none; }
/* 收合時的細條：貼右緣，只有圖示和未讀數。 */
.pc-agent-strip, .pc-agent-strip:is(:hover, :active) {
  position: fixed; top: 62%; right: 0; transform: translateY(-50%); z-index: 2147483603;
  display: flex; flex-direction: column; align-items: center; gap: 6px; width: 40px; padding: 14px 0;
  border: none; border-radius: 10px 0 0 10px; cursor: pointer; background: var(--pc-accent); color: #fff;
  box-shadow: -2px 0 12px rgba(0,0,0,.2); transition: background .15s ease-out;
}
.pc-agent-strip:hover { background: var(--pc-accent-strong); }
.pc-agent-strip:active { background: var(--pc-accent-strong); box-shadow: -1px 0 6px rgba(0,0,0,.2); }
.pc-draw-rec-drawer.open ~ .pc-agent-strip { display: none; }
.pc-agent-tabs { display: flex; align-items: stretch; gap: 4px; height: 48px; flex: none; padding: 0 8px;
  border-bottom: 1px solid var(--pc-border); }
.pc-agent-tab, .pc-agent-tab:is(:hover, :active) { display: flex; align-items: center; gap: 6px; padding: 0 10px;
  border: none; border-bottom: 2px solid transparent; background: none; cursor: pointer;
  color: var(--pc-muted); font: 600 14px/1 system-ui, -apple-system, sans-serif; }
.pc-agent-tab:hover { color: var(--pc-accent-strong); }
.pc-agent-tab[aria-selected="true"] { color: var(--pc-accent-strong); border-bottom-color: var(--pc-accent); }
.pc-agent-close, .pc-agent-close:is(:hover, :active) { margin-left: auto; align-self: center; border: none; background: none;
  cursor: pointer; color: var(--pc-muted); font-size: 18px; line-height: 1; padding: 6px 8px; }
.pc-draw-rec-drawer.pc-agent-pane-ai > :not(.pc-agent-tabs):not(.pc-agent-list) { display: none; }
.pc-draw-rec-drawer.pc-agent-pane-mine > .pc-agent-list { display: none; }
.pc-draw-rec-drawer.pc-agent-pane-mine .pc-draw-rec-close { display: none; }
.pc-agent-list { flex: 1; overflow: auto; padding: 12px; scrollbar-width: thin; scrollbar-color: #cbd5e1 transparent; }
.pc-agent-empty { margin-top: 40px; text-align: center; color: var(--pc-muted); font-size: 14px; }
.pc-agent-msg { margin-bottom: 8px; padding: 8px 12px; border: 1px solid var(--pc-border); border-radius: 8px;
  background: #fff; color: #1f2937; font-size: 14px; line-height: 1.5; }
.pc-agent-msg.is-unread { border-color: var(--pc-accent); background: rgba(var(--pc-accent-rgb), .07); }
.pc-agent-msg.is-ask { border-color: #B7791F; background: rgba(183, 121, 31, .08); }
.pc-agent-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.pc-agent-time { font-size: 12px; color: var(--pc-muted); }
.pc-agent-chip { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px;
  box-sizing: border-box; padding: 0 5px; border-radius: 10px; background: var(--pc-danger); color: #fff; font-size: 12px; font-weight: 700; }
.pc-agent-chip.is-done { background: var(--pc-success); }
.pc-agent-chip.is-note { background: var(--pc-accent); }
.pc-agent-chip.is-gone { background: #64748b; }
.pc-agent-text { white-space: pre-wrap; overflow-wrap: anywhere; }
.pc-agent-opts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.pc-agent-opt, .pc-agent-opt:is(:hover, :active) { padding: 5px 12px; border: 1px solid #B7791F; border-radius: 7px;
  background: #fff; color: #855c00; cursor: pointer; font: 500 13px/1.4 system-ui, -apple-system, sans-serif; }
.pc-agent-opt:hover { background: #fbf4e8; }
.pc-agent-opt:active { background: #f4e6cc; }
.pc-agent-opt:disabled { opacity: .5; cursor: default; }
.pc-agent-answered { margin-top: 4px; color: var(--pc-success); font-size: 13px; }
.pc-agent-conflict, .pc-agent-failed { width: 100%; margin-top: 4px; color: var(--pc-danger-ink); font-size: 13px; }
/* 畫布上的框號與框旁的話：整層不吃指標，不擋畫圖。 */
.pc-agent-marks { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 227; pointer-events: none; }
.pc-agent-mark { position: absolute; box-sizing: border-box; border-radius: 6px; transition: box-shadow .15s ease-out; }
.pc-agent-mark.is-ghost { border: 2px dashed var(--pc-danger); }
.pc-agent-mark.is-glow { box-shadow: 0 0 0 6px rgba(var(--pc-accent-rgb), .3); }
.pc-agent-num { position: absolute; left: -12px; top: -12px; display: flex; align-items: center; justify-content: center;
  width: 22px; height: 22px; border-radius: 50%; background: var(--pc-danger); color: #fff; font-size: 12px; font-weight: 700; }
.pc-agent-mark.is-resolved { width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%; visibility: hidden; }
.pc-agent-mark.is-resolved .pc-agent-num { left: 0; top: 0; background: var(--pc-success); }
.pc-agent-marks.show-resolved .is-resolved, .pc-agent-mark.is-resolved.is-glow { visibility: visible; }
.pc-agent-bubble { position: absolute; left: calc(100% + 10px); top: -4px; width: max-content; max-width: 240px;
  box-sizing: border-box; padding: 6px 10px; border: 1px solid var(--pc-accent); border-radius: 10px; background: #fff;
  color: #1f2937; font-size: 13px; box-shadow: 0 4px 14px rgba(var(--pc-accent-rgb), .18); }
.pc-agent-bubble.is-ask { border-color: #B7791F; }
.pc-agent-bubble.is-below { left: 0; top: calc(100% + 8px); }
.pc-agent-bubble-text { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden;
  line-height: 19px; white-space: pre-wrap; overflow-wrap: anywhere; }
.pc-agent-resolved-chip, .pc-agent-resolved-chip:is(:hover, :active) { position: fixed; top: 14px; right: 16px; z-index: 2147483599;
  padding: 6px 12px; border: 1px solid var(--pc-border); border-radius: 16px; background: #fff; color: var(--pc-success);
  cursor: pointer; white-space: nowrap; font: 500 13px/1.4 system-ui, -apple-system, sans-serif; box-shadow: 0 2px 8px rgba(0,0,0,.08); }
.pc-agent-resolved-chip:hover { border-color: var(--pc-success); }
.pc-agent-resolved-chip:active { background: #eef7f2; }
.pc-agent-resolved-chip:empty { display: none; }
.pc-draw-rec-drawer.open ~ .pc-agent-resolved-chip { right: 316px; }
/* 狀態列：上方置中，一次只亮一格。 */
.pc-agent-status { position: fixed; top: 10px; left: 50%; transform: translateX(-50%); z-index: 2147483598;
  display: flex; align-items: center; gap: 4px; padding: 5px; border: 1px solid var(--pc-border); border-radius: 12px;
  background: #fff; box-shadow: 0 4px 16px rgba(0,0,0,.08); white-space: nowrap; pointer-events: none; }
.pc-agent-step { display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 8px; border-radius: 8px;
  color: var(--pc-muted); font-size: 14px; transition: background .2s ease-out, color .2s ease-out; }
.pc-agent-step.done { color: var(--pc-success); }
.pc-agent-step.on { padding: 0 12px; background: var(--pc-accent); color: #fff; font-weight: 600; }
.pc-agent-step.on.you { background: #8a5a00; }
.pc-agent-step.on.stale { background: #64748b; }
.pc-agent-step-age { font-size: 12px; font-weight: 400; }
.pc-agent-step.on[data-s="work"]:not(.stale) svg { animation: pc-agent-spin 1s linear infinite; }
@keyframes pc-agent-spin { to { transform: rotate(360deg); } }
.pc-agent-status.is-offline .pc-agent-step { opacity: .45; }
.pc-agent-offline { padding: 0 8px; color: var(--pc-danger-ink); font-size: 13px; font-weight: 600; }
@media (max-width: 639px) {
  .pc-agent-step-age { display: none; }
  .pc-agent-resolved-chip, .pc-agent-resolved-chip:is(:hover, :active) { top: 58px; }
}
@media (prefers-reduced-motion: reduce) {
  .pc-agent-step.on[data-s="work"] svg { animation: none !important; }
  .pc-agent-mark, .pc-agent-step, .pc-agent-strip { transition: none; }
}
`;

function injectDrawStyles() {
  if (document.getElementById('pc-draw-styles')) return;
  const s = document.createElement('style');
  s.id = 'pc-draw-styles';
  s.textContent = DRAW_STYLES;
  document.head.appendChild(s);
}

/**
 * draw/render — 把繪圖物件渲染成 SVG（renderObject / 標籤 / 箭頭 marker），
 * 以及繪製過程的幾何小工具（toPxBox / initialGeom / updateGeom / isDrawn / findById）。
 * 由 draw-layer.js 的 render loop 呼叫；不持有 closure 狀態（一律吃參數）。
 */

// 把 % box 換成 px box（選取框 / marquee 繪製）。
function toPxBox(b, rect) {
  return { x: pctToPx(b.x, rect.width), y: pctToPx(b.y, rect.height), w: pctToPx(b.w, rect.width), h: pctToPx(b.h, rect.height) };
}

function findById(objects, id) { return objects.find(o => o.id === id); }

// ── 幾何（依工具，% 座標）──────────────────────────────────────────────────
function initialGeom(tool, p) {
  if (tool === 'ellipse' || tool === 'rect' || tool === 'diamond') return { x: p.x, y: p.y, w: 0, h: 0 };
  if (tool === 'arrow' || tool === 'line') return { from: { ...p }, to: { ...p } };
  if (tool === 'pencil') return { points: [[p.x, p.y]] };
  return { x: p.x, y: p.y };
}
function updateGeom(drag, p) {
  if (drag.tool === 'pencil') { drag.points.push([p.x, p.y]); return { points: drag.points.slice() }; }
  return geomFromDrag(drag.tool, drag.start, p);
}
// 判斷物件是否「真的畫了」（避免單點 click 留下空物件）。
function isDrawn(o) {
  if (o.tool === 'ellipse' || o.tool === 'rect' || o.tool === 'diamond' || o.tool === 'image') return o.geom.w > 0.2 || o.geom.h > 0.2;
  if (o.tool === 'arrow' || o.tool === 'line') { const g = o.geom; return Math.abs(g.to.x - g.from.x) > 0.2 || Math.abs(g.to.y - g.from.y) > 0.2; }
  if (o.tool === 'pencil') return (o.geom.points || []).length > 1;
  return true; // text 由 input commit 控制
}

// ── render 一個 DrawObject → SVG 節點（% → px）──────────────────────────────
function renderObject(o, rect, svg) {
  const s = o.style || DEFAULT_DRAW_STYLE;
  const stroke = { stroke: s.color, 'stroke-width': s.strokeWidth, fill: s.fill || 'none' };
  if (o.tool === 'comment') {
    // 指元件：被標注元件的虛線外框 + 左上角 💬+序號 角標。geom 已由 viewObject 重解析成元件 rect。
    const g = o.geom || { x: 0, y: 0, w: 0, h: 0 };
    const x = pctToPx(g.x, rect.width), y = pctToPx(g.y, rect.height);
    const w = pctToPx(g.w || 0, rect.width), h = pctToPx(g.h || 0, rect.height);
    const grp = drawSvgEl('g', { class: 'pc-draw-comment' });
    grp.appendChild(drawSvgEl('rect', {
      x, y, width: w, height: h, fill: 'none',
      stroke: s.color, 'stroke-width': s.strokeWidth, 'stroke-dasharray': '5 4', rx: 4,
    }));
    const badgeY = y >= 10 ? y - 5 : y + 13; // [fix4] 元件貼頂時 badge 畫在框內，防 y<0 裁切
    const badge = drawSvgEl('text', { x: x + 3, y: badgeY, fill: s.color, 'font-size': 13, 'font-weight': 700 });
    badge.textContent = '💬' + (o.seq || '');
    grp.appendChild(badge);
    return grp;
  }
  if (o.tool === 'ellipse') {
    const g = o.geom;
    return drawSvgEl('ellipse', {
      cx: pctToPx(g.x + g.w / 2, rect.width), cy: pctToPx(g.y + g.h / 2, rect.height),
      rx: pctToPx(g.w / 2, rect.width), ry: pctToPx(g.h / 2, rect.height), ...stroke,
    });
  }
  if (o.tool === 'rect') {
    const g = o.geom;
    return drawSvgEl('rect', {
      x: pctToPx(g.x, rect.width), y: pctToPx(g.y, rect.height),
      width: pctToPx(g.w, rect.width), height: pctToPx(g.h, rect.height), ...stroke,
    });
  }
  if (o.tool === 'image') {
    const g = o.geom;
    const img = drawSvgEl('image', {
      x: pctToPx(g.x, rect.width), y: pctToPx(g.y, rect.height),
      width: pctToPx(g.w, rect.width), height: pctToPx(g.h, rect.height),
      preserveAspectRatio: 'xMidYMid meet',
    });
    img.setAttribute('href', o.imageRef || '');
    img.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', o.imageRef || ''); // 舊瀏覽器相容
    return img;
  }
  if (o.tool === 'diamond') {
    const g = o.geom;
    const box = { x: pctToPx(g.x, rect.width), y: pctToPx(g.y, rect.height), w: pctToPx(g.w, rect.width), h: pctToPx(g.h, rect.height) };
    const pts = diamondPoints(box).map(([x, y]) => `${x},${y}`).join(' ');
    return drawSvgEl('polygon', { points: pts, ...stroke });
  }
  if (o.tool === 'arrow' || o.tool === 'line') {
    const g = o.geom;
    const attrs = {
      x1: pctToPx(g.from.x, rect.width), y1: pctToPx(g.from.y, rect.height),
      x2: pctToPx(g.to.x, rect.width), y2: pctToPx(g.to.y, rect.height),
      stroke: s.color, 'stroke-width': s.strokeWidth, fill: 'none',
    };
    const h = arrowHeads(o); // 端點箭頭：none/end/start/both（marker 用 auto-start-reverse 自動翻向）
    if (h.start || h.end) {
      const mid = ensureArrowMarker(svg, s.color);
      if (h.end) attrs['marker-end'] = `url(#${mid})`;
      if (h.start) attrs['marker-start'] = `url(#${mid})`;
    }
    return drawSvgEl('line', attrs);
  }
  if (o.tool === 'pencil') {
    const ptsPx = (o.geom.points || []).map(([x, y]) => [pctToPx(x, rect.width), pctToPx(y, rect.height)]);
    const brush = o.style.brushType || 'pen';
    const cfg = brushStyle(brush);
    const base = (s.strokeWidth || 2) * cfg.widthMul;
    if (!cfg.fill) { // highlighter：等寬描邊、半透明、flat cap、multiply
      return drawSvgEl('path', {
        d: freehandPath(ptsPx), stroke: s.color, 'stroke-width': base, fill: 'none',
        'stroke-linecap': 'butt', 'stroke-linejoin': 'round', opacity: cfg.opacity,
        style: 'mix-blend-mode:' + cfg.blend, 'data-brush': brush,
      });
    }
    // pen / marker：頭尾漸細的填充外框（fill=色、無 stroke）
    return drawSvgEl('path', {
      d: taperedOutline(ptsPx, base, { taperFrac: cfg.taperFrac, minScale: cfg.minScale }),
      fill: s.color, stroke: 'none', opacity: cfg.opacity, 'stroke-linejoin': 'round', 'data-brush': brush,
    });
  }
  const t = drawSvgEl('text', { x: pctToPx(o.geom.x, rect.width), y: pctToPx(o.geom.y, rect.height), fill: s.color, 'font-size': s.fontSize || DEFAULT_DRAW_STYLE.fontSize, 'font-family': 'system-ui, sans-serif' });
  t.textContent = o.text || '';
  return t;
}

const LABEL_FONT_SIZE = 14;
const LABEL_BG_PAD = 5; // 白底每邊外擴 px
// 綁定標籤 → <g>（含 <text>；line/arrow 另加白底 <rect> 把線蓋掉）。無 label 回 null。
// 白底先用估算尺寸（fallback），append 後由 sizeLabelBg() 量實際 text bbox 收緊到完全覆蓋。
function renderLabel(o, rect) {
  if (o.label == null || o.label === '') return null;
  const a = labelAnchor(o);
  const x = pctToPx(a.x, rect.width), y = pctToPx(a.y, rect.height);
  const isLine = o.tool === 'arrow' || o.tool === 'line';
  const labelFs = (o.style && o.style.fontSize) || LABEL_FONT_SIZE; // 跟隨物件字體大小
  const g = drawSvgEl('g', { class: 'pc-draw-label', 'data-label-for': o.id, 'pointer-events': 'none' });
  if (isLine) { // 白底蓋住線；rect 在前(底層)、text 在後(上層)
    const w = o.label.length * labelFs + LABEL_BG_PAD * 2; // 估寬偏大（CJK ~1em/字）→ fallback 也蓋住
    const h = labelFs + LABEL_BG_PAD * 2;
    g.appendChild(drawSvgEl('rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, fill: DRAW_UI_COLORS.labelBg, rx: 3 }));
  }
  const t = drawSvgEl('text', {
    x, y, 'text-anchor': 'middle', 'dominant-baseline': 'middle',
    fill: DRAW_UI_COLORS.labelInk, 'font-size': labelFs, 'font-family': 'system-ui, sans-serif',
  });
  t.textContent = o.label;
  g.appendChild(t);
  return g;
}

// 量實際 text bbox，把白底 rect 收到「text bbox + padding」完全覆蓋（需 text 已在 DOM）。
function sizeLabelBg(g) {
  const bg = g.querySelector('rect');
  const text = g.querySelector('text');
  if (!bg || !text) return; // shape 標籤無 bg → 略過
  let bb;
  try { bb = text.getBBox(); } catch (_) { bb = null; }
  if (!bb || !bb.width) return; // 量不到 → 保留估算 fallback
  bg.setAttribute('x', bb.x - LABEL_BG_PAD);
  bg.setAttribute('y', bb.y - LABEL_BG_PAD);
  bg.setAttribute('width', bb.width + LABEL_BG_PAD * 2);
  bg.setAttribute('height', bb.height + LABEL_BG_PAD * 2);
}

// <defs> 容器（marker 依顏色按需建立，見 ensureArrowMarker）。render 保留首子節點＝此 defs。
function buildArrowhead(svg) {
  svg.appendChild(drawSvgEl('defs'));
}

// 顏色 → 穩定的 marker id（只保留英數，確保是合法 id；保留 "arrowhead" 關鍵字）。
function arrowMarkerId(color) {
  return 'pc-draw-arrowhead-' + String(color).replace(/[^a-z0-9]/gi, '');
}

// 確保該顏色的箭頭 marker 存在於 <defs>（path fill＝該色 → 箭頭跟著 stroke 變色）。回傳 id。
function ensureArrowMarker(svg, color) {
  const id = arrowMarkerId(color);
  let defs = svg.querySelector('defs');
  if (!defs) { defs = drawSvgEl('defs'); svg.insertBefore(defs, svg.firstChild); }
  if (!defs.querySelector('#' + id)) {
    const marker = drawSvgEl('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
    marker.appendChild(drawSvgEl('path', { d: 'M0,0 L10,5 L0,10 z', fill: color }));
    defs.appendChild(marker);
  }
  return id;
}

/**
 * draw/toolbar — 浮動工具列與所有 popover 選單 DOM（工具鈕/筆刷/顏色/線粗/字級/箭頭端點/
 * 右鍵選單）、工具列狀態同步（syncToolbar / setMenuEnabled）與使用說明。皆吃 state/actions 參數，
 * 不持有 closure 狀態。由 draw-layer.js 建構工具列時呼叫。
 */

// ── 工具列 UI（Material 圖示 + 顏色/線粗 popover）────────────────────────────
// 工具列上的工具排序（Excalidraw 數字順序）；pencil 槽位用 3 個筆刷取代（無獨立鉛筆鈕）。
const TOOLBAR_TOOL_ORDER = ['select', 'rect', 'diamond', 'ellipse', 'arrow', 'line', 'pencil', 'text'];
function buildToolbar(state, actions, opts = {}) {
  const bar = drawHtmlEl('div', 'pc-draw-toolbar');
  bar.id = 'pc-draw-toolbar';
  // 1 select · 2 rect · 3 diamond · 4 ellipse · 5 arrow · 6 line · 7 [pen marker highlighter] · 8 text
  TOOLBAR_TOOL_ORDER.forEach(tool => {
    if (tool === 'pencil') DRAW_BRUSHES.forEach(t => { bar.appendChild(brushButton(t, actions)); }); // 7：筆刷群＝自由筆
    else bar.appendChild(toolButton(tool, actions));
  });
  appendSep(bar);
  bar.appendChild(noteButton(actions)); // 註記模式切換（畫圖層放行 → 底下 pc.js 釘選留言接手）
  bar.appendChild(moveButton(actions)); // 元件拖曳模式切換（拖真實 DOM 元件到想要的位置）
  appendSep(bar);
  bar.appendChild(colorMenu(actions));
  bar.appendChild(widthMenu(actions));
  bar.appendChild(fontSizeMenu(actions));
  bar.appendChild(headsMenu(actions));
  appendSep(bar);
  bar.appendChild(actButton('delete', actions)); // 刪除（z-order 已移到右鍵選單）
  appendSep(bar);
  ['undo', 'redo'].forEach(a => { bar.appendChild(actButton(a, actions)); });
  appendSep(bar);
  const send = drawHtmlEl('button', 'pc-draw-tool pc-draw-send');
  send.dataset.action = 'send';
  send.title = '標注紀錄／送給 AI';
  send.setAttribute('aria-label', '標注紀錄／送給 AI');
  send.innerHTML = icon('send');
  send.onclick = () => actions.openRecord();
  bar.appendChild(send);
  appendSep(bar);
  const help = drawHtmlEl('button', 'pc-draw-tool pc-draw-help-btn');
  help.dataset.action = 'help';
  help.title = '快捷鍵與使用說明';
  help.setAttribute('aria-label', '快捷鍵與使用說明');
  help.innerHTML = icon('help');
  help.onclick = () => openDrawHelp(opts);
  bar.appendChild(help);
  appendSep(bar);
  const off = drawHtmlEl('button', 'pc-draw-tool');
  off.dataset.tool = 'off';
  off.title = '收合工具列（放行 app 點擊）';
  off.setAttribute('aria-label', '收合工具列');
  off.innerHTML = icon('close');
  off.onclick = () => actions.collapse();
  bar.appendChild(off);
  return bar;
}
function appendSep(bar) { bar.appendChild(drawHtmlEl('div', 'pc-draw-sep')); }

// 預設教學手冊（可由 initDrawLayer 的 opts.helpUrl 覆寫）。
const DRAW_HELP_URL = 'https://github.com/mpragnarok/prototype-comments#readme';
// 工具列「?」說明 modal：列出每個工具的字母快捷鍵 + 其他操作 + 標注紀錄用法 + 手冊連結。
function openDrawHelp(opts = {}) {
  if (document.getElementById('pc-draw-help-modal')) return;
  const url = opts.helpUrl || DRAW_HELP_URL;
  const toolRows = [...TOOLBAR_TOOL_ORDER, 'eyedropper', 'comment', 'move']
    .map(t => {
      const name = t === 'eyedropper' ? '取色（吸管）' : t === 'comment' ? '註記模式' : t === 'move' ? '元件拖曳模式' : (TOOL_LABELS_ZH[t] || t);
      const key = t === 'eyedropper' ? 'I' : t === 'comment' ? 'C' : t === 'move' ? 'M' : shortcutBadge(t);
      return `<div class="pc-draw-help-row"><span>${name}</span><kbd>${key}</kbd></div>`;
    }).join('');
  const modal = drawHtmlEl('div', 'pc-draw-help-modal');
  modal.id = 'pc-draw-help-modal';
  modal.innerHTML = `
    <div class="pc-draw-help-box">
      <div class="pc-draw-help-hd">
        <span>標注工具使用說明</span>
        <button class="pc-draw-help-x" aria-label="關閉">✕</button>
      </div>
      <div class="pc-draw-help-body">
        <div class="pc-draw-help-sec-t">⌨️ 工具快捷鍵</div>
        <div class="pc-draw-help-grid">${toolRows}</div>
        <div class="pc-draw-help-sec-t">🛠 其他操作</div>
        <div class="pc-draw-help-row"><span>復原／重做</span><kbd>⌘Z / ⇧⌘Z</kbd></div>
        <div class="pc-draw-help-row"><span>群組／解散</span><kbd>⌘G / ⇧⌘G</kbd></div>
        <div class="pc-draw-help-row"><span>刪除選取</span><kbd>Delete</kbd></div>
        <div class="pc-draw-help-sec-t">📋 標注紀錄</div>
        <div class="pc-draw-help-desc">點工具列的 ➤ 圖示開啟「標注紀錄」抽屜，勾選要送出的標注，按「送給 AI」一次送出給 AI 處理。</div>
        <a class="pc-draw-help-link" href="${url}" target="_blank" rel="noopener">📖 開啟完整教學手冊 →</a>
      </div>
    </div>`;
  const close = () => modal.remove();
  modal.querySelector('.pc-draw-help-x').onclick = close;
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  document.body.appendChild(modal);
}
// 工具的數字快捷鍵（取自 TOOL_SHORTCUTS 單一真相）。
function toolNumberKey(tool) {
  return Object.keys(TOOL_SHORTCUTS).find(k => /^[0-9]$/.test(k) && TOOL_SHORTCUTS[k] === tool) || '';
}
// 徽章文字＝數字 + 字母（兩種按鍵都有效，一起顯示提示，例：「2 R」）。
function shortcutBadge(tool) {
  return [toolNumberKey(tool), TOOL_KEY[tool]].filter(Boolean).join(' ');
}
function toolButton(tool, actions) {
  const b = drawHtmlEl('button', 'pc-draw-tool');
  b.dataset.tool = tool;
  const key = TOOL_KEY[tool];
  const label = (TOOL_LABELS_ZH[tool] || tool) + (key ? ` (${key})` : '');
  b.title = label;                       // tooltip 含字母快捷鍵，供探索
  b.setAttribute('aria-label', label);
  const badge = toolNumberKey(tool);
  b.innerHTML = icon(tool) + (badge ? `<span class="pc-draw-kbd" aria-hidden="true">${badge}</span>` : ''); // 常駐數字快捷鍵徽章（字母仍可按，列在 ? 說明）
  b.onclick = () => actions.setTool(tool);
  return b;
}
// 留言模式切換鈕：非繪圖工具，故用 data-mode（不被 setTool 的 data-tool 邏輯清掉）。
// 點擊在 draw ⇌ comment 間切；comment 時畫圖層放行，讓底下 pc.js 釘選留言系統接手（同 lavish）。
function noteButton(actions) {
  const b = drawHtmlEl('button', 'pc-draw-tool pc-draw-note');
  b.dataset.mode = 'note';
  b.title = '註記模式 (C)';
  b.setAttribute('aria-label', '註記模式');
  b.innerHTML = icon('comment') + '<span class="pc-draw-kbd" aria-hidden="true">C</span>';
  b.onclick = () => actions.toggleNote();
  return b;
}
// 元件拖曳模式切換鈕：非繪圖工具，用 data-mode（不被 setTool 的 data-tool 邏輯清掉）。
// 點擊在 draw ⇌ move 間切；move 時拖曳層吃指標，讓使用者把頁面上的真實元件拖到想要的位置。
function moveButton(actions) {
  const b = drawHtmlEl('button', 'pc-draw-tool pc-draw-move');
  b.dataset.mode = 'move';
  b.title = '元件拖曳模式 (M)';
  b.setAttribute('aria-label', '元件拖曳模式');
  b.innerHTML = icon('move') + '<span class="pc-draw-kbd" aria-hidden="true">M</span>';
  b.onclick = () => actions.toggleMove();
  return b;
}
function actButton(action, actions) {
  const b = drawHtmlEl('button', 'pc-draw-tool pc-draw-act');
  b.dataset.action = action;
  b.title = action;
  b.setAttribute('aria-label', action);
  b.innerHTML = icon(action);
  b.onclick = () => actions.act(action);
  return b;
}
function brushButton(type, actions) {
  const b = drawHtmlEl('button', 'pc-draw-tool pc-draw-brush');
  b.dataset.brush = type;
  b.title = BRUSH_LABELS[type] + (type === 'pen' ? ' (P)' : ''); // pen 是自由筆主鍵
  b.setAttribute('aria-label', BRUSH_LABELS[type]);
  const badge = type === 'pen' ? toolNumberKey('pencil') : ''; // 徽章「7」只放在 pen（自由筆代表）
  b.innerHTML = icon(BRUSH_ICON[type]) + (badge ? `<span class="pc-draw-kbd" aria-hidden="true">${badge}</span>` : '');
  b.onclick = () => actions.setBrush(type);
  return b;
}

// 右鍵 context menu：z-order + 刪除，作用於目前選取集合。
const CTX_SYM = { group: '⧉', ungroup: '⊟' }; // 群組/解散沒有 icon → 用符號
function buildContextMenu(actions) {
  const menu = drawHtmlEl('div', 'pc-draw-context');
  menu.id = 'pc-draw-context';
  [['front', '置頂'], ['forward', '上移一層'], ['backward', '下移一層'], ['back', '置底'],
    ['group', '群組'], ['ungroup', '解散群組'], ['delete', '刪除']]
    .forEach(([action, label]) => {
      const item = drawHtmlEl('button', 'pc-draw-context-item');
      item.dataset.action = action;
      item.setAttribute('aria-label', label);
      const head = CTX_SYM[action] ? `<span style="display:inline-block;width:18px;text-align:center;font-size:15px">${CTX_SYM[action]}</span>` : icon(action, 18);
      item.innerHTML = head + `<span>${label}</span>`;
      item.onclick = () => { actions.act(action); actions.closeContext(); };
      menu.appendChild(item);
    });
  return menu;
}

// 顏色 popover：8 預設色 swatch ＋ <input type=color> 自訂任意 hex。
function colorMenu(actions) {
  const wrap = drawHtmlEl('div', 'pc-draw-menu');
  const trigger = drawHtmlEl('button', 'pc-draw-tool pc-draw-trigger');
  trigger.dataset.action = 'color-menu';
  trigger.title = '顏色';
  trigger.setAttribute('aria-label', '顏色');
  trigger.appendChild(drawHtmlEl('span', 'pc-draw-cur-color'));
  trigger.onclick = () => togglePopover(wrap);
  const pop = drawHtmlEl('div', 'pc-draw-popover');
  pop.dataset.menu = 'color';
  DRAW_COLORS.forEach(c => { pop.appendChild(swatchButton(c, actions)); });
  pop.appendChild(customSwatch(actions)); // 第 9 顆：自訂調色盤
  pop.appendChild(eyedropperButton(actions)); // 吸管取樣
  wrap.appendChild(trigger);
  wrap.appendChild(pop);
  return wrap;
}
// 吸管：取樣畫面上任意顏色（瀏覽器 EyeDropper API）。不支援時隱藏，不報錯。
function eyedropperButton(actions) {
  const b = drawHtmlEl('button', 'pc-draw-tool pc-draw-eyedropper');
  b.dataset.action = 'eyedropper';
  b.title = '取樣顏色 (I)'; // tooltip 含快捷鍵；aria-label 維持純名稱（測試/讀屏穩定）
  b.setAttribute('aria-label', '取樣顏色');
  b.innerHTML = icon('colorize');
  b.onclick = () => actions.eyedropper();
  if (!eyedropperSupported()) { b.disabled = true; b.style.display = 'none'; }
  return b;
}
// 自訂顏色 swatch：彩虹圓 + 「+」，看起來像第 9 顆 swatch；點擊開原生 color picker。
function customSwatch(actions) {
  const label = drawHtmlEl('label', 'pc-draw-swatch pc-draw-custom-swatch');
  label.title = '自訂顏色';
  label.setAttribute('aria-label', '自訂顏色');
  const custom = drawHtmlEl('input', 'pc-draw-color-custom');
  custom.type = 'color';
  custom.setAttribute('aria-label', '自訂顏色');
  custom.dataset.action = 'custom-color';
  custom.addEventListener('input', () => actions.setColor(custom.value));
  custom.addEventListener('change', () => closeMenuOf(custom)); // 選色完成（picker 關閉）→ 收 popover
  label.appendChild(custom);
  return label;
}
// 線粗 popover：thin → bold 的遞增粗條。
function widthMenu(actions) {
  const wrap = drawHtmlEl('div', 'pc-draw-menu');
  const trigger = drawHtmlEl('button', 'pc-draw-tool pc-draw-trigger');
  trigger.dataset.action = 'width-menu';
  trigger.title = '線粗';
  trigger.setAttribute('aria-label', '線粗');
  trigger.innerHTML = icon('lineWeight');
  trigger.onclick = () => togglePopover(wrap);
  const pop = drawHtmlEl('div', 'pc-draw-popover pc-draw-popover-width');
  pop.dataset.menu = 'width';
  DRAW_STROKE_WIDTHS.forEach(w => { pop.appendChild(widthButton(w, actions)); });
  wrap.appendChild(trigger);
  wrap.appendChild(pop);
  return wrap;
}
function togglePopover(wrap) {
  const bar = wrap.closest('.pc-draw-toolbar');
  if (bar) bar.querySelectorAll('.pc-draw-menu.open').forEach(m => { if (m !== wrap) m.classList.remove('open'); });
  wrap.classList.toggle('open');
}
// 選完選項即關閉所屬 popover（避免選完粗細/顏色 popover 一直浮現）。
function closeMenuOf(btn) {
  const m = btn.closest('.pc-draw-menu');
  if (m) m.classList.remove('open');
}
function swatchButton(color, actions) {
  const b = drawHtmlEl('button', 'pc-draw-swatch');
  b.dataset.color = color;
  b.style.background = color;
  b.title = color;
  b.setAttribute('aria-label', color);
  b.onclick = () => { actions.setColor(color); closeMenuOf(b); };
  return b;
}
function widthButton(w, actions) {
  const b = drawHtmlEl('button', 'pc-draw-width');
  b.dataset.width = w;
  b.title = w + 'px';
  b.setAttribute('aria-label', w + 'px');
  const dot = drawHtmlEl('span');
  dot.style.cssText = `display:block;width:18px;height:${Math.min(w, 10)}px;border-radius:4px;background:${DRAW_UI_COLORS.onDark};`;
  b.appendChild(dot);
  b.onclick = () => { actions.setStrokeWidth(w); closeMenuOf(b); };
  return b;
}
// 字體大小 popover：用標本文字大小直觀呈現各選項。
function fontSizeMenu(actions) {
  const wrap = drawHtmlEl('div', 'pc-draw-menu');
  const trigger = drawHtmlEl('button', 'pc-draw-tool pc-draw-trigger');
  trigger.dataset.action = 'fontsize-menu';
  trigger.title = '字體大小';
  trigger.setAttribute('aria-label', '字體大小');
  trigger.innerHTML = icon('text');
  trigger.onclick = () => togglePopover(wrap);
  const pop = drawHtmlEl('div', 'pc-draw-popover pc-draw-popover-fontsize');
  pop.dataset.menu = 'fontsize';
  DRAW_FONT_SIZES.forEach(sz => { pop.appendChild(fontSizeButton(sz, actions)); });
  wrap.appendChild(trigger);
  wrap.appendChild(pop);
  return wrap;
}
function fontSizeButton(sz, actions) {
  const b = drawHtmlEl('button', 'pc-draw-fontsize');
  b.dataset.fontSize = sz;
  b.title = sz + 'px';
  b.setAttribute('aria-label', sz + 'px');
  b.style.cssText = `font-size:${Math.max(sz, 10)}px; padding:1px 6px; line-height:1.3; font-family:system-ui,sans-serif;`;
  b.textContent = 'A';
  b.onclick = () => { actions.setFontSize(sz); closeMenuOf(b); };
  return b;
}

const HEAD_SYMBOL = { none: '—', end: '→', start: '←', both: '↔' };
const HEAD_LABEL = { none: '無箭頭', end: '終點箭頭', start: '起點箭頭', both: '雙向箭頭' };
// 端點箭頭 popover：line/arrow 選無/終點/起點/雙向（雙向＝雙箭頭）。
function headsMenu(actions) {
  const wrap = drawHtmlEl('div', 'pc-draw-menu');
  const trigger = drawHtmlEl('button', 'pc-draw-tool pc-draw-trigger');
  trigger.dataset.action = 'heads-menu';
  trigger.title = '端點箭頭（單／雙向）';
  trigger.setAttribute('aria-label', '端點箭頭');
  trigger.textContent = '↔';
  trigger.onclick = () => togglePopover(wrap);
  const pop = drawHtmlEl('div', 'pc-draw-popover pc-draw-popover-heads');
  pop.dataset.menu = 'heads';
  DRAW_HEAD_MODES.forEach(m => { pop.appendChild(headsButton(m, actions)); });
  wrap.appendChild(trigger);
  wrap.appendChild(pop);
  return wrap;
}
function headsButton(mode, actions) {
  const b = drawHtmlEl('button', 'pc-draw-heads');
  b.dataset.heads = mode;
  b.title = HEAD_LABEL[mode];
  b.setAttribute('aria-label', HEAD_LABEL[mode]);
  b.style.cssText = 'font-size:16px; padding:2px 8px; line-height:1.2;';
  b.textContent = HEAD_SYMBOL[mode];
  b.onclick = () => { actions.setHeads(mode); closeMenuOf(b); };
  return b;
}

function syncToolbar(bar, state, history) {
  bar.querySelectorAll('.pc-draw-tool[data-tool]').forEach(b => {
    b.classList.toggle('active', state.mode === 'draw' && b.dataset.tool === state.tool);
  });
  const commentBtn = bar.querySelector('.pc-draw-note');
  if (commentBtn) commentBtn.classList.toggle('active', state.mode === 'note'); // 註記模式 → 高亮
  const moveBtn = bar.querySelector('.pc-draw-move');
  if (moveBtn) moveBtn.classList.toggle('active', state.mode === 'move'); // 元件拖曳模式 → 高亮
  const color = (DEFAULT_DRAW_STYLE.color || '').toLowerCase();
  const dot = bar.querySelector('.pc-draw-cur-color');
  if (dot) dot.style.background = DEFAULT_DRAW_STYLE.color;
  bar.querySelectorAll('.pc-draw-swatch[data-color]').forEach(b => { // 排除無 data-color 的自訂 swatch
    b.classList.toggle('active', b.dataset.color.toLowerCase() === color);
  });
  bar.querySelectorAll('.pc-draw-width').forEach(b => {
    b.classList.toggle('active', Number(b.dataset.width) === DEFAULT_DRAW_STYLE.strokeWidth);
  });
  bar.querySelectorAll('.pc-draw-fontsize').forEach(b => {
    b.classList.toggle('active', Number(b.dataset.fontSize) === DEFAULT_DRAW_STYLE.fontSize);
  });
  bar.querySelectorAll('.pc-draw-brush').forEach(b => {
    b.classList.toggle('active', state.tool === 'pencil' && b.dataset.brush === state.brushType);
  });
  const hasSel = state.selectedIds.length > 0;
  bar.querySelectorAll('.pc-draw-act').forEach(b => {
    const a = b.dataset.action;
    const enabled = a === 'undo' ? (history && history.canUndo()) : a === 'redo' ? (history && history.canRedo()) : hasSel;
    b.disabled = !enabled;
    b.classList.toggle('pc-draw-disabled', !enabled);
  });
  // 依「目前作用對象」(有選取→選取物件；否則→目前工具) 切換各選項菜單可用性：
  //   字級僅 text 適用；端點箭頭僅 line/arrow；線粗對純 text 無意義。
  const selTools = state.selectedIds
    .map(id => { const o = (state.objects || []).find(x => x.id === id); return o && o.tool; })
    .filter(Boolean);
  const targets = selTools.length ? selTools : [state.tool];
  const anyText = targets.includes('text');
  const allText = targets.every(t => t === 'text');
  const anyLineArrow = targets.some(t => t === 'arrow' || t === 'line');
  setMenuEnabled(bar, 'fontsize-menu', anyText);      // 字級：只有 text
  setMenuEnabled(bar, 'heads-menu', anyLineArrow);    // 端點箭頭：只有 line/arrow
  setMenuEnabled(bar, 'width-menu', !allText);        // 線粗：純 text 不適用
}
// 切換某個選項菜單 trigger 的可用性；disable 時順手收掉它的 popover。
function setMenuEnabled(bar, action, enabled) {
  const t = bar.querySelector(`.pc-draw-trigger[data-action="${action}"]`);
  if (!t) return;
  t.disabled = !enabled;
  t.classList.toggle('pc-draw-disabled', !enabled);
  if (!enabled) { const m = t.closest('.pc-draw-menu'); if (m) m.classList.remove('open'); }
}

/**
 * draw/record-panel — P6 側邊「標注紀錄」面板 DOM 與 AI 方案卡：
 * 右緣 tab、抽屜、篩選列、每列 row、AI 回覆氣泡、reply 卡片工廠。
 * 皆吃 callback 參數，不持有 closure 狀態。
 *
 * 面板版面＝「對話串 + 篩選」：清單是一條時間軸，每列標注下面接它的 AI 回覆氣泡；
 * 頂部四顆篩選鈕（全部／待送／已送／有回覆）只改「看得到哪幾列」，不改送出範圍。
 */

// ── P6 側邊「標注紀錄」面板 DOM（右緣 tab + 抽屜，沿用 spec-overlay 的 tab/drawer 模式）──
function buildRecordTab(onToggle) {
  const tab = drawHtmlEl('button', 'pc-draw-rec-tab');
  tab.id = 'pc-draw-rec-tab';
  tab.textContent = '標注紀錄 ◂';
  tab.title = '標注紀錄';
  tab.setAttribute('aria-label', '標注紀錄');
  tab.onclick = onToggle;
  return tab;
}
// 篩選列的四個選項：value 是內部狀態、label 是鈕上的字。counts 由呼叫端算好塞進括號。
const RECORD_FILTERS = [
  { value: 'all', label: '全部' },
  { value: 'pending', label: '待送' },
  { value: 'sent', label: '已送' },
  { value: 'replied', label: '有回覆' },
];
// 篩選列 DOM（chip 樣式）。onPick(value) 在點擊時呼叫；目前選中的由 syncRecordFilters 標。
function buildRecordFilters(onPick) {
  const bar = drawHtmlEl('div', 'pc-draw-rec-filters');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', '標注紀錄篩選');
  RECORD_FILTERS.forEach(f => {
    const b = drawHtmlEl('button', 'pc-draw-rec-filter');
    b.type = 'button';
    b.dataset.filter = f.value;
    b.textContent = f.label;
    b.onclick = () => onPick(f.value);
    bar.appendChild(b);
  });
  return bar;
}
// 更新篩選列：標出目前選中的、把各分類筆數寫進鈕上（「已送 2」）。
function syncRecordFilters(bar, current, counts) {
  if (!bar) return;
  RECORD_FILTERS.forEach(f => {
    const b = bar.querySelector(`.pc-draw-rec-filter[data-filter="${f.value}"]`);
    if (!b) return;
    const n = (counts && counts[f.value]) || 0;
    b.textContent = `${f.label} ${n}`;
    b.classList.toggle('is-on', current === f.value);
    b.setAttribute('aria-pressed', current === f.value ? 'true' : 'false');
  });
}
function buildRecordDrawer(onClose) {
  const drawer = drawHtmlEl('div', 'pc-draw-rec-drawer');
  drawer.id = 'pc-draw-rec-drawer';
  const hd = drawHtmlEl('div', 'pc-draw-rec-hd');
  const title = drawHtmlEl('span', 'pc-draw-rec-hd-title'); title.textContent = '標注紀錄';
  const count = drawHtmlEl('span', 'pc-draw-rec-count'); count.textContent = '0';
  // 全選/全不選：控制「送出時納入哪些標注」（onchange 在 initDrawLayer 掛上）
  const allWrap = drawHtmlEl('label', 'pc-draw-rec-all-wrap');
  const allBox = drawHtmlEl('input', 'pc-draw-rec-all'); allBox.type = 'checkbox'; allBox.checked = true;
  allBox.setAttribute('aria-label', '全選／全不選送出');
  const allLbl = drawHtmlEl('span'); allLbl.textContent = '全選';
  allWrap.appendChild(allBox); allWrap.appendChild(allLbl);
  const close = drawHtmlEl('button', 'pc-draw-rec-close'); close.textContent = '✕';
  close.title = '關閉'; close.setAttribute('aria-label', '關閉標注紀錄'); close.onclick = onClose;
  hd.appendChild(title); hd.appendChild(count); hd.appendChild(allWrap); hd.appendChild(close);
  drawer.appendChild(hd);
  drawer.appendChild(drawHtmlEl('div', 'pc-draw-rec-list'));  // 篩選列由 initDrawLayer 插在 hd 與 list 之間
  // footer：主要送出按鈕（onclick 在 initDrawLayer 掛上）
  const footer = drawHtmlEl('div', 'pc-draw-rec-footer');
  const sendBtn = drawHtmlEl('button', 'pc-draw-rec-send-btn');
  sendBtn.textContent = '送給 AI（0）';
  sendBtn.disabled = true;
  footer.appendChild(sendBtn);
  drawer.appendChild(footer);
  return drawer;
}
// row 左段：送出勾選框 + 工具圖示 + 色票 + 群組提示。抽出來讓 recordRowEl 維持在可讀長度。
function rowLeadEl(el, row, checked, onToggle) {
  // 送出勾選框：是否納入送出（獨立於畫布選取；stopPropagation 不觸發整列點選）。
  const cb = drawHtmlEl('input', 'pc-draw-rec-check'); cb.type = 'checkbox'; cb.checked = checked !== false;
  cb.setAttribute('aria-label', row.grouped ? '送出時包含此標注（群組連動）' : '送出時包含此標注');
  if (row.grouped) cb.title = '此列屬於群組，勾選/取消會連動整組';
  cb.onclick = e => e.stopPropagation();
  cb.onchange = e => { e.stopPropagation(); if (onToggle) onToggle(row.id, cb.checked); };
  el.appendChild(cb);
  const ic = drawHtmlEl('span', 'pc-draw-rec-icon');
  ic.innerHTML = icon(row.icon, 18);
  el.appendChild(ic);
  if (row.color) {
    const sw = drawHtmlEl('span', 'pc-draw-rec-swatch');
    sw.style.background = row.color;
    el.appendChild(sw);
  }
  if (row.grouped) { // 群組連動提示：勾這列＝整組一起勾/取消
    const grp = drawHtmlEl('span', 'pc-draw-rec-group'); grp.textContent = '🔗';
    grp.title = '群組成員（勾選連動整組）'; grp.setAttribute('aria-hidden', 'true');
    el.appendChild(grp);
  }
}
// 眼睛鈕：切換「這一筆在畫布上顯示/隱藏」。與送出勾選框是兩件事——
// 勾選框管「送出時納不納入」，眼睛只管「畫面上看不看得到」，兩者互不影響。
function rowEyeEl(row, onToggleHidden) {
  const eye = drawHtmlEl('button', 'pc-draw-rec-eye' + (row.archived ? ' is-off' : ''));
  eye.type = 'button';
  eye.textContent = '👁';
  const label = row.archived ? '在畫布上顯示這筆標注' : '從畫布隱藏這筆標注';
  eye.title = label; eye.setAttribute('aria-label', label);
  eye.setAttribute('aria-pressed', row.archived ? 'false' : 'true');
  eye.onclick = e => { e.stopPropagation(); onToggleHidden(row.id); };
  return eye;
}
// 一筆標注 → 面板 row（工具圖示 + 色票 + 文字 + selector）。
// handlers = { selected, checked, onClick, onToggle, onRemove, onToggleHidden }
//   —— 參數多且多為選用，故收成 options 物件（避免一長串位置參數傳錯位）。
function recordRowEl(row, handlers = {}) {
  const { selected, checked, onClick, onToggle, onRemove, onToggleHidden } = handlers;
  const el = drawHtmlEl('div', 'pc-draw-rec-row' + (selected ? ' selected' : '')
    + (row.grouped ? ' is-grouped' : '') + (row.sent ? ' is-sent-row' : '') + (row.archived ? ' is-hidden-row' : ''));
  el.dataset.id = row.id;
  el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0');
  el.setAttribute('aria-label', row.text + (row.grouped ? '（群組成員，勾選會連動整組）' : ''));
  rowLeadEl(el, row, checked, onToggle);
  const body = drawHtmlEl('div', 'pc-draw-rec-body');
  const txt = drawHtmlEl('div', 'pc-draw-rec-text'); txt.textContent = row.text;
  body.appendChild(txt);
  if (row.selector) {
    const sel = drawHtmlEl('div', 'pc-draw-rec-sel');
    sel.textContent = row.selector; sel.title = row.selector;
    body.appendChild(sel);
  }
  el.appendChild(body);
  // 已送/未送 標記：送出後沒再改＝已送（綠勾）；新建或改過＝未送（琥珀）。
  const badge = drawHtmlEl('span', 'pc-draw-rec-status ' + (row.sent ? 'is-sent' : 'is-unsent'));
  badge.textContent = row.sent ? '✓ 已送' : '● 未送';
  el.appendChild(badge);
  // 眼睛鈕只給「畫布上真的有東西」的列（標注、註記）；決策/位移沒有可隱藏的畫布物件。
  if (onToggleHidden) el.appendChild(rowEyeEl(row, onToggleHidden));
  if (onRemove) { // 從佇列移除（目前用於「決定」列）
    const rm = drawHtmlEl('button', 'pc-draw-rec-remove'); rm.textContent = '✕';
    rm.title = '從佇列移除'; rm.setAttribute('aria-label', '從佇列移除');
    rm.onclick = e => { e.stopPropagation(); onRemove(row.id); };
    el.appendChild(rm);
  }
  el.onclick = () => onClick && onClick(row.id);
  return el;
}

// AI 回覆氣泡：接在它所回應的那一列標注下面，構成「我說了什麼 → AI 回了什麼」的時間軸。
// reply = { id, text, at? }；text 一律 textContent（回覆內容不該能注入被標注的頁面）。
function replyBubbleEl(reply) {
  const el = drawHtmlEl('div', 'pc-draw-rec-reply');
  el.dataset.replyId = reply.id != null ? String(reply.id) : '';
  const tag = drawHtmlEl('span', 'pc-draw-rec-reply-tag'); tag.textContent = 'AI 回覆';
  el.appendChild(tag);
  const msg = drawHtmlEl('div', 'pc-draw-rec-reply-text'); msg.textContent = reply.text;
  el.appendChild(msg);
  return el;
}

// AI 方案卡（錨定貼在標注旁）：標題 + 文字 + 可點選項按鈕；已選則顯示「✓ 已選」。
// onChoose(reply, option) 在點選項時呼叫。純函式（位置由呼叫端設 style）。
function replyCardEl(reply, onChoose, onClose, onRechoose) {
  const card = drawHtmlEl('div', 'pc-draw-reply-card');
  card.dataset.n = reply.n;
  const head = drawHtmlEl('div', 'pc-draw-reply-head'); head.textContent = '💬 AI 方案';
  const close = drawHtmlEl('button', 'pc-draw-reply-close'); close.textContent = '✕';
  close.title = '關閉這張方案卡'; close.setAttribute('aria-label', '關閉方案卡');
  close.onclick = () => onClose && onClose(reply);
  head.appendChild(close);
  card.appendChild(head);
  if (reply.text) { const t = drawHtmlEl('div', 'pc-draw-reply-text'); t.textContent = reply.text; card.appendChild(t); }
  const opts = Array.isArray(reply.options) ? reply.options : [];
  // 有 html(真實 UI)/desc(說明)/preview(文字示意) → 圖文卡片式；否則純按鈕。
  const rich = opts.some(o => o.html || o.desc || o.preview);
  if (reply.chosen) {
    const c = drawHtmlEl('div', 'pc-draw-reply-chosen');
    c.textContent = '✓ 已選：' + (reply.chosen.label || reply.chosen.id);
    card.appendChild(c);
    const re = drawHtmlEl('button', 'pc-draw-reply-rechoose'); // 取消已選 → 回選項列重挑
    re.textContent = '改選'; re.title = '取消這個選擇，重新挑一個方案';
    re.onclick = () => onRechoose && onRechoose(reply);
    card.appendChild(re);
  } else if (opts.length) {
    const row = drawHtmlEl('div', 'pc-draw-reply-opts' + (rich ? ' is-rich' : ''));
    opts.forEach(o => {
      const b = drawHtmlEl('div', 'pc-draw-reply-opt');
      if (!rich) { // 純按鈕：整塊可點（向後相容）
        b.setAttribute('role', 'button'); b.setAttribute('tabindex', '0');
        b.textContent = o.label || o.id;
        b.onclick = () => onChoose && onChoose(reply, o);
        row.appendChild(b);
        return;
      }
      const lbl = drawHtmlEl('div', 'pc-draw-reply-opt-label'); lbl.textContent = o.label || o.id; b.appendChild(lbl);
      if (o.desc) { const d = drawHtmlEl('div', 'pc-draw-reply-opt-desc'); d.textContent = o.desc; b.appendChild(d); }
      // html＝真實 UI 畫面：用頁面全域 styles 渲染，長得跟真的一樣（本地單人信任來源，故 innerHTML）。
      // 設 pointer-events:none（CSS）→ 戳 mockup 不會誤觸；用下面「選這個方案」鈕才送出。
      if (o.html) { const m = drawHtmlEl('div', 'pc-draw-reply-mock'); m.innerHTML = o.html; b.appendChild(m); }
      else if (o.preview) { const p = drawHtmlEl('pre', 'pc-draw-reply-preview'); p.textContent = o.preview; b.appendChild(p); }
      const choose = drawHtmlEl('button', 'pc-draw-reply-choose'); choose.textContent = '選這個方案';
      choose.onclick = () => onChoose && onChoose(reply, o); b.appendChild(choose);
      row.appendChild(b);
    });
    card.appendChild(row);
  }
  return card;
}

/**
 * draw/agent-log — AI 訊息紀錄：框號、紀錄分頁、框旁的話、已處理綠勾、狀態列。
 *
 * consumer 呼叫 api.setAgentLog 之後才長出任何介面；沒呼叫的頁面行為不變。
 * 訊息內容一律用 textContent：AI 的話不能注入原頁。
 *
 * host 由 initDrawLayer 提供 → 這裡不碰它的 state，只吃 render 時傳進來的快照。
 */

const AGENT_STALE_MS = 10 * 60 * 1000;
const AGENT_STEPS = [
  { s: 'draw', label: '你畫', title: '輪到你：畫標註', path: 'M4 20l4-1 11-11-3-3L5 16z' },
  { s: 'got', label: '收到', title: 'AI 收到了', path: 'M4 13l5 5L20 7' },
  { s: 'work', label: '在改', title: 'AI 正在改', path: 'M12 3a9 9 0 1 0 9 9' },
  { s: 'look', label: '請看', title: '輪到你：改好了，請看', path: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z' },
];
const AGENT_CHAT_PATH = 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z';
const agIcon = (d, size) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

function agEl(tag, cls, text) {
  const node = drawHtmlEl(tag, cls);
  if (text != null) node.textContent = text;
  return node;
}
function agButton(cls, text, onClick) {
  const b = agEl('button', cls, text);
  b.type = 'button';
  b.onclick = onClick;
  return b;
}
const agReadJson = (storage, key, fallback) => {
  try { return JSON.parse(storage.getItem(key)) || fallback; } catch (_) { return fallback; }
};
const agWriteJson = (storage, key, value) => {
  try { storage.setItem(key, JSON.stringify(value)); } catch (_) { /* 配額或隱私模式：只是少了跨重整的記憶 */ }
};

// ── 框號 ──────────────────────────────────────────────────────────────────────
// 新框的號碼寫在物件的 n 上。舊框沒有 n：畫面上補一個，只記在本機對照表，不寫回標註檔。
// high 只增不減，刪掉的號碼不回收。對照表也讓「框已刪除」的訊息還顯示得出原本的號碼。
function createAgentNumbers(storage, projectId) {
  const key = 'pc-draw-n:' + projectId;
  let mem = { high: 0, ids: {} };
  const load = () => (storage ? agReadJson(storage, key, mem) : mem);
  const save = (v) => { mem = v; if (storage) agWriteJson(storage, key, v); };
  return {
    register(objects) {
      const v = load();
      let changed = false;
      const set = (id, n) => { if (v.ids[id] !== n) { v.ids[id] = n; changed = true; } if (n > v.high) { v.high = n; changed = true; } };
      objects.forEach((o) => { if (o.n != null) set(o.id, o.n); });
      objects.forEach((o) => { if (o.n == null && v.ids[o.id] == null) set(o.id, v.high + 1); });
      if (changed) save(v);
    },
    of: (o) => o.n ?? load().ids[o.id],
    ofId: (id) => load().ids[id],
    // 給一個新框。複製出來的框帶著別人的號碼 → 重給。
    assign(obj, objects) {
      this.register(objects);
      if (obj.n != null && !objects.some((o) => o.id !== obj.id && this.of(o) === obj.n)) return;
      const v = load();
      v.high += 1;
      obj.n = v.high;
      v.ids[obj.id] = obj.n;
      save(v);
    },
  };
}

function createAgentLog({ host, drawer, projectId, storage, openPanel, requestRender }) {
  const numbers = createAgentNumbers(storage, projectId);
  const seenKey = 'pc-agent-seen:' + projectId;
  const st = {
    enabled: false, entries: [], resolved: new Set(), status: null, offline: false, showResolved: false,
    pane: 'ai', pending: 0, glow: new Set(), openedAsks: new Set(), conflicts: new Set(), handlers: {},
    objects: [], noteIds: new Set(),
  };
  let seenMemory = 0;
  const seen = () => Math.max(seenMemory, storage ? Number(storage.getItem(seenKey)) || 0 : 0);
  let ui = null, timer = null, listSig = null;

  const lastSeq = () => st.entries.reduce((m, e) => Math.max(m, e.seq || 0), 0);
  const unread = () => st.entries.filter((e) => (e.seq || 0) > seen()).length;
  const openAsk = () => st.entries.find((e) => e.kind === 'ask' && e.chosen == null);

  function markRead() {
    seenMemory = lastSeq();
    if (storage) { try { storage.setItem(seenKey, String(seenMemory)); } catch (_) { /* 同 agWriteJson */ } }
    renderBadge();
  }

  function build() {
    const strip = agButton('pc-agent-ui pc-agent-strip', null, () => { st.pane = 'ai'; openPanel(true); });
    strip.title = '打開 AI 訊息紀錄';
    strip.setAttribute('aria-label', '打開 AI 訊息紀錄');
    strip.innerHTML = agIcon(AGENT_CHAT_PATH, 20);
    strip.appendChild(agEl('span', 'pc-agent-badge'));

    const tabs = agEl('div', 'pc-agent-ui pc-agent-tabs');
    tabs.setAttribute('role', 'tablist');
    [['ai', 'AI 訊息'], ['mine', '我的標注']].forEach(([pane, label]) => {
      const t = agButton('pc-agent-tab', label, () => { st.pane = pane; renderPane(); });
      t.dataset.pane = pane;
      t.setAttribute('role', 'tab');
      if (pane === 'ai') t.appendChild(agEl('span', 'pc-agent-badge'));
      tabs.appendChild(t);
    });
    const close = agButton('pc-agent-close', '✕', () => openPanel(false));
    close.title = '關閉';
    close.setAttribute('aria-label', '關閉紀錄欄');
    tabs.appendChild(close);

    const list = agEl('div', 'pc-agent-ui pc-agent-list');
    list.addEventListener('mouseenter', markRead);
    drawer.prepend(tabs, list);

    const marks = agEl('div', 'pc-agent-ui pc-agent-marks');
    host.appendChild(marks);

    const status = agEl('div', 'pc-agent-ui pc-agent-status');
    status.setAttribute('role', 'status');
    const chip = agButton('pc-agent-ui pc-agent-resolved-chip', '', () => { st.showResolved = !st.showResolved; renderMarks(); });
    document.body.append(strip, status, chip);
    ui = { strip, tabs, list, marks, status, chip };
    window.addEventListener('storage', onStorage);
    timer = setInterval(renderStatus, 30_000); // 「N 分鐘前」要自己走
  }
  function onStorage(e) { if (e.key === seenKey) renderBadge(); }

  function renderBadge() {
    if (!ui) return;
    const n = unread();
    [ui.strip, ui.tabs].forEach((root) => { root.querySelector('.pc-agent-badge').textContent = n ? String(n) : ''; });
    // 底色跟著已讀走（含另一個分頁讀過的）。只拿掉 class、不重建清單，滑鼠下的按鈕才不會被換掉。
    ui.list.querySelectorAll('.is-unread').forEach((m) => m.classList.toggle('is-unread', Number(m.dataset.seq) > seen()));
  }

  function renderPane() {
    drawer.classList.toggle('pc-agent-pane-ai', st.pane === 'ai');
    drawer.classList.toggle('pc-agent-pane-mine', st.pane === 'mine');
    ui.tabs.querySelectorAll('.pc-agent-tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.pane === st.pane)));
  }

  // ── 紀錄清單 ────────────────────────────────────────────────────────────────
  function chipEl(id, exists) {
    if (st.noteIds.has(id)) return agEl('span', 'pc-agent-chip is-note', '註');
    const obj = exists.get(id);
    const n = obj ? numbers.of(obj) : numbers.ofId(id);
    const chip = agEl('span', 'pc-agent-chip', n != null ? String(n) : '?');
    chip.classList.toggle('is-gone', !obj);
    chip.classList.toggle('is-done', !!obj && st.resolved.has(id));
    if (!obj) chip.title = '這個框已經刪除';
    return chip;
  }
  async function answer(entry, label, buttons) {
    buttons.forEach((b) => { b.disabled = true; });
    try {
      const r = await st.handlers.onAnswer(entry.id, label);
      if (r && r.conflict) { st.conflicts.add(entry.id); listSig = null; renderList(); }
    } catch (_) {
      buttons.forEach((b) => { b.disabled = false; });
      const row = buttons[0].parentNode;
      if (!row.querySelector('.pc-agent-failed')) row.appendChild(agEl('div', 'pc-agent-failed', '沒送出去，再按一次'));
    }
  }
  function askBody(entry) {
    if (entry.chosen != null) return agEl('div', 'pc-agent-answered', `✓ 你選了：${entry.chosen}`);
    if (st.conflicts.has(entry.id)) return agEl('div', 'pc-agent-conflict', '這題已經在別的分頁回答了');
    const row = agEl('div', 'pc-agent-opts');
    const buttons = (entry.options || []).map((label) => agButton('pc-agent-opt', label, () => answer(entry, label, buttons)));
    row.append(...buttons);
    return row;
  }
  function messageEl(entry, exists) {
    const box = agEl('div', 'pc-agent-msg');
    box.classList.toggle('is-ask', entry.kind === 'ask' && entry.chosen == null);
    box.dataset.seq = entry.seq || 0;
    box.classList.toggle('is-unread', (entry.seq || 0) > seen());
    const meta = agEl('div', 'pc-agent-meta');
    (entry.objIds || []).forEach((id) => meta.appendChild(chipEl(id, exists)));
    meta.appendChild(agEl('span', 'pc-agent-time', new Date(entry.at).toLocaleTimeString('zh-TW', { hour12: false })));
    box.append(meta, agEl('div', 'pc-agent-text', entry.message));
    if (entry.kind === 'ask') box.appendChild(askBody(entry));
    box.addEventListener('mouseenter', () => { st.glow = new Set(entry.objIds || []); renderMarks(); });
    box.addEventListener('mouseleave', () => { st.glow = new Set(); renderMarks(); });
    return box;
  }
  function renderList() {
    const exists = new Map(st.objects.map((o) => [o.id, o]));
    // 內容沒變就不重建：整批重畫會讓滑鼠下的按鈕換掉、hover 亮框閃掉。
    const sig = JSON.stringify([st.entries.map((e) => [e.id, e.message, e.chosen, (e.objIds || []).map((id) => [exists.has(id), st.resolved.has(id), st.noteIds.has(id)])]), [...st.conflicts]]);
    if (sig === listSig) return;
    listSig = sig;
    const list = ui.list;
    const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
    list.replaceChildren(...(st.entries.length
      ? st.entries.map((e) => messageEl(e, exists))
      : [agEl('div', 'pc-agent-empty', '還沒有訊息')]));
    if (atBottom) list.scrollTop = list.scrollHeight;
  }

  // ── 畫布上的框號、框旁的話、綠勾 ──────────────────────────────────────────
  let boxes = [];
  const latestFor = (id) => [...st.entries].reverse().find((e) => (e.objIds || []).includes(id));
  function bubbleEl(entry) {
    const b = agEl('div', 'pc-agent-bubble');
    b.classList.toggle('is-ask', entry.kind === 'ask' && entry.chosen == null);
    // 回答過的提問：框旁換成她的答案，不再掛著題目。
    const text = entry.kind === 'ask' && entry.chosen != null ? `✓ 你選了：${entry.chosen}` : entry.message;
    b.appendChild(agEl('div', 'pc-agent-bubble-text', text));
    return b;
  }
  function markEl({ obj, rect, ghost }) {
    const done = st.resolved.has(obj.id);
    const talk = done ? null : latestFor(obj.id);
    if (ghost && !done && !talk) return null; // 送出後收起、AI 也沒提到 → 維持收起
    const n = numbers.of(obj);
    const mark = agEl('div', 'pc-agent-mark');
    mark.dataset.id = obj.id;
    mark.classList.toggle('is-ghost', ghost && !done);
    mark.classList.toggle('is-resolved', done);
    mark.classList.toggle('is-glow', st.glow.has(obj.id));
    mark.style.cssText = `left:${rect.x}px;top:${rect.y}px;` + (done ? '' : `width:${rect.w}px;height:${rect.h}px;`);
    mark.appendChild(agEl('span', 'pc-agent-num', done ? '✓' : String(n)));
    if (done) mark.title = `框 ${n} 已處理`;
    if (talk) {
      const bubble = bubbleEl(talk);
      // 右邊放不下就放到框下方
      bubble.classList.toggle('is-below', rect.x + rect.w + 250 > host.clientWidth);
      mark.appendChild(bubble);
    }
    return mark;
  }
  function renderMarks() {
    if (!ui) return;
    ui.marks.replaceChildren(...boxes.map(markEl).filter(Boolean));
    ui.marks.classList.toggle('show-resolved', st.showResolved);
    const n = st.objects.filter((o) => st.resolved.has(o.id)).length;
    ui.chip.textContent = n ? `✓ 已處理 ${n} 個（點我${st.showResolved ? '隱藏' : '顯示'}）` : '';
  }

  // ── 狀態列 ──────────────────────────────────────────────────────────────────
  // 有沒回答的提問、或她有還沒送出的修改 → 輪到她，不管 server 寫什麼。
  function currentStep() {
    if (openAsk() || st.pending > 0) return 'draw';
    return st.status?.state || 'draw';
  }
  function stepEl(step, i, current, currentIndex) {
    const node = agEl('div', 'pc-agent-step');
    node.dataset.s = step.s;
    node.setAttribute('aria-label', step.title);
    node.innerHTML = agIcon(step.path, 18);
    node.classList.toggle('done', i < currentIndex);
    if (step.s !== current) return node;
    node.classList.add('on');
    node.classList.toggle('you', step.s === 'draw' || step.s === 'look');
    node.appendChild(agEl('span', 'pc-agent-step-label', step.label));
    if (step.s !== 'work' || !st.status?.at) return node;
    const age = Date.now() - st.status.at;
    node.classList.toggle('stale', age > AGENT_STALE_MS);
    node.appendChild(agEl('span', 'pc-agent-step-age', age < 60_000 ? '剛剛' : `${Math.floor(age / 60_000)} 分鐘前`));
    return node;
  }
  function renderStatus() {
    if (!ui) return;
    const current = currentStep();
    const currentIndex = AGENT_STEPS.findIndex((s) => s.s === current);
    ui.status.classList.toggle('is-offline', st.offline);
    ui.status.replaceChildren(...AGENT_STEPS.map((s, i) => stepEl(s, i, current, currentIndex)));
    if (st.offline) ui.status.appendChild(agEl('span', 'pc-agent-offline', '連線中斷'));
  }

  function renderAll() {
    renderPane();
    renderList();
    renderBadge();
    renderStatus();
    renderMarks();
  }

  return {
    get enabled() { return st.enabled; },
    isResolved: (id) => st.enabled && st.resolved.has(id),
    assignNumber(obj, objects) { if (st.enabled) numbers.assign(obj, objects); },
    // initDrawLayer 每次 render 後呼叫：boxes＝目前這頁畫得出位置的物件。
    sync(snapshot) {
      if (!st.enabled) return;
      st.objects = snapshot.objects;
      st.noteIds = new Set(snapshot.noteIds);
      st.pending = snapshot.pending;
      numbers.register(st.objects);
      boxes = snapshot.boxes;
      renderList();
      renderStatus();
      renderMarks();
    },
    setEntries(entries) {
      if (!st.enabled) { st.enabled = true; build(); }
      st.entries = [...(entries || [])].sort((a, b) => (a.seq || 0) - (b.seq || 0));
      // AI 提問就自動打開一次；她關掉之後不再為同一題彈出來。
      const ask = openAsk();
      if (ask && !st.openedAsks.has(ask.id)) { st.openedAsks.add(ask.id); st.pane = 'ai'; openPanel(true); }
      requestRender();
      renderAll();
    },
    setResolved(ids) {
      st.resolved = new Set(ids || []);
      if (!st.enabled) return;
      requestRender();
      renderAll();
    },
    setStatus(status) {
      st.offline = !!status?.offline;
      if (!st.offline) st.status = status || null;
      renderStatus();
    },
    setHandlers(handlers) { st.handlers = handlers || {}; },
    // 工具列的送出鈕要帶她到「我的標注」。
    showPane(pane) { st.pane = pane; if (ui) renderPane(); },
    destroy() {
      if (!ui) return;
      clearInterval(timer);
      window.removeEventListener('storage', onStorage);
      Object.values(ui).forEach((node) => node.remove());
      ui = null;
    },
  };
}

/**
 * draw/attachments — 註記卡附件：上限常數、純函式（可單測）與輸入狀態的附件列（DOM）。
 * 只有 initDrawLayer 收到 opts.uploadAttachment 時才會建附件列；沒傳就完全不出現（舊行為不變）。
 * 附件本身不進註記 doc，doc 只記 {name,type,size,url,path}——檔案由 consumer 的 uploadAttachment 存放。
 * ⚠️ bundle 會把各模組串成同一個 scope：這裡的 top-level 名稱一律帶 attach 字樣，避免和別的模組撞名。
 */

// 一則留言最多幾個附件、單檔多大（使用者 2026-10-06 定案）。全 CDN 只在這裡定義。
const NOTE_ATTACH_MAX = 3;
const NOTE_ATTACH_MAX_BYTES = 10 * 1024 * 1024;
const ATTACH_FIELDS = ['name', 'type', 'size', 'url', 'path'];
const ATTACH_CLIP_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5 12.6 19.9a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8"/></svg>';

// ── 純函式 ────────────────────────────────────────────────────────────────────
// 上限文字（「10MB」）從常數算，不另外手寫。
function attachLimitLabel(maxBytes = NOTE_ATTACH_MAX_BYTES) {
  return Math.round(maxBytes / (1024 * 1024)) + 'MB';
}
// 位元組 → 人看的大小：380 KB、1.2 MB、48 MB。
function formatAttachBytes(n) {
  const b = Math.max(0, Number(n) || 0);
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) return Math.round(b / 1024) + ' KB';
  const mb = b / (1024 * 1024);
  return (mb < 10 ? mb.toFixed(1) : String(Math.round(mb))) + ' MB';
}
// 副檔名大寫（檔案圖示上那幾個字）；沒有副檔名 → FILE。
function attachExt(name) {
  const m = /\.([A-Za-z0-9]{1,5})$/.exec(String(name || ''));
  return m ? m[1].toUpperCase() : 'FILE';
}
function isImageAttachment(a) { return !!a && /^image\//.test(String(a.type || '')); }
// 能不能再加一個：回 null（可以）、'full'（已滿）、'too_large'（單檔超過上限）。
function checkAttachAdd(count, file, max = NOTE_ATTACH_MAX, maxBytes = NOTE_ATTACH_MAX_BYTES) {
  if (count >= max) return 'full';
  if (file && Number(file.size) > maxBytes) return 'too_large';
  return null;
}
// 只留合約欄位（{name,type,size,url,path}），丟掉其他東西。
function cleanAttachment(a) {
  const out = {};
  ATTACH_FIELDS.forEach(k => { if (a && a[k] != null) out[k] = a[k]; });
  return out;
}
// 寫進 doc 的附件陣列：沒有可用附件 → null（呼叫端就不寫這個欄位，舊資料形狀不變）。
function attachmentsForDoc(list) {
  const out = (Array.isArray(list) ? list : []).filter(a => a && (a.path || a.url)).map(cleanAttachment);
  return out.length ? out : null;
}
// uploadAttachment 丟出來的錯誤是不是「檔案太大」（HTTP 413 帶 {error:'too_large'}）。
function isAttachTooLargeError(e) {
  if (!e) return false;
  return e.status === 413 || e.error === 'too_large' || e.code === 'too_large' || /too_large/.test(String(e.message || ''));
}
// 從剪貼簿／拖放事件取出檔案（沒有就回空陣列）。
function attachFilesFromTransfer(dt) {
  if (!dt) return [];
  const files = [...(dt.files || [])];
  if (files.length) return files;
  return [...(dt.items || [])].filter(it => it.kind === 'file').map(it => it.getAsFile()).filter(Boolean);
}
function isFileDrag(ev) {
  const types = (ev && ev.dataTransfer && ev.dataTransfer.types) || [];
  return [...types].includes('Files');
}
// 附件網址 → 可開的絕對網址（相對網址照頁面 base 解析）。只放行 http／https／blob：
// 附件 url 來自註記 doc（可能是共享或被竄改的資料），javascript:／data: 這類網址交給 window.open 或 <img src>
// 等於讓別人在這頁跑東西。解析失敗或協議不在白名單 → 回空字串，呼叫端就不開視窗、不設 src。
const ATTACH_SAFE_PROTOCOLS = ['http:', 'https:', 'blob:'];
function attachDocBase() { try { return document.baseURI; } catch (_) { return undefined; } }
function attachHref(url, base = attachDocBase()) {
  if (url == null || url === '') return '';
  try {
    const u = new URL(String(url), base);
    return ATTACH_SAFE_PROTOCOLS.includes(u.protocol) ? u.href : '';
  } catch (_) { return ''; }
}

// ── DOM：錯誤提示、已存附件、輸入中的附件列 ─────────────────────────────────────
// 紅框提示（太大／滿了／沒存到）。strong＝粗體開頭（檔名與大小），rest＝後面說明；✕ 收掉。
function attachNoticeEl(strong, rest) {
  const box = drawHtmlEl('div', 'pc-att-err'); box.setAttribute('role', 'alert');
  const msg = drawHtmlEl('span');
  if (strong) { const b = drawHtmlEl('b'); b.textContent = strong; msg.appendChild(b); }
  msg.appendChild(document.createTextNode(rest || ''));
  const x = drawHtmlEl('button'); x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', '關閉提示');
  x.onclick = () => box.remove();
  box.append(msg, x);
  return box;
}
// 縮圖（圖片）。src 可以是本機預覽網址或上傳後的網址。
function attachThumbEl(name, size, src) {
  const el = drawHtmlEl('div', 'pc-att-thumb');
  el.title = size != null ? `${name} · ${formatAttachBytes(size)}` : name;
  const box = drawHtmlEl('div', 'img'); const img = document.createElement('img');
  if (src) { img.alt = name; img.src = src; box.appendChild(img); } // 沒有安全網址 → 留灰底占位，不設 src
  else box.classList.add('is-empty');
  el.appendChild(box);
  return el;
}
// 輸入中縮圖的大圖浮層：點背景、按 ✕ 或 Esc 關閉。掛在 document.body（卡片有 transform，fixed 會被它困住）；
// Esc 用 window capture 攔下，避免同時觸發輸入框的 Esc（取消整張卡）。回傳 close()。
function attachOpenLightbox(src, name) {
  const prevFocus = document.activeElement;
  const box = drawHtmlEl('div', 'pc-att-lightbox'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', `放大檢視 ${name}`);
  const img = document.createElement('img'); img.src = src; img.alt = name;
  const x = drawHtmlEl('button', 'pc-att-lightbox-x'); x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', '關閉大圖');
  box.append(img, x);
  const onKey = ev => {
    if (ev.key !== 'Escape') return;
    ev.preventDefault(); ev.stopImmediatePropagation(); close();
  };
  function close() {
    window.removeEventListener('keydown', onKey, true);
    box.remove();
    if (prevFocus && prevFocus.focus && prevFocus.isConnected) prevFocus.focus();
  }
  box.onclick = ev => { if (ev.target !== img) close(); }; // 點圖本身不關；點背景或 ✕ 才關
  window.addEventListener('keydown', onKey, true);
  document.body.appendChild(box);
  x.focus();
  return close;
}
// 檔案條（非圖片、上傳中或失敗的圖片）：副檔名＋檔名＋狀態文字。
function attachFileEl(name, statusText) {
  const el = drawHtmlEl('div', 'pc-att-file');
  const ico = drawHtmlEl('span', 'ico'); ico.textContent = attachExt(name);
  const meta = drawHtmlEl('span', 'meta');
  const nm = drawHtmlEl('span', 'nm'); nm.textContent = name; nm.title = name;
  const sz = drawHtmlEl('span', 'sz'); sz.textContent = statusText;
  meta.append(nm, sz); el.append(ico, meta);
  return el;
}
// 已存狀態（view 卡）：放在「我的 prompt」泡泡內、虛線下方；點一下用新分頁開檔案。
function attachmentViewEl(list) {
  const wrap = drawHtmlEl('div', 'pc-note-prompt-att');
  (list || []).forEach(a => {
    const href = attachHref(a.url);
    const el = isImageAttachment(a) ? attachThumbEl(a.name, a.size, href) : attachFileEl(a.name, formatAttachBytes(a.size));
    if (href) attachMakeLink(el, href); // 網址不安全／解析不了 → 只顯示檔名或占位，不當連結
    wrap.appendChild(el);
  });
  return wrap;
}
// 讓已存的附件可點：新分頁開 href（呼叫前已確認是 http／https／blob）。
function attachMakeLink(el, href) {
  el.classList.add('is-link'); el.tabIndex = 0; el.setAttribute('role', 'link');
  const openIt = () => { try { window.open(href, '_blank', 'noopener'); } catch (_) { } };
  el.onclick = openIt;
  el.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); openIt(); } };
}
// 拖曳中的虛線遮罩。
function attachDropVeilEl() {
  const veil = drawHtmlEl('div', 'pc-drop-veil');
  const inner = drawHtmlEl('div'); inner.textContent = '放開就貼上';
  const small = drawHtmlEl('small'); small.textContent = `圖片或檔案，單檔 ${attachLimitLabel()} 以內`;
  inner.appendChild(small); veil.appendChild(inner);
  return veil;
}

// 輸入狀態的附件列。items：{ status:'uploading'|'done'|'failed', file?, preview?, att? }。
// 回傳要掛到卡片上的元素（clip／countEl／listEl／errEl／input）與查詢方法。
function createAttachmentTray({ upload, initial = [] }) {
  const t = {
    upload, items: (initial || []).map(a => ({ status: 'done', att: cleanAttachment(a) })), listeners: [],
    listEl: drawHtmlEl('div', 'pc-attach-list'), errEl: drawHtmlEl('div', 'pc-att-err-slot'),
    clip: drawHtmlEl('button', 'pc-attach-btn'), countEl: drawHtmlEl('span', 'pc-attach-count'),
    input: document.createElement('input'),
  };
  t.clip.type = 'button'; t.clip.title = '附加圖片或檔案'; t.clip.setAttribute('aria-label', '附加圖片或檔案');
  t.clip.innerHTML = ATTACH_CLIP_SVG;
  t.input.type = 'file'; t.input.multiple = true; t.input.hidden = true; t.input.className = 'pc-attach-input';
  t.clip.onclick = () => t.input.click();
  t.input.onchange = () => { trayAddFiles(t, [...(t.input.files || [])]); t.input.value = ''; };
  trayRender(t);
  return {
    clip: t.clip, countEl: t.countEl, listEl: t.listEl, errEl: t.errEl, input: t.input,
    addFiles: files => trayAddFiles(t, files),
    attachments: () => t.items.filter(i => i.status === 'done').map(i => i.att),
    isUploading: () => t.items.some(i => i.status === 'uploading'),
    failedCount: () => t.items.filter(i => i.status === 'failed').length,
    count: () => t.items.length,
    onChange: fn => { t.listeners.push(fn); },
    // 卡片拆掉時呼叫：釋放所有圖片預覽的 object URL。之後才回來的上傳結果一律丟掉。
    dispose: () => { if (t.closeLightbox) t.closeLightbox(); t.items.forEach(attachRevokePreview); t.items = []; t.listeners = []; },
  };
}
// 加檔：逐一檢查上限，超過的就近顯示紅框，不加入；其餘加入並開始上傳。
function trayAddFiles(t, files) {
  t.errEl.innerHTML = '';
  for (const file of files || []) {
    const why = checkAttachAdd(t.items.length, file);
    if (why === 'full') { trayShowFull(t); break; }
    if (why === 'too_large') { trayShowTooLarge(t, file); continue; }
    const item = { status: 'uploading', file };
    if (isImageAttachment(file) && typeof URL !== 'undefined' && URL.createObjectURL) item.preview = URL.createObjectURL(file);
    t.items.push(item);
    trayUpload(t, item);
  }
  trayRender(t);
}
function trayShowTooLarge(t, file) {
  t.errEl.innerHTML = '';
  t.errEl.appendChild(attachNoticeEl(`${file.name} 有 ${formatAttachBytes(file.size)}`, `，超過單檔 ${attachLimitLabel()}。可以先壓縮，或改貼截圖。`));
}
function trayShowFull(t) {
  t.errEl.innerHTML = '';
  t.errEl.appendChild(attachNoticeEl('', `一則留言最多 ${NOTE_ATTACH_MAX} 個附件，多的沒加進去。`));
}
// 上傳一個（也給「重試」用）。上傳途中被 ✕ 拿掉的，結果直接丟掉。
async function trayUpload(t, item) {
  item.status = 'uploading';
  trayRender(t);
  try {
    const r = await t.upload(item.file);
    if (!t.items.includes(item)) return;
    const att = cleanAttachment(Object.assign({ name: item.file.name, type: item.file.type, size: item.file.size }, r));
    // consumer 沒回 url 也沒回 path → 存進 doc 會被 attachmentsForDoc 濾掉，畫面卻顯示成功；改標失敗讓使用者看得到、可重試。
    if (!att.url && !att.path) { item.status = 'failed'; trayRender(t); return; }
    item.att = att;
    item.status = 'done';
  } catch (e) {
    if (!t.items.includes(item)) return;
    if (isAttachTooLargeError(e)) { trayRemove(t, item); trayShowTooLarge(t, item.file); return; }
    item.status = 'failed';
  }
  trayRender(t);
}
function trayRemove(t, item) {
  t.items = t.items.filter(i => i !== item);
  attachRevokePreview(item);
  trayRender(t);
}
function attachRevokePreview(item) {
  if (item.preview && typeof URL !== 'undefined' && URL.revokeObjectURL) URL.revokeObjectURL(item.preview);
  item.preview = null;
}
function trayRender(t) {
  t.listEl.innerHTML = '';
  t.items.forEach(item => { t.listEl.appendChild(trayItemEl(t, item)); });
  const n = t.items.length;
  t.countEl.textContent = n ? `${n}／${NOTE_ATTACH_MAX}` : '';
  t.clip.disabled = n >= NOTE_ATTACH_MAX;
  t.listeners.forEach(fn => { fn(); });
}
// 單一附件：完成的圖片＝縮圖；其餘（非圖片、上傳中檔案、失敗）＝檔案條。右上／右側 ✕ 拿掉。
function trayItemEl(t, item) {
  const name = item.att ? item.att.name : item.file.name;
  const size = item.att ? item.att.size : item.file.size;
  const isImg = isImageAttachment(item.att || item.file);
  let el;
  if (isImg && item.status !== 'failed') {
    const src = item.preview || attachHref(item.att.url);
    el = attachThumbEl(name, size, src);
    if (src) trayMakeZoomable(t, el, src, name);
    if (item.status === 'uploading') { el.classList.add('is-uploading'); el.appendChild(attachBarEl()); }
  } else el = trayFileEl(t, item, name, size);
  const x = drawHtmlEl('button', 'pc-att-x'); x.type = 'button'; x.textContent = '✕';
  x.setAttribute('aria-label', item.status === 'uploading' ? '取消上傳' : '移除附件');
  x.onclick = ev => { ev.stopPropagation(); trayRemove(t, item); };
  el.appendChild(x);
  if (!item.shown) { item.shown = true; el.classList.add('is-new'); } // 只有第一次畫出來時淡入
  return el;
}
// 輸入中的縮圖：點一下（或 Enter／空白鍵）放大看。× 自己 stopPropagation，不會被這裡吃掉。
function trayMakeZoomable(t, el, src, name) {
  el.classList.add('is-zoom'); el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `放大檢視 ${name}`);
  const open = () => { if (t.closeLightbox) t.closeLightbox(); t.closeLightbox = attachOpenLightbox(src, name); };
  el.onclick = open;
  el.onkeydown = ev => { if (ev.target === el && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); open(); } }; // 內層 × 的按鍵不攔
}
function trayFileEl(t, item, name, size) {
  if (item.status === 'done') return attachFileEl(name, formatAttachBytes(size));
  if (item.status === 'uploading') {
    const el = attachFileEl(name, `上傳中… ${formatAttachBytes(size)}`);
    el.classList.add('is-uploading'); el.querySelector('.meta').appendChild(attachBarEl());
    return el;
  }
  const el = attachFileEl(name, '沒傳上去 · ');
  el.classList.add('is-failed');
  const retry = drawHtmlEl('button', 'retry'); retry.type = 'button'; retry.textContent = '重試';
  retry.onclick = ev => { ev.stopPropagation(); trayUpload(t, item); };
  el.querySelector('.sz').appendChild(retry);
  return el;
}
// 上傳中的進度條（fetch 拿不到上傳進度，所以是來回跑的不定進度條）。
function attachBarEl() {
  const bar = drawHtmlEl('div', 'pc-att-bar'); bar.appendChild(drawHtmlEl('i'));
  return bar;
}

/**
 * draw/init-draw-layer — 繪圖層的組裝與生命週期核心：initDrawLayer 建立 SVG/工具列/面板、
 * 綁定事件、管理 mode 狀態機與 undo/團隊同步，並把 draw/* 各模組（幾何/模型/渲染/工具列/面板）
 * 接線在一起。resolveTarget / resolveDrawStore 為其私有 wiring。public API 與 DOM 結構、class 名、
 * z-index、事件行為皆與拆分前一致；由 draw-layer.js 對外 re-export initDrawLayer。
 */

function resolveTarget(target) {
  if (!target) return document.body;
  if (typeof target === 'string') return document.querySelector(target) || document.body;
  return target;
}

// ── init ────────────────────────────────────────────────────────────────────
function initDrawLayer(target, opts = {}) {
  injectDrawStyles();
  const host = resolveTarget(target);
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';

  const svg = drawSvgEl('svg', { id: 'pc-draw' });
  buildArrowhead(svg);
  host.appendChild(svg);
  // ── 單一參考軸座標系 ──────────────────────────────────────────────────────
  // x、y 都以「畫布寬」換算 → 上下拉動視窗 / 手機網址列收合（只改高度）時，標注不縮放、不變形。
  // 回傳保留 left/top（hit-test 用），width、height 皆為畫布寬的方形參考 rect。
  function coordRect() {
    const r = svg.getBoundingClientRect();
    const w = svg.clientWidth || host.clientWidth || r.width;
    return { left: r.left, top: r.top, width: w, height: w };
  }
  // CSS #pc-draw{height:100%} 只吃到 host 的內容高（見 draw/styles.js）：內容比視窗短的頁面，
  // 下方視窗空白區蓋不到 svg → 無法在那裡畫標注。inline style 蓋過 CSS，取「視窗高、文件高」大者，
  // 短頁至少蓋滿視窗、長頁蓋滿全文件；render() 已掛在 init/resize/內容變化(refresh) 各路徑，隨之更新。
  function syncSvgHeight() {
    svg.style.height = Math.max(document.documentElement.scrollHeight, window.innerHeight) + 'px';
  }
  // AI 方案卡層：錨定在標注旁的回覆卡（不依賴 lavish，走自家 reply 通道）。容器不吃指標、卡片才吃。
  const replyLayer = drawHtmlEl('div', 'pc-draw-reply-layer');
  host.appendChild(replyLayer);
  // 留言 pin 層：與 #pc-draw 同一個 box（同座標系）。comment 模式吃指標 → 點空白放 pin；pin/泡泡永遠可點。
  const noteLayer = drawHtmlEl('div', 'pc-note-layer');
  noteLayer.id = 'pc-note-layer';
  host.appendChild(noteLayer);
  // 元件拖曳層（move 模式）：與 #pc-draw 同 box；啟用時吃指標抓取真實 DOM 元件拖曳。放最上層（z 226）確保先於其他層收到指標。
  const moveLayer = drawHtmlEl('div', 'pc-move-layer');
  moveLayer.id = 'pc-move-layer';
  host.appendChild(moveLayer);

  const state = {
    mode: opts.mode && DRAW_MODES.includes(opts.mode) ? opts.mode : 'off',
    tool: 'select',
    objects: [],      // DrawObject[]（committed，陣列順序＝z-order）
    draft: null,      // 進行中的 DrawObject（尚未送出）
    selectedIds: [],  // 多選：目前選取的物件 id 集合（陣列保序）
    marquee: null,    // 進行中的橡皮筋框 {x,y,w,h}（% 座標）
    brushType: 'pen', // 自由筆刷類型 pen/marker/highlighter
    exportEndpoint: opts.exportEndpoint || null, // 「送給 AI」POST 目標（無則只回 payload）
    recordOpen: false, // P6 側邊標注紀錄抽屜開關（預設關 → 不打擾一般使用）
    sentSigs: {},      // {objId: 上次成功送出時的內容簽章} → 面板每列顯示「已送/未送」
    agentReplies: [],  // AI 對某一筆標注的回覆（consumer 經 api.setAgentReplies 灌入；沒灌就是空的）
    recordFilter: 'all', // 標注紀錄篩選：all / pending / sent / replied（純檢視狀態，不影響送出範圍）
    sentConfirmN: 0,   // 上次成功送出的筆數。outbox 下已送項會離開清單，靠此讓 footer 維持「✅ 已送出（N 筆）」確認，不退回「送給 AI（0）」假失敗態
    sendUnchecked: {}, // {objId: true} → 該列「不納入送出」（預設全勾；新物件預設納入）
    replies: [],       // AI 貼回頁面的方案卡（{n, anchor, text, options, chosen?}）
    replyCursor: 0,    // reply-poll 游標
    decisions: [],     // 在方案卡上選的「決定」佇列（{id, replyId, optionId, optionLabel, text}）→ 進標注紀錄、隨批送出
    editingId: null,   // 正在以輸入框編輯的文字物件 id（render 時隱藏原件，避免重疊兩個框）
    collapsed: false,  // 工具列是否收合成右下 FAB（按 ✕ 收合；點 FAB / 按工具快捷鍵展開）
    notes: [],      // 註記 pin（{id, kind:'note', text, x, y}；x/y 為 % 座標，同繪圖座標系）
    moves: [],      // 元件位移紀錄（{id, kind:'move', sel, dx, dy, rect, label, screenId?}）：move 模式把真實 DOM 元件拖到想要位置，落成可讀回資料
    tombstones: {}, // 墓碑 {id: deletedAt(ms)}：刪除不移除紀錄、改記墓碑 → 舊快照回寫無法復活已刪項
  };
  const history = makeUndoStack();
  // 註記卡附件（選用 opts.uploadAttachment：async (file) → {name,type,size,url,path}，失敗 throw）。
  // 沒傳 → 卡片不出現迴紋針、不攔貼上/拖放，跟加這個功能前完全一樣。
  const uploadAttachment = typeof opts.uploadAttachment === 'function' ? opts.uploadAttachment : null;
  // ── 決策 A：頁面/screen 歸屬（選用 opts.getScreenId）──────────────────────────
  // 傳入 getScreenId() → 新標注/註記存檔時打上當前 screenId；render/清單只顯示當前 screen
  // 的項目（不刪物件，換頁只是不畫、換回還在）。未傳 → currentScreenId()=null → 一律全畫（向後相容）。
  const currentScreenId = () => (typeof opts.getScreenId === 'function' ? (opts.getScreenId() ?? null) : null);
  // 某項目（obj/note）是否屬於當前 screen：未啟用 screen 過濾、或項目無 screenId（全域/舊資料）、或相符 → true。
  const onCurrentScreen = (x) => (typeof opts.getScreenId !== 'function') || !x || x.screenId == null || x.screenId === currentScreenId();
  // ── P7 團隊持久（選用）：把 opts.persist 解析成 drawings store（ready store 或 {fb,db,projectId}）。
  // 失敗或未提供 → drawStore = null → 一律走純本地（dev 模式 0 Firebase）。
  const drawStore = resolveDrawStore(opts.persist);
  // ── dev 模式本機持久化（無 drawStore + persistLocal !== false 時啟用）──────────
  // 讓 dev 環境重整後仍保留向量標注。image 不存（dataURL 佔空間太大，§4.6 哲學）。
  const localKey = 'pc-draw-local:' + (opts.projectId || 'default');
  const _storage = opts._storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  const useLocalPersist = !drawStore && opts.persistLocal !== false;
  // 送出後「已送」狀態（sentSigs）是每個瀏覽器的本地觀看狀態（非協作資料）→ 即使走 drawStore
  // 團隊模式也存 localStorage。修 bug：不持久化時重整/重訂閱後 sentSigs 歸零，已送標注會從
  // drawStore/本地快照被當「未送」重新畫回畫布與清單（「送出後又出現」）。
  const sentKey = 'pc-draw-sent:' + (opts.projectId || 'default');
  function persistSentState() {
    if (!_storage) return;
    try { _storage.setItem(sentKey, JSON.stringify({ sentSigs: state.sentSigs, sentConfirmN: state.sentConfirmN })); } catch (_) { /* 配額/隱私模式失敗不影響繪圖 */ }
  }
  function loadSentState() {
    if (!_storage) return;
    try {
      const raw = _storage.getItem(sentKey);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (s && typeof s === 'object') { state.sentSigs = s.sentSigs || {}; state.sentConfirmN = s.sentConfirmN || 0; }
    } catch (_) { /* 損毀 → 從空白開始 */ }
  }
  function persistLocalSave() {
    if (!useLocalPersist || !_storage) return;
    try {
      // 併回寫（read-merge-write）：先讀既有快照，把本地墓碑與快照裡的墓碑合併（deletedAt 最新者贏），
      // 再用合併後的墓碑過濾 objects/notes 才寫回。→ 別的分頁刪掉的項目，不會被本分頁的舊快照回寫復活。
      let storedTombs = null;
      try { const prev = JSON.parse(_storage.getItem(localKey) || '{}'); storedTombs = prev && prev.tombstones; } catch (_) { }
      const tombstones = mergeTombstones(state.tombstones, storedTombs);
      state.tombstones = tombstones; // 吸收別分頁的墓碑到本地，供後續合併/過濾
      _storage.setItem(localKey, JSON.stringify({
        objects: filterTombstoned(serializeObjectsForLocal(state.objects), tombstones),
        notes: filterTombstoned(state.notes, tombstones),
        moves: filterTombstoned(state.moves, tombstones), // 元件位移：與 objects/notes 同等級本機持久（重載重放）
        tombstones,
      }));
    } catch (_) { }
  }
  let unsubDraw = null;   // remote 訂閱解除函式（destroy 時呼叫）
  let drag = null;    // 繪製中：{ tool, rect, start, points }

  // ── 元件留言（comment 模式）：hover 框元件 → 點選 → 對「那個元件」下 prompt，AI 回方案卡 ──
  //   錨定：DOM 元件存 sel（querySelector round-trip）、自繪物件存 objId；relX/relY＝點擊處相對框內位置；
  //   x/y＝解析失敗時 fallback %（也讓 live-markup poll 仍讀得到座標）。資料走 `<projectId>__comments` 分區。
  let pendingAnchor = null;  // 新卡尚未存檔前的錨點
  let focusNoteId = null;
  let hoverBox = null;       // hover 高亮框 DOM
  let activeNoteEditor = null; // 目前輸入 popover 的 { ta, c, isEdit }；view 卡或未開卡時為 null（點外面自動存檔用）

  // 解析留言錨點 → pin 點（svg % 座標）。有 sel/objId 解得到 → 跟著元件；否則 fallback x/y。
  function resolveNotePct(c) {
    const r = resolveNoteBox(c);
    if (r) return { x: r.x + (c.relX != null ? c.relX : 0.5) * r.w, y: r.y + (c.relY != null ? c.relY : 0.5) * r.h };
    return { x: c.x != null ? c.x : 50, y: c.y != null ? c.y : 50 };
  }
  // 解析留言錨定元件的「整塊範圍」（寬-% bbox）。供持續外框用；fallback（僅 x/y）時回 null。
  function resolveNoteBox(c) {
    let r = null;
    if (c.range && c.endSel && c.sel) r = unionRectPct(c.sel, c.endSel); // 程式碼範圍：起訖行聯集外框
    else if (c.sel) r = getRectPct(c.sel);
    else if (c.objId != null) { const t = findById(state.objects, c.objId); if (t) r = geomBBox(t, resolveO); }
    return r && r.w != null ? r : null;
  }
  // 範圍註記外框＝起始行 + 結束行兩個錨點元素的聯集 bbox（跨多行實線框，隨捲動/縮放跟著貼）。
  function unionRectPct(startSel, endSel) {
    const a = getRectPct(startSel), b = getRectPct(endSel);
    if (!a || a.w == null) return (b && b.w != null) ? b : null;
    if (!b || b.w == null) return a;
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
  }
  // 放/改一則留言。anchor＝{sel,objId,relX,relY,x,y,label}；id 有值 → 只更新文字。
  function noteToDoc(c) {
    const doc = { id: c.id, kind: 'note', text: c.text };
    if (c.sel != null) doc.sel = c.sel;
    if (c.objId != null) doc.objId = c.objId;
    if (c.relX != null) doc.relX = c.relX;
    if (c.relY != null) doc.relY = c.relY;
    if (c.x != null) doc.x = c.x;
    if (c.y != null) doc.y = c.y;
    if (c.label != null) doc.label = c.label;
    if (c.range != null) doc.range = c.range;   // 程式碼範圍註記：{path,startLine,endLine,side,code}
    if (c.endSel != null) doc.endSel = c.endSel; // 範圍結束行錨點（起訖聯集外框用）
    if (c.screenId != null) doc.screenId = c.screenId; // 決策 A：頁面/screen 歸屬（有才帶）
    if (c.hidden) doc.hidden = true;                   // 眼睛鈕：從畫布隱藏（仍留標注紀錄）
    const atts = attachmentsForDoc(c.attachments);     // 附件：有才寫，沒附件的舊資料形狀不變
    if (atts) doc.attachments = atts;
    return doc;
  }
  // attachments：undefined＝不動附件（沒有附件列的卡、點外面自動存檔的舊路徑）；陣列＝整組換成這些（空陣列＝全拿掉）。
  function saveNote(text, anchor, id, attachments) {
    const t = String(text || '').trim();
    if (!t) return null;
    const existing = id && state.notes.find(c => c.id === id);
    let c;
    if (existing) { existing.text = t; c = existing; }
    else {
      c = Object.assign({ id: nextDrawId(), kind: 'note', text: t }, anchor || {});
      if (typeof opts.getScreenId === 'function' && c.screenId == null) c.screenId = currentScreenId(); // 決策 A：新註記歸屬當前 screen
      state.notes.push(c);
    }
    if (attachments !== undefined) {
      const atts = attachmentsForDoc(attachments);
      if (atts) c.attachments = atts; else delete c.attachments;
    }
    renderNotes();
    renderRecordPanel(); // 加/改 note 後同步標注紀錄面板（新列 + 全選框 checked/indeterminate 狀態）
    if (drawStore) { try { drawStore.save(noteToDoc(c)); } catch (_) { } } // 全欄位回寫（同一 PUT 通道）：編輯文字時不掉 sel/range 錨點
    persistLocalSave();
    return c;
  }
  function deleteNote(id) {
    state.notes = state.notes.filter(c => c.id !== id);
    state.tombstones[id] = Date.now(); // 墓碑：記下刪除時間 → 舊快照回寫無法復活
    if (focusNoteId === id) focusNoteId = null;
    const card = noteLayer.querySelector(`.pc-note-card[data-note-id="${id}"]`);
    if (card) dropNoteCard(card);
    renderNotes();
    renderRecordPanel(); // 同步標注紀錄面板：卡片『刪除』鈕直呼此函式，漏此行則已刪 note 殘留在紀錄側欄
    if (drawStore) { try { syncTombstone(id); } catch (_) { } }
    persistLocalSave();
  }
  // 留言錨定的 DOM selector 集合 → live reposition 監聽用。
  function noteSelectors() { const s = new Set(); state.notes.forEach(c => { if (c.sel) s.add(c.sel); }); return s; }

  // ── 渲染留言標記（只動 .pc-note-mark；開著的卡跟著元件重新定位）──
  // 取消勾選（不送 AI）的 note 直接不畫（與「畫的標注」一致：uncheck → 從畫布消失）。
  // 編號只對「已勾選」連續給 1..n，與送出的 p.notes 陣列順序一致 → 截圖角標可對照 JSON。
  let _notesPinSig = null; // 上次實際建出的 pin 集合簽章（id＋編號＋解析後像素框）
  function renderNotes() {
    let n = 0;
    const pins = [];
    state.notes.forEach((c) => {
      if (!onCurrentScreen(c)) return; // 決策 A：不屬當前頁的註記不畫
      if (c.hidden) return;            // 眼睛鈕關掉 → 不畫在畫布（仍留在標注紀錄）
      if (state.sendUnchecked[c.id]) return;
      pins.push({ c, n: ++n, box: resolveNoteBox(c) });
    });
    // 狀態 diff：pin 集合無變化 → 不重建 DOM。
    // 頁面上任何 class/style 變動都會經 draw-boot 的 MutationObserver 觸發 api.refresh()→render()，
    // 若每次都整批 remove/re-append pin，真人 mousedown/mouseup 會跨到重建邊界、click 蒸發（點不開卡）。
    const sig = pins.map(p => `${p.c.id}#${p.n}@${pinBoxSig(p.box, p.c)}`).join('|');
    if (sig !== _notesPinSig) {
      _notesPinSig = sig;
      [...noteLayer.querySelectorAll('.pc-note-mark')].forEach(el => { el.remove(); });
      pins.forEach(p => noteLayer.appendChild(notePin(p.c, p.n, p.box)));
    }
    repositionNoteCard();
  }
  // pin 位置簽章：有解析框用像素框、無框退化成點座標 → 元件移動/捲動時 sig 變、才重建。
  function pinBoxSig(box, c) {
    if (box) { const b = pctToPxBox(box); return `${b.x},${b.y},${b.w},${b.h}`; }
    const xy = noteXY(resolveNotePct(c));
    return `pt:${xy.x},${xy.y}`;
  }
  // 一則 note → 持續實線外框（貼齊元件範圍、零間隙）+ 左上角落圓 badge（編號）。
  // badge 騎在框「角」外側（不落在框內緣）→ 不覆蓋元件內容；外框 pointer-events:none，
  // 只有 badge 可點開卡。圓形小（21px）放不下 icon，只留數字 → 靠外框本身區分「這是 note」。
  function notePin(c, n, box = resolveNoteBox(c)) {
    const mark = drawHtmlEl('div', 'pc-note-mark' + (c.objId != null ? ' is-obj' : ''));
    mark.dataset.noteId = c.id;
    if (box) {
      const b = pctToPxBox(box);
      mark.style.left = b.x + 'px'; mark.style.top = b.y + 'px';
      mark.style.width = b.w + 'px'; mark.style.height = b.h + 'px';
    } else {
      const xy = noteXY(resolveNotePct(c)); // 無法解析範圍 → 退化成點，只掛 badge
      mark.classList.add('is-point');
      mark.style.left = xy.x + 'px'; mark.style.top = xy.y + 'px';
    }
    const tab = drawHtmlEl('button', 'pc-note-tab');
    tab.textContent = String(n);
    tab.title = c.text;
    // 點擊由 noteLayer 的委派 handler 處理（以 data-note-id 對應）→ pin 重建也點得到；此處不掛 onclick。
    mark.appendChild(tab);
    return mark;
  }

  // ── hover 框元件（inspect 式虛線）。先測自繪物件命中 → 否則底層 DOM 元件 ──
  function clearHover() { if (hoverBox) { hoverBox.remove(); hoverBox = null; } }
  function onNoteHover(e) {
    if (state.mode !== 'note') { clearHover(); return; }
    if (e.target.closest && e.target.closest('.pc-note-card, .pc-note-mark')) { clearHover(); return; }
    const tg = pickTarget(e.clientX, e.clientY);
    if (!tg) { clearHover(); return; }
    if (!hoverBox) {
      hoverBox = drawHtmlEl('div', 'pc-note-hl');
      hoverBox.appendChild(drawHtmlEl('div', 'pc-note-hl-label'));
      noteLayer.appendChild(hoverBox);
    }
    hoverBox.className = 'pc-note-hl ' + (tg.objId != null ? 'is-obj' : 'is-dom');
    const b = pctToPxBox(tg.pctRect);
    hoverBox.style.left = b.x + 'px'; hoverBox.style.top = b.y + 'px';
    hoverBox.style.width = b.w + 'px'; hoverBox.style.height = b.h + 'px';
    hoverBox.firstChild.textContent = tg.label;
  }
  // 單一參考軸：note 的 x、y、w、h 都以「層寬」換算（與 coordRect/getRectPct 一致；
  // 舊版 y/h 用 clientHeight → 非正方畫布上標的元件外框會跑掉）。
  function pctToPxBox(r) {
    const w = noteLayer.clientWidth;
    return { x: pctToPx(r.x, w), y: pctToPx(r.y, w), w: pctToPx(r.w, w), h: pctToPx(r.h, w) };
  }
  // 寬-% 點 → px。CSS top 的 % 是相對「高」，不能直接套寬-% 的 y，故一律換算成 px。
  function noteXY(p) { const w = noteLayer.clientWidth; return { x: pctToPx(p.x, w), y: pctToPx(p.y, w) }; }
  // 找游標下的目標：自繪物件（topmost bbox 命中）優先 → 否則底層 DOM 元件。
  function pickTarget(clientX, clientY) {
    const pt = clientToPct(clientX, clientY, coordRect()); // 單一參考軸：與 geomBBox/getRectPct（寬-%）同基準
    for (let i = state.objects.length - 1; i >= 0; i--) {
      const o = state.objects[i];
      if (isSent(o) || state.sendUnchecked[o.id] || o.id === state.editingId) continue;
      const bb = geomBBox(o, resolveO);
      if (bb && pt.x >= bb.x && pt.x <= bb.x + bb.w && pt.y >= bb.y && pt.y <= bb.y + bb.h) {
        return { objId: o.id, sel: null, pctRect: bb, label: '我畫的' + objToolLabel(o), pt };
      }
    }
    const el = elementUnderPointC(clientX, clientY);
    const sel = elSnapSelector(el);
    if (!sel) return null;
    const r = getRectPct(sel);
    if (!r) return null;
    return { objId: null, sel, pctRect: r, label: domLabel(el), pt };
  }
  // 同 elementUnderPoint，但也暫時關掉 noteLayer 指標 → 取得底層 app 元件。
  function elementUnderPointC(clientX, clientY) {
    const prev = noteLayer.style.pointerEvents; noteLayer.style.pointerEvents = 'none';
    const el = elementUnderPoint(clientX, clientY);
    noteLayer.style.pointerEvents = prev;
    return el;
  }
  function objToolLabel(o) {
    return ({ rect: '方框', ellipse: '圈', diamond: '菱形', arrow: '箭頭', line: '線', pencil: '筆跡', text: '文字' })[o.tool] || '標注';
  }
  function domLabel(el) {
    if (!el) return '元件';
    const tag = (el.tagName || '').toLowerCase();
    const txt = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 14);
    return tag + (txt ? ' · ' + txt : '');
  }
  function relWithin(tg) {
    const r = tg.pctRect, pt = tg.pt;
    const rx = r.w ? (pt.x - r.x) / r.w : 0.5, ry = r.h ? (pt.y - r.y) / r.h : 0.5;
    return { relX: Math.max(0, Math.min(1, rx)), relY: Math.max(0, Math.min(1, ry)) };
  }

  // ── 對話卡（H：prompt 在上、AI 方案卡在下，整段貼著元件）──
  // 拆掉一張註記卡的唯一出口：先收掉輸入中的附件列（釋放圖片預覽的 object URL），再移除 DOM。
  // 存檔、取消、Esc、點外面、✕、切到別張卡、刪除、destroy 都走這裡。
  function dropNoteCard(card) {
    if (activeNoteEditor && activeNoteEditor.tray && card.contains(activeNoteEditor.tray.listEl)) {
      activeNoteEditor.tray.dispose();
      activeNoteEditor = null;
    }
    card.remove();
  }
  function closeAllNoteCards() {
    noteLayer.querySelectorAll('.pc-note-card').forEach(n => { dropNoteCard(n); });
    // 關卡同時清掉 spotlight/dim 高亮（原本只清 focusNoteId 變數、沒清 DOM class → ✕ 關閉/點外面關閉後
    // 標記仍殘留高亮）。她的原話：「高亮時，應該點旁邊就要可以取消高亮」。
    noteLayer.querySelectorAll('.pc-note-mark').forEach(m => { m.classList.remove('is-spotlight', 'is-dim'); });
    pendingAnchor = null;
    focusNoteId = null;
    activeNoteEditor = null;
    unbindNoteOutsideClose();
  }
  function closeNoteCard() { closeAllNoteCards(); }
  function setFocusNote(id) {
    focusNoteId = id;
    noteLayer.querySelectorAll('.pc-note-mark').forEach(mark => {
      const isTarget = mark.dataset.noteId === String(id) && id != null;
      // spotlight：聚焦那則罩暗四周 + 亮環（業界導覽庫做法，讓被註記元件絕對看得到、也「指向」它）；其餘變暗。
      mark.classList.toggle('is-spotlight', isTarget);
      mark.classList.toggle('is-dim', !isTarget && id != null);
    });
    noteLayer.querySelectorAll('.pc-note-card').forEach(card => {
      card.classList.toggle('is-focused', card.dataset.noteId === String(id));
    });
  }
  function repositionNoteCard() {
    noteLayer.querySelectorAll('.pc-note-card').forEach(card => {
      const noteId = card.dataset.noteId;
      const c = noteId === 'new' ? pendingAnchor : state.notes.find(x => x.id === noteId);
      if (!c) return;
      const xy = noteXY(resolveNotePct(c)); card.style.left = xy.x + 'px'; card.style.top = xy.y + 'px';
    });
  }
  // 開卡：existing note（有 id）→ 顯示 prompt + 編輯/刪除 + AI 方案卡；newAnchor → 空白輸入。
  function openNoteCard(arg) {
    const isNew = !(arg && arg.id);
    const noteId = isNew ? 'new' : arg.id;
    const existingCard = noteLayer.querySelector(`.pc-note-card[data-note-id="${noteId}"]`);
    if (existingCard) { setFocusNote(noteId); return; }
    closeAllNoteCards(); // 單一對話框：開新的前先關掉其他開著的（含未送出的新註記草稿 → 直接丟棄）
    clearHover();
    if (isNew) pendingAnchor = arg;
    const card = drawHtmlEl('div', 'pc-note-card');
    card.dataset.noteId = noteId;
    const xy = noteXY(resolveNotePct(arg)); card.style.left = xy.x + 'px'; card.style.top = xy.y + 'px';
    const head = drawHtmlEl('div', 'pc-note-card-head');
    const tgt = drawHtmlEl('span', 'pc-n-target'); tgt.textContent = (arg.objId != null ? '◆ ' : '▢ ') + (arg.label || '元件');
    const x = drawHtmlEl('button'); x.textContent = '✕'; x.title = '關閉'; x.onclick = () => { closeAllNoteCards(); renderNotes(); };
    head.append(tgt, x); card.appendChild(head);
    const body = drawHtmlEl('div', 'pc-note-card-body'); card.appendChild(body);
    if (!isNew && arg.text) renderCardView(body, arg); else renderCardInput(body, arg, '');
    noteLayer.appendChild(card);
    setFocusNote(noteId);
    const ta = card.querySelector('textarea'); if (ta) ta.focus();
    bindNoteOutsideClose(); // 開卡即掛「點外面」監聽，關卡（closeAllNoteCards）時自動解除
  }
  // ── 點卡外關閉（三態）：view 卡 → 直接關＋清高亮；input popover 空白 → 直接關（不留空紀錄）；
  //   input popover 有字 → 視同按「存紀錄」自動存檔後再關（存檔已含 renderNotes/renderRecordPanel，
  //   內容必進紀錄面板）。她的原話：「如果有打字的話，應該要自動儲存下來」。
  //   用 pointerdown + capture（與右鍵選單 onDocPointer 同套路），下一輪 tick 才掛上，
  //   避免開卡當下那個 pointer 事件立刻把自己關掉。不呼叫 preventDefault/stopPropagation，
  //   讓同一次點擊原有行為（選新元素、開始畫圖、開另一則 note）照常往下走，不被吞掉。
  function onNoteOutsidePointer(e) {
    const card = noteLayer.querySelector('.pc-note-card');
    if (!card) { unbindNoteOutsideClose(); return; }
    if (card.contains(e.target)) return; // 點在卡片本身 → 交回卡內各自 handler，不處理
    if (e.target.closest && e.target.closest('.pc-agent-ui')) return; // AI 訊息紀錄的介面不算點外面
    if (e.target.closest && e.target.closest('.pc-att-lightbox')) return; // 縮圖大圖浮層（掛在 body）不算點外面，不然看圖會把卡存掉關掉
    if (activeNoteEditor) {
      const { ta, c, isEdit, tray } = activeNoteEditor;
      if (tray && tray.isUploading()) return; // 附件還在上傳：卡留著，關掉會把它丟掉（比照「存紀錄」鈕上傳中不能存）
      const text = ta.value.trim();
      const failed = tray ? tray.failedCount() : 0; // 拆卡前先數（拆卡會收掉附件列）
      const saved = text ? saveNote(ta.value, isEdit ? null : pendingAnchor, c.id || null, tray ? tray.attachments() : undefined) : null; // 有內容 → 自動存檔（已傳好的附件一起存）
      // 空白 → 不存（不留空紀錄）；不論是否存檔，點外面一律直接關閉（不像 Cancel 鈕會重開 view 卡）。
      closeAllNoteCards();
      // 有附件沒傳上去 → 比照「存紀錄」鈕，重開 VIEW 卡說一聲「n 個附件沒存到」（留言本身照存）。
      if (saved && failed) { openNoteCard(saved); showNoteCardNotice(saved.id, `${failed} 個附件沒存到`); }
      return;
    }
    closeAllNoteCards();
  }
  function bindNoteOutsideClose() {
    document.removeEventListener('pointerdown', onNoteOutsidePointer, true);
    setTimeout(() => document.addEventListener('pointerdown', onNoteOutsidePointer, true), 0);
  }
  function unbindNoteOutsideClose() {
    document.removeEventListener('pointerdown', onNoteOutsidePointer, true);
  }
  // 已存狀態：prompt 泡泡 + 編輯/刪除 + （若有對應 AI 方案卡）內嵌方案卡 + 放大閱讀。
  function renderCardView(body, c) {
    body.innerHTML = '';
    const pr = drawHtmlEl('div', 'pc-note-prompt-text');
    const lb = drawHtmlEl('div', 'pc-note-prompt-lbl'); lb.textContent = '我的 prompt';
    pr.appendChild(lb); pr.appendChild(document.createTextNode(c.text)); body.appendChild(pr);
    if (c.attachments && c.attachments.length) pr.appendChild(attachmentViewEl(c.attachments)); // 附件在泡泡內、虛線下方
    const row = drawHtmlEl('div', 'pc-note-row');
    const edit = drawHtmlEl('button', 'ghost'); edit.textContent = '編輯'; edit.onclick = () => renderCardInput(body, c, c.text);
    const del = drawHtmlEl('button', 'danger'); del.textContent = '刪除'; del.onclick = () => deleteNote(c.id);
    row.append(edit, del); body.appendChild(row);
    const rep = state.replies.find(r => r.commentId === c.id);
    if (rep) {
      const slot = drawHtmlEl('div', 'pc-note-reply-slot'); slot.appendChild(replyCardInline(rep));
      const exp = drawHtmlEl('button', 'pc-note-expand'); exp.textContent = '⤢ 放大閱讀';
      exp.onclick = () => openNotePanel(c, rep); slot.appendChild(exp);
      body.appendChild(slot);
    }
  }
  function renderCardInput(body, c, initial) {
    body.innerHTML = '';
    const ta = document.createElement('textarea');
    ta.value = initial; ta.placeholder = '對這個元件說…（Enter 存紀錄 · Shift+Enter 換行 · ⌘Enter 送 AI）';
    const row = drawHtmlEl('div', 'pc-note-row');
    const send = drawHtmlEl('button'); send.textContent = c.id ? '更新' : '存紀錄'; // 存進標注紀錄佇列（非直接送 AI）
    const cancel = drawHtmlEl('button', 'ghost'); cancel.textContent = '取消';
    const isEdit = !!c.id;
    // 附件列：只有 consumer 傳了 uploadAttachment 才建（編輯既有註記時，已存的附件回到可拿掉／補上的狀態）。
    const tray = uploadAttachment ? createAttachmentTray({ upload: uploadAttachment, initial: c.attachments || [] }) : null;
    // 存 note；alsoSend=true → 存完直接送 AI（隨批送出目前已勾選那批，含這則）。
    const submit = (alsoSend) => {
      if (tray && tray.isUploading()) return; // 上傳中不能存（按鈕也是 disabled），免得附件掉一半
      const saved = saveNote(ta.value, isEdit ? null : pendingAnchor, c.id || null, tray ? tray.attachments() : undefined);
      if (!saved) return;
      const failed = tray ? tray.failedCount() : 0; // 拆卡前先數（拆卡會收掉附件列）
      const currentCard = body.closest('.pc-note-card'); if (currentCard) dropNoteCard(currentCard);
      // 編輯 → 存完重開 VIEW 卡看結果；新增 → 存完關閉（marker 已放好，要看再點）。
      // 有附件沒傳上去 → 也重開 VIEW 卡，在卡上說一聲「n 個附件沒存到」（留言本身照存）。
      if (isEdit || failed) openNoteCard(saved); else closeNoteCard();
      if (failed) showNoteCardNotice(saved.id, `${failed} 個附件沒存到`);
      if (alsoSend) sendFromNoteCard();
    };
    send.onclick = () => submit(false);
    cancel.onclick = () => cancelNoteInput(body, c);
    row.append(cancel, send); body.append(ta, row);
    if (tray) mountAttachTray(body, ta, row, send, tray);
    ta.addEventListener('keydown', ev => {
      if (ev.isComposing || ev.keyCode === 229) return; // 注音/IME 組字中的 Enter（含 Safari/舊 WebKit keyCode 229）→ 放行給輸入法選字，不觸發送出/存檔
      if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); submit(true); }      // ⌘/Ctrl+Enter → 送 AI
      else if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); submit(false); }              // Enter → 存標注紀錄
      else if (ev.key === 'Escape') { ev.preventDefault(); cancelNoteInput(body, c); }
      // Shift+Enter → 換行（不攔截，textarea 預設行為）
    });
    autoGrowTextarea(ta); // 多行輸入自動長高（封頂 max-height，見 styles.js），初始跑一次吃已有內容（編輯既有多行 note）
    ta.addEventListener('input', () => autoGrowTextarea(ta));
    ta.focus();
    activeNoteEditor = { ta, c, isEdit, tray }; // 供 onNoteOutsidePointer 讀取，判斷點外面時是否要自動存檔
  }
  // 取消／Esc：編輯既有 → 回 VIEW 卡；新增 → 關卡。
  function cancelNoteInput(body, c) {
    if (c.id) { const cur = body.closest('.pc-note-card'); if (cur) dropNoteCard(cur); openNoteCard(c); }
    else closeNoteCard();
  }
  // 把附件列掛上卡片：迴紋針＋計數縮小放在卡片標題列右上角（✕ 左邊）、附件與錯誤在輸入框下方；⌘V 貼檔、拖檔進卡片都進附件。
  function mountAttachTray(body, ta, row, send, tray) {
    const head = body.closest('.pc-note-card') && body.closest('.pc-note-card').querySelector('.pc-note-card-head');
    if (head) {
      const old = head.querySelector('.pc-attach-corner'); if (old) old.remove();
      const corner = drawHtmlEl('span', 'pc-attach-corner'); corner.append(tray.countEl, tray.clip);
      head.insertBefore(corner, head.lastElementChild); // lastElementChild＝✕ 關閉鈕
    } else row.prepend(tray.clip, tray.countEl, drawHtmlEl('span', 'spacer'));
    body.insertBefore(tray.listEl, row); body.insertBefore(tray.errEl, row); body.appendChild(tray.input);
    tray.onChange(() => { send.disabled = tray.isUploading(); }); // 上傳中「存紀錄」不能按
    // 只在輸入框有焦點時攔檔案貼上；純文字貼上照舊。畫布的「貼圖成參考圖」本來就在打字時不動作。
    ta.addEventListener('paste', ev => {
      const files = attachFilesFromTransfer(ev.clipboardData);
      if (!files.length) return;
      ev.preventDefault(); tray.addFiles(files);
    });
    const card = body.closest('.pc-note-card');
    if (card) bindCardFileDrop(card, body, tray);
  }
  // 拖檔進卡片：卡框變色＋虛線遮罩，放開才加入。用 on* 屬性（不是 addEventListener）→ 重開編輯時直接覆蓋、不累積；
  // 卡片切回 VIEW 後附件列已不在 body 裡，handler 自己失效（不攔，交回瀏覽器/畫布原本的行為）。
  function bindCardFileDrop(card, body, tray) {
    let depth = 0, veil = null;
    const live = ev => isFileDrag(ev) && body.contains(tray.listEl);
    const clear = () => { depth = 0; card.classList.remove('is-dragover'); if (veil) { veil.remove(); veil = null; } };
    card.ondragenter = ev => {
      if (!live(ev)) return;
      ev.preventDefault(); depth++;
      if (!veil) { veil = attachDropVeilEl(); body.appendChild(veil); card.classList.add('is-dragover'); }
    };
    card.ondragover = ev => { if (live(ev)) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; } };
    card.ondragleave = ev => { if (live(ev) && --depth <= 0) clear(); };
    card.ondrop = ev => {
      if (!live(ev)) return;
      ev.preventDefault(); ev.stopPropagation(); clear();
      tray.addFiles(attachFilesFromTransfer(ev.dataTransfer));
    };
  }
  // 在某則註記的卡上就近顯示一行提示（例：附件沒存到）。
  function showNoteCardNotice(noteId, text) {
    const card = noteLayer.querySelector(`.pc-note-card[data-note-id="${noteId}"]`);
    const body = card && card.querySelector('.pc-note-card-body');
    if (!body) return;
    const row = body.querySelector('.pc-note-row');
    body.insertBefore(attachNoticeEl('', text), row || null);
  }
  // note 編輯器自動長高：height 先 reset 再吃 scrollHeight，CSS max-height 封頂後交回 overflow-y 內部捲動。
  function autoGrowTextarea(ta) {
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;
  }
  // 內嵌 AI 方案卡：重用 replyCardEl，拔掉絕對定位 → 塞進對話卡/面板。
  function replyCardInline(rep) {
    const el = replyCardEl(rep, (r, o) => submitChoice(r, o), () => { }, rechoose);
    el.style.position = 'static'; el.style.transform = 'none'; el.style.maxWidth = '100%';
    el.style.boxShadow = 'none'; el.style.border = '1px solid #e2e8f0';
    return el;
  }
  // 兩段式：放大成置中大面板（複雜圖文好讀）。
  function closeNotePanel() { [...host.querySelectorAll('.pc-note-backdrop, .pc-note-panel')].forEach(n => { n.remove(); }); }
  function openNotePanel(c, rep) {
    closeNotePanel();
    const back = drawHtmlEl('div', 'pc-note-backdrop'); back.onclick = closeNotePanel;
    const panel = drawHtmlEl('div', 'pc-note-panel');
    const head = drawHtmlEl('div', 'pc-note-panel-head');
    const ti = drawHtmlEl('span'); ti.textContent = '💬 ' + (c.label || '元件') + ' · AI 方案';
    const x = drawHtmlEl('button'); x.textContent = '✕'; x.onclick = closeNotePanel;
    head.append(ti, x);
    const pbody = drawHtmlEl('div', 'pc-note-panel-body');
    const pr = drawHtmlEl('div', 'pc-note-prompt-text');
    const lb = drawHtmlEl('div', 'pc-note-prompt-lbl'); lb.textContent = '我的 prompt';
    pr.appendChild(lb); pr.appendChild(document.createTextNode(c.text)); pbody.appendChild(pr);
    if (c.attachments && c.attachments.length) pr.appendChild(attachmentViewEl(c.attachments));
    if (rep) { const slot = drawHtmlEl('div', 'pc-note-reply-slot'); slot.appendChild(replyCardInline(rep)); pbody.appendChild(slot); }
    panel.append(head, pbody); host.append(back, panel);
  }

  // comment 模式：hover 框元件、點選開卡。
  noteLayer.addEventListener('pointermove', onNoteHover);
  noteLayer.addEventListener('pointerleave', clearHover);
  noteLayer.addEventListener('click', (e) => {
    // pin badge 點擊：事件委派掛在穩定容器 noteLayer，以 data-note-id 對應目標 → pin 每次 render 重建也吃得到點擊
    //（真人 mousedown/mouseup 若跨到 pin 重建邊界，click 落在共同祖先 noteLayer，而非已被抽換的 button）。
    const markEl = e.target.closest && e.target.closest('.pc-note-mark');
    if (markEl) {
      e.stopPropagation();
      const note = state.notes.find(nt => String(nt.id) === markEl.dataset.noteId);
      if (note) openNoteCard(note);
      return;
    }
    // 「點在卡片內」判斷改用 composedPath()（dispatch 當下就鎖定的冒泡路徑），不用 e.target.closest()：
    // 編輯鈕的 onclick（renderCardInput）第一行 body.innerHTML='' 會在同一次 click 派送過程中，把
    // 編輯鈕自己（與所在的 .pc-note-row）從 DOM 摘掉 → closest() 是 live parentNode 走法，走到一半
    // 撞到 parentNode=null 就斷了、找不到 .pc-note-card，這道 guard 就失效，事件會落到下面「點畫布
    // 空白建新卡」邏輯，把剛開的編輯卡整個關掉、換成一張空白幽靈 note。composedPath() 走的是事件
    // 一開始就算好的固定路徑，不受卡內子節點事後被摘掉影響。
    if (e.composedPath().some(n => n.classList && n.classList.contains('pc-note-card'))) return; // 點在卡片內 → 各自 handler 處理
    if (state.mode !== 'note') return;
    const tg = pickTarget(e.clientX, e.clientY);
    if (!tg) return;
    // 點到「已有註記的目標」（同 sel / 同自繪 objId）→ 開該註記聚焦編輯，不再誤建新。
    //（note mark 外框 pointer-events:none，點擊會穿到底層元件；沒有這個 guard 就會在既有註記上重複建新。）
    const existing = state.notes.find(nt => (tg.sel && nt.sel === tg.sel) || (tg.objId != null && nt.objId === tg.objId));
    if (existing) { openNoteCard(existing); return; }
    const rel = relWithin(tg);
    openNoteCard({ sel: tg.sel, objId: tg.objId, relX: rel.relX, relY: rel.relY, x: tg.pt.x, y: tg.pt.y, label: tg.label });
  });
  const actions = { setMode, setTool, setBrush, setColor, setStrokeWidth, setFontSize, setHeads, act, eyedropper: openEyedropper, closeContext: closeContextMenu, send: () => sendToAgent(), openRecord: () => { state.recordOpen = true; agentLog.showPane('mine'); renderRecordPanel(); }, collapse: () => collapseToolbar(), toggleNote: () => toggleNote(), toggleMove: () => toggleMove() };
  const toolbar = buildToolbar(state, actions, opts);
  document.body.appendChild(toolbar);
  // 收合 FAB：off（放行）模式時工具列收起、改顯右下小圓鈕；點它展開工具列並進繪圖模式。
  const fab = drawHtmlEl('button', 'pc-draw-fab');
  fab.title = '開始標注';
  fab.setAttribute('aria-label', '開始標注');
  fab.innerHTML = icon('pencil');
  fab.onclick = () => expandToolbar();
  document.body.appendChild(fab);
  const contextMenu = buildContextMenu(actions);
  document.body.appendChild(contextMenu);

  // 選取集合小工具
  const isSelected = id => state.selectedIds.includes(id);
  // 已送出且未再改 → 從畫布隱藏（仍保留在標注紀錄）。讓畫面只剩「還沒送的」標注。
  const isSent = o => o && o.id != null && state.sentSigs[o.id] === annotationSig(o);
  const selectOnly = id => { state.selectedIds = id ? [id] : []; };
  const toggleSelect = id => {
    state.selectedIds = isSelected(id) ? state.selectedIds.filter(x => x !== id) : [...state.selectedIds, id];
  };
  const selectedObjects = () => state.selectedIds.map(id => findById(state.objects, id)).filter(Boolean);

  // ── P6 側邊標注紀錄面板（右緣 tab + 抽屜）─────────────────────────────────────────
  const recordTab = buildRecordTab(() => { state.recordOpen = !state.recordOpen; renderRecordPanel(); });
  const recordDrawer = buildRecordDrawer(() => { state.recordOpen = false; renderRecordPanel(); });
  // 篩選列插在標題列與清單之間（只改看得到哪幾列，送出範圍仍由每列勾選框決定）。
  const recordFilters = buildRecordFilters((v) => { state.recordFilter = v; _recRowSig = null; renderRecordPanel(); });
  recordDrawer.insertBefore(recordFilters, recordDrawer.querySelector('.pc-draw-rec-list'));
  const drawerSendBtn = recordDrawer.querySelector('.pc-draw-rec-send-btn');
  if (drawerSendBtn) drawerSendBtn.onclick = () => handleDrawerSend();
  // 標注紀錄「送出時納入哪些」勾選集合：unchecked 內的不送（預設全送）。
  // outbox：送出對象＝勾選且「尚未送過（或送後又改過）」；已送未改的不再重複送。
  // 眼睛鈕隱藏（o.hidden）者也排除——截圖不畫它（isCaptureExcluded 的 invariant：截圖＝送出內容），
  //   若仍送出，AI 會收到一筆畫面上看不見的標注。非破壞性：勾選框不動，取消隱藏就自動回到送出集合。
  const checkedObjects = () => state.objects.filter(o => !state.sendUnchecked[o.id] && !isSent(o) && !o.hidden);
  const checkedDecisions = () => state.decisions.filter(d => !state.sendUnchecked[d.id] && state.sentSigs[d.id] !== decisionSig(d));
  const onToggleSendChecked = (id, checked) => {
    // 有 groupId → 整組一起勾/取消；否則只動自己（decision 無 groupId 也走單一）。
    const o = state.objects.find(x => x.id === id);
    const ids = (o && o.groupId) ? state.objects.filter(x => x.groupId === o.groupId).map(x => x.id) : [id];
    ids.forEach(i => { if (checked) delete state.sendUnchecked[i]; else state.sendUnchecked[i] = true; });
    render(); // 立即從畫布隱藏/顯示 + 連帶 renderRecordPanel 更新列與截圖預覽
  };
  const removeDecision = (id) => { state.decisions = state.decisions.filter(d => d.id !== id); delete state.sendUnchecked[id]; delete state.sentSigs[id]; renderRecordPanel(); };
  const removeNote = (id) => deleteNote(id); // deleteNote 已含 renderRecordPanel（畫布+紀錄面板都同步）
  // ── 送出「收納」：已送出的標注標記 hidden → 從畫布消失、仍留標注紀錄（可還原）。
  //   經 syncSaveObj（drawStore PUT）＋ persistLocalSave 落盤 → 重整/重訂閱後畫布維持隱藏。
  function archiveObjects(objs) {
    let changed = false;
    objs.forEach(o => { if (o && !o.hidden) { o.hidden = true; o.archivedAt = Date.now(); syncSaveObj(o); changed = true; } });
    if (changed) persistLocalSave();
  }
  // 標注紀錄眼睛鈕（單筆）：切換「這一筆畫在不畫在畫布上」。保留 sentSigs（已送徽章不變，
  //   且 checkedObjects 的 !isSent 去重讓已送未改者不會被重複送）。同經 PUT 通道落盤 → 重整保持。
  //   吃標注（state.objects）與註記（state.notes）兩種——兩者都在畫布上看得見。
  function toggleRowHidden(id) {
    const o = findById(state.objects, id);
    if (o) {
      if (o.hidden) { delete o.hidden; delete o.archivedAt; } else { o.hidden = true; o.archivedAt = Date.now(); }
      syncSaveObj(o); persistLocalSave(); render();
      return;
    }
    const n = state.notes.find(x => x.id === id);
    if (!n) return;
    if (n.hidden) delete n.hidden; else n.hidden = true;
    if (drawStore) { try { drawStore.save(noteToDoc(n)); } catch (_) { } }
    persistLocalSave(); render();
  }
  // 全選框的作用範圍＝「可送出的待送列」（renderRecordPanel 每次重算後寫回）。
  // 隱藏的列不是可送出的 → 全選/取消全選都不碰它，取消隱藏後它保持使用者原本的勾選意思。
  let sendableRowIds = [];
  const drawerAllBox = recordDrawer.querySelector('.pc-draw-rec-all');
  if (drawerAllBox) drawerAllBox.onchange = () => {
    const on = drawerAllBox.checked;
    sendableRowIds.forEach(id => { if (on) delete state.sendUnchecked[id]; else state.sendUnchecked[id] = true; });
    render(); // 用 render（非只 renderRecordPanel）→ 未勾選的 note/物件即時從畫布消失，畫面與截圖一致
  };
  document.body.appendChild(recordDrawer);
  document.body.appendChild(recordTab);
  // AI 訊息紀錄（框號、紀錄分頁、框旁的話、狀態列）。consumer 呼叫 setAgentLog 之前不長任何 DOM。
  const agentLog = createAgentLog({
    host, drawer: recordDrawer, projectId: opts.projectId || 'default', storage: _storage,
    openPanel: (open) => { state.recordOpen = open; renderRecordPanel(); },
    requestRender: () => render(),
  });
  // 給 agentLog 的畫面快照。送出後收起的框標成 ghost：AI 提到它或標成已處理時才顯示。
  function syncAgentLog() {
    if (!agentLog.enabled) return;
    const rect = coordRect();
    const boxes = state.objects
      .filter(o => onCurrentScreen(o) && !state.sendUnchecked[o.id] && (!o.hidden || isSent({ ...o, hidden: undefined })))
      .map(o => ({ obj: o, ghost: !!o.hidden, rect: toPxBox(geomBBox(viewObject(o), resolveO), rect) }));
    agentLog.sync({
      objects: state.objects, noteIds: state.notes.map(n => n.id), boxes,
      pending: checkedObjects().length + checkedDecisions().length + uncheckedUnsentNotes().length + uncheckedUnsentMoves().length,
    });
  }

  // ── 回饋匣（opt-in opts.feedbackBox / api.setFeedbackBox）：右下常駐「📮 送出回饋（N）」單鍵 ──
  //   N＝未送出的標註 + 已選未送出的決策 + 未送出的註記。按一下＝一次打包送出：
  //   決策寫 choice doc（與 hub 既有 pc-draw.json `tool:'choice'` 資料流一致）；標註/註記標記已送出
  //   （其向量早在畫/存的當下就經 drawStore 落盤）。取代「決策按🚀、標註另外送」兩套。
  let feedbackBox = null;
  function ensureFeedbackBox() {
    if (feedbackBox) return feedbackBox;
    feedbackBox = drawHtmlEl('button', 'pc-draw-feedback-box');
    feedbackBox.type = 'button';
    feedbackBox.onclick = () => handleFeedbackSend();
    document.body.appendChild(feedbackBox);
    renderFeedbackBox();
    return feedbackBox;
  }
  function removeFeedbackBox() { if (feedbackBox) { feedbackBox.remove(); feedbackBox = null; } }
  // 註記的送出集合：勾選 + 未送（或送後又改） + 未被眼睛鈕隱藏（同 checkedObjects，截圖＝送出內容）。
  const uncheckedUnsentNotes = () => state.notes.filter(n => !state.sendUnchecked[n.id] && state.sentSigs[n.id] !== noteSig(n) && !n.hidden);
  const uncheckedUnsentMoves = () => state.moves.filter(m => !state.sendUnchecked[m.id] && state.sentSigs[m.id] !== moveSig(m));
  function feedbackCount() { return checkedObjects().length + checkedDecisions().length + uncheckedUnsentNotes().length + uncheckedUnsentMoves().length; }
  function renderFeedbackBox() {
    if (!feedbackBox || feedbackBox.dataset.inflight) return; // 送出中/回執顯示中 → 不覆寫
    const n = feedbackCount();
    feedbackBox.textContent = `📮 送出回饋（${n}）`;
    feedbackBox.disabled = n === 0;
    feedbackBox.classList.toggle('is-empty', n === 0);
  }
  // 決策 → choice doc（沿用 decide.js 既有格式；stable id 讓重送覆蓋而非累積）。
  function decisionToChoiceDoc(d) {
    return {
      id: 'decision-' + d.id, tool: 'choice',
      anchor: d.anchor || 'feedback-box',
      page: (typeof document !== 'undefined' && document.title) || '',
      text: d.text || ('決定：' + (d.optionLabel || d.optionId || d.id)),
    };
  }
  async function handleFeedbackSend() {
    if (!feedbackBox || feedbackBox.dataset.inflight) return;
    const objs = checkedObjects(), decs = checkedDecisions(), notes = uncheckedUnsentNotes(), moves = uncheckedUnsentMoves();
    const n = objs.length + decs.length + notes.length + moves.length;
    if (!n) return; // 全沒東西 → 不送
    feedbackBox.dataset.inflight = '1';
    feedbackBox.disabled = true;
    feedbackBox.textContent = '送出中…';
    // 決策寫 choice doc（drawStore 落盤 → agent 讀得到）。任一失敗 → 保留佇列、提示可重送。
    let ok = true;
    if (drawStore) {
      for (const d of decs) {
        try { await Promise.resolve(drawStore.save(decisionToChoiceDoc(d))); } catch (_) { ok = false; }
      }
    }
    if (!ok) {
      feedbackBox.textContent = '⚠️ 送出失敗，再點一次';
      feedbackBox.classList.remove('is-empty');
      feedbackBox.disabled = false;
      delete feedbackBox.dataset.inflight;
      return;
    }
    // 標註/註記早已由 drawStore 自動落盤（畫/存的當下）→ 這裡標記已送出：離開未送清單、從畫布隱藏。
    markSent({ objs, decs, notes, moves });
    state.sentConfirmN = n;
    persistSentState(); // 修 bug：持久化「已送」→ 重整/重訂閱後不再把已送標註當未送畫回
    render(); // 隱藏已送標註（inflight 仍在 → renderFeedbackBox 不覆寫下方回執）
    const parts = [];
    if (decs.length) parts.push('決策 ' + decs.length);
    if (objs.length + notes.length) parts.push('標註 ' + (objs.length + notes.length));
    if (moves.length) parts.push('位移 ' + moves.length);
    feedbackBox.textContent = `✅ 已送出 ${n} 筆` + (parts.length ? `（${parts.join(' · ')}）` : '');
    feedbackBox.classList.remove('is-empty');
    feedbackBox.classList.add('is-sent');
    feedbackBox.disabled = true;
    setTimeout(() => { // 2.6s 後回到常駐計數態（同一批改動後可再送）
      if (!feedbackBox) return;
      delete feedbackBox.dataset.inflight;
      feedbackBox.classList.remove('is-sent');
      renderFeedbackBox();
    }, 2600);
  }
  if (opts.feedbackBox) ensureFeedbackBox();

  // 依目前 objects/selectedIds 重畫面板（render() 每次變動都會喚起 → 即時更新）。
  let _recRowSig = null; // 上次實際建出的列集合簽章 → 無變化不重建列 DOM
  function renderRecordPanel() {
    recordTab.classList.toggle('show', !state.recordOpen && !agentLog.enabled);
    recordDrawer.classList.toggle('open', state.recordOpen);
    toolbar.classList.toggle('pc-draw-beside-record', state.recordOpen); // 工具列讓出抽屜的位置（見 styles.js）
    // 佇列＝畫的標注 + 在方案卡上做的「決定」，兩者都可勾選/送出/標已送。
    // 決策 A：清單也依當前 screen 過濾（與畫布一致）；決策卡為全域 AI 產物，不分頁。
    const annRows = annotationRows(state.objects.filter(onCurrentScreen), state.sentSigs);
    const decRows = state.decisions.map(d => ({
      id: d.id, tool: 'text', icon: 'text', text: '✅ ' + d.text, selector: null, color: DRAW_UI_COLORS.sent,
      sent: state.sentSigs[d.id] === decisionSig(d), isDecision: true,
    }));
    const noteRows = state.notes.filter(onCurrentScreen).map((n) => ({
      id: n.id, tool: 'comment', icon: 'comment',
      text: '【註記】' + (n.label ? n.label + ' → ' : '') + n.text,
      selector: n.range ? rangeLabel(n.range) : (n.sel || null), // 範圍註記顯示 path:12–18；否則沿用元件 selector
      color: DRAW_UI_COLORS.selection,
      sent: state.sentSigs[n.id] === noteSig(n), isNote: true,
      archived: !!n.hidden, // 眼睛鈕關掉 → 畫布不畫（仍留清單）
    }));
    const moveRows = state.moves.filter(onCurrentScreen).map((m) => ({
      id: m.id, tool: 'comment', icon: 'move',
      text: '【移動】' + (m.label || '元件') + ' → ' + moveDeltaLabel(m.dx, m.dy),
      selector: m.sel || null, color: DRAW_UI_COLORS.selection,
      sent: state.sentSigs[m.id] === moveSig(m), isMove: true,
    }));
    // 對話串：四種紀錄都留在清單上（已送的不再消失），由篩選列決定看得到哪幾列。
    // 「已送」的仍不會被重複送——送出範圍由 checkedObjects/checkedDecisions… 的 !isSent 把關，與這裡無關。
    const rows = annRows.concat(decRows).concat(noteRows).concat(moveRows);
    // 群組視覺提示：標記屬於 ≥2 成員群組的列（勾選會整組連動，讓使用者預期得到）。
    const groupCount = {};
    rows.forEach(r => { if (r.groupId) groupCount[r.groupId] = (groupCount[r.groupId] || 0) + 1; });
    rows.forEach(r => { r.grouped = !!(r.groupId && groupCount[r.groupId] > 1); });
    // AI 回覆配對：只認回覆自己聲明的 objId。沒聲明對象的不猜（時間相近≠同一則），
    // 改列在清單末尾的「未指定標注」區——寧可看得到但沒歸位，也不要安靜地掛錯人。
    const replyMap = new Map();
    const orphanReplies = [];
    const rowIds = new Set(rows.map(r => r.id));
    state.agentReplies.forEach(r => {
      if (r.objId == null || !rowIds.has(r.objId)) { orphanReplies.push(r); return; }
      if (!replyMap.has(r.objId)) replyMap.set(r.objId, []);
      replyMap.get(r.objId).push(r);
    });
    rows.forEach(r => { r.replies = replyMap.get(r.id) || []; });
    // 「待送」＝尚未送出的列（已送/收納者不納入送出計數與全選）。
    const pendingRows = rows.filter(r => !r.sent);
    // 可送出的待送列＝未送 且 未被眼睛鈕隱藏（隱藏者不進 payload → 也不該進計數與全選）。
    // 分子與分母必須是同一組：只排除分子會讓全選框永遠回不到 checked，整顆鈕對使用者失效。
    const sendableRows = pendingRows.filter(r => !r.archived);
    sendableRowIds = sendableRows.map(r => r.id); // 交給全選框的 onchange 用
    const checkedRows = sendableRows.filter(r => !state.sendUnchecked[r.id]); // 納入送出的列
    const checkedCount = checkedRows.length;
    const count = recordDrawer.querySelector('.pc-draw-rec-count');
    if (count) count.textContent = String(rows.length); // 標題計數＝紀錄總筆數（語意維持現狀）
    // 篩選列：四個分類各自的筆數 + 標出目前選中的。純檢視，不動送出範圍。
    const filterCounts = {
      all: rows.length,
      pending: pendingRows.length,
      sent: rows.length - pendingRows.length,
      replied: rows.filter(r => r.replies.length).length,
    };
    syncRecordFilters(recordFilters, state.recordFilter, filterCounts);
    const visibleRows = rows.filter(r => matchesRecordFilter(r, state.recordFilter));
    // 全選框：反映「可送出的待送列」（全勾→checked、部分→indeterminate、無可送→disabled）。
    const allBox = recordDrawer.querySelector('.pc-draw-rec-all');
    if (allBox) {
      allBox.checked = sendableRows.length > 0 && checkedCount === sendableRows.length;
      allBox.indeterminate = checkedCount > 0 && checkedCount < sendableRows.length;
      allBox.disabled = sendableRows.length === 0;
    }
    // footer 送出鈕狀態機（outbox：已送項已離開清單，故 checkedCount>0 必為未送 → 可直接送）：
    //   有可送項 → 「送給 AI（N）」可送；剛送完、沒有新可送項 → 持久「✅ 已送出（N 筆）」確認
    //   （不退回「送給 AI（0）」假失敗態）；從沒送過也沒東西 → 「送給 AI（0）」。
    const sendBtn = recordDrawer.querySelector('.pc-draw-rec-send-btn');
    if (sendBtn) {
      // 只有「真正清空」（無待送列且沒有待確認的已送批次）才強制重設 in-flight；
      // 送出後保留 in-flight → 「✅ 已送達／📥 已排佇列」即時回饋不被蓋掉。
      if (!pendingRows.length && !state.sentConfirmN) delete sendBtn.dataset.inflight;
      if (!sendBtn.dataset.inflight) {
        sendBtn.classList.remove('pc-draw-rec-queued');
        if (checkedCount > 0) {
          sendBtn.textContent = `送給 AI（${checkedCount}）`; sendBtn.disabled = false;
        } else if (state.sentConfirmN > 0) {
          sendBtn.textContent = `✅ 已送出（${state.sentConfirmN} 筆）`; sendBtn.disabled = true;
        } else {
          sendBtn.textContent = '送給 AI（0）'; sendBtn.disabled = true;
        }
      }
    }
    const list = recordDrawer.querySelector('.pc-draw-rec-list');
    if (!list) return;
    // 狀態 diff：列內容/選取/勾選/已送/回覆/篩選 皆未變 → 不重建列 DOM（同 pin：避免 refresh 風暴每 tick
    // 整批重繪讓眼睛鈕/勾選框的真人 click 蒸發）。截圖預覽仍在（refreshRecordPreview 就地更新）。
    const rowSig = state.recordFilter + '||' + visibleRows.map(r => [r.id, r.text, r.selector, r.color, r.icon,
      r.grouped ? 1 : 0, r.sent ? 1 : 0, r.archived ? 1 : 0, isSelected(r.id) ? 1 : 0,
      state.sendUnchecked[r.id] ? 0 : 1, r.replies.map(x => x.id).join('+'),
      r.isNote ? 'N' : (r.isDecision ? 'D' : (r.isMove ? 'M' : 'A'))].join(':')).join('|')
      + '||' + orphanReplies.map(x => x.id).join('+')
      + '||' + rows.length; // 空狀態文案吃 totalRows（「這個篩選下沒有標注」vs「尚無標注」）→ 總筆數也要進簽章
    // 預覽框只在 renderRecordList 真的 append 了它時才需要填內容——條件與那邊的早退一致
    // （只有孤兒回覆、沒有可見列時，預覽框也會被 append）。
    const hasPreview = visibleRows.length > 0 || orphanReplies.length > 0;
    if (rowSig === _recRowSig) { if (hasPreview) refreshRecordPreview(); return; }
    _recRowSig = rowSig;
    renderRecordList(list, visibleRows, orphanReplies, rows.length);
    if (hasPreview) refreshRecordPreview();
  }
  // 這一列在目前篩選下看不看得到。純判斷，抽出來讓 renderRecordPanel 維持可讀長度。
  function matchesRecordFilter(row, filter) {
    if (filter === 'pending') return !row.sent;
    if (filter === 'sent') return !!row.sent;
    if (filter === 'replied') return row.replies.length > 0;
    return true;
  }
  // 清單本體：置頂截圖預覽 → 一條時間軸（每列標注後面接它的 AI 回覆氣泡）→ 未指定對象的回覆。
  function renderRecordList(list, visibleRows, orphanReplies, totalRows) {
    list.innerHTML = '';
    if (!visibleRows.length && !orphanReplies.length) {
      const empty = drawHtmlEl('div', 'pc-draw-rec-empty');
      empty.textContent = totalRows ? '這個篩選下沒有標注' : '尚無標注';
      list.appendChild(empty);
      return;
    }
    list.appendChild(recordPreviewEl()); // 置頂：送給 AI 的畫面截圖預覽
    visibleRows.forEach(row => {
      list.appendChild(recordRowEl(row, {
        selected: isSelected(row.id),
        checked: !state.sendUnchecked[row.id],
        onClick: onRecordRowClick,
        onToggle: onToggleSendChecked,
        onRemove: row.isNote ? removeNote : (row.isDecision ? removeDecision : (row.isMove ? removeMove : null)),
        // 眼睛鈕：只給畫布上真的畫得出東西的列（標注與註記）；決策/位移沒有可隱藏的畫布物件。
        onToggleHidden: (row.isDecision || row.isMove) ? null : toggleRowHidden,
      }));
      row.replies.forEach(rep => { list.appendChild(replyBubbleEl(rep)); });
    });
    if (!orphanReplies.length) return;
    // 沒聲明 objId 的回覆：不猜對象，集中列在最後（看得到但明說沒歸位）。
    const hd = drawHtmlEl('div', 'pc-draw-rec-orphan-hd');
    hd.textContent = '未指定標注的回覆';
    list.appendChild(hd);
    orphanReplies.forEach(rep => { list.appendChild(replyBubbleEl(rep)); });
  }
  // 標注紀錄頂部「送出畫面」縮圖：顯示 capturePng() 的結果（=送給 AI 的 PNG）。
  let _previewSig = null, _previewUrl = null, _previewTimer = null;
  function recordPreviewEl() {
    if (_previewUrl) {
      const img = drawHtmlEl('img', 'pc-draw-rec-preview');
      img.alt = '送給 AI 的畫面預覽';
      // 整頁截圖可能高上萬 px：限高只露頁首，否則縮圖會把下面的標注列全擠出清單。
      img.style.cssText = 'display:block;width:100%;box-sizing:border-box;min-height:48px;max-height:160px;object-fit:cover;object-position:top;border:1px solid #e1e4e8;border-radius:8px;margin:0 0 10px;background:#fafbfc;';
      img.src = _previewUrl;
      return img;
    }
    // 截圖尚未備好 → 顯示 placeholder（避免空 src <img> 被瀏覽器畫成破圖）
    const ph = drawHtmlEl('div', 'pc-draw-rec-preview');
    ph.textContent = '產生預覽中…';
    ph.style.cssText = 'display:flex;align-items:center;justify-content:center;width:100%;box-sizing:border-box;min-height:48px;border:1px solid #e1e4e8;border-radius:8px;margin:0 0 10px;background:#fafbfc;color:#8a9099;font-size:12px;';
    return ph;
  }
  function refreshRecordPreview() {
    if (!state.recordOpen) return;
    const sig = state.objects.length + '|' + history.length + '|' + Object.keys(state.sendUnchecked).sort().join(','); // 內容/勾選變更即重拍（取消勾選也要重拍截圖）
    if (sig === _previewSig) return;
    _previewSig = sig;
    if (_previewTimer) clearTimeout(_previewTimer);
    _previewTimer = setTimeout(() => {
      capturePng().then(url => {
        if (!url) return;
        _previewUrl = url;
        const el = recordDrawer.querySelector('.pc-draw-rec-preview');
        if (!el) return;
        if (el.tagName === 'IMG') { el.src = url; return; }
        el.replaceWith(recordPreviewEl()); // placeholder → 真正的 <img>（_previewUrl 已設）
      });
    }, 180); // debounce：連續操作只在停手後拍一次
  }
  // 點一筆 row → 選取該物件、若在畫面外則捲入視野（沿用 spec-overlay 的 scrollIntoView）。
  function onRecordRowClick(id) {
    const note = state.notes.find(n => n.id === id);
    if (note) { setFocusNote(id); openNoteCard(note); return; }
    const mv = state.moves.find(m => m.id === id);
    if (mv) { const el = querySelectorSafe(mv.sel); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    selectOnly(id);
    render();
    scrollObjectIntoView(id);
  }
  function scrollObjectIntoView(id) {
    const node = svg.querySelector('[data-id="' + id + '"]');
    if (!node || typeof node.getBoundingClientRect !== 'function') return;
    const r = node.getBoundingClientRect();
    const offscreen = r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth;
    if (offscreen && node.scrollIntoView) node.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  // ── 元件拖曳模式（move）：抓真實 DOM 元件拖到想要位置，位移落成可讀回的紀錄 ──────────
  //   錨定沿用既有「標注跟元素走」機制：cssSelectorFor(el) → sel（querySelector round-trip），
  //   位移以 CSS transform: translate(dx,dy) 套用（不破壞原 layout flow）。紀錄 {id,sel,dx,dy,rect,label}
  //   進既有標注資料流（record panel/送出/本機+團隊持久/墓碑），換頁/重載經 render→renderMoves 重放。
  let moveHoverBox = null;          // move 模式 hover 候選元件的高亮框 DOM
  let draggingMoveSel = null;       // 拖曳中的元件 selector（renderMoves 不覆蓋它的即時 transform）
  const moveOrigTransform = new Map(); // sel → 套位移前的原始 inline transform（還原用；不污染 DOM 屬性）
  function querySelectorSafe(sel) { try { return sel ? document.querySelector(sel) : null; } catch (_) { return null; } }
  // el 的 bounding rect 換算成 overlay 層（inset:0 over host）的 px 座標（left/top 相對 svg 左上）。
  function hostPxRect(el) {
    const er = el.getBoundingClientRect();
    const hr = svg.getBoundingClientRect();
    return { x: er.left - hr.left, y: er.top - hr.top, w: er.width, h: er.height };
  }
  // overlay 自身（各層/工具列/選單/FAB/回饋匣）→ 不可拖，避免拖到自己的 chrome。
  function moveOverlayOwns(el) {
    return svg.contains(el) || toolbar.contains(el) || noteLayer.contains(el) || moveLayer.contains(el)
      || replyLayer.contains(el) || recordDrawer.contains(el) || recordTab.contains(el)
      || (contextMenu && contextMenu.contains(el)) || el.id === 'pc-draw-fab'
      || (feedbackBox && feedbackBox.contains(el)) || !!el.closest?.('.pc-agent-ui');
  }
  function isMovableEl(el) {
    if (!el || el === document.body || el === document.documentElement) return false;
    if (moveOverlayOwns(el)) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 8 && r.height >= 8; // 有意義的區塊層級（濾掉 text-node 級碎片）
  }
  // inline 元素（如 button 內的 span）→ 爬到最近的非 inline 祖先，避免拖到文字碎片而非整個區塊。
  function climbToMovable(el) {
    let cur = el;
    while (cur && cur !== document.body && cur.parentElement) {
      const disp = (typeof getComputedStyle === 'function') ? getComputedStyle(cur).display : 'block';
      if (disp !== 'inline') break;
      cur = cur.parentElement;
    }
    return cur;
  }
  // 暫時關 moveLayer 指標 → 取得底層真實 app 元件，再爬到合理可拖區塊。
  function pickMovableEl(clientX, clientY) {
    const prev = moveLayer.style.pointerEvents; moveLayer.style.pointerEvents = 'none';
    let el = elementUnderPoint(clientX, clientY);
    moveLayer.style.pointerEvents = prev;
    el = climbToMovable(el);
    return isMovableEl(el) ? el : null;
  }
  // 套/清位移 transform：只在值真的變了才寫（避免外部 draw-boot MutationObserver 觀察 style 變動 → refresh → 再寫 的死迴圈）。
  function composeMoveTransform(orig, dx, dy) { return (orig ? orig + ' ' : '') + `translate(${dx}px, ${dy}px)`; }
  function applyMoveTo(el, sel, dx, dy) {
    if (!moveOrigTransform.has(sel)) moveOrigTransform.set(sel, el.style.transform || '');
    const want = composeMoveTransform(moveOrigTransform.get(sel), dx, dy);
    if (el.style.transform !== want) el.style.transform = want;
  }
  function resetMoveOf(sel, el) {
    if (el && moveOrigTransform.has(sel)) { const o = moveOrigTransform.get(sel); if (el.style.transform !== o) el.style.transform = o; }
    else if (el && el.style.transform) el.style.transform = '';
    moveOrigTransform.delete(sel);
  }
  // 重放/收斂位移：把當前頁的位移紀錄套到對應元件，並清掉已移除/不屬本頁者。冪等（值不變不寫）。
  function renderMoves() {
    const want = new Map();
    state.moves.forEach(m => { if (onCurrentScreen(m)) want.set(m.sel, m); });
    [...moveOrigTransform.keys()].forEach(sel => {
      if (!want.has(sel) && sel !== draggingMoveSel) resetMoveOf(sel, querySelectorSafe(sel));
    });
    want.forEach((m, sel) => {
      if (sel === draggingMoveSel) return; // 拖曳中的元件交給拖曳 handler，勿覆蓋即時 transform
      const el = querySelectorSafe(sel);
      if (el) applyMoveTo(el, sel, m.dx, m.dy);
    });
  }
  function clearMoveHover() { if (moveHoverBox) { moveHoverBox.remove(); moveHoverBox = null; } }
  function onMoveHover(e) {
    if (state.mode !== 'move' || draggingMoveSel) { return; }
    const el = pickMovableEl(e.clientX, e.clientY);
    if (!el) { clearMoveHover(); return; }
    if (!moveHoverBox) {
      moveHoverBox = drawHtmlEl('div', 'pc-move-hl');
      moveHoverBox.appendChild(drawHtmlEl('div', 'pc-move-hl-label'));
      moveLayer.appendChild(moveHoverBox);
    }
    const b = hostPxRect(el);
    moveHoverBox.style.left = b.x + 'px'; moveHoverBox.style.top = b.y + 'px';
    moveHoverBox.style.width = b.w + 'px'; moveHoverBox.style.height = b.h + 'px';
    moveHoverBox.firstChild.textContent = '拖曳 ' + domLabel(el);
  }
  function onMoveDown(e) {
    if (state.mode !== 'move') return;
    const el = pickMovableEl(e.clientX, e.clientY);
    if (!el) return;
    const sel = cssSelectorFor(el);
    if (!sel) return;
    e.preventDefault();
    startElementDrag(e, el, sel);
  }
  function startElementDrag(e, el, sel) {
    clearMoveHover();
    const existing = state.moves.find(m => m.sel === sel);
    const baseDx = existing ? existing.dx : 0, baseDy = existing ? existing.dy : 0;
    const startX = e.clientX, startY = e.clientY;
    const rect0 = (existing && existing.rect) ? existing.rect : hostPxRect(el); // 原始（未位移）rect
    draggingMoveSel = sel;
    el.classList.add('pc-move-dragging');
    let moved = false, lastDx = baseDx, lastDy = baseDy;
    const onMv = ev => {
      lastDx = baseDx + (ev.clientX - startX); lastDy = baseDy + (ev.clientY - startY);
      applyMoveTo(el, sel, lastDx, lastDy);
      moved = true;
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMv);
      window.removeEventListener('pointerup', onUp);
      el.classList.remove('pc-move-dragging');
      draggingMoveSel = null;
      if (moved) commitMove(sel, lastDx, lastDy, rect0, domLabel(el), el);
      else render();
    };
    window.addEventListener('pointermove', onMv);
    window.addEventListener('pointerup', onUp);
  }
  // 提交一筆位移（依 sel upsert；拖回原點＝視為還原）。走既有 command 外的獨立紀錄，但共用持久化/送出/墓碑。
  function commitMove(sel, dx, dy, rect, label, el) {
    dx = Math.round(dx); dy = Math.round(dy);
    const existing = state.moves.find(m => m.sel === sel);
    if (dx === 0 && dy === 0) { existing ? removeMove(existing.id) : (resetMoveOf(sel, el), render()); return; }
    if (existing) { existing.dx = dx; existing.dy = dy; delete state.sentSigs[existing.id]; }
    else {
      const m = { id: nextDrawId(), kind: 'move', sel, dx, dy, rect, label };
      if (typeof opts.getScreenId === 'function') m.screenId = currentScreenId();
      state.moves.push(m);
    }
    syncMove(existing || state.moves[state.moves.length - 1]);
    persistLocalSave();
    render();
  }
  // 刪除單筆位移紀錄 → 元件回原位（還原 transform）＋記墓碑（團隊/多分頁不被舊快照復活）。
  function removeMove(id) {
    const m = state.moves.find(x => x.id === id);
    if (!m) return;
    resetMoveOf(m.sel, querySelectorSafe(m.sel));
    state.moves = state.moves.filter(x => x.id !== id);
    state.tombstones[id] = Date.now();
    delete state.sendUnchecked[id]; delete state.sentSigs[id];
    if (drawStore) { try { syncTombstone(id); } catch (_) { } }
    persistLocalSave();
    render();
  }
  // 位移量 → 友善中文標籤（記錄面板列與送出 payload 對照用）。
  function moveDeltaLabel(dx, dy) {
    const parts = [];
    if (dx) parts.push((dx > 0 ? '右 ' : '左 ') + Math.abs(dx));
    if (dy) parts.push((dy > 0 ? '下 ' : '上 ') + Math.abs(dy));
    return (parts.join(' · ') || '無位移') + '（px）';
  }
  // 位移 → drawStore 文件（團隊模式）。純向量欄位，與 noteToDoc/drawingToDoc 同分區資料流。
  function moveToDoc(m) {
    const doc = { id: m.id, kind: 'move', sel: m.sel, dx: m.dx, dy: m.dy };
    if (m.rect != null) doc.rect = m.rect;
    if (m.label != null) doc.label = m.label;
    if (m.screenId != null) doc.screenId = m.screenId;
    return doc;
  }
  function syncMove(m) { if (drawStore && m) { try { Promise.resolve(drawStore.save(moveToDoc(m))).catch(() => { }); } catch (_) { } } }

  moveLayer.addEventListener('pointermove', onMoveHover);
  moveLayer.addEventListener('pointerleave', clearMoveHover);
  moveLayer.addEventListener('pointerdown', onMoveDown);

  function applyMode() {
    const drawing = state.mode === 'draw';
    svg.classList.toggle('pc-draw-active', drawing);
    svg.classList.toggle('pc-draw-select', drawing && state.tool === 'select');
    toolbar.classList.toggle('pc-draw-collapsed', state.collapsed); // 收合 → 隱藏整條工具列
    fab.classList.toggle('show', state.collapsed);                  // 收合 → 顯示右下 FAB
    noteLayer.classList.toggle('pc-note-active', state.mode === 'note'); // note 模式 → 註記層吃指標選元件
    moveLayer.classList.toggle('pc-move-active', state.mode === 'move'); // move 模式 → 拖曳層吃指標抓元件
    if (state.mode !== 'note') { closeAllNoteCards(); clearHover(); closeNotePanel(); } // 離開 note → 收掉卡/框/面板
    if (state.mode !== 'move') clearMoveHover(); // 離開 move → 收掉候選高亮框
    syncToolbar(toolbar, state, history);
  }
  // 收合成 FAB（按 ✕）：同時回 off 放行 app 點擊。展開（點 FAB / 按工具鍵）：回繪圖模式。
  function collapseToolbar() { state.collapsed = true; setMode('off'); }
  function expandToolbar() { state.collapsed = false; setMode('draw'); }
  function setMode(mode) {
    if (!DRAW_MODES.includes(mode)) return;
    state.mode = mode;
    if (mode === 'draw') state.collapsed = false; // 繪圖模式一定展開工具列（收合只在 off）
    applyMode();
  }
  // 留言模式切換：comment ⇌ draw。comment 時 SVG 放行（pointer-events:none），
  // 工具列仍在（state.collapsed 不變），讓底下 pc.js 釘選留言系統接手點擊。
  function toggleNote() { setMode(state.mode === 'note' ? 'draw' : 'note'); }
  // 元件拖曳模式切換：move ⇌ draw。move 時拖曳層吃指標抓取真實 DOM 元件。
  function toggleMove() { setMode(state.mode === 'move' ? 'draw' : 'move'); }
  function setTool(tool) {
    if (!DRAW_TOOLS.includes(tool)) return;
    state.tool = tool;
    state.collapsed = false; // 選工具（含快捷鍵）→ 確保工具列展開
    if (tool !== 'select') state.selectedIds = []; // 切到繪圖工具 → 取消選取（避免新物件被回頭改色）
    if (tool !== 'comment') snapHighlight = null;   // 離開指元件 → 清掉殘留的 hover 外框
    setMode('draw'); // 任何工具（含 select）都進 draw → SVG 吃事件
    render();
  }
  function setBrush(type) {
    if (!DRAW_BRUSHES.includes(type)) return;
    state.brushType = type;
    setTool('pencil'); // 選筆刷即切到自由筆
  }

  function stampZ() { state.objects.forEach((o, i) => { o.z = i; }); }

  // ── Batch 4：端點 anchor 解析（element/object 硬鎖）+ 吸附 + live reposition ──────
  // selector → 元件 rect 換算成 host(svg) % 空間（與 geom 同基準）。找不到 → null（fallback geom）。
  function getRectPct(selector) {
    if (!selector) return null;
    let el = null;
    try { el = document.querySelector(selector); } catch (_) { return null; }
    if (!el || typeof el.getBoundingClientRect !== 'function') return null;
    const er = el.getBoundingClientRect();
    const hr = coordRect();
    return {
      x: pxToPct(er.left - hr.left, hr.width), y: pxToPct(er.top - hr.top, hr.width),
      w: pxToPct(er.width, hr.width), h: pxToPct(er.height, hr.width),
    };
  }
  // 綁定 resolver：供 render/geomBBox/labelAnchor 取得 arrow/line 解析後端點。
  const resolveO = o => resolveEndpoints(o, getRectPct, state.objects);
  // arrow/line 有 anchor 時 → 回傳「端點已解析」的渲染視圖物件；其餘原樣。
  function viewObject(o) {
    if ((o.tool === 'arrow' || o.tool === 'line') && o.endAnchors) {
      const e = resolveO(o);
      return { ...o, geom: { ...o.geom, from: e.from, to: e.to } };
    }
    if (o.tool === 'comment') return { ...o, geom: commentViewGeom(o, getRectPct) }; // 每幀重解析元件外框
    return o;
  }

  // 拖端點吸附中的高亮目標（render 時畫 dashed teal rect）。{selector} 或 {objId}；放開/離開 → null。
  let snapHighlight = null;
  function renderSnapHighlight() {
    if (!snapHighlight) return;
    let r = null;
    if (snapHighlight.selector) r = getRectPct(snapHighlight.selector);            // DOM 元件
    else if (snapHighlight.objId != null) {                                        // 自繪形狀
      const t = findById(state.objects, snapHighlight.objId);
      if (t) r = geomBBox(t, resolveO);
    }
    if (!r) return;
    const rect = coordRect();
    const b = toPxBox(r, rect);
    svg.appendChild(drawSvgEl('rect', {
      class: 'pc-draw-snap-hl', x: b.x, y: b.y, width: b.w, height: b.h, fill: 'none',
      stroke: DRAW_UI_COLORS.selection, 'stroke-width': 2, 'stroke-dasharray': '5 4', 'pointer-events': 'none',
    }));
  }

  // ── live reposition：有 el anchor 時監聽 scroll/resize/ResizeObserver + rAF 比對 rect ──
  let liveOn = false, liveRaf = null, liveRO = null;
  const liveRects = new Map();
  function anchoredSelectors() {
    const sels = new Set();
    state.objects.forEach(o => {
      if (o.tool === 'comment' && o.anchor) sels.add(o.anchor); // 指元件也綁元件 → 捲動/resize 要重解析
      const ea = o.endAnchors; if (!ea) return;
      ['from', 'to'].forEach(w => { if (ea[w] && ea[w].kind === 'el') sels.add(ea[w].selector); });
    });
    noteSelectors().forEach(s => { sels.add(s); }); // 註記錨定的 DOM 元件也要監聽 scroll/resize
    return sels;
  }
  function liveTick() {
    if (!liveOn) return;
    let changed = false;
    anchoredSelectors().forEach(sel => {
      const r = getRectPct(sel);
      const sig = r ? `${r.x},${r.y},${r.w},${r.h}` : 'null';
      if (liveRects.get(sel) !== sig) { liveRects.set(sel, sig); changed = true; }
    });
    if (changed) render();
    liveRaf = (liveOn && typeof requestAnimationFrame === 'function') ? requestAnimationFrame(liveTick) : null; // render→syncLiveLoop 可能已 stopLive，勿排程鬼魂 rAF
  }
  function hasElAnchor(o) {
    if (o.tool === 'comment' && o.anchor) return true; // [fix0b] 指元件：anchor selector → live loop 追蹤
    const ea = o.endAnchors; if (!ea) return false;
    return (ea.from && ea.from.kind === 'el') || (ea.to && ea.to.kind === 'el');
  }
  function syncLiveLoop() {
    // 只有 el anchor 需要 DOM 監聽（scroll/resize）；obj 形狀錨點隨 render 自然跟隨，免 rAF。
    const need = state.objects.some(hasElAnchor) || noteSelectors().size > 0; // 註記錨定 DOM 也要 live
    if (need && !liveOn) startLive();
    else if (!need && liveOn) stopLive();
  }
  function startLive() {
    liveOn = true;
    window.addEventListener('scroll', render, true); // capture：抓內層捲動容器
    if (typeof ResizeObserver === 'function') { liveRO = new ResizeObserver(() => render()); liveRO.observe(host); }
    if (typeof requestAnimationFrame === 'function') liveRaf = requestAnimationFrame(liveTick);
  }
  function stopLive() {
    liveOn = false;
    window.removeEventListener('scroll', render, true);
    if (liveRO) { liveRO.disconnect(); liveRO = null; }
    if (liveRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(liveRaf);
    liveRaf = null; liveRects.clear();
  }

  function render() {
    stampZ();
    syncSvgHeight();
    while (svg.childNodes.length > 1) svg.removeChild(svg.lastChild); // 保留 <defs>
    const rect = coordRect();
    // [fix5] stable badge 序號：以 state.objects 中 comment 的插入順序為準（不受 render 過濾影響）
    const _commentSeqMap = new Map(
      state.objects.filter(o => o.tool === 'comment').map((o, i) => [o.id, i + 1])
    );
    let _commentSeqFallback = _commentSeqMap.size; // draft 用 next 號
    [...state.objects, state.draft].forEach(o => {
      if (!o) return;
      if (o !== state.draft && !onCurrentScreen(o)) return; // 決策 A：不屬當前頁的標注不畫（不刪，換回頁還在）
      if (o !== state.draft && o.hidden) return; // 送出後收納 → 不畫在畫布（保留在標注紀錄，可還原）
      if (o !== state.draft && state.sendUnchecked[o.id]) return; // 標注紀錄取消勾選 → 從畫布隱藏（也不進送出截圖）
      if (o.id === state.editingId) return;       // 正在編輯的文字 → 隱藏原件，只留輸入框（不重疊兩個）
      if (o !== state.draft && agentLog.isResolved(o.id)) return; // AI 標成已處理 → 原框收掉，改顯示綠勾
      const vo = viewObject(o); // arrow/line anchor → 解析後端點渲染
      if (vo.tool === 'comment') vo.seq = _commentSeqMap.get(o.id) ?? ++_commentSeqFallback; // [fix5] stable
      const node = renderObject(vo, rect, svg);
      node.setAttribute('data-id', o.id);
      // 物件不吃指標事件 → 所有點擊都落在穩定的 <svg>（hit-test 用幾何）。
      // 關鍵：避免點擊細線時 render() 重建 <line> 導致瀏覽器 dblclick 因 target 改變而不觸發。
      node.setAttribute('pointer-events', 'none');
      svg.appendChild(node);
      const lbl = renderLabel(vo, rect);
      if (lbl) { svg.appendChild(lbl); sizeLabelBg(lbl); } // 綁定標籤；append 後量 text bbox 收緊白底
    });
    renderSelection(rect);
    renderMarquee(rect);
    renderSnapHighlight(); // Batch 4：拖端點吸附中的 dashed teal 高亮
    syncToolbar(toolbar, state, history);
    renderRecordPanel(); // P6：標注紀錄面板隨 objects/selection 即時更新
    syncLiveLoop();       // Batch 4：有 anchor 才啟動 live reposition 監聽
    renderReplies();     // AI 方案卡：錨定貼在標注旁
    renderNotes();    // 元件註記 pin：隨元件 scroll/resize 重新定位
    renderMoves();    // 元件位移：把位移紀錄重放到真實元件（換頁/重載/scroll 皆重放，冪等）
    renderFeedbackBox(); // 回饋匣（若啟用）：更新「📮 送出回饋（N）」計數
    syncAgentLog();
  }

  // ── AI 方案卡（reply 通道）：渲染 + 輪詢 + 回送選擇 ─────────────────────────────
  function renderReplies() {
    replyLayer.innerHTML = '';
    const rect = coordRect();
    state.replies.forEach(r => {
      const card = replyCardEl(r, submitChoice, closeReply, rechoose);
      const a = r.anchor || {};
      const x = a.x != null ? a.x : 50, y = a.y != null ? a.y : 50;
      card.style.left = pctToPx(x, rect.width) + 'px';
      card.style.top = pctToPx(y, rect.height) + 'px';
      replyLayer.appendChild(card);
    });
  }
  // 關閉單張方案卡（不影響佇列裡已做的決定）。
  function closeReply(reply) {
    state.replies = state.replies.filter(r => r.n !== reply.n);
    renderReplies();
  }
  // 注入方案卡（poll 收到或測試用）：依 n 去重後併入。
  function ingestReplies(entries) {
    (entries || []).forEach(e => { if (!state.replies.some(r => r.n === e.n)) state.replies.push(e); });
    renderReplies();
  }
  // 使用者點方案卡上的選項 → 標記已選 + POST /api/draw-choice（→ AI 端 draw-poll 收到）。
  // 在方案卡選選項 → 卡片標已選 + 把「決定」加進標注紀錄佇列（不立即送；最後一次送出隨批帶給 AI）。
  function submitChoice(reply, option) {
    reply.chosen = option;
    const id = 'dec-' + reply.n; // 同一張卡重選 → 取代舊決定
    state.decisions = state.decisions.filter(d => d.id !== id);
    state.decisions.push({ id, replyId: reply.n, optionId: option.id, optionLabel: option.label, text: '決定：' + (option.label || option.id) });
    render(); // 更新方案卡(已選) + 標注紀錄(新佇列項) + 送出鈕計數/狀態
  }
  // 取消已選 → 方案卡回到選項列、把該決定移出佇列（可重新挑一個）。
  function rechoose(reply) {
    reply.chosen = null;
    state.decisions = state.decisions.filter(d => d.id !== ('dec-' + reply.n));
    render();
  }
  // reply-poll 迴圈：long-poll 收 AI 方案卡（僅 opts.replyPoll 開啟時跑；同源 http 才有 endpoint）。
  let replyPolling = false;
  async function replyPollLoop() {
    const endpoint = sameOriginApi('/api/draw-reply-poll');
    if (!endpoint || typeof fetch !== 'function') return;
    replyPolling = true;
    while (replyPolling) {
      try {
        const resp = await fetch(endpoint + '?since=' + state.replyCursor);
        const data = await resp.json();
        if (data && Array.isArray(data.entries) && data.entries.length) ingestReplies(data.entries);
        if (data && data.cursor != null) state.replyCursor = data.cursor;
      } catch (_) { await new Promise(r => setTimeout(r, 2000)); }
    }
  }

  // 選取框 px box：text 用實際渲染的 <text> getBBox（隨字級/字長變化），其餘用幾何 bbox。
  function selPxBox(o, rect) {
    if (o.tool === 'text') {
      const el = svg.querySelector(`text[data-id="${o.id}"]`);
      if (el && typeof el.getBBox === 'function') {
        try {
          const bb = el.getBBox();
          if (bb.width || bb.height) { const pad = 3; return { x: bb.x - pad, y: bb.y - pad, w: bb.width + pad * 2, h: bb.height + pad * 2 }; }
        } catch (_) { /* getBBox 不可用 → 退回幾何估算 */ }
      }
    }
    return toPxBox(geomBBox(o, resolveO), rect);
  }
  function renderSelection(rect) {
    const objs = selectedObjects().filter(o => !o.hidden && !state.sendUnchecked[o.id] && o.id !== state.editingId); // 收納/取消勾選/編輯中者不畫選取框
    if (!objs.length) return;
    const g = drawSvgEl('g', { class: 'pc-draw-selection' });
    objs.forEach(o => {
      const box = selPxBox(o, rect);
      g.appendChild(drawSvgEl('rect', { x: box.x, y: box.y, width: box.w, height: box.h, fill: 'none', stroke: DRAW_UI_COLORS.selection, 'stroke-width': 1, 'stroke-dasharray': '4 3', 'pointer-events': 'none' }));
    });
    if (objs.length === 1) { // handle 只在單選時出現
      const o = objs[0];
      if (o.tool === 'arrow' || o.tool === 'line') {
        // 箭頭/線段：兩個圓端點 handle（取代 bbox 四角）；用解析後端點（anchor live）
        const ends = resolveO(o);
        ['from', 'to'].forEach(which => {
          const cx = pctToPx(ends[which].x, rect.width);
          const cy = pctToPx(ends[which].y, rect.height);
          g.appendChild(drawSvgEl('circle', { cx, cy, r: 4, fill: '#fff', stroke: DRAW_UI_COLORS.selection, 'stroke-width': 1, 'data-endpoint': which }));
        });
      } else {
        // 其餘工具：4 角縮放 handle（text 用實際渲染框 → handle 隨字級貼合）
        const box = selPxBox(o, rect);
        ['nw', 'ne', 'se', 'sw'].forEach(name => {
          const c = boxCorner(box, name);
          g.appendChild(drawSvgEl('rect', { x: c.x - 4, y: c.y - 4, width: 8, height: 8, fill: '#fff', stroke: DRAW_UI_COLORS.selection, 'stroke-width': 1, 'data-handle': name }));
        });
      }
    }
    svg.appendChild(g);
  }
  function renderMarquee(rect) {
    if (!state.marquee) return;
    const box = toPxBox(state.marquee, rect);
    svg.appendChild(drawSvgEl('rect', { class: 'pc-draw-marquee', x: box.x, y: box.y, width: box.w, height: box.h, fill: DRAW_UI_COLORS.selectionTint, stroke: DRAW_UI_COLORS.selection, 'stroke-width': 1, 'stroke-dasharray': '4 3', 'pointer-events': 'none' }));
  }

  // ── command 執行（apply＋push）/ undo / redo ─────────────────────────────────
  function runCommand(cmd) {
    // 決策 A：新畫的標注打上當前 screenId（只在啟用 getScreenId 時；未設過才戳，redo 不覆蓋）。
    if (cmd.type === 'create' && cmd.obj && cmd.obj.screenId == null && typeof opts.getScreenId === 'function') {
      cmd.obj.screenId = currentScreenId();
    }
    if (cmd.type === 'create' && cmd.obj) agentLog.assignNumber(cmd.obj, state.objects);
    state.objects = applyCommand(state.objects, cmd);
    markTombstones(deletedIdsOf(cmd), true); // 刪除類 command → 記墓碑（create/update 為空集 → no-op）
    history.push(cmd);
    if (cmd.type === 'create') state.selectedIds = [cmd.obj.id];
    render();
    syncCommand(cmd); // P7：團隊模式才會真的寫 Firestore（drawStore 為 null 時 no-op）
    persistLocalSave(); // dev 模式本機持久化
  }
  // 刪除類 command 涉及的物件 id（create/update/reorder → 空陣列）。tombstone 記錄/清除共用。
  function deletedIdsOf(cmd) {
    if (!cmd) return [];
    if (cmd.type === 'delete') return cmd.obj ? [cmd.obj.id] : [];
    if (cmd.type === 'deleteMany') return (cmd.items || []).map(it => it.obj && it.obj.id).filter(Boolean);
    if (cmd.type === 'batch') return (cmd.cmds || []).flatMap(deletedIdsOf);
    return [];
  }
  // on=true：標墓碑（刪除 / redo 刪除）；on=false：清墓碑（undo 刪除 → 物件復原，不該再被過濾）。
  function markTombstones(ids, on) {
    if (!ids.length) return;
    const now = Date.now();
    ids.forEach(id => { if (on) state.tombstones[id] = now; else delete state.tombstones[id]; });
  }
  // 物件已即時改好（拖曳預覽），只補登歷史（不重複 apply）。
  function pushHistory(cmd) { history.push(cmd); render(); syncCommand(cmd); persistLocalSave(); }

  // ── P7 團隊持久：把本地 command 反映到 Firestore（向量 only）。──────────────────
  // 持久化失敗一律吞掉 → 本地永遠是 live session 的真相，不因網路/權限問題壞掉繪圖。
  function syncCommand(cmd) {
    if (!drawStore || !cmd) return;
    try {
      if (cmd.type === 'create') syncSaveObj(cmd.obj);
      else if (cmd.type === 'update') syncSaveById(cmd.id);
      else if (cmd.type === 'reorder') (cmd.after || []).forEach(syncSaveById); // z 變更 → 重存
      else if (cmd.type === 'deleteMany') (cmd.items || []).forEach(it => { syncRemoveObj(it.obj); });
      else if (cmd.type === 'batch') (cmd.cmds || []).forEach(syncCommand);
    } catch (_) { /* 持久化失敗不影響本地繪圖 */ }
  }
  function syncSaveObj(obj) {
    if (!drawStore || !obj || obj.tool === 'image') return; // 跳過貼圖：PNG/dataURL 不進 Firestore（plan §4.6）
    try { Promise.resolve(drawStore.save(drawingToDoc(obj))).catch(() => {}); } catch (_) { /* ignore */ }
  }
  function syncSaveById(id) { const o = findById(state.objects, id); if (o) syncSaveObj(o); }
  function syncRemoveObj(obj) {
    if (!drawStore || !obj || obj.tool === 'image') return; // image 從未存過 → 不需刪
    syncTombstone(obj.id);
  }
  // 軟刪除到 store：寫墓碑 doc（不真的刪）→ 其他 client 舊快照回寫無法復活。
  // store 無 tombstone（舊 store）時退回硬刪，維持相容。
  function syncTombstone(id) {
    if (!drawStore) return;
    try {
      const op = drawStore.tombstone ? drawStore.tombstone(id) : drawStore.remove(id);
      Promise.resolve(op).catch(() => {});
    } catch (_) { /* 持久化失敗不影響本地繪圖 */ }
  }

  // remote 訂閱：teammate 的向量物件即時併入（只「新增」缺的 id，de-dupe，不覆蓋本地進行中物件）。
  function startSync() {
    if (!drawStore) return;
    try { unsubDraw = drawStore.subscribe(onRemoteDrawings, () => { /* 訂閱錯誤 → 維持本地 */ }); }
    catch (_) { unsubDraw = null; }
  }
  function onRemoteDrawings(remoteDocs) {
    if (!Array.isArray(remoteDocs) || !remoteDocs.length) return;
    const localNoteIds = new Set(state.notes.map(n => n.id));
    const localObjIds = new Set(state.objects.map(o => o.id));
    const localMoveIds = new Set(state.moves.map(m => m.id));
    let changed = false;
    remoteDocs.forEach(doc => {
      if (!doc || doc.id == null) return;
      // 墓碑 doc：記下墓碑（deletedAt 最新者贏）+ 從本地移除該 id。teammate 刪的東西即時在本端消失。
      if (doc.deleted) {
        const at = Number(doc.deletedAt) || Date.now();
        if (!state.tombstones[doc.id] || at > state.tombstones[doc.id]) state.tombstones[doc.id] = at;
        bumpIdSeq([doc.id]);
        if (localObjIds.has(doc.id)) { state.objects = state.objects.filter(o => o.id !== doc.id); changed = true; }
        if (localNoteIds.has(doc.id)) { state.notes = state.notes.filter(n => n.id !== doc.id); changed = true; }
        if (localMoveIds.has(doc.id)) { const m = state.moves.find(x => x.id === doc.id); if (m) resetMoveOf(m.sel, querySelectorSafe(m.sel)); state.moves = state.moves.filter(x => x.id !== doc.id); changed = true; }
        return;
      }
      // 墓碑優先：已被墓碑標記的 id，遠端非刪 doc（含 stale client 的舊快照回寫）一律不復活。
      if (isTombstoned(state.tombstones, doc.id)) return;
      if (doc.kind === 'move') {
        // 元件位移 doc：只「新增/更新」缺的 id（teammate 拖的元件在本端也套上）。sel/dx/dy 齊全才吸收。
        if (doc.sel == null || doc.dx == null || doc.dy == null) return;
        const existing = state.moves.find(m => m.id === doc.id);
        if (existing) { existing.dx = doc.dx; existing.dy = doc.dy; existing.sel = doc.sel; }
        else state.moves.push({ id: doc.id, kind: 'move', sel: doc.sel, dx: doc.dx, dy: doc.dy,
          rect: doc.rect, label: doc.label || '', ...(doc.screenId != null ? { screenId: doc.screenId } : {}) });
        changed = true;
      } else if (doc.kind === 'note') {
        if (localNoteIds.has(doc.id)) return;
        state.notes.push({ id: doc.id, kind: 'note', text: doc.text,
          sel: doc.sel || null, objId: doc.objId != null ? doc.objId : null,
          relX: doc.relX, relY: doc.relY, x: doc.x, y: doc.y, label: doc.label || '',
          ...(doc.range != null ? { range: doc.range } : {}),   // 程式碼範圍註記還原
          ...(doc.endSel != null ? { endSel: doc.endSel } : {}),
          ...(doc.hidden ? { hidden: true } : {}),                 // 眼睛鈕隱藏狀態（重訂閱後保持）
          ...(attachmentsForDoc(doc.attachments) ? { attachments: attachmentsForDoc(doc.attachments) } : {}), // 附件（有才帶）
          ...(doc.screenId != null ? { screenId: doc.screenId } : {}) });
        changed = true;
      } else if (doc.geom) {
        // 只吸收真正的向量繪圖 doc。live-markup 的 /api/draw 與 decide.js 決策按鈕共用同一 collection，
        // 會混入無 geom 的 doc（如 tool:'choice'）；這些非繪圖 doc 一律略過，否則會被 pickTarget/geomBBox 讀 g.x 而 crash。
        if (doc.tool === 'image' || localObjIds.has(doc.id)) return;
        state.objects.push(rehydrateDrawing(doc));
        changed = true;
      }
    });
    if (changed) {
      ensureSelectionValid(); // 墓碑移除的物件若在選取中 → 清掉 dangling selection
      bumpIdSeq([...state.objects.map(o => o.id), ...state.objects.map(o => o.groupId).filter(Boolean), ...state.notes.map(n => n.id), ...state.moves.map(m => m.id)]);
      render();
    }
  }
  // Firestore doc（含 updatedAt 等 metadata）→ 乾淨 DrawObject（丟掉非向量欄位）。
  function rehydrateDrawing(doc) {
    const obj = makeDrawObject({ id: doc.id, tool: doc.tool, geom: doc.geom, style: doc.style, text: doc.text, screenId: doc.screenId, hidden: doc.hidden, archivedAt: doc.archivedAt, n: doc.n });
    if (doc.label != null) obj.label = doc.label;
    if (doc.anchor != null) obj.anchor = doc.anchor;
    if (doc.groupId != null) obj.groupId = doc.groupId;
    if (doc.endAnchors != null) obj.endAnchors = doc.endAnchors;
    return obj;
  }
  function commitChange(id, before, after) { pushHistory({ type: 'update', id, before, after }); }
  function doUndo() {
    const cmd = history.undo();
    if (!cmd) return;
    state.objects = invertCommand(state.objects, cmd);
    markTombstones(deletedIdsOf(cmd), false); // undo 刪除 → 物件復原 → 清墓碑（否則會被過濾掉又消失）
    ensureSelectionValid();
    render();
    persistLocalSave();
  }
  function doRedo() {
    const cmd = history.redo();
    if (!cmd) return;
    state.objects = applyCommand(state.objects, cmd);
    markTombstones(deletedIdsOf(cmd), true); // redo 刪除 → 物件再度移除 → 重記墓碑
    ensureSelectionValid();
    render();
    persistLocalSave();
  }
  function ensureSelectionValid() {
    state.selectedIds = state.selectedIds.filter(id => findById(state.objects, id));
  }

  // ── Batch 3：群組 bind / ungroup ──────────────────────────────────────────────
  function doGroupSelected() {
    if (state.selectedIds.length < 2) return;
    const gid = nextGroupId();
    const cmds = state.selectedIds.map(id => {
      const o = findById(state.objects, id);
      return { type: 'update', id, before: { groupId: o ? o.groupId : undefined }, after: { groupId: gid } };
    });
    state.objects = assignGroupId(state.objects, state.selectedIds, gid);
    pushHistory(cmds.length === 1 ? cmds[0] : { type: 'batch', cmds });
  }
  function doUngroupSelected() {
    const gids = new Set();
    state.selectedIds.forEach(id => {
      const o = findById(state.objects, id);
      if (o && o.groupId) gids.add(o.groupId); // 解散整組（含未選到的成員），避免落單成 group-of-one
    });
    if (!gids.size) return;
    const toUngroup = state.objects.filter(o => o.groupId && gids.has(o.groupId)).map(o => o.id);
    const cmds = toUngroup.map(id => {
      const o = findById(state.objects, id);
      return { type: 'update', id, before: { groupId: o.groupId }, after: { groupId: undefined } };
    });
    state.objects = clearGroupId(state.objects, toUngroup);
    pushHistory(cmds.length === 1 ? cmds[0] : { type: 'batch', cmds });
  }

  // ── z-order / 刪除 / style（皆作用於整個選取集合）──────────────────────────────
  function zorder(op) {
    if (!state.selectedIds.length) return;
    const before = state.objects.map(o => o.id);
    const after = reorderMany(before, state.selectedIds, op);
    runCommand({ type: 'reorder', before, after });
  }
  function deleteSelected() {
    if (!state.selectedIds.length) return;
    const items = state.objects
      .map((o, i) => ({ obj: o, index: i }))
      .filter(it => isSelected(it.obj.id)); // 已依 index 由小到大
    if (!items.length) return;
    state.selectedIds = [];
    runCommand({ type: 'deleteMany', items });
  }
  // Excalidraw 風格：繪圖工具啟用時 picker 只改「下一個新物件」的預設、不動選取；
  // select 工具 + 有選取時才回頭改「所有選取物件」的樣式（同時更新預設）。
  function setStyle(patch) {
    const res = applyStylePatch({ tool: state.tool, selectedIds: state.selectedIds, objects: state.objects, defaultStyle: DEFAULT_DRAW_STYLE }, patch);
    Object.assign(DEFAULT_DRAW_STYLE, res.defaultStyle);
    state.objects = res.objects;
    if (!res.cmds.length) { render(); return; }
    pushHistory(res.cmds.length === 1 ? res.cmds[0] : { type: 'batch', cmds: res.cmds });
  }
  function setColor(c) { setStyle({ color: c }); }
  function setStrokeWidth(w) { setStyle({ strokeWidth: w }); }
  function setFontSize(px) { setStyle({ fontSize: px }); }
  function setHeads(mode) { setStyle({ heads: mode }); } // line/arrow 端點箭頭 none/end/start/both

  // 吸管：用瀏覽器 EyeDropper API 取樣 → 走 setColor 同一語意。
  async function openEyedropper() {
    if (!eyedropperSupported(window)) return;
    try {
      const res = await new window.EyeDropper().open();
      if (res && res.sRGBHex) setColor(res.sRGBHex);
    } catch (_) { /* 使用者按 Esc 取消 → 忽略 */ }
  }

  // toolbar / 右鍵選單 動作分派（z-order / 刪除 / undo-redo）。
  function act(action) {
    if (action === 'delete') return deleteSelected();
    if (action === 'undo') return doUndo();
    if (action === 'redo') return doRedo();
    if (action === 'group') return doGroupSelected();
    if (action === 'ungroup') return doUngroupSelected();
    return zorder(action); // front / back / forward / backward
  }

  // ── pointer：select 模式（選取 / 多選 / marquee / 移動 / 縮放）──────────────────
  function onSelectDown(e) {
    const rect = coordRect();
    // 端點拖曳（arrow/line）：優先於 bbox handle 分支
    const endpoint = e.target?.dataset?.endpoint;
    if (endpoint && state.selectedIds.length === 1) { startEndpointDrag(e, endpoint, rect); return; }
    const handle = e.target && e.target.dataset ? e.target.dataset.handle : null;
    if (handle && state.selectedIds.length === 1) { startResize(e, handle, rect); return; }
    const p = clientToPct(e.clientX, e.clientY, rect);
    const hit = hitTest(p);
    if (!hit) { startMarquee(rect, p, e.shiftKey); render(); return; } // 空白起拖 → 橡皮筋框
    if (e.shiftKey) { toggleSelect(hit.id); render(); return; }        // Shift+click → 加/減選
    if (!isSelected(hit.id)) {                                         // 點未選物件 → 展開群組後選
      state.selectedIds = expandSelectionToGroups(state.objects, [hit.id]);
    }
    render();
    startMove(rect, p);                                               // 拖曳 → 整個選取一起移動
  }
  function hitTest(p) {
    const tol = 2.5; // % 容差
    // 第一輪：精準命中取「最近者」→ 細線穿過外框形狀邊緣時選到的是線，不是被穿的形狀。
    // 平手時：細線(arrow/line/pencil)優先於外框形狀；其餘維持 z-order（上層先遇到者勝）。
    let best = null, bestD = Infinity, bestThin = false, bestOutlined = false;
    for (let i = state.objects.length - 1; i >= 0; i--) {
      const o = state.objects[i];
      if (isSent(o)) continue; // 已送出隱藏 → 不可選
      if (state.sendUnchecked[o.id] || agentLog.isResolved(o.id)) continue; // 取消勾選隱藏／已處理收掉 → 不可選
      const ends = (o.tool === 'arrow' || o.tool === 'line') ? resolveO(o) : null;
      const d = objHitDist(o, p, tol, ends);
      if (d === Infinity) continue;
      const thin = o.tool === 'arrow' || o.tool === 'line' || o.tool === 'pencil';
      const closer = d < bestD - 1e-9;
      const tieThinWins = Math.abs(d - bestD) <= 1e-9 && thin && bestOutlined && !bestThin;
      if (best === null || closer || tieThinWins) { best = o; bestD = d; bestThin = thin; bestOutlined = isOutlinedShape(o); }
    }
    if (best) return best;
    // 第二輪：bbox 後援 → 點在大空白外框內也選得到（如鉛筆捲線內側、未重疊時）
    for (let i = state.objects.length - 1; i >= 0; i--) {
      const o = state.objects[i];
      if (isSent(o) || agentLog.isResolved(o.id)) continue; // 已送出隱藏／已處理收掉 → 不可選
      const b = geomBBox(o, resolveO);
      if (p.x >= b.x - tol && p.x <= b.x + b.w + tol && p.y >= b.y - tol && p.y <= b.y + b.h + tol) return o;
    }
    return null;
  }
  function startMarquee(rect, startP, additive) {
    const base = additive ? state.selectedIds.slice() : [];
    state.selectedIds = base.slice(); // 起手即套用：純 click 空白（無拖移）也會取消選取
    state.marquee = { x: startP.x, y: startP.y, w: 0, h: 0 };
    const onMv = ev => {
      const p = clientToPct(ev.clientX, ev.clientY, rect);
      state.marquee = rectFromPoints(startP, p);
      const hits = marqueeSelect(state.objects, state.marquee);
      state.selectedIds = [...new Set([...base, ...hits])];
      render();
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMv);
      window.removeEventListener('pointerup', onUp);
      state.marquee = null;
      render();
    };
    window.addEventListener('pointermove', onMv);
    window.addEventListener('pointerup', onUp);
  }
  function startMove(rect, startP) {
    const objs = selectedObjects();
    if (!objs.length) return;
    const before = new Map(objs.map(o => [o.id, o.geom]));
    let moved = false;
    const onMv = ev => {
      const p = clientToPct(ev.clientX, ev.clientY, rect);
      const dx = p.x - startP.x, dy = p.y - startP.y;
      objs.forEach(o => { o.geom = translateGeom({ tool: o.tool, geom: before.get(o.id) }, dx, dy); });
      moved = true;
      render();
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMv);
      window.removeEventListener('pointerup', onUp);
      if (!moved) return;
      const cmds = objs.map(o => ({ type: 'update', id: o.id, before: { geom: before.get(o.id) }, after: { geom: o.geom } }));
      pushHistory(cmds.length === 1 ? cmds[0] : { type: 'batch', cmds });
    };
    window.addEventListener('pointermove', onMv);
    window.addEventListener('pointerup', onUp);
  }
  function startResize(e, handle, rect) {
    const o = selectedObjects()[0];
    if (!o) return;
    const before = o.geom;
    const oldBox = geomBBox(o);
    let resized = false;
    const onMv = ev => {
      const p = clientToPct(ev.clientX, ev.clientY, rect);
      const newBox = resizeBBox(oldBox, handle, p);
      o.geom = remapGeom({ tool: o.tool, geom: before }, oldBox, newBox);
      resized = true;
      render();
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMv);
      window.removeEventListener('pointerup', onUp);
      if (resized) commitChange(o.id, { geom: before }, { geom: o.geom });
    };
    window.addEventListener('pointermove', onMv);
    window.addEventListener('pointerup', onUp);
  }

  // 拖曳端點 handle → 重新指向端點（arrow/line 專用）。仿 startResize，加吸附 + anchor + 高亮。
  function startEndpointDrag(e, which, rect) {
    const o = selectedObjects()[0];
    if (!o) return;
    const before = { geom: o.geom, endAnchors: o.endAnchors };
    let moved = false, pendingAnchor;
    const onMv = ev => {
      const p = clientToPct(ev.clientX, ev.clientY, rect);
      const snap = computeEndpointSnap(p, o.id, ev.clientX, ev.clientY);
      o.geom = setEndpoint(before.geom, which, snap ? snap.point : p);
      pendingAnchor = snap ? snap.anchor : undefined;
      o.endAnchors = mergeEndAnchor(before.endAnchors, which, pendingAnchor); // 拖曳中即時反映：避免已 anchored 端點被舊 anchor 鎖住不跟手
      snapHighlight = snap ? snap.highlight : null; // 吸到元件/形狀 → 高亮其 rect
      moved = true;
      render();
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMv);
      window.removeEventListener('pointerup', onUp);
      snapHighlight = null;
      if (moved) commitEndpoint(o, which, before, pendingAnchor);
      else render(); // 清掉高亮
    };
    window.addEventListener('pointermove', onMv);
    window.addEventListener('pointerup', onUp);
  }
  // 蒐集候選（游標下元件的 8 錨點 + 最近邊 + 其他物件端點）→ 閾值內最近吸附點 + 對應 anchor。
  function computeEndpointSnap(p, draggedId, clientX, clientY) {
    // 自繪物件（線端點 / 形狀錨點）優先：刻意畫的標注目標應贏過背景 DOM（DOM 最近邊永遠貼游標會蓋掉形狀）。
    const objHit = nearestSnap(p, objectSnapPoints(state.objects, draggedId), SNAP_THRESHOLD_PCT);
    if (objHit) return snapResult(objHit, null);
    const selector = elSnapSelector(elementUnderPoint(clientX, clientY));
    const elRect = selector ? getRectPct(selector) : null;
    if (!elRect) return null;
    const cands = rectAnchorPoints(elRect).map(pt => ({ ...pt, selector }));
    cands.push({ ...nearestPointOnRect(p, elRect), selector, ref: 'edge' }); // DOM 才有最近邊吸附
    const elHit = nearestSnap(p, cands, SNAP_THRESHOLD_PCT);
    return elHit ? snapResult(elHit, elRect) : null;
  }
  function snapResult(hit, elRect) {
    return { point: hit.point, anchor: snapToAnchor(hit.cand, elRect), highlight: snapHighlightOf(hit.cand) };
  }
  // 候選 → 高亮目標：el 候選 → {selector}；obj 候選 → {objId}。
  function snapHighlightOf(cand) {
    if (cand.selector) return { selector: cand.selector };
    if (cand.objId != null) return { objId: cand.objId };
    return null;
  }
  // 候選 → anchor：obj 線端點 → which；obj 形狀 → relX/relY；el → relX/relY。
  function snapToAnchor(cand, elRect) {
    if (cand.objId != null) {
      if (cand.which) return { kind: 'obj', objId: cand.objId, which: cand.which };
      return { kind: 'obj', objId: cand.objId, relX: cand.relX, relY: cand.relY };
    }
    if (cand.selector && elRect) {
      const rel = anchorRel(cand, elRect);
      return { kind: 'el', selector: cand.selector, relX: rel.relX, relY: rel.relY };
    }
    return undefined;
  }
  // 排除 overlay/toolbar 自身與 body/html → 回傳可吸附元件的 css selector。
  function elSnapSelector(el) {
    if (!el || el === document.body || el === document.documentElement) return null;
    if (svg.contains(el) || toolbar.contains(el)) return null;
    return cssSelectorFor(el);
  }
  // 提交端點變更：before/after 同時含 geom + endAnchors（undo 一起還原）。
  function commitEndpoint(o, which, before, pendingAnchor) {
    const nextAnchors = mergeEndAnchor(before.endAnchors, which, pendingAnchor);
    if (nextAnchors) o.endAnchors = nextAnchors; else delete o.endAnchors;
    commitChange(o.id, { geom: before.geom, endAnchors: before.endAnchors },
      { geom: o.geom, endAnchors: nextAnchors });
  }

  // ── pointer：繪製模式（拖曳畫物件）────────────────────────────────────────────
  function onDown(e) {
    if (state.mode !== 'draw') return;
    if (state.tool === 'select') { onSelectDown(e); return; }
    e.preventDefault();
    state.selectedIds = [];
    const rect = coordRect();
    if (state.tool === 'text') { startTextInput(e.clientX, e.clientY, rect); return; }
    if (state.tool === 'comment') { startCommentInput(e.clientX, e.clientY, rect); return; }
    const p0 = clientToPct(e.clientX, e.clientY, rect);
    let start = p0, fromAnchor;
    if (isEndpointTool(state.tool)) { // 起點也可吸附（畫線時 from 黏元件/形狀）
      const snap = computeEndpointSnap(p0, null, e.clientX, e.clientY);
      if (snap) { start = snap.point; fromAnchor = snap.anchor; snapHighlight = snap.highlight; }
    }
    drag = { tool: state.tool, rect, start, points: [[start.x, start.y]], fromAnchor };
    const style = state.tool === 'pencil' ? { ...(opts.style || {}), brushType: state.brushType } : opts.style;
    state.draft = makeDrawObject({ tool: state.tool, geom: initialGeom(state.tool, start), style });
    if (fromAnchor) state.draft.endAnchors = { from: fromAnchor };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }
  function isEndpointTool(tool) { return tool === 'arrow' || tool === 'line'; }
  function onMove(e) {
    if (!drag || !state.draft) return;
    const p = clientToPct(e.clientX, e.clientY, drag.rect);
    let to = p;
    if (isEndpointTool(drag.tool)) { // 終點即時吸附 + 高亮，並把 anchor 暫存到 draft
      const snap = computeEndpointSnap(p, null, e.clientX, e.clientY);
      to = snap ? snap.point : p;
      snapHighlight = snap ? snap.highlight : null;
      setDraftAnchors(drag.fromAnchor, snap ? snap.anchor : undefined);
    }
    state.draft.geom = updateGeom(drag, to);
    render();
  }
  function setDraftAnchors(fromAnchor, toAnchor) {
    let ea = fromAnchor ? { from: fromAnchor } : undefined;
    ea = mergeEndAnchor(ea, 'to', toAnchor);
    if (ea) state.draft.endAnchors = ea; else delete state.draft.endAnchors;
  }
  function onUp() {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    drag = null;
    commitDraft();
  }
  function commitDraft() {
    const d = state.draft;
    state.draft = null;
    snapHighlight = null; // 收掉吸附高亮
    if (d && isDrawn(d)) { captureAnchor(d); runCommand({ type: 'create', obj: d }); }
    else render();
  }
  // Esc 取消進行中的繪製：不落地成物件（與 commitDraft 的差異），供 onKey 呼叫。
  function cancelDraft() {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    drag = null;
    state.draft = null;
    snapHighlight = null;
    render();
  }

  // ── P4：selector 擷取 + 截圖 + 結構化匯出 + 送給 AI ─────────────────────────────
  const ANCHOR_TOOLS = ['ellipse', 'diamond', 'rect', 'arrow', 'line']; // 指向底層元件的標注才擷取
  // 暫時關閉 overlay/toolbar 指標事件，elementFromPoint 取得底層 app 元件。
  function elementUnderPoint(clientX, clientY) {
    const prev = svg.style.pointerEvents;
    svg.style.pointerEvents = 'none';
    toolbar.style.pointerEvents = 'none';
    const el = document.elementFromPoint(clientX, clientY);
    svg.style.pointerEvents = prev;
    toolbar.style.pointerEvents = '';
    return el;
  }
  function captureAnchor(obj) {
    if (!ANCHOR_TOOLS.includes(obj.tool)) return;
    const rect = coordRect();
    const a = labelAnchor(obj); // bbox 中心 / 線中點
    const el = elementUnderPoint(rect.left + pctToPx(a.x, rect.width), rect.top + pctToPx(a.y, rect.height));
    if (!el || el === document.body || el === document.documentElement) return; // 空畫布 → anchor 留 null
    const sel = cssSelectorFor(el);
    if (sel) obj.anchor = sel;
  }

  function exportPayload() {
    const p = buildExport(checkedObjects(), { w: svg.clientWidth || host.clientWidth, h: svg.clientHeight || host.clientHeight });
    const decs = checkedDecisions();
    if (decs.length) p.decisions = decs.map(d => ({ replyId: d.replyId, optionId: d.optionId, optionLabel: d.optionLabel }));
    const checkedNotes = uncheckedUnsentNotes(); // outbox：已送未改的不重複送；眼睛鈕隱藏的也不送（截圖看不到它）
    if (checkedNotes.length) p.notes = checkedNotes.map(n => ({
      id: n.id, text: n.text, label: n.label || '',
      selector: n.sel || null, objId: n.objId != null ? n.objId : null,
      x: n.x, y: n.y,
      ...(n.range != null ? { range: n.range } : {}), // 程式碼範圍：{path,startLine,endLine,side,code}→ AI 拿到完整脈絡
      ...(attachmentsForDoc(n.attachments) ? { attachments: attachmentsForDoc(n.attachments) } : {}), // 附件：AI 用 path 直接讀檔
    }));
    // 元件位移：AI/agent 讀回 {selector, dx, dy, rect} → 對照改 code/mockup（設計討論閉環）。
    const checkedMv = uncheckedUnsentMoves();
    if (checkedMv.length) p.moves = checkedMv.map(m => ({
      id: m.id, selector: m.sel || null, dx: m.dx, dy: m.dy, rect: m.rect || null, label: m.label || '',
    }));
    return p;
  }
  // html2canvas 載入：優先用既有 window.html2canvas；否則注入 UMD <script>（雙 CDN 後援）。
  // 用 <script> 而非 ESM import — esm.sh 動態 import 時好時壞，失敗會默默退回透明 SVG-only（截不到底下畫面）。
  let _h2cPromise = null;
  function injectScript(src) {
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => resolve(window.html2canvas || null);
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
  }
  function loadHtml2canvas() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve(null);
    if (window.html2canvas) return Promise.resolve(window.html2canvas);
    if (!_h2cPromise) {
      const chain = injectScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js')
        .then(fn => fn || injectScript('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'))
        .then(fn => fn || window.html2canvas || null)
        .catch(() => null);
      // 整體逾時後援：任一/兩個 CDN 請求卡住（pending，不觸發 onload/onerror）時，
      // 不讓 capturePng 無限等 → 4.5s 後回 null，退回 SVG-only。背景仍可能載完，下次截圖即用整頁。
      const timeout = new Promise(res => setTimeout(() => res(null), 4500));
      _h2cPromise = Promise.race([chain, timeout]);
    }
    return _h2cPromise;
  }
  // 截圖要排除的 overlay chrome（工具列/抽屜/方案卡/選單/編輯框）＋未勾選送出的標注（讓截圖=送出內容一致）。
  function isCaptureExcluded(el) {
    if (!el || !el.classList) return false;
    if (el.classList.contains('pc-agent-ui')) return true; // AI 訊息紀錄的介面不入鏡
    if (el.classList.contains('pc-draw-toolbar') || el.classList.contains('pc-draw-reply-layer')
      || el.classList.contains('pc-draw-rec-tab') || el.classList.contains('pc-draw-text-input')
      || el.id === 'pc-draw-rec-drawer' || el.id === 'pc-draw-context') return true;
    if (el.classList.contains('pc-draw-selection') || el.classList.contains('pc-draw-marquee')) return true; // 選取框/橡皮筋不入鏡（不改 state.selectedIds，避免與選取讀取競態）
    // 對話卡（開著的 note 輸入/彈窗）與 hover 高亮框都是 UI chrome → 不入鏡（保留框+角標本身）。
    // 元件拖曳層/候選高亮框也是 chrome（被拖的真實元件本體照常入鏡，位移即畫面）。
    if (el.classList.contains('pc-note-card') || el.classList.contains('pc-note-hl')
      || el.classList.contains('pc-move-layer') || el.classList.contains('pc-move-hl')) return true;
    const id = el.getAttribute && el.getAttribute('data-id');
    if (id && state.sendUnchecked[id]) return true; // 未勾選送出的標注不入鏡
    // note 標記用 data-note-id（非 data-id）；未勾選 → 整個 .pc-note-mark（框+角標）排除，與送出 JSON 一致。
    const nid = el.getAttribute && el.getAttribute('data-note-id');
    return !!(nid && state.sendUnchecked[nid]);
  }
  // 整頁截圖（底層畫面 + 標注合成）。html2canvas 不可用/失敗 → 退回只截 SVG 標注層（透明底）。async。
  async function capturePng() {
    const h2c = await loadHtml2canvas().catch(() => null);
    if (h2c) {
      try {
        // 選取框不入鏡：交給 ignoreElements（isCaptureExcluded）在截圖時跳過 .pc-draw-selection/.pc-draw-marquee，
        // 不再暫時清空 state.selectedIds——那會在 await 截圖期間讓其他讀取者（含測試）看到空選取，造成競態閃爍。
        const canvas = await h2c(document.body, {
          backgroundColor: '#ffffff',
          scale: Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1),
          logging: false, useCORS: true,
          ignoreElements: isCaptureExcluded,
        });
        return canvas.toDataURL('image/png');
      } catch (_) { /* fall through to SVG-only */ }
    }
    return capturePngSvgOnly();
  }
  // 後援：把 #pc-draw SVG（含貼圖 + 標注）轉 PNG dataURL（透明底，XMLSerializer → img → canvas）。async。
  async function capturePngSvgOnly() {
    try {
      const w = svg.clientWidth || host.clientWidth, h = svg.clientHeight || host.clientHeight;
      const clone = svg.cloneNode(true);
      clone.setAttribute('width', w);
      clone.setAttribute('height', h);
      clone.setAttribute('xmlns', SVG_NS);
      clone.querySelectorAll('.pc-draw-selection, .pc-draw-marquee').forEach(n => { n.remove(); }); // 不要選取框
      // 只截「納入送出」的標注：移除未勾選物件的圖元，讓截圖與送出的 JSON 一致。
      clone.querySelectorAll('[data-id]').forEach(n => { if (state.sendUnchecked[n.getAttribute('data-id')]) n.remove(); });
      const xml = new XMLSerializer().serializeToString(clone);
      const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
      const dataURL = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = reject;
        img.src = url;
      });
      URL.revokeObjectURL(url);
      return dataURL;
    } catch (_) { return null; }
  }
  // 同源 API 路徑（http(s) 才回，file:// 回 null）。resolve server 同源服務 flow + 這些端點。
  function sameOriginApi(p) {
    try {
      const o = typeof location !== 'undefined' && location.origin;
      return o && /^https?:/.test(o) ? o + p : null;
    } catch (_) { return null; }
  }
  // 預設打同源 /api/draw（http(s) 才送；file:// 回 null 不送）。
  function sameOriginDrawEndpoint() {
    try {
      return sameOriginApi('/api/draw');
    } catch (_) { return null; }
  }
  // 組 {json, png} → POST 到 endpoint（可無）；無論有無 server 都回 payload 供 caller/測試讀。
  async function sendToAgent(opts2 = {}) {
    const json = exportPayload();
    if (!json.annotations.length && !(json.decisions && json.decisions.length) && !(json.notes && json.notes.length)) return { json, png: null, sent: false, listening: false };
    const png = await capturePng();
    const payload = { json, png, sent: false, listening: false };
    const endpoint = opts2.endpoint || state.exportEndpoint || sameOriginDrawEndpoint();
    if (endpoint && typeof fetch === 'function') {
      try {
        const resp = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ json, png }) });
        payload.sent = true;
        // server 回 { ok, n, listening }：listening＝此刻 AI 是否在線（有 long-poll 連線）。
        try { const data = await resp.json(); if (data) { payload.listening = !!data.listening; payload.n = data.n; } } catch (_) { /* 無 JSON body 也算送出成功 */ }
      } catch (_) { payload.sent = false; }
    }
    return payload;
  }

  // 這批送出成功後的記帳：標成已送（離開未送清單；位移的元件維持位移），框送出即收納（可還原）。
  function markSent({ objs, decs, notes, moves }) {
    objs.forEach(o => { state.sentSigs[o.id] = annotationSig(o); });
    decs.forEach(d => { state.sentSigs[d.id] = decisionSig(d); });
    notes.forEach(nn => { state.sentSigs[nn.id] = noteSig(nn); });
    moves.forEach(mm => { state.sentSigs[mm.id] = moveSig(mm); });
    archiveObjects(objs);
  }
  // 註記卡 ⌘Enter。有 AI 訊息紀錄時要記帳，不然狀態列一直以為她還沒送；其他 consumer 維持只送不記。
  async function sendFromNoteCard() {
    const batch = { objs: checkedObjects(), decs: checkedDecisions(), notes: uncheckedUnsentNotes(), moves: uncheckedUnsentMoves() };
    const result = await sendToAgent();
    if (!agentLog.enabled || !result.sent) return;
    markSent(batch);
    persistSentState();
    render();
  }

  // 抽屜 footer「送給 AI（N）」按鈕處理：防重複送出、顯示中間/成功/失敗狀態。
  async function handleDrawerSend() {
    const sendBtn = recordDrawer.querySelector('.pc-draw-rec-send-btn');
    if (!sendBtn || sendBtn.disabled || sendBtn.dataset.inflight) return;
    // 先擷取這批「真的會送出去的東西」（同 handleFeedbackSend）：回執筆數、標已送的集合、
    // exportPayload 三者必須是同一組，否則回執會報一個 payload 裡沒有的數字。
    const objs = checkedObjects(), decs = checkedDecisions(), notes = uncheckedUnsentNotes(), moves = uncheckedUnsentMoves();
    const n = objs.length + decs.length + notes.length + moves.length;
    if (!n) return; // 全沒勾 → 不送
    sendBtn.dataset.inflight = '1';
    sendBtn.disabled = true;
    sendBtn.textContent = '送出中…';
    let result;
    try { result = await sendToAgent(); } catch (_) { result = { sent: false }; }
    if (result && result.sent) {
      // 分「AI 在線＝立即送達」與「AI 未連線＝已排佇列（之後連上自動收）」，讓使用者看得出狀態。
      sendBtn.textContent = result.listening ? `✅ 已送達 AI（${n} 筆）` : `📥 已排佇列（${n} 筆，AI 未連線）`;
      sendBtn.classList.toggle('pc-draw-rec-queued', !result.listening);
      // 記下這批「實際送出」的標注＋決定簽章 → 面板那幾列標「已送」（改動後簽章變、自動回「未送」）。
      // 註記用 uncheckedUnsentNotes 擷取的那批：隱藏者沒被送出 → 不能蓋 sentSig，
      // 否則 noteSig 不含 hidden，取消隱藏後簽章不變、它永遠回不到送出集合。
      markSent({ objs, decs, notes, moves });
      state.sentConfirmN = n; // outbox 清空清單後，footer 靠此維持「✅ 已送出（N 筆）」確認
      persistSentState(); // 修 bug：持久化「已送」→ 重整/重訂閱後不再把已送標注當未送畫回
      render(); // 立刻更新：畫布隱藏已送標注 + 各列「已送」標記（inflight 仍在 → 不蓋按鈕狀態文字）
      // 2 秒後恢復成可再送（同一批可重送；server 不去重、AI 端 cursor 會收到）。
      setTimeout(() => { delete sendBtn.dataset.inflight; renderRecordPanel(); }, 2000);
      return;
    }
    sendBtn.textContent = '⚠️ 送出失敗，再試一次';
    sendBtn.disabled = false;
    delete sendBtn.dataset.inflight;
  }

  function startTextInput(clientX, clientY, rect) {
    const input = drawHtmlEl('input', 'pc-draw-text-input');
    input.type = 'text';
    input.style.left = (clientX - rect.left) + 'px';
    input.style.top = (clientY - rect.top) + 'px';
    host.appendChild(input);
    setTimeout(() => input.focus(), 0);
    const point = clientToPct(clientX, clientY, rect);
    let done = false;
    const commit = () => {
      if (done) return;            // Enter 與 blur 都會觸發 → 防重複 remove/commit
      done = true;
      const text = input.value.trim();
      input.remove();
      if (!text) return;
      runCommand({ type: 'create', obj: makeDrawObject({ tool: 'text', geom: { x: point.x, y: point.y }, text, style: opts.style }) });
    };
    input.addEventListener('keydown', ev => { if (ev.isComposing || ev.keyCode === 229) return; if (ev.key === 'Enter') { ev.preventDefault(); commit(); } });
    input.addEventListener('blur', commit);
  }

  // ── 指元件 comment：點底層元件 → 收 prompt → 建一筆帶 anchor 的留言 ────────────────
  // 抓游標下 app 元件 selector；抓不到具體元件（body/overlay/toolbar）→ 不開輸入框、不建留言
  //（強制每筆 comment 都有錨點，AI 才知道指誰）。建出的物件沿用既有佇列/送出/已送全鏈。
  function startCommentInput(clientX, clientY, rect) {
    const selector = elSnapSelector(elementUnderPoint(clientX, clientY));
    if (!selector) return;
    const input = drawHtmlEl('input', 'pc-draw-text-input');
    input.type = 'text';
    input.style.left = (clientX - rect.left) + 'px';
    input.style.top = (clientY - rect.top) + 'px';
    host.appendChild(input);
    setTimeout(() => input.focus(), 0);
    const point = clientToPct(clientX, clientY, rect);
    let done = false;
    const commit = () => {
      if (done) return;            // Enter 與 blur 都會觸發 → 防重複
      done = true;
      const text = input.value.trim();
      input.remove();
      snapHighlight = null; // [fix7] 空輸入也要清 hover 高亮、重繪（移到 early-return 前）
      if (!text) { render(); return; }
      // geom 存建立時的元件 rect（fallback 落點）；render 時再用 anchor 重解析以跟著元件移位。
      const g = getRectPct(selector);
      const geom = g ? g : { ...point, w: 0, h: 0 }; // [fix3] selector 此刻沒回 rect → 至少給 {x,y,w:0,h:0}
      const o = makeDrawObject({ tool: 'comment', geom, text, style: opts.style });
      o.anchor = selector; // buildExport→selector、annotationRows→selector、隨元件移位重解析外框
      runCommand({ type: 'create', obj: o });
    };
    input.addEventListener('keydown', ev => { if (ev.isComposing || ev.keyCode === 229) return; if (ev.key === 'Enter') { ev.preventDefault(); commit(); } });
    input.addEventListener('blur', commit);
  }
  // 指元件 hover：游標下若有可標注 app 元件 → 顯示虛線外框（重用 snapHighlight 渲染）。
  let _cHoverRaf = null;
  function onCommentHover(e) {
    if (state.mode !== 'draw' || state.tool !== 'comment' || drag) return;
    if (host.querySelector('.pc-draw-text-input')) return; // [fix8a] 輸入框開著時不更新 hover
    if (_cHoverRaf) return;                               // [fix8b] rAF throttle（pointermove 連觸過頻）
    const cx = e.clientX, cy = e.clientY;
    _cHoverRaf = (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : f => setTimeout(f, 16))(() => {
      _cHoverRaf = null;
      const sel = elSnapSelector(elementUnderPoint(cx, cy));
      const prevSel = snapHighlight && snapHighlight.selector;
      if (sel !== prevSel) { snapHighlight = sel ? { selector: sel } : null; render(); }
    });
  }

  // ── 雙擊：在物件上加/編輯綁定標籤（Excalidraw bound text）────────────────────────
  function onDblClick(e) {
    if (state.mode !== 'draw' || state.tool !== 'select') return;
    const rect = coordRect();
    const hit = hitTest(clientToPct(e.clientX, e.clientY, rect));
    if (hit) {
      e.preventDefault();
      state.selectedIds = [hit.id];
      if (hit.tool === 'text') startTextEdit(hit, rect); // 文字物件 → 編輯內容
      else startLabelEdit(hit, rect);                    // 其他 → 編輯綁定標籤
    } else startTextInput(e.clientX, e.clientY, rect);    // 雙擊空白 → 自由文字（Excalidraw parity）
  }
  // 在物件錨點（shape 中心 / line 中點）開輸入框，commit 寫回 obj.label（可 undo）。
  function startLabelEdit(o, rect) {
    const a = labelAnchor(o);
    const cx = pctToPx(a.x, rect.width), cy = pctToPx(a.y, rect.height);
    const input = drawHtmlEl('input', 'pc-draw-text-input');
    input.type = 'text';
    input.value = o.label || '';                 // 已有標籤 → 預填供編輯
    input.style.left = (cx - 40) + 'px';          // 大致置中於錨點
    input.style.top = (cy - 12) + 'px';
    input.style.textAlign = 'center';
    host.appendChild(input);
    setTimeout(() => { input.focus(); input.select(); }, 0);
    const before = { label: o.label || '' };
    let done = false;
    const commit = () => {
      if (done) return;
      done = true;
      const text = input.value.trim();
      input.remove();
      if (text === (o.label || '')) { render(); return; } // 無變更
      o.label = text;                              // 立即套用（預覽）
      pushHistory({ type: 'update', id: o.id, before, after: { label: text } });
    };
    input.addEventListener('keydown', ev => { if (ev.isComposing || ev.keyCode === 229) return; if (ev.key === 'Enter') { ev.preventDefault(); commit(); } });
    input.addEventListener('blur', commit);
  }
  // 雙擊文字物件 → 編輯其內容（o.text）；清空則刪除該物件。
  function startTextEdit(o, rect) {
    state.editingId = o.id; // 隱藏原件 → 編輯時只看到一個輸入框
    render();
    const input = drawHtmlEl('input', 'pc-draw-text-input');
    input.type = 'text';
    input.value = o.text || '';
    input.style.left = pctToPx(o.geom.x, rect.width) + 'px';
    input.style.top = (pctToPx(o.geom.y, rect.height) - 12) + 'px';
    host.appendChild(input);
    setTimeout(() => { input.focus(); input.select(); }, 0);
    const before = { text: o.text || '' };
    let done = false;
    const commit = () => {
      if (done) return;
      done = true;
      state.editingId = null; // 還原顯示
      const text = input.value.trim();
      input.remove();
      if (text === (o.text || '')) { render(); return; } // 無變更
      if (!text) { // 清空 → 刪除該文字物件
        const index = state.objects.findIndex(x => x.id === o.id);
        if (index >= 0) runCommand({ type: 'deleteMany', items: [{ obj: o, index }] });
        else render();
        return;
      }
      o.text = text;                               // 立即套用（預覽）
      pushHistory({ type: 'update', id: o.id, before, after: { text } });
      render();
    };
    input.addEventListener('keydown', ev => { if (ev.isComposing || ev.keyCode === 229) return; if (ev.key === 'Enter') { ev.preventDefault(); commit(); } });
    input.addEventListener('blur', commit);
  }

  // ── 貼圖：paste（剪貼簿）/ drop（檔案）→ image 物件（P3，dataURL 內嵌）─────────────
  // 核心：addImage（純資料路徑，paste/drop 與 e2e 共用），回傳新物件。
  function addImage(dataURL, naturalW, naturalH, atPoint) {
    const cw = svg.clientWidth || host.clientWidth || 1;
    const ch = svg.clientHeight || host.clientHeight || 1;
    const geom = imageGeom(naturalW, naturalH, cw, ch, atPoint);
    const obj = makeDrawObject({ tool: 'image', geom, imageRef: dataURL });
    runCommand({ type: 'create', obj }); // 進 undo/redo + 自動選取
    return obj;
  }
  // blob → dataURL → 量自然尺寸 → addImage。
  function loadBlobAsImage(blob, atPoint) {
    const reader = new FileReader();
    reader.onload = () => {
      const dataURL = reader.result;
      const img = new Image();
      img.onload = () => addImage(dataURL, img.naturalWidth || img.width, img.naturalHeight || img.height, atPoint);
      img.src = dataURL;
    };
    reader.readAsDataURL(blob);
  }
  function isTyping() {
    const ae = document.activeElement;
    return !!ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable);
  }
  function onPaste(e) {
    if (state.mode !== 'draw' || isTyping()) return; // 打字時不攔貼上
    const items = (e.clipboardData && e.clipboardData.items) || [];
    for (const it of items) {
      if (it.type && it.type.indexOf('image') === 0) {
        const blob = it.getAsFile();
        if (blob) { e.preventDefault(); loadBlobAsImage(blob, null); return; } // 置中
      }
    }
  }
  function onDragOver(e) { if (state.mode === 'draw') e.preventDefault(); } // 允許 drop
  function onDrop(e) {
    if (state.mode !== 'draw') return;
    e.preventDefault(); // 擋瀏覽器開新頁
    const files = (e.dataTransfer && e.dataTransfer.files) || [];
    const at = clientToPct(e.clientX, e.clientY, svg.getBoundingClientRect());
    for (const f of files) {
      if (f.type && f.type.indexOf('image') === 0) { loadBlobAsImage(f, at); return; }
    }
  }

  // ── 鍵盤：Delete/Backspace 刪除、Cmd/Ctrl+Z undo、Shift+Cmd/Ctrl+Z redo ────────
  function onKey(e) {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable)) return; // 打字中一律不攔
    const meta = e.metaKey || e.ctrlKey;
    // 工具切換快捷鍵：即使在 off（放行）模式也生效 → 自動進繪圖模式（Excalidraw 風格，按 2 直接畫）。
    // 排除 Cmd/Ctrl/Alt 以免撞 undo/redo/瀏覽器；e.code 讓注音/IME 開著也能切工具。
    if (!meta && !e.altKey) {
      // C：切換留言模式（用 e.code 對抗注音/IME；含修飾鍵時不攔，避免撞 Cmd+C 複製）。
      if (e.code === 'KeyC') { e.preventDefault(); toggleNote(); return; }
      // M：切換元件拖曳模式（用 e.code 對抗注音/IME；含修飾鍵時不攔，避免撞 Cmd+M 最小化）。
      if (e.code === 'KeyM') { e.preventDefault(); toggleMove(); return; }
      const action = resolveShortcut(e.key) || resolveShortcutByCode(e.code);
      if (action === 'eyedropper') { if (state.mode === 'draw') { e.preventDefault(); openEyedropper(); } return; } // 取色需先在繪圖模式
      if (action) {
        e.preventDefault();
        if (action === 'pencil') setBrush('pen'); // 7/P → 自由筆（預設 pen）
        else setTool(action);                     // setTool 內部 setMode('draw') → 自動進繪圖模式
        return;
      }
    }
    // Esc：右鍵選單 > 進行中的繪製 > 收合工具列，三選一按優先序處理（工具列已收合則沒事可做）。
    // 收合沿用既有 ✕ 收合機制（collapseToolbar），FAB 可展開回來 —— 不在 draw 模式也生效（note 模式工具列仍顯示）。
    if (e.key === 'Escape' && !state.collapsed) {
      if (contextMenu.classList.contains('open')) { closeContextMenu(); return; }
      if (drag && state.draft) { cancelDraft(); return; }
      collapseToolbar();
      return;
    }
    // 以下操作只在繪圖模式有意義（undo/redo、群組、刪除）。
    if (state.mode !== 'draw') return;
    if (meta && (e.key === 'z' || e.key === 'Z')) {
      e.preventDefault();
      if (e.shiftKey) doRedo(); else doUndo();
      return;
    }
    if (meta && e.key.toLowerCase() === 'g') {
      e.preventDefault();
      if (e.shiftKey) doUngroupSelected(); else doGroupSelected();
      return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedIds.length) {
      e.preventDefault();
      deleteSelected();
      return;
    }
  }

  // ── 右鍵 context menu（z-order + 刪除，作用於選取集合）──────────────────────────
  function onContextMenu(e) {
    if (state.mode !== 'draw' || state.tool !== 'select') return;
    e.preventDefault(); // 擋掉瀏覽器原生選單
    const rect = coordRect();
    const hit = hitTest(clientToPct(e.clientX, e.clientY, rect));
    if (!hit) { closeContextMenu(); return; }
    if (!isSelected(hit.id)) selectOnly(hit.id); // 右鍵未選物件 → 先選它
    render();
    openContextMenu(e.clientX, e.clientY);
  }
  // 依選取狀態動態顯示 群組（選 ≥2）／解散群組（選到群組成員）。
  function syncContextItems() {
    const canGroup = state.selectedIds.length >= 2;
    const canUngroup = state.selectedIds.some(id => { const o = findById(state.objects, id); return !!(o && o.groupId); });
    const g = contextMenu.querySelector('[data-action="group"]');
    const u = contextMenu.querySelector('[data-action="ungroup"]');
    if (g) g.style.display = canGroup ? '' : 'none';
    if (u) u.style.display = canUngroup ? '' : 'none';
  }
  function openContextMenu(x, y) {
    syncContextItems();
    contextMenu.style.left = x + 'px';
    contextMenu.style.top = y + 'px';
    contextMenu.classList.add('open');
    // 下一輪 tick 再掛外點關閉監聽（避免開啟當下的同一個 pointer 事件立刻關掉）。Esc 由 onKey 處理。
    setTimeout(() => document.addEventListener('pointerdown', onDocPointer, true), 0);
  }
  function closeContextMenu() {
    contextMenu.classList.remove('open');
    document.removeEventListener('pointerdown', onDocPointer, true);
  }
  function onDocPointer(e) { if (!contextMenu.contains(e.target)) closeContextMenu(); }

  svg.addEventListener('pointerdown', onDown);
  svg.addEventListener('pointermove', onCommentHover);                       // 指元件 hover 外框
  svg.addEventListener('pointerleave', () => { if (snapHighlight && state.tool === 'comment') { snapHighlight = null; render(); } });
  svg.addEventListener('dblclick', onDblClick);
  svg.addEventListener('contextmenu', onContextMenu);
  svg.addEventListener('dragover', onDragOver);
  svg.addEventListener('drop', onDrop);
  window.addEventListener('resize', render);
  window.addEventListener('scroll', renderReplies, true); // 捲動時方案卡跟著重新定位（capture：任何容器捲動都收到）
  window.addEventListener('keydown', onKey);
  window.addEventListener('paste', onPaste);

  // dev 模式：init 時從本機儲存還原向量物件（首次 render 前）。try/catch 確保失敗不影響繪圖。
  if (useLocalPersist && _storage) {
    try {
      const raw = _storage.getItem(localKey);
      if (raw) {
        const stored = JSON.parse(raw);
        if (Array.isArray(stored)) { state.objects = hydrateObjectsFromLocal(stored); } // backward compat（舊格式無墓碑）
        else if (stored) {
          state.tombstones = stored.tombstones || {}; // 向後相容：舊快照無 tombstones → 空集
          // 載入即用墓碑過濾（雙保險：即使快照 objects/notes 混入已刪項也不還原）。
          state.objects = filterTombstoned(hydrateObjectsFromLocal(stored.objects || []), state.tombstones);
          state.notes = filterTombstoned(stored.notes || [], state.tombstones);
          state.moves = filterTombstoned(stored.moves || [], state.tombstones); // 向後相容：舊快照無 moves → 空集
        }
        // 還原後推進 id 計數器，避免新物件 id 與還原物件碰撞（見 bumpIdSeq 註解）。
        bumpIdSeq([
          ...state.objects.map(o => o.id),
          ...state.objects.map(o => o.groupId).filter(Boolean),
          ...state.notes.map(n => n.id),
          ...state.moves.map(m => m.id),
          ...Object.keys(state.tombstones),
        ]);
      }
    } catch (_) { /* localStorage 失敗 / JSON 損毀 → 從空白開始 */ }
  }

  loadSentState(); // 修 bug：還原「已送」狀態 → 已送標注重整後仍隱藏、不會又出現在畫布/清單
  applyMode();
  render();
  startSync(); // P7：團隊模式才訂閱 + 載入既有 drawings（dev 模式 drawStore=null → no-op）
  if (opts.replyPoll) { replyPollLoop(); loadHtml2canvas(); } // 跑方案卡輪詢 + 預載 html2canvas（送出時整頁截圖才不會卡/退回透明）

  return {
    svg, host,
    getMode: () => state.mode,
    setMode,
    getTool: () => state.tool,
    setTool,
    getObjects: () => { stampZ(); return state.objects.map(serializeDrawObject); },
    getSelected: () => (state.selectedIds.length ? state.selectedIds[0] : null), // 向後相容：回傳首個
    getSelectedIds: () => state.selectedIds.slice(),
    select: id => { state.selectedIds = id ? [id] : []; render(); },
    selectIds: ids => { state.selectedIds = (ids || []).slice(); render(); },
    bringToFront: () => zorder('front'),
    sendToBack: () => zorder('back'),
    forward: () => zorder('forward'),
    backward: () => zorder('backward'),
    deleteSelected,
    undo: doUndo,
    redo: doRedo,
    setColor,
    setStrokeWidth,
    setFontSize,
    setHeads,
    eyedropper: openEyedropper,
    addImage, // (dataURL, naturalW, naturalH, atPoint?) → 新 image 物件（paste/drop 與測試共用）
    buildExport: exportPayload,            // 結構化 JSON（selector + text + geom）
    capturePng,                            // async → PNG dataURL
    isExcludedFromCapture: el => isCaptureExcluded(el), // 測試用：某元素是否被排除出送出截圖
    // AI 訊息紀錄（見 draw/agent-log.js）。第一次 setAgentLog 才啟用。
    setAgentLog: entries => agentLog.setEntries(entries),
    setResolved: ids => agentLog.setResolved(ids),
    setAgentStatus: status => agentLog.setStatus(status),
    setAgentLogHandlers: handlers => agentLog.setHandlers(handlers),
    sendToAgent,                           // async (opts?) → {json, png, sent}；回 payload
    setExportEndpoint: url => { state.exportEndpoint = url; },
    getAnnotationRows: () => annotationRows(state.objects, state.sentSigs), // P6 面板 row 資料（純函式包裝）
    // ── AI 對某一筆標注的回覆（標注紀錄面板的對話串）───────────────────────────────
    // 刻意做成 consumer 推進來的 api 方法，不是 initDrawLayer 的參數：
    //   (1) init 的三個簽名是 CDN 對外合約，能不動就不動；
    //   (2) 回覆從哪來是各 consumer 自己的事——live-markup 有 /api/agent-reply 可輪詢，
    //       prototype-flow / prototype-live 沒有那條路。CDN 不該知道任何一方的 API 長相。
    // 沒有人呼叫這個方法的 consumer，面板照常運作，只是不長出回覆氣泡（清單/篩選/送出都不受影響）。
    // list = [{ id, text, at?, objId? }]；objId 指向要掛在哪一列（標注/註記/決策/位移的 id）。
    //   沒帶 objId（或指到不存在的列）→ 不猜對象，列在清單末尾「未指定標注的回覆」。
    setAgentReplies: (list) => {
      state.agentReplies = (Array.isArray(list) ? list : [])
        .filter(r => r && (r.text != null || r.message != null))
        .map((r, i) => ({
          id: r.id != null ? r.id : `ar${i}`,
          text: String(r.text != null ? r.text : r.message),
          at: r.at != null ? r.at : null,
          objId: r.objId != null ? r.objId : (r.annotationId != null ? r.annotationId : null),
        }));
      _recRowSig = null; // 回覆變動一定要重建列 DOM
      renderRecordPanel();
      return state.agentReplies.length;
    },
    getAgentReplies: () => state.agentReplies.map(r => ({ ...r })),
    setRecordFilter: (v) => { state.recordFilter = v; _recRowSig = null; renderRecordPanel(); },
    getRecordFilter: () => state.recordFilter,
    ingestReplies, // AI 方案卡：注入回覆（poll 收到或測試用）
    getReplies: () => state.replies.slice(),
    getNotes: () => state.notes.slice(),                 // 註記清單（poll / 測試用）
    getMoves: () => state.moves.map(m => ({ ...m })),     // 元件位移紀錄（agent 讀回 {sel,dx,dy,rect} 對照改 code）
    removeMove,                                          // 刪一筆位移 → 元件回原位（測試 / 程式化）
    setMoveMode: (on) => setMode(on ? 'move' : 'draw'),  // 開/關元件拖曳模式（程式化）
    // 放一則註記（測試 / 程式化）：addNote(text, {sel|objId, relX,relY, x,y, label}) 或舊式 addNote(text, x, y)。
    addNote: (text, a, b) => saveNote(text, (a && typeof a === 'object') ? a : { x: a, y: b }),
    // 程式化開「程式碼範圍註記」泡泡（live-markup review 頁的 gutter 選取互動呼叫此入口）。
    // anchor = { sel(起始行錨), endSel(結束行錨), range:{path,startLine,endLine,side,code}, label?, x?, y? }。
    // 進 note 模式（註記層吃指標→卡片可輸入/存），再開空白卡；使用者輸入後經 saveNote 帶 range 持久化。
    openRangeNote: (anchor) => {
      if (!anchor || !anchor.range) return null;
      setMode('note');
      const label = anchor.label || rangeLabel(anchor.range) || '程式碼範圍';
      openNoteCard({ sel: anchor.sel || null, endSel: anchor.endSel || null, range: anchor.range,
        relX: 0, relY: 0, x: anchor.x, y: anchor.y, label });
      return { ok: true };
    },
    deleteNote,
    getTombstones: () => ({ ...state.tombstones }), // 目前墓碑集合 {id: deletedAt}（測試 / 檢視用）
    // compact：清掉早於 maxAgeMs（預設 30 天）的墓碑並回寫。只清本地墓碑索引；
    // Firestore 上的墓碑 doc 由維護腳本用 store.remove 硬刪（保留該入口）。回傳清理後的集合。
    compactTombstones: (now, maxAgeMs) => {
      state.tombstones = compactTombstones(state.tombstones, now, maxAgeMs);
      persistLocalSave();
      return { ...state.tombstones };
    },
    getDecisions: () => state.decisions.slice(), // 方案卡選擇進的佇列
    // 外部決策 UI（如 hub decide.js 的 .opt 卡）把「選定」灌進佇列 → 由回饋匣一起計數/送出。
    // d = { id, text, optionLabel?, optionId?, replyId?, anchor? }；同 id 再呼叫＝改選（取代舊決定）。
    addDecision: (d) => {
      if (!d || d.id == null) return null;
      state.decisions = state.decisions.filter(x => x.id !== d.id);
      const dec = { id: d.id, replyId: d.replyId != null ? d.replyId : d.id, optionId: d.optionId, optionLabel: d.optionLabel, text: d.text, anchor: d.anchor };
      state.decisions.push(dec);
      delete state.sendUnchecked[d.id];
      delete state.sentSigs[d.id]; // 改選 → 回未送 → 回饋匣重新計數
      render();
      return dec;
    },
    removeDecision: (id) => { removeDecision(id); render(); },
    // 開/關回饋匣（hub decide.js 於引擎就緒後呼叫 setFeedbackBox(true) 啟用單鍵送出）。
    setFeedbackBox: (on) => { if (on) ensureFeedbackBox(); else removeFeedbackBox(); },
    getFeedbackCount: () => feedbackCount(),
    toggleRecordPanel: () => { state.recordOpen = !state.recordOpen; renderRecordPanel(); },
    // 決策 A：外部（如 live-markup 換頁監聽）呼叫 → 依當前 getScreenId() 重畫，只顯示當前頁標注。
    refresh: () => render(),
    clear: () => { [...moveOrigTransform.keys()].forEach(sel => { resetMoveOf(sel, querySelectorSafe(sel)); }); state.objects = []; state.draft = null; state.selectedIds = []; state.sentSigs = {}; state.sentConfirmN = 0; state.sendUnchecked = {}; state.replies = []; state.decisions = []; state.notes = []; state.moves = []; state.agentReplies = []; state.recordFilter = 'all'; _recRowSig = null; render(); persistLocalSave(); persistSentState(); },
    destroy: () => {
      stopLive(); // Batch 4：拆掉 live reposition 監聽/rAF/ResizeObserver
      replyPolling = false; // 停掉 AI 方案卡輪詢
      agentLog.destroy();
      [...moveOrigTransform.keys()].forEach(sel => { resetMoveOf(sel, querySelectorSafe(sel)); }); // 還原被拖過的真實元件 transform
      svg.remove(); toolbar.remove(); contextMenu.remove(); replyLayer.remove();
      closeAllNoteCards(); // 先走拆卡出口（釋放附件預覽）
      noteLayer.remove(); moveLayer.remove(); closeNotePanel(); // 留言層 + 拖曳層 + 放大面板/遮罩
      recordTab.remove(); recordDrawer.remove();
      removeFeedbackBox();
      window.removeEventListener('resize', render);
      window.removeEventListener('scroll', renderReplies, true);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('paste', onPaste);
      if (typeof unsubDraw === 'function') { try { unsubDraw(); } catch (_) { /* ignore */ } }
      closeContextMenu();
      unbindNoteOutsideClose(); // noteLayer 已隨上面 remove() 銷毀，document 監聽仍需手動解除，避免殘留
    },
  };
}

// opts.persist → drawings store（純 wiring，可單測思路）。接受三種輸入：
//   - falsy        → null（dev 模式，0 Firebase）
//   - ready store  → 已有 subscribe/save → 直接用（呼叫端先 createDrawingStore）
//   - {fb,db,projectId} → 用 createDrawingStore 現場建（team 模式便利寫法）
// 任一步出錯都回 null → 退回純本地，永不讓持久化擋住繪圖。
function resolveDrawStore(persist) {
  if (!persist) return null;
  try {
    if (typeof persist.subscribe === 'function' && typeof persist.save === 'function') return persist;
    if (persist.fb && persist.projectId != null) return createDrawingStore(persist.fb, persist.db, persist.projectId);
  } catch (_) { /* ignore → null */ }
  return null;
}

/**
 * draw-layer — Figma/Excalidraw 風格的視覺標注繪圖層（plan §4.1–§4.3）。
 *
 * 在既有 `#pc-overlay` 之上加一個 `#pc-draw` SVG 層，提供：
 *   - 模式狀態機 mode ∈ { comment, draw, off }；draw 時 SVG `pointer-events:auto`
 *     吃事件擋掉 app 點擊，comment/off 則 `pointer-events:none` 放行（不跟 app 打架）。
 *   - 浮動工具列：select / ellipse / arrow / pencil / text / rect / line
 *     ＋ 顏色筆粗 picker ＋ z-order / 刪除 / undo-redo。
 *   - 七種工具繪製、選取/移動/縮放、z-order、刪除、undo-redo。
 *
 * 座標一律存 viewport-% （沿用 pc.js 既有 % 慣例 → RWD 友善）；render 時才換算成 px。
 * 幾何換算、bbox、平移/縮放重映射、z-order 重排、undo command apply/invert 全抽成純函式
 *（下方 export），可單測。
 *
 * Usage:
 *   import { initDrawLayer } from '.../src/draw-layer.js';
 *   const draw = initDrawLayer('#root');   // 或傳 element；預設 document.body
 *   draw.setMode('draw'); draw.setTool('select');
 *
 * P2 之後（不在本階段）：貼圖、selector 擷取(anchor)、PNG/JSON 匯出。
 *
 * P7 團隊持久（選用）：傳 opts.persist（{fb,db,projectId} 或 ready store）→ 把向量物件
 * 同步到 Firestore `drawings` 子集合；不傳則 0 Firebase（dev 模式行為完全不變）。
 */

// initDrawLayer 的實作已移至 draw/init-draw-layer.js；此檔為 CDN 入口的聚合層（barrel）：
// 對外 re-export initDrawLayer 與各純函式模組的 public 匯出面（consumer / 單元測試依賴此表面不變）。

// 對外 re-export：保持 draw-layer.js 的 public 匯出面不變（consumer / 單元測試依賴）。

/**
 * prototype-comments
 * Drop-in Firebase comment overlay for HTML prototypes.
 *
 * Usage:
 *   import { initPrototypeComments } from '.../src/index.js';
 *   initPrototypeComments({ firebaseConfig, projectId, getScreenId, getMode,
 *                           designTarget, engNoteSelector, navigateTo });
 *
 * No secrets are stored here. All Firebase config is passed by the consumer.
 */


// Build stamp: build.py rewrites this to the git short SHA when it bundles
// dist/pc.js. Stays 'dev' when index.js is imported directly from source.
export const PC_VERSION = '5553c5b';

// ─── Firebase SDK (ESM, gstatic CDN) ────────────────────────────────────────
const FB_VER = '12.13.0';
const FB_BASE = `https://www.gstatic.com/firebasejs/${FB_VER}`;

async function loadFirebase() {
  const [
    { initializeApp, getApps, getApp },
    { getFirestore, collection, addDoc, onSnapshot, query, where,
      serverTimestamp, deleteDoc, doc, updateDoc, setDoc },
    { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged },
  ] = await Promise.all([
    import(`${FB_BASE}/firebase-app.js`),
    import(`${FB_BASE}/firebase-firestore.js`),
    import(`${FB_BASE}/firebase-auth.js`),
  ]);
  return {
    initializeApp, getApps, getApp,
    getFirestore, collection, addDoc, onSnapshot, query, where,
    serverTimestamp, deleteDoc, doc, updateDoc, setDoc,
    getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function injectStyles() {
  if (document.getElementById('pc-styles')) return;
  const s = document.createElement('style');
  s.id = 'pc-styles';
  s.textContent = STYLES;
  document.head.appendChild(s);
}

function timeAgo(ts) {
  if (!ts) return '';
  const sec = Math.floor((Date.now() - ts.toMillis()) / 1000);
  if (sec < 60) return '剛剛';
  if (sec < 3600) return `${Math.floor(sec / 60)} 分鐘前`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} 小時前`;
  return `${Math.floor(sec / 86400)} 天前`;
}

function noteKey(tag, text) {
  return `${tag}::${(text || '').trim().slice(0, 40)}`;
}

function el(tag, cls, attrs = {}) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  Object.entries(attrs).forEach(([k, v]) => { e.setAttribute(k, v); });
  return e;
}

// 設定錯誤（如缺 projectId）時，除了 console 也在畫面右下角顯示明顯紅色 badge，
// 讓「忘了設定」在接上去當下就被看見，而不是事後才發現留言沒存。inline 樣式自帶（不靠 injectStyles）。
function showInitError(text) {
  const render = () => {
    if (document.getElementById('pc-init-error')) return;
    const b = document.createElement('div');
    b.id = 'pc-init-error';
    b.setAttribute('role', 'alert');
    b.textContent = '⚠ pc.js — ' + text;
    b.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483647;'
      + 'background:#BA1A1A;color:#fff;font:600 12px/1.45 system-ui,-apple-system,sans-serif;'
      + 'padding:8px 12px;border-radius:6px;box-shadow:0 2px 10px rgba(0,0,0,.35);max-width:280px;';
    (document.body || document.documentElement).appendChild(b);
  };
  if (document.body) render();
  else document.addEventListener('DOMContentLoaded', render, { once: true });
}

// ─── Main Init ───────────────────────────────────────────────────────────────
export async function initPrototypeComments(opts = {}) {
  const {
    firebaseConfig,
    projectId,                  // 必填：每個原型專案一個唯一 id；留言依此分區（不再 fallback 到 'default'）
    getScreenId     = () => 'unknown',
    getMode         = () => 'design',
    designTarget    = '#phone',
    engNoteSelector = '.eng-note-row',
    collectToTasks    = false,  // 這一份掛載收到的留言要不要被 user-feedback bridge 收成待辦。
                                //   true → 每則留言寫入時帶 filedAt: null，bridge 才撈得到
                                //   （Firestore 的 IS_NULL 不匹配「欄位不存在」，所以必須明寫）。
                                //   預設 false：同事的設計審查留言不該自動變成某人的工作佇列，
                                //   那是掛載時的決定，不是事後才過濾得掉的事。
    navigateTo        = null,   // (screenId: string) => void  — consumer provides
    authBarTarget     = null,   // CSS selector for a flex header to inject auth bar into
    authBarCorner     = 'right', // 浮動 auth bar 貼哪個底角：'right'(預設) | 'left'。bar 仍「浮底」，
                                 //   只切左右——給「note/內容在右側、bar 會擋到」的版型把 bar 移到左下。
    scrollContainer   = null,   // CSS selector for scrollable body inside the phone frame
    clipToScrollContainer = false, // [ADD 2026-06-16] true → annotation 捲出 scrollContainer 可視範圍就隱藏
                                   //   （不夾邊緣）。給 live app 用：designTarget 是整個 #root、但實際
                                   //   捲動區只佔視窗一部分，annotation 捲出捲動區若不裁切會飄在 header 等處。
                                   //   截圖 flow 維持預設 false（annotation 夾在 phone frame 邊緣當指示器）。
    noteJump          = false,  // [ADD 2026-06-16] 「全部留言」清單點 note(規格)留言的行為：
                                //   false(預設,截圖版)→ inline 在面板內展開討論串（reliable）。
                                //   true(live overlay)→ 改成跳到該 note：關面板、(必要時)換頁、捲到
                                //   對應 .eng-note-row 並開它的討論串。因 note 在 React 抽屜(keepMounted
                                //   但視覺關閉)，跳轉前先 dispatch `pc:note-jump` 事件讓 consumer 開抽屜。
    enableDraw        = 'auto', // [ADD 2026-06-27] 繪圖標注層（dev-time 工具，寫 .proto-crit/，0 Firebase）：
                                //   'auto'(預設)→ 只在 localhost 掛入口、線上不顯示；true→ 永遠掛；false→ 永不。
    _firebase         = null,   // 測試用：注入 in-memory firebase mock，略過 CDN load + 真 Firebase
  } = opts;

  if (!firebaseConfig && !_firebase) {
    console.error('[prototype-comments] firebaseConfig is required');
    return;
  }

  if (!projectId) {
    console.error('[prototype-comments] projectId is required — 每個原型專案需指定唯一 projectId（標註/留言依此分區，不再 fallback 到 default）');
    showInitError('缺少 projectId：留言系統未啟動（每個原型專案需指定唯一 projectId）');
    return;
  }

  injectStyles();

  // Load Firebase SDK（測試可用 _firebase 注入 mock，略過 gstatic CDN）
  const fb = _firebase || await loadFirebase();

  // Init Firebase app (avoid duplicate)
  const app = fb.getApps().length
    ? fb.getApp()
    : fb.initializeApp(firebaseConfig);

  const db   = fb.getFirestore(app);
  const auth = fb.getAuth(app);

  // ── Store (Firebase seam) ──────────────────────────────────────────────────
  const store = createStore(fb, db, projectId);

  // ── State ──────────────────────────────────────────────────────────────────
  let currentUser = null;
  let commentMode  = false;
  let annotationsVisible  = true;
  let unsub        = null;

  function toggleAnnotationsVisible() {
    annotationsVisible = !annotationsVisible;
    const overlay = document.getElementById('pc-overlay');
    if (overlay) overlay.classList.toggle('pc-annotations-hidden', !annotationsVisible);
    const btn = document.getElementById('pc-toggle-annotations');
    if (btn) btn.style.opacity = annotationsVisible ? '1' : '0.4';
  }

  // data state
  let comments    = [];
  let allComments = [];

  // scroll sync — re-attaches on every screen change because goto() replaces .body
  let _scrollEl = null;
  function refreshScrollEl() {
    if (!scrollContainer) return;
    // 熱路徑防呆：_scrollEl 可能已從 DOM 卸載（demo 導覽/路由重掛捲動容器）→ 視為失效先清掉，
    // 否則後續會讀到 detached 節點的舊 scrollTop，標註位置就跟著捲動飄走。
    if (_scrollEl && !document.contains(_scrollEl)) {
      _scrollEl.removeEventListener('scroll', renderAnnotations);
      _scrollEl = null;
    }
    const el = document.querySelector(scrollContainer);
    if (el === _scrollEl) return;
    if (_scrollEl) _scrollEl.removeEventListener('scroll', renderAnnotations);
    _scrollEl = el;
    if (_scrollEl) _scrollEl.addEventListener('scroll', renderAnnotations, { passive: true });
  }
  const getScrollTop = () => _scrollEl?.scrollTop ?? 0;

  // interaction state (UI lifecycle)
  const annotation   = { current: null };          // pendingAnnotation
  const pop   = { id: null, el: null };     // openPopoverId + popoverEl
  let movingAnnotationId = null;                   // id of annotation currently being relocated
  let isDragging  = false;                  // true while drag is in progress
  let dragAnnotationEl   = null;                   // DOM element being dragged
  let justDragged = false;                  // suppress post-drag click event
  let lastDragX   = 0;                      // last cursor x during drag
  let lastDragY   = 0;                      // last cursor y during drag
  let autoScrollTimer = null;               // interval id for edge autoscroll
  let autoScrollDir   = 0;                  // 1 = down, -1 = up, 0 = none

  // panel state
  const panel = { open: false, filter: 'all', typeFilter: 'all', search: '', tagFilter: null, sort: 'new', expandedNote: null, el: null, listEl: null, unsub: null };

  // ── Auth Bar ───────────────────────────────────────────────────────────────
  function buildAuthBar() {
    const bar = el('div', 'pc-auth-bar');
    bar.id = 'pc-auth-bar';

    const signInBtn = el('button', 'pc-sign-in-btn');
    signInBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 48 48" fill="none"><path d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z" fill="#4285F4"/><path d="M6.3 14.7l7 5.1C15.1 16.6 19.2 14 24 14c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 16.3 2 9.7 7.4 6.3 14.7z" fill="#EA4335"/><path d="M24 46c5.9 0 10.9-2 14.5-5.3l-6.7-5.5C29.7 36.9 27 38 24 38c-6.1 0-10.7-3.1-11.8-7.5l-7 5.4C9.2 43.1 16.1 46 24 46z" fill="#34A853"/><path d="M44.5 20H24v8.5h11.8c-.6 2.3-2 4.3-3.8 5.7l6.7 5.5C42.6 36.2 46 30.5 46 24c0-1.3-.2-2.7-.5-4h-1z" fill="#FBBC05"/></svg> <span class="pc-signin-text">Sign in with Google</span>`;
    signInBtn.onclick = () =>
      fb.signInWithPopup(auth, new fb.GoogleAuthProvider());

    bar.appendChild(signInBtn);
    bar.appendChild(buildHelpBtn());
    return { bar, signInBtn };
  }

  function renderAuthBar(user) {
    const bar = document.getElementById('pc-auth-bar');
    if (!bar) return;
    bar.innerHTML = '';

    if (!user) {
      const btn = el('button', 'pc-sign-in-btn');
      btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 48 48" fill="none"><path d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z" fill="#4285F4"/></svg> <span class="pc-signin-text">Sign in with Google</span>`;
      btn.onclick = () =>
        fb.signInWithPopup(auth, new fb.GoogleAuthProvider());
      bar.appendChild(btn);
      return;
    }

    if (user.photoURL) {
      const img = el('img', 'pc-user-avatar', { src: user.photoURL, alt: user.displayName });
      bar.appendChild(img);
    }
    const name = el('span', 'pc-user-name');
    name.textContent = user.displayName || user.email;
    bar.appendChild(name);

    const toggle = el('button', 'pc-comment-toggle');
    toggle.id = 'pc-comment-toggle';
    toggle.innerHTML = '💬 留言模式';
    toggle.title = '留言模式（快捷鍵 C）';
    toggle.onclick = () => setCommentMode(!commentMode);
    bar.appendChild(toggle);

    const toggleAnnotationBtn = el('button', 'pc-comment-toggle');
    toggleAnnotationBtn.id = 'pc-toggle-annotations';
    toggleAnnotationBtn.title = '隱藏標註';
    toggleAnnotationBtn.style.padding = '6px 8px';
    toggleAnnotationBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
    toggleAnnotationBtn.onclick = toggleAnnotationsVisible;
    bar.appendChild(toggleAnnotationBtn);

    const panelBtn = el('button', 'pc-sign-in-btn');
    panelBtn.id = 'pc-panel-btn';
    panelBtn.style.cssText = 'font-size:11px;padding:4px 10px;';
    panelBtn.textContent = '📋 全部留言';
    panelBtn.onclick = () => panel.open ? closePanel() : openPanel();
    bar.appendChild(panelBtn);

    const so = el('button', 'pc-sign-in-btn pc-signout-btn');
    so.style.cssText = 'font-size:11px;opacity:.6;padding:4px 8px;';
    so.textContent = '登出';
    so.onclick = () => fb.signOut(auth);
    bar.appendChild(so);
    bar.appendChild(buildHelpBtn());
  }

  function buildHelpBtn() {
    const btn = el('button', 'pc-help-btn');
    btn.title = '使用說明';
    btn.textContent = '?';
    btn.onclick = showHelpModal;
    return btn;
  }

  function showHelpModal() {
    if (document.getElementById('pc-help-modal')) return;
    const modal = el('div', 'pc-help-modal');
    modal.id = 'pc-help-modal';
    modal.innerHTML = `
      <div class="pc-help-box">
        <div class="pc-help-header">
          <span>💬 留言系統使用說明</span>
          <button class="pc-popover-close pc-help-close" onclick="this.closest('#pc-help-modal').remove()">✕</button>
        </div>
        <div class="pc-help-body">
          <div class="pc-help-section">
            <div class="pc-help-title">🔑 登入</div>
            <div class="pc-help-desc">點「Sign in with Google」用 Google 帳號登入後即可留言；未登入則只能瀏覽。</div>
          </div>
          <div class="pc-help-section">
            <div class="pc-help-title">📌 新增標註</div>
            <div class="pc-help-desc">點選「💬 留言模式」後，在畫面任意位置點一下放置標註，輸入留言後送出。</div>
          </div>
          <div class="pc-help-section">
            <div class="pc-help-title">⌨️ 快捷鍵</div>
            <div class="pc-help-desc">登入後按 <kbd>C</kbd> 可快速切換「留言模式」開／關。</div>
          </div>
          <div class="pc-help-section">
            <div class="pc-help-title">↕️ 移動標註</div>
            <div class="pc-help-desc"><strong>長按標註約 0.5 秒</strong>進入拖曳模式，拖曳至新位置後放開即儲存。按 <kbd>ESC</kbd> 取消。超出畫面的標註會停靠在邊緣，同樣可長按拖曳。</div>
          </div>
          <div class="pc-help-section">
            <div class="pc-help-title">💬 查看與回覆</div>
            <div class="pc-help-desc">點選標註開啟留言串，可在底部直接回覆；輸入 <kbd>@</kbd> 可標記（提及）其他協作者。</div>
          </div>
          <div class="pc-help-section">
            <div class="pc-help-title">👍 表情回應</div>
            <div class="pc-help-desc">在留言上點 emoji 快速回應，再點一次取消；可看到誰按了。</div>
          </div>
          <div class="pc-help-section">
            <div class="pc-help-title">✏️ 編輯／刪除</div>
            <div class="pc-help-desc">自己的留言可「編輯」（會標示「已編輯」）或「刪除」；刪除主留言會一併刪掉整串。</div>
          </div>
          <div class="pc-help-section">
            <div class="pc-help-title">✓ 標記完成／取消</div>
            <div class="pc-help-desc">留言處理完點「✓ Resolve」，標註與對話框變灰表示已解決；任何同事都能再點「↩ 取消解決」還原。</div>
          </div>
          <div class="pc-help-section">
            <div class="pc-help-title">👁 隱藏標註</div>
            <div class="pc-help-desc">點選眼睛圖示切換所有標註的顯示狀態。</div>
          </div>
          <div class="pc-help-section">
            <div class="pc-help-title">📋 全部留言</div>
            <div class="pc-help-desc">點選「📋 全部留言」查看並跳轉到任意畫面的留言。</div>
          </div>
        </div>
      </div>`;
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
    document.body.appendChild(modal);
  }

  function mountAuthBar() {
    const wrap = el('div');
    const { bar } = buildAuthBar();
    wrap.appendChild(bar);
    const targetEl = authBarTarget ? document.querySelector(authBarTarget) : null;
    if (targetEl) {
      wrap.style.flexShrink = '0';
      targetEl.appendChild(wrap);
    } else {
      wrap.id = 'pc-auth-mobile-wrap';
      const side = authBarCorner === 'left' ? 'left:12px' : 'right:12px';
      wrap.style.cssText = 'position:fixed;bottom:64px;' + side + ';z-index:9000;background:#fff;border-radius:20px;box-shadow:0 2px 12px rgba(0,0,0,.15);padding:6px 10px;';
      document.body.appendChild(wrap);
    }
  }

  // ── Overlay & Positional Annotations ──────────────────────────────────────────────
  function getDesignTarget() {
    return document.querySelector(designTarget);
  }

  function mountOverlay() {
    const target = getDesignTarget();
    if (!target || document.getElementById('pc-overlay')) return;
    if (getComputedStyle(target).position === 'static') {
      target.style.position = 'relative';
    }
    target.style.overflow = 'hidden';
    const overlay = el('div', 'pc-overlay');
    overlay.id = 'pc-overlay';
    target.appendChild(overlay);

    overlay.addEventListener('click', e => {
      if (!currentUser) return;
      e.stopPropagation();
      if (!commentMode) return;
      const rect = overlay.getBoundingClientRect();
      const scrollTop = getScrollTop();
      const x = parseFloat(((e.clientX - rect.left) / rect.width * 100).toFixed(2));
      const y = parseFloat(((e.clientY - rect.top + scrollTop) / rect.height * 100).toFixed(2));
      closeAllPopovers();
      annotation.current = { x, y, ...anchorUnderPoint(e.clientX, e.clientY) };
      console.log('[pc] overlay click → annotation.current set to', annotation.current);
      showInputPopover(e.clientX, e.clientY, null);
    });
  }

  /**
   * 留言 → pin 要畫的位置（overlay 內百分比）。
   *
   * 有座標就用座標。沒有座標但有 selector 時，從元件現在的位置反算——
   * 從 user-feedback 遷移過來的留言只有 selector（那支工具從不存座標），
   * 少了這條路它們搬過來就是「資料在、畫面上看不到」。
   * selector 失效（元件已不存在）則不畫，而不是畫在錯的地方。
   */
  function pinPosition(c, overlay) {
    if (c.x != null && c.y != null) return { x: c.x, y: c.y };
    if (!c.selector) return null;
    let target = null;
    try { target = document.querySelector(c.selector); } catch { return null; } // 壞掉的 selector 會 throw
    if (!target) return null;
    const r = target.getBoundingClientRect();
    const o = overlay.getBoundingClientRect();
    if (!o.width || !o.height) return null;
    const relX = c.relX != null ? c.relX : 50;   // 沒記相對位置就指元件中心
    const relY = c.relY != null ? c.relY : 50;
    return {
      x: parseFloat((((r.left - o.left + (r.width * relX) / 100) / o.width) * 100).toFixed(2)),
      y: parseFloat((((r.top - o.top + getScrollTop() + (r.height * relY) / 100) / o.height) * 100).toFixed(2)),
    };
  }

  /**
   * pc 自己蓋在頁面上的那幾個根容器——點到它們不算點到 app 元件。
   *
   * 刻意列舉而不是比對 `pc-` 前綴：consumer 自己也可能有 `pc-` 開頭的 class
   * （`pc-primary-btn`），前綴比對會把真正的元件當成工具列，於是那則留言靜默
   * 失去錨定——留言照存、pin 照畫，只有 selector 是空的，不會有任何錯誤訊息。
   */
  const PC_CHROME = [
    '#pc-overlay', '.pc-annotation', '.pc-popover', '.pc-panel', '.pc-auth-bar',
    '.pc-auth-mobile-wrap', '.pc-help-modal', '.pc-emoji-picker', '.pc-mention-pop',
    '#pc-init-error', '#pc-comment-toggle', '#pc-draw-toolbar', '#pc-draw-rec-tab',
    '#pc-draw-rec-drawer', '#pc-draw-help-modal', '#pc-draw-context',
  ].join(', ');

  /**
   * 點擊處底下的 app 元件 → CSS selector ＋ 元件內相對位置。
   *
   * 座標只說得出「畫面上的哪一點」，版面一改就失準；selector 說得出「哪個元件」，
   * 改版後仍指得到。兩個都存，讀的人（agent／bridge）才不必從座標反推元素。
   * 用 draw layer 現成的 cssSelectorFor：它產完會 querySelector 驗回得去，
   * 且全站共用一套錨定邏輯，不會兩份實作各自漂移。
   */
  function anchorUnderPoint(clientX, clientY) {
    const overlay = document.getElementById('pc-overlay');
    const prev = overlay ? overlay.style.pointerEvents : null;
    if (overlay) overlay.style.pointerEvents = 'none';   // 不關掉會只命中 overlay 自己
    const target = document.elementFromPoint(clientX, clientY);
    if (overlay) overlay.style.pointerEvents = prev || '';
    if (!target || target === document.body || target === document.documentElement) return {};
    if (target.closest(PC_CHROME)) return {};   // 標注層自己的 UI 不算
    const selector = cssSelectorFor(target);
    if (!selector) return {};
    const r = target.getBoundingClientRect();
    if (!r.width || !r.height) return { selector };
    return {
      selector,
      relX: parseFloat((((clientX - r.left) / r.width) * 100).toFixed(2)),
      relY: parseFloat((((clientY - r.top) / r.height) * 100).toFixed(2)),
    };
  }

  function setCommentMode(active) {
    commentMode = active;
    const overlay = document.getElementById('pc-overlay');
    if (overlay) overlay.classList.toggle('active', active);
    const toggle = document.getElementById('pc-comment-toggle');
    if (toggle) toggle.classList.toggle('active', active);
    if (!active) { annotation.current = null; closeAllPopovers(); }
  }

  // ── Annotation Relocation (long-press + drag) ───────────────────────────────────
  async function finishMovingAnnotation(x, y) {
    if (!movingAnnotationId) return;
    const id = movingAnnotationId;
    movingAnnotationId = null;
    dragAnnotationEl = null;
    justDragged = true;
    setTimeout(() => { justDragged = false; }, 0);
    document.body.classList.remove('pc-dragging');
    // Optimistic update: apply x/y locally so any renderAnnotations() calls while
    // awaiting the Firestore round-trip show the annotation at the new position.
    // 錨定跟著搬：拖到別處後，原本的 selector 指的是使用者已經離開的元件。
    // 留著會變髒資料——畫面沒事（有 x/y 就不看 selector），但 bridge 與 agent
    // 讀到的仍是舊元件。抓不到新元件時明確清空，而不是留著舊的。
    const rect = document.getElementById('pc-overlay')?.getBoundingClientRect();
    const at = rect
      ? anchorUnderPoint(rect.left + (x / 100) * rect.width,
                         rect.top + (y / 100) * rect.height - getScrollTop())
      : {};
    const patch = {
      x, y,
      selector: at.selector ?? null,
      relX: at.relX ?? null,
      relY: at.relY ?? null,
    };
    const idx = comments.findIndex(c => c.id === id);
    if (idx !== -1) { comments[idx] = { ...comments[idx], ...patch }; renderAnnotations(); }
    await store.update(id, patch);
  }

  function cancelMovingAnnotation() {
    if (!movingAnnotationId && !isDragging) return;
    movingAnnotationId = null;
    isDragging = false;
    dragAnnotationEl = null;
    document.body.classList.remove('pc-dragging');
    removeDragListeners();
    renderAnnotations();
  }

  function addDragListeners() {
    // 全程用 pointer events：pointerdown 已 preventDefault（切斷 compatibility mouse events），
    // 若 drag 用 mousemove/up 會收不到 → 統一 pointer 才動得了。pointer 也統一涵蓋 touch。
    document.addEventListener('pointermove', onDragMove);
    document.addEventListener('pointerup', onDragEnd);
  }

  function removeDragListeners() {
    document.removeEventListener('pointermove', onDragMove);
    document.removeEventListener('pointerup', onDragEnd);
    clearAutoScroll();
  }

  function moveAnnotationVisually(clientX, clientY) {
    if (!dragAnnotationEl) return;
    const overlay = document.getElementById('pc-overlay');
    if (!overlay) return;
    const rect = overlay.getBoundingClientRect();
    const scrollTop = getScrollTop();
    const overlayH = overlay.offsetHeight || 1;
    const x = (clientX - rect.left) / rect.width * 100;
    const y = (clientY - rect.top + scrollTop) / overlayH * 100;
    const visualY = y - (scrollTop / overlayH * 100);
    dragAnnotationEl.style.left = `${x}%`;
    dragAnnotationEl.style.top  = `${visualY}%`;
  }

  function checkAutoScroll(clientY) {
    const overlay = document.getElementById('pc-overlay');
    if (!overlay || !_scrollEl) { clearAutoScroll(); return; }
    const rect = overlay.getBoundingClientRect();
    const edgePx = 48;
    const distBottom = rect.bottom - clientY;
    const distTop    = clientY - rect.top;
    if (distBottom >= 0 && distBottom < edgePx) {
      setAutoScroll(1);
    } else if (distTop >= 0 && distTop < edgePx) {
      setAutoScroll(-1);
    } else {
      clearAutoScroll();
    }
  }

  function setAutoScroll(dir) {
    if (autoScrollTimer && autoScrollDir === dir) return;
    clearAutoScroll();
    autoScrollDir = dir;
    autoScrollTimer = setInterval(() => {
      if (!_scrollEl) { clearAutoScroll(); return; }
      _scrollEl.scrollTop += dir * 8;
      moveAnnotationVisually(lastDragX, lastDragY);
    }, 16);
  }

  function clearAutoScroll() {
    if (autoScrollTimer) { clearInterval(autoScrollTimer); autoScrollTimer = null; }
    autoScrollDir = 0;
  }

  function onDragMove(e) {
    if (!isDragging) return;
    lastDragX = e.clientX; lastDragY = e.clientY;
    moveAnnotationVisually(e.clientX, e.clientY);
    checkAutoScroll(e.clientY);
  }
  function onDragMoveTouch(e) {
    if (!isDragging || !e.touches.length) return;
    e.preventDefault();
    lastDragX = e.touches[0].clientX; lastDragY = e.touches[0].clientY;
    moveAnnotationVisually(e.touches[0].clientX, e.touches[0].clientY);
    checkAutoScroll(e.touches[0].clientY);
  }

  function onDragEnd(e) {
    if (!isDragging) return;
    isDragging = false;
    removeDragListeners();
    const overlay = document.getElementById('pc-overlay');
    if (!overlay || !movingAnnotationId) { movingAnnotationId = null; dragAnnotationEl = null; document.body.classList.remove('pc-dragging'); return; }
    const rect = overlay.getBoundingClientRect();
    const scrollTop = getScrollTop();
    const overlayH = overlay.offsetHeight || 1;
    const x = parseFloat((Math.max(0, Math.min(100, (e.clientX - rect.left) / rect.width * 100))).toFixed(2));
    // y is not capped at 100 — when the phone body is scrolled, the stored y can
    // legitimately exceed 100% to represent content positions below the initial fold.
    const y = parseFloat((Math.max(0, (e.clientY - rect.top + scrollTop) / overlayH * 100)).toFixed(2));
    finishMovingAnnotation(x, y);
  }

  function onDragEndTouch(e) {
    if (!isDragging) return;
    isDragging = false;
    removeDragListeners();
    const t = e.changedTouches[0];
    const overlay = document.getElementById('pc-overlay');
    if (!overlay || !movingAnnotationId) { movingAnnotationId = null; dragAnnotationEl = null; document.body.classList.remove('pc-dragging'); return; }
    const rect = overlay.getBoundingClientRect();
    const scrollTop = getScrollTop();
    const overlayH = overlay.offsetHeight || 1;
    const x = parseFloat((Math.max(0, Math.min(100, (t.clientX - rect.left) / rect.width * 100))).toFixed(2));
    const y = parseFloat((Math.max(0, (t.clientY - rect.top + scrollTop) / overlayH * 100)).toFixed(2));
    finishMovingAnnotation(x, y);
  }

  // ── Popover (input / thread) ───────────────────────────────────────────────
  function closeAllPopovers() {
    if (pop.el) { pop.el.remove(); pop.el = null; }
    pop.id = null;
  }

  function showInputPopover(clientX, clientY, commentId) {
    closeAllPopovers();
    if (!currentUser) return;

    const popEl = el('div', 'pc-popover');
    pop.el = popEl;

    const hdr = el('div', 'pc-popover-header');
    if (currentUser.photoURL) {
      const av = el('img', 'pc-popover-avatar', { src: currentUser.photoURL, alt: '' });
      hdr.appendChild(av);
    }
    const author = el('span', 'pc-popover-author');
    author.textContent = currentUser.displayName || currentUser.email;
    hdr.appendChild(author);
    const closeBtn = el('button', 'pc-popover-close');
    closeBtn.textContent = '✕';
    closeBtn.onclick = () => { annotation.current = null; closeAllPopovers(); };
    hdr.appendChild(closeBtn);
    popEl.appendChild(hdr);

    if (commentId) {
      const thread = renderThread(commentId);
      if (thread) popEl.appendChild(thread);
    }

    const ta = el('textarea', 'pc-textarea', { placeholder: '留下你的意見…（@ 可標記人）' });
    attachMentions(ta);
    popEl.appendChild(ta);
    ta.focus();

    const actions = el('div', 'pc-popover-actions');
    const cancelBtn = el('button', 'pc-btn-cancel');
    cancelBtn.textContent = '取消';
    cancelBtn.onclick = () => { annotation.current = null; closeAllPopovers(); };
    const submitBtn = el('button', 'pc-btn-submit', { disabled: '' });
    submitBtn.textContent = '送出';

    ta.addEventListener('input', () => {
      submitBtn.disabled = !ta.value.trim();
    });

    submitBtn.onclick = async () => {
      const body = ta.value.trim();
      if (!body) return;
      submitBtn.disabled = true;

      const data = {
        type: 'positional',
        screenId: getScreenId(),
        x: annotation.current ? annotation.current.x : null,
        y: annotation.current ? annotation.current.y : null,
        body,
        authorUid: currentUser.uid,
        authorName: currentUser.displayName || currentUser.email,
        authorPhoto: currentUser.photoURL || '',
        resolved: false,
      };

      if (collectToTasks) data.filedAt = null;   // bridge 的待收訊號；見選項處的說明

      // 錨定欄位只在有抓到底層元件時才寫——Firestore 不收 undefined。
      const anchor = annotation.current;
      if (anchor && anchor.selector) {
        data.selector = anchor.selector;
        if (anchor.relX != null) { data.relX = anchor.relX; data.relY = anchor.relY; }
      }

      if (commentId) {
        const parent = comments.find(c => c.id === commentId);
        if (parent) {
          data.x = parent.x;
          data.y = parent.y;
          data.parentId = commentId;
        }
      }

      console.log('[pc] save x=', data.x, 'y=', data.y, 'screenId=', data.screenId, 'annotation=', annotation.current);
      try {
        await store.save(data);
        console.log('[pc] save success');
      } catch(e) {
        console.error('[pc] save FAILED:', e.message, e.code);
      }
      annotation.current = null;
      closeAllPopovers();
    };

    actions.appendChild(cancelBtn);
    actions.appendChild(submitBtn);
    popEl.appendChild(actions);

    document.body.appendChild(popEl);
    positionPopover(popEl, clientX, clientY);
  }

  // Escape HTML then turn URLs into clickable links (Feature: linkify)
  function escapeHtml(s) {
    return (s || '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  }
  function linkify(s, names) {
    let h = escapeHtml(s);
    h = h.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" class="pc-link">$1</a>');
    // highlight known @full-names first (longest first, so "Mina Huang" beats "Mina")
    (names || []).slice().filter(Boolean).sort((a, b) => b.length - a.length).forEach(n => {
      const e = escapeHtml(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      h = h.replace(new RegExp('@' + e, 'g'), '<span class="pc-mention">@' + escapeHtml(n) + '</span>');
    });
    return h;
  }

  // ── @mention (Figma-style): pool = distinct comment authors in this projectId ──
  function peopleList() {
    const m = new Map();
    allComments.forEach(c => { if (c.authorUid && c.authorName) m.set(c.authorUid, { uid: c.authorUid, name: c.authorName, photo: c.authorPhoto || '' }); });
    return [...m.values()];
  }
  function attachMentions(ta) {
    let pop = null;
    const close = () => { if (pop) { pop.remove(); pop = null; } };
    ta.addEventListener('input', () => {
      const pos = ta.selectionStart;
      const before = ta.value.slice(0, pos);
      const m = before.match(/@([^\s@]*)$/);
      close();
      if (!m) return;
      const q = m[1].toLowerCase();
      const matches = peopleList().filter(p => p.name.toLowerCase().includes(q)).slice(0, 6);
      if (!matches.length) return;
      pop = el('div', 'pc-mention-pop');
      matches.forEach(p => {
        const opt = el('button', 'pc-mention-opt');
        // authorPhoto 是寫入者自填的，不能拼進 HTML 字串。
        const avatar = el(p.photo ? 'img' : 'span', p.photo ? '' : 'pc-mention-ph');
        if (p.photo) { avatar.src = p.photo; avatar.alt = ''; }
        const name = el('span', '');
        name.textContent = p.name;
        opt.append(avatar, name);
        opt.onmousedown = (e) => {
          e.preventDefault();
          const start = pos - m[0].length;
          ta.value = ta.value.slice(0, start) + '@' + p.name + ' ' + ta.value.slice(pos);
          const np = start + p.name.length + 2;
          ta.setSelectionRange(np, np);
          close(); ta.focus();
          ta.dispatchEvent(new Event('input'));
        };
        pop.appendChild(opt);
      });
      const r = ta.getBoundingClientRect();
      pop.style.left = r.left + 'px';
      pop.style.top = (r.bottom + 2) + 'px';
      pop.style.width = r.width + 'px';
      document.body.appendChild(pop);
    });
    ta.addEventListener('blur', () => setTimeout(close, 150));
  }

  // ── Emoji reactions (Figma-style: any logged-in user can react; shows who) ──
  const REACTION_EMOJIS = ['👍','❤️','🎉','😄','👀','🙏','🤔','🔥'];
  // 決議（採用/不採用/待議）已從留言 overlay 移除，改只在 report.html 操作（使用者 2026-06-01）。
  // decision/decisionNote 仍是 Firestore 欄位，由 report 寫入；pc.js 不再顯示或編輯。
  function toggleReaction(c, emoji, onReact) {
    if (!currentUser) return;
    const me = { uid: currentUser.uid, name: currentUser.displayName || currentUser.email || '匿名' };
    const r = { ...(c.reactions || {}) };
    const list = (r[emoji] || []).slice();
    const i = list.findIndex(u => u.uid === me.uid);
    if (i >= 0) list.splice(i, 1); else list.push(me);
    if (list.length) r[emoji] = list; else delete r[emoji];
    onReact(r);
  }
  function showEmojiPicker(anchor, c, onReact) {
    const existing = document.querySelector('.pc-emoji-picker');
    if (existing) { existing.remove(); return; }
    const pop = el('div', 'pc-emoji-picker');
    REACTION_EMOJIS.forEach(em => {
      const b = el('button', 'pc-emoji-opt'); b.textContent = em;
      b.onclick = (e) => { e.stopPropagation(); toggleReaction(c, em, onReact); pop.remove(); };
      pop.appendChild(b);
    });
    const r = anchor.getBoundingClientRect();
    pop.style.left = Math.min(r.left, window.innerWidth - 220) + 'px';
    pop.style.top = (r.bottom + 4) + 'px';
    document.body.appendChild(pop);
    setTimeout(() => document.addEventListener('click', function h() { pop.remove(); document.removeEventListener('click', h); }), 0);
  }
  // B5（#5 重設計）：顯示「誰按了某 emoji」純名單 popover。
  // 桌機 hover 觸發、手機長按觸發；toggle 自己的反應改由 chip 的 click/tap 處理（不放進此 popover）。
  function showReactionUsers(anchor, emoji, users, { dismissable = false } = {}) {
    document.querySelectorAll('.pc-reaction-users').forEach(p => { p.remove(); });
    const pop = el('div', 'pc-reaction-users');
    const myUid = currentUser && currentUser.uid;
    users.forEach(u => {
      const row = el('div', 'pc-reaction-users-row');
      row.textContent = emoji + '  ' + u.name + (u.uid === myUid ? '（你）' : '');
      pop.appendChild(row);
    });
    const r = anchor.getBoundingClientRect();
    pop.style.left = Math.min(r.left, window.innerWidth - 230) + 'px';
    pop.style.top = (r.bottom + 4) + 'px';
    document.body.appendChild(pop);
    if (dismissable) {
      setTimeout(() => document.addEventListener('pointerdown', function h(ev) {
        if (!pop.contains(ev.target)) { pop.remove(); document.removeEventListener('pointerdown', h); }
      }), 0);
    }
    return pop;
  }
  // 桌機：hover chip 看名單、click toggle；手機：長按 chip 看名單、tap toggle。
  function bindReactionChip(chip, c, emoji, users, onReact) {
    const noHover = window.matchMedia && window.matchMedia('(hover: none)').matches;
    if (noHover) {
      let lpTimer = null, lpFired = false;
      chip.addEventListener('pointerdown', () => {
        lpFired = false;
        lpTimer = setTimeout(() => { lpFired = true; showReactionUsers(chip, emoji, users, { dismissable: true }); }, 400);
      });
      const cancelLp = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } };
      chip.addEventListener('pointerup', cancelLp);
      chip.addEventListener('pointercancel', cancelLp);
      chip.addEventListener('pointerleave', cancelLp);
      chip.onclick = (e) => {
        e.stopPropagation();
        if (lpFired) { lpFired = false; return; }   // 長按剛開名單 → 這次 tap 不 toggle
        toggleReaction(c, emoji, onReact);
      };
    } else {
      let hoverPop = null;
      chip.addEventListener('mouseenter', () => { hoverPop = showReactionUsers(chip, emoji, users); });
      chip.addEventListener('mouseleave', () => { if (hoverPop) { hoverPop.remove(); hoverPop = null; } });
      chip.onclick = (e) => {
        e.stopPropagation();
        if (hoverPop) { hoverPop.remove(); hoverPop = null; }
        toggleReaction(c, emoji, onReact);
      };
    }
  }
  function buildReactions(c, onReact) {
    const wrap = el('div', 'pc-ci-reactions');
    const reactions = c.reactions || {};
    const myUid = currentUser && currentUser.uid;
    Object.keys(reactions).forEach(emoji => {
      const users = reactions[emoji] || [];
      if (!users.length) return;
      const chip = el('button', 'pc-reaction-chip');
      if (myUid && users.some(u => u.uid === myUid)) chip.classList.add('mine');
      // emoji 是資料庫欄位名，任何登入者都寫得進去，只能當文字放。
      const count = el('span', '');
      count.textContent = users.length;
      chip.append(emoji + ' ', count);
      chip.title = users.map(u => u.name).join(', ');   // 原生 tooltip fallback
      if (onReact && myUid) bindReactionChip(chip, c, emoji, users, onReact);
      wrap.appendChild(chip);
    });
    if (onReact && myUid) {
      const add = el('button', 'pc-reaction-add'); add.textContent = '🙂'; add.title = '加表情';
      add.onclick = (e) => { e.stopPropagation(); showEmojiPicker(add, c, onReact); };
      wrap.appendChild(add);
    }
    return wrap;
  }

  // Resolve 開放給任何登入者（對齊 GitHub/GitLab：非留言作者限定）。
  // 寫入歸屬欄位 resolvedBy/resolvedByUid/resolvedAt，取消解決時清空。
  function resolvePayload(resolved) {
    return resolved
      ? { resolved: true, resolvedBy: currentUser?.displayName || currentUser?.email || '',
          resolvedByUid: currentUser?.uid || '', resolvedAt: fb.serverTimestamp() }
      : { resolved: false, resolvedBy: '', resolvedByUid: '', resolvedAt: null };
  }

  // Build a single comment item element with edit/delete/resolve actions
  function buildCommentItem(c, isRootComment, { onResolve, onDelete, onDeleteThread, onEdit, onReact, onReply, onUpdated, compact } = {}) {
    const item = el('div', 'pc-comment-item');

    if (!compact && c.authorPhoto) {
      const av = el('img', 'pc-ci-avatar', { src: c.authorPhoto, alt: '' });
      item.appendChild(av);
    }
    const bodyEl = el('div', 'pc-ci-body');
    let txtEl = null;
    // compact（全部留言 panel 的 inline 主留言）：略過頭像／作者／內容，只留 reactions＋操作，
    // 避免與上方 panel item 的作者＋摘要重複（使用者回饋：點開第一項不要又是主留言）。
    if (!compact) {
      const meta = el('div', 'pc-ci-meta');
      const an = el('span', 'pc-ci-author'); an.textContent = c.authorName;
      const at = el('span', 'pc-ci-time');
      at.textContent = timeAgo(c.createdAt) + (c.edited ? ' · 已編輯' : '');
      meta.appendChild(an); meta.appendChild(at);
      bodyEl.appendChild(meta);

      txtEl = el('p', 'pc-ci-text'); txtEl.innerHTML = linkify(c.body, peopleList().map(p => p.name));
      bodyEl.appendChild(txtEl);
    }

    // Emoji reactions row (any logged-in user)
    if (onReact) bodyEl.appendChild(buildReactions(c, onReact));

    const acts = el('div', 'pc-ci-actions');

    // Resolve / Unresolve toggle (root comments only) — D1: root 可 resolve 也可 unresolve
    if (isRootComment && onResolve) {
      const resolveBtn = el('button', 'pc-ci-action resolve');
      resolveBtn.textContent = c.resolved ? '↩ 取消解決' : '✓ Resolve';
      resolveBtn.onclick = async () => {
        await onResolve(!c.resolved);
        if (onUpdated) onUpdated();
      };
      acts.appendChild(resolveBtn);
      if (c.resolved && c.resolvedBy) {
        const by = el('span', 'pc-ci-resolved-by');
        by.textContent = `由 ${c.resolvedBy} 解決`;
        acts.appendChild(by);
      }
    }



    // Reply (any logged-in user) — opens inline reply box; used by note/eng threads
    if (onReply && currentUser) {
      const replyBtn = el('button', 'pc-ci-action');
      replyBtn.textContent = '↩ 回覆';
      replyBtn.onclick = () => {
        if (bodyEl.querySelector('.pc-reply-box')) return;
        const box = el('div', 'pc-reply-box');
        const rta = el('textarea', 'pc-note-textarea', { placeholder: '回覆…（@ 可標記人）' });
        attachMentions(rta);
        const send = el('button', 'pc-note-submit'); send.textContent = '送出';
        const cancel = el('button', 'pc-btn-cancel'); cancel.textContent = '取消';
        cancel.style.cssText = 'margin-left:4px;font-size:11px;padding:4px 8px;';
        const row = el('div', ''); row.style.cssText = 'display:flex;gap:6px;margin-top:6px;';
        row.appendChild(send); row.appendChild(cancel);
        box.appendChild(rta); box.appendChild(row); bodyEl.appendChild(box);
        cancel.onclick = () => box.remove();
        send.onclick = async () => {
          const b = rta.value.trim(); if (!b) return; send.disabled = true;
          await onReply(b); box.remove();
          if (onUpdated) onUpdated();
        };
        rta.focus();
      };
      acts.appendChild(replyBtn);
    }

    // Edit (own comments only) + Delete (own replies only)
    if (currentUser && c.authorUid === currentUser.uid) {
      if (!compact) {
      const editBtn = el('button', 'pc-ci-action');
      editBtn.textContent = '編輯';
      editBtn.onclick = () => {
        txtEl.style.display = 'none';
        acts.style.display = 'none';
        const ta = el('textarea', 'pc-note-textarea');
        ta.value = c.body;
        ta.style.cssText = 'margin-top:6px;';
        const saveBtn = el('button', 'pc-note-submit');
        saveBtn.textContent = '儲存';
        const cancelEdit = el('button', 'pc-btn-cancel');
        cancelEdit.style.cssText = 'margin-left:4px;font-size:11px;padding:4px 8px;';
        cancelEdit.textContent = '取消';
        const row = el('div', '');
        row.style.cssText = 'display:flex;gap:6px;margin-top:6px;';
        row.appendChild(saveBtn);
        row.appendChild(cancelEdit);
        bodyEl.appendChild(ta);
        bodyEl.appendChild(row);

        cancelEdit.onclick = () => {
          ta.remove(); row.remove();
          txtEl.style.display = '';
          acts.style.display = '';
        };
        saveBtn.onclick = async () => {
          const newBody = ta.value.trim();
          if (!newBody) return;
          saveBtn.disabled = true;
          if (onEdit) await onEdit(newBody);
          if (onUpdated) onUpdated();
        };
        ta.focus();
      };
      acts.appendChild(editBtn);
      }

      // Delete — Figma-style: replies delete themselves; root deletes the whole thread (with confirm)
      const delBtn = el('button', 'pc-ci-action');
      delBtn.textContent = '刪除';
      delBtn.onclick = async () => {
        if (isRootComment) {
          if (!confirm('確定要刪除這個 thread 嗎？\n此 thread 的所有留言都會被刪除，且無法復原。')) return;
          if (onDeleteThread) await onDeleteThread();
          else if (onDelete) await onDelete();
        } else {
          if (!confirm('刪除這則留言？')) return;
          if (onDelete) await onDelete();
        }
        if (onUpdated) onUpdated();
      };
      acts.appendChild(delBtn);
    }

    bodyEl.appendChild(acts);
    // 決議（採用/不採用/待議）已從留言 overlay 移除 → 只在 report.html 操作。

    item.appendChild(bodyEl);
    return item;
  }

  function renderThread(commentId, onUpdated) {
    const threadComments = comments.filter(
      c => c.id === commentId || c.parentId === commentId
    );
    if (!threadComments.length) return null;

    const div = el('div', 'pc-thread');
    threadComments.forEach(c => {
      div.appendChild(buildCommentItem(c, c.id === commentId, {
        onResolve: resolved => store.update(c.id, resolvePayload(resolved)),
        onDelete:  ()       => store.remove(c.id),
        onDeleteThread: ()  => Promise.all(threadComments.map(t => store.remove(t.id))),
        onEdit:    body     => store.update(c.id, { body, edited: true }),
        onReact:   r        => store.update(c.id, { reactions: r }),
        onUpdated,
      }));
    });
    return div;
  }

  function positionPopover(popEl, cx, cy) {
    const vw = window.innerWidth, vh = window.innerHeight;
    const pw = popEl.offsetWidth || 268, ph = popEl.scrollHeight || 200;
    let left = cx + 10, top = cy - 10;
    if (left + pw > vw - 10) left = cx - pw - 10;
    if (left < 10) left = 10;
    if (top + ph > vh - 10) top = vh - ph - 10;
    if (top < 10) top = 10;
    popEl.style.left = `${left}px`;
    popEl.style.top  = `${top}px`;
  }

  // ── Render Annotations ───────────────────────────────────────────────────────────
  function renderAnnotations() {
    const overlay = document.getElementById('pc-overlay');
    if (!overlay) { console.warn('[pc] renderAnnotations: overlay not found'); return; }
    refreshScrollEl();

    overlay.querySelectorAll('.pc-annotation').forEach(p => { p.remove(); });
    const screenId = getScreenId();
    const positional = comments
      .filter(c => c.type === 'positional' && c.screenId === screenId && !c.parentId)
      .map(c => {
        const at = pinPosition(c, overlay);
        return at ? { ...c, x: at.x, y: at.y } : null;
      })
      .filter(Boolean);
    console.log('[pc] renderAnnotations screenId=', screenId, 'total comments=', comments.length, 'positional this screen=', positional.length);

    positional.forEach((c) => {
      const threadCount = 1 + comments.filter(r => r.parentId === c.id).length;
      const scale = Math.min(1 + Math.log2(threadCount) * 0.3, 2.2).toFixed(2);

      const annotationEl = el('div', `pc-annotation${c.resolved ? ' resolved' : ''}`);
      annotationEl.dataset.commentId = c.id;
      const scrollTop = getScrollTop();
      const overlayH  = overlay.offsetHeight || 1;
      const visualY   = c.y - (scrollTop / overlayH * 100);
      // [ADD 2026-06-16] clipToScrollContainer：annotation 捲出 scrollContainer 可視範圍就整個隱藏（不夾邊緣）。
      // annotation 的視窗 Y = overlay 頂 + visualY% × overlayH；落在 scrollContainer rect 之外（上方被 header
      // 蓋住、或下方捲出）就 skip 不畫。找留言改用「全部留言」清單跳回。
      if (clipToScrollContainer && _scrollEl) {
        const scRect = _scrollEl.getBoundingClientRect();
        const oRect  = overlay.getBoundingClientRect();
        const annotationWinY = oRect.top + (visualY / 100) * overlayH;
        if (annotationWinY < scRect.top || annotationWinY > scRect.bottom) return; // 出可視區 → 不顯示
      }
      const safeMin   = 14 / overlayH * 100;
      const safeMax   = 100 - safeMin;
      const isEdge    = !clipToScrollContainer && (visualY < 0 || visualY > 100);
      const annotationVisualY = isEdge ? Math.max(safeMin, Math.min(safeMax, visualY)) : visualY;
      if (isEdge) annotationEl.classList.add('pc-annotation-edge', visualY < 0 ? 'pc-annotation-edge-top' : 'pc-annotation-edge-bottom');
      annotationEl.style.left = `${c.x}%`;
      annotationEl.style.top  = `${annotationVisualY}%`;
      annotationEl.style.setProperty('--pc-annotation-scale', scale);
      const label = el('span', 'pc-annotation-label');
      // 方案 C 對話泡：icon 放固定寬度框 → 💬(未解決)/✓(已解決) 同寬，兩種 annotation 尺寸一致
      label.innerHTML = '<span class="pc-annotation-ic">' + (c.resolved ? '✓' : '💬') + '</span>' + threadCount;
      annotationEl.appendChild(label);

      annotationEl.addEventListener('click', e => {
        e.stopPropagation();
        if (justDragged) return;
        if (pop.id === c.id) { closeAllPopovers(); return; }
        showThreadPopover(e.clientX, e.clientY, c.id);
      });

      // Long-press (500 ms) to enter drag mode — own unresolved annotations only.
      // 用 Pointer Events + setPointerCapture：游標脫離 annotation（hover 放大造成）也抓得住，
      // 不再因 mouseleave 取消長按。press 期間加 .pressing 停用 hover 放大穩住游標。
      if (currentUser && c.authorUid === currentUser.uid && !c.resolved) {
        let pressTimer = null;
        const startPress = () => {
          annotationEl.classList.add('pressing');
          pressTimer = setTimeout(() => {
            pressTimer = null;
            movingAnnotationId = c.id;
            isDragging = true;
            dragAnnotationEl = annotationEl;
            closeAllPopovers();
            annotationEl.classList.remove('pressing');
            annotationEl.classList.add('moving');
            document.body.classList.add('pc-dragging');
            addDragListeners();
          }, 500);
        };
        const cancelPress = () => {
          if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
          annotationEl.classList.remove('pressing');
        };
        annotationEl.addEventListener('pointerdown', e => {
          if (e.button != null && e.button > 0) return;   // 僅主鍵 / 觸控
          e.preventDefault();
          try { annotationEl.setPointerCapture(e.pointerId); } catch (_) {}
          startPress();
        });
        annotationEl.addEventListener('pointerup', cancelPress);
        annotationEl.addEventListener('pointercancel', cancelPress);
        // press 階段（尚未進 drag）明顯移動 → 視為滑動，取消長按
        annotationEl.addEventListener('pointermove', e => {
          if (pressTimer && (Math.abs(e.movementX) > 4 || Math.abs(e.movementY) > 4)) cancelPress();
        });
      }

      overlay.appendChild(annotationEl);
    });
  }

  function showThreadPopover(clientX, clientY, commentId) {
    closeAllPopovers();
    pop.id = commentId;

    const rootC = comments.find(c => c.id === commentId);
    const popEl = el('div', 'pc-popover' + (rootC?.resolved ? ' resolved' : ''));
    pop.el = popEl;

    const closeBtn = el('button', 'pc-popover-close');
    closeBtn.style.marginLeft = 'auto';
    closeBtn.textContent = '✕';
    closeBtn.onclick = closeAllPopovers;
    const hdr = el('div', 'pc-popover-header');
    hdr.appendChild(closeBtn);
    popEl.appendChild(hdr);

    function refreshThread() {
      const existing = popEl.querySelector('.pc-thread');
      if (existing) existing.remove();
      const t = renderThread(commentId, refreshThread);
      if (t) {
        const ta = popEl.querySelector('.pc-textarea');
        ta ? popEl.insertBefore(t, ta) : popEl.appendChild(t);
      }
    }

    const thread = renderThread(commentId, refreshThread);
    if (thread) popEl.appendChild(thread);

    if (currentUser) {
      const ta = el('textarea', 'pc-textarea', { placeholder: '回覆…（@ 可標記人）', rows: '2' });
      attachMentions(ta);
      ta.style.minHeight = '52px';
      popEl.appendChild(ta);
      const actions = el('div', 'pc-popover-actions');
      const submitBtn = el('button', 'pc-btn-submit', { disabled: '' });
      submitBtn.textContent = '回覆';
      ta.addEventListener('input', () => { submitBtn.disabled = !ta.value.trim(); });
      submitBtn.onclick = async () => {
        const body = ta.value.trim();
        if (!body) return;
        const parent = comments.find(c => c.id === commentId);
        await store.save({
          type: 'positional',
          screenId: getScreenId(),
          // 沿用 parent 的位置。parent 可能只有 selector 沒有座標（從別處搬過來的
          // 留言），這時寫 0/0 會變成一組「錨在左上角」的假座標——畫面看不出來
          // （回覆有 parentId 不畫 pin），但讀資料的人會被騙。
          ...(parent?.x != null ? { x: parent.x, y: parent.y } : {}),
          ...(parent?.selector ? { selector: parent.selector } : {}),
          parentId: commentId,
          body,
          authorUid: currentUser.uid,
          authorName: currentUser.displayName || currentUser.email,
          authorPhoto: currentUser.photoURL || '',
          resolved: false,
          // 刻意**不**帶 filedAt：回覆是討論串裡的對話，抽出來會變成一張沒有上下文
          // 的卡片。真的有新問題時使用者會另外開一則留言，那則才有自己的位置。
        });
        // #4：回覆後保持 popover 開著（像對話 thread），清空輸入方便連續回覆。
        // 不再 closeAllPopovers()——snapshot handler 會自動把新回覆刷進 thread，
        // 這裡先本地 refresh 給即時回饋。
        ta.value = '';
        submitBtn.disabled = true;
        refreshThread();
      };
      actions.appendChild(submitBtn);
      popEl.appendChild(actions);
    }

    document.body.appendChild(popEl);
    positionPopover(popEl, clientX, clientY);
  }

  // ── Firestore Subscription ─────────────────────────────────────────────────
  function subscribe() {
    if (unsub) { unsub(); unsub = null; }
    // 登入才能看留言。啟動和換頁都會走到這裡，登入後 onAuthStateChanged 會再叫一次。
    if (!currentUser) return;

    const mode = getMode();
    let q;

    if (mode === 'eng') {
      q = store.query(fb.where('type', '==', 'note'));
    } else {
      const screenId = getScreenId();
      q = store.query(fb.where('screenId', '==', screenId));
    }

    console.log('[pc] subscribe() screenId=', getScreenId(), 'mode=', mode);
    unsub = store.subscribe(q, incoming => {
      console.log('[pc] snapshot fired:', incoming.length, 'docs');
      const sorted = [...incoming].sort(
        (a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0)
      );

      if (mode === 'eng') {
        comments = [
          ...comments.filter(c => c.type !== 'note'),
          ...sorted,
        ];
      } else {
        const screenId = getScreenId();
        comments = [
          ...comments.filter(c => c.screenId !== screenId),
          ...sorted,
        ];
      }

      renderAnnotations();
      noteModule.refresh({ updateThreads: true });

      if (pop.id && pop.el) {
        const thread = pop.el.querySelector('.pc-thread');
        if (thread) {
          const newThread = renderThread(pop.id);
          if (newThread) thread.replaceWith(newThread);
        }
      }
    }, err => {
      console.warn('[prototype-comments] snapshot error:', err);
    });
  }

  // ── Global Panel Subscription ─────────────────────────────────────────────
  function subscribeAll() {
    if (panel.unsub) { panel.unsub(); panel.unsub = null; }
    panel.unsub = store.subscribe(store.query(), incoming => {
      allComments = [...incoming].sort(
        (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
      );
      if (panel.open) renderPanel();
      updatePanelBadge();
    }, err => console.warn('[pc] subscribeAll error:', err));
  }

  function updatePanelBadge() {
    const btn = document.getElementById('pc-panel-btn');
    if (!btn) return;
    const n = allComments.filter(c => !c.parentId && !c.resolved).length;
    btn.textContent = n > 0 ? `📋 全部留言 (${n})` : '📋 全部留言';
  }

  // ── Global Comment Panel ───────────────────────────────────────────────────
  function buildPanel() {
    if (document.getElementById('pc-panel')) return;
    const p = el('div', 'pc-panel');
    p.id = 'pc-panel';
    document.body.appendChild(p);
    panel.el = p;
  }

  function openPanel() {
    buildPanel();
    panel.open = true;
    panel.el.classList.add('open');
    renderPanel();
  }

  function closePanel() {
    panel.open = false;
    if (panel.el) panel.el.classList.remove('open');
  }

  // Expand a note thread inside the panel. B10: root 的控制項（reactions／resolve／回覆／
  // 決議）放到 panel item 本身（最外層）；下方展開區只列「回覆（replies）」，不再把 root
  // 渲成一張獨立卡 → 解決「點開後第一則留言又出現一次」。
  // 控制項包一層 .pc-panel-root-ctrl：item.onclick 的 guard 會略過它，避免點 resolve／回覆／
  // 決議時誤觸發 item 的展開 toggle。
  function renderExpandedNote(item, root) {
    const key = root.noteKey;
    const all = allComments.filter(x => x.type === 'note' && x.noteKey === key);
    const replies = all.filter(x => x.parentId === root.id)
      .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
    const saveReply = body => store.save({
      type: 'note', screenId: root.screenId, noteKey: key, noteTag: root.noteTag, noteText: root.noteText,
      parentId: root.id, body,
      authorUid: currentUser.uid, authorName: currentUser.displayName || currentUser.email,
      authorPhoto: currentUser.photoURL || '', resolved: false,
    });

    const ctrl = el('div', 'pc-panel-root-ctrl');
    ctrl.appendChild(buildCommentItem(root, true, {
      compact: true,
      onResolve: r => store.update(root.id, resolvePayload(r)),
      onDelete:  () => store.remove(root.id),
      onDeleteThread: () => Promise.all(
        all.filter(x => x.id === root.id || x.parentId === root.id).map(t => store.remove(t.id))),
      onEdit:    b => store.update(root.id, { body: b, edited: true }),
      onReact:   r => store.update(root.id, { reactions: r }),
      onReply:   currentUser ? saveReply : null,
      onUpdated: renderPanel,
    }));
    item.appendChild(ctrl);

    if (replies.length) {
      const inline = el('div', 'pc-panel-inline-thread');
      const ind = el('div', 'pc-note-replies');
      replies.forEach(r => { ind.appendChild(buildCommentItem(r, false, {
        onDelete: () => store.remove(r.id),
        onEdit:   b => store.update(r.id, { body: b, edited: true }),
        onReact:  rr => store.update(r.id, { reactions: rr }),
        // D1: replies 不可再回覆 — 不傳 onReply
        onUpdated: renderPanel,
      })); });
      inline.appendChild(ind);
      item.appendChild(inline);
    }
  }

  function renderPanel() {
    if (!panel.el) return;
    panel.el.innerHTML = '';

    const hdr = el('div', 'pc-panel-header');
    const title = el('span', 'pc-panel-title'); title.textContent = '💬 全部留言';
    const closeBtn = el('button', 'pc-popover-close');
    closeBtn.textContent = '✕'; closeBtn.onclick = closePanel;
    hdr.appendChild(title); hdr.appendChild(closeBtn);
    panel.el.appendChild(hdr);

    const tabs = el('div', 'pc-panel-tabs');
    [['all', '全部'], ['open', '未解決'], ['resolved', '已解決']].forEach(([f, label]) => {
      const tab = el('button', `pc-panel-tab${panel.filter === f ? ' active' : ''}`);
      tab.textContent = label;
      tab.onclick = () => { panel.filter = f; renderPanel(); };
      tabs.appendChild(tab);
    });
    panel.el.appendChild(tabs);

    // Search box (Figma-style)
    const searchWrap = el('div', 'pc-panel-search');
    const searchInput = el('input', 'pc-panel-search-input', { type: 'text', placeholder: '🔍 搜尋留言、作者、tag、畫面…' });
    searchInput.value = panel.search || '';
    let composing = false;
    searchInput.addEventListener('compositionstart', () => { composing = true; });
    searchInput.addEventListener('compositionend', () => {
      composing = false; panel.search = searchInput.value; renderPanelList();
    });
    searchInput.oninput = () => {
      if (composing) return;            // mid-IME composition (注音/拼音) — don't re-filter yet
      panel.search = searchInput.value;
      renderPanelList();                // re-render ONLY the list → input element survives, IME intact
    };
    searchWrap.appendChild(searchInput);
    panel.el.appendChild(searchWrap);

    // Tag filter chips (clickable) + sort button — kept visually separate from status tabs
    const toolbar = el('div', 'pc-panel-toolbar');
    const chipsWrap = el('div', 'pc-panel-tagchips');
    // Type filter: 標註 (positional annotations) vs 規格 (note comments)。tag 名稱按「留言貼在哪」命名，
    //   不綁「誰留的」——positional annotation=畫面上隨手標一點(標註)；note=針對規格說明清單某條(規格)。
    [['all', '全部項目'], ['design', '📍 標註'], ['eng', '📋 規格']].forEach(([t, label]) => {
      const chip = el('button', `pc-panel-tagchip pc-panel-typechip${panel.typeFilter === t ? ' active' : ''}`);
      chip.textContent = label;
      chip.onclick = () => { panel.typeFilter = t; renderPanel(); };
      chipsWrap.appendChild(chip);
    });
    const tags = [...new Set(allComments.filter(c => !c.parentId && c.noteTag).map(c => c.noteTag))];
    tags.forEach(t => {
      const chip = el('button', `pc-panel-tagchip${panel.tagFilter === t ? ' active' : ''}`);
      chip.textContent = '#' + t;
      chip.onclick = () => { panel.tagFilter = panel.tagFilter === t ? null : t; renderPanel(); };
      chipsWrap.appendChild(chip);
    });
    toolbar.appendChild(chipsWrap);
    const sortBtn = el('button', 'pc-panel-sort');
    sortBtn.textContent = panel.sort === 'old' ? '↑ 最舊優先' : '↓ 最新優先';
    sortBtn.title = '切換排序';
    sortBtn.onclick = () => { panel.sort = panel.sort === 'old' ? 'new' : 'old'; renderPanel(); };
    toolbar.appendChild(sortBtn);
    panel.el.appendChild(toolbar);

    panel.listEl = el('div', 'pc-panel-list');
    panel.el.appendChild(panel.listEl);
    renderPanelList();
  }

  // Re-renders ONLY the list portion. Called on every search keystroke so the
  // search <input> element is never destroyed mid-IME-composition (注音 bug fix).
  function renderPanelList() {
    const list = panel.listEl;
    if (!list) return;
    list.innerHTML = '';

    const annotationNums = {};
    [...allComments]
      .filter(c => !c.parentId && c.type === 'positional')
      .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0))
      .forEach(c => {
        if (!annotationNums[c.screenId]) annotationNums[c.screenId] = {};
        annotationNums[c.screenId][c.id] = Object.keys(annotationNums[c.screenId]).length + 1;
      });

    const q = (panel.search || '').trim().toLowerCase();
    const roots = allComments.filter(c => !c.parentId && (
      panel.filter === 'all'      ? true :
      panel.filter === 'open'     ? !c.resolved :
      /* resolved */                 c.resolved
    )).filter(c => !panel.tagFilter || c.noteTag === panel.tagFilter)
      .filter(c => panel.typeFilter === 'all' ? true :
                   panel.typeFilter === 'design' ? c.type === 'positional' :
                   /* eng */ c.type === 'note')
      .filter(c => {
        if (!q) return true;
        return [c.body, c.authorName, c.noteTag, c.noteText, c.screenId]
          .filter(Boolean).join(' ').toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0, tb = b.createdAt?.toMillis?.() ?? 0;
        return panel.sort === 'old' ? ta - tb : tb - ta;
      });

    if (!roots.length) {
      const empty = el('div', 'pc-panel-empty');
      empty.textContent =
        q                           ? '找不到符合的留言' :
        panel.filter === 'open'     ? '沒有未解決的留言 🎉' :
        panel.filter === 'resolved' ? '還沒有已解決的留言' : '還沒有留言';
      list.appendChild(empty);
    } else {
      roots.forEach(c => {
        const item = el('div', `pc-panel-item${c.resolved ? ' resolved' : ''}`);
        if (c.type === 'note') {
          // Note/eng comment 點擊行為：noteJump=false(截圖版) → inline 展開討論串(reliable)；
          //   noteJump=true(live overlay) → 跳到該 note（navigateToComment 會發 pc:note-jump 開抽屜）。
          item.onclick = (e) => {
            // 點最外層控制項(.pc-panel-root-ctrl) 或回覆區(.pc-panel-inline-thread) 內 → 不要 toggle 收合
            if (e.target.closest('.pc-panel-inline-thread, .pc-panel-root-ctrl')) return;
            if (noteJump) { navigateToComment(c); return; }
            panel.expandedNote = panel.expandedNote === c.noteKey ? null : c.noteKey;
            renderPanel();
          };
        } else {
          item.onclick = () => navigateToComment(c);
        }

        const topRow = el('div', 'pc-panel-top-row');
        const modeChip = el('span', 'pc-panel-chip');
        if (c.type === 'note') {
          modeChip.textContent = '📋 規格';
          modeChip.style.cssText = 'background:rgba(99,102,241,.12);color:#6366f1;';
        } else {
          modeChip.textContent = '📍 標註';
        }
        topRow.appendChild(modeChip);
        if (c.type === 'note' && c.noteTag) {
          const tagChip = el('span', 'pc-panel-chip'); tagChip.textContent = c.noteTag;
          topRow.appendChild(tagChip);
        } else if (c.type === 'positional') {
          if (c.screenId) {
            const chip = el('span', 'pc-panel-chip'); chip.textContent = c.screenId;
            topRow.appendChild(chip);
          }
          if (annotationNums[c.screenId]?.[c.id]) {
            const num = el('span', 'pc-panel-num');
            num.textContent = `#${annotationNums[c.screenId][c.id]}`;
            topRow.appendChild(num);
          }
        }
        if (c.resolved) {
          const rb = el('span', 'pc-panel-resolved-badge');
          rb.textContent = c.resolvedBy ? `✓ ${c.resolvedBy} 已解決` : '✓ 已解決';
          topRow.appendChild(rb);
        }
        const at = el('span', 'pc-ci-time'); at.textContent = timeAgo(c.createdAt);
        topRow.style.flex = '1';
        at.style.marginLeft = 'auto';
        topRow.appendChild(at);
        item.appendChild(topRow);

        const authorRow = el('div', 'pc-panel-meta');
        if (c.authorPhoto) {
          const av = el('img', 'pc-ci-avatar', { src: c.authorPhoto, alt: '' });
          authorRow.appendChild(av);
        }
        const an = el('span', 'pc-ci-author'); an.textContent = c.authorName || '匿名';
        authorRow.appendChild(an);
        item.appendChild(authorRow);

        const txt = el('p', 'pc-panel-excerpt');
        txt.textContent = (c.body || '').slice(0, 60) + ((c.body || '').length > 60 ? '…' : '');
        item.appendChild(txt);

        const replies = allComments.filter(r => r.parentId === c.id).length;
        if (replies > 0) {
          const rc = el('span', 'pc-panel-reply-count');
          rc.textContent = `↩ ${replies} 則回覆`;
          item.appendChild(rc);
        }

        // Inline-expanded note thread (B10: 控制項在 item 最外層、展開區只列回覆)
        if (c.type === 'note' && panel.expandedNote === c.noteKey) {
          renderExpandedNote(item, c);
        }

        list.appendChild(item);
      });
    }
  }

  async function navigateToComment(comment) {
    closePanel();
    // B6: 只有換頁才走 navigate；同頁也讓出一個 tick 對齊時序（避免同步路徑下
    //     剛開的 popover 被同一輪事件處理清掉），確保已在該頁時仍能「跳出來」
    const onOtherScreen = navigateTo && comment.screenId && comment.screenId !== getScreenId();
    if (onOtherScreen) navigateTo(comment.screenId);
    await new Promise(r => setTimeout(r, onOtherScreen ? 150 : 0));

    if (comment.type === 'note' && comment.noteKey) {
      // [ADD 2026-06-16] live overlay：note 在 React 抽屜（keepMounted 但視覺關閉）。發事件讓
      //   consumer 開抽屜，pc.js 再捲到對應 row 並開討論串。截圖版用不到 noteJump（走 inline 展開），
      //   此分支不會被觸發，故只在 noteJump 時 dispatch。
      if (noteJump) {
        document.dispatchEvent(new CustomEvent('pc:note-jump', { detail: {
          screenId: comment.screenId, noteKey: comment.noteKey,
          noteTag: comment.noteTag, noteText: comment.noteText,
        } }));
      }
      // 找對應 .eng-note-row。開抽屜 + screen-change 重新注入(💬 按鈕)有時序，按鈕未必馬上在 →
      // 輪詢（最多 ~660ms）等 row 帶 .pc-note-comment-btn 後再捲動 + 開討論串。
      const findRow = () => {
        for (const row of document.querySelectorAll('[data-pc-injected]')) {
          if (noteKey(row.dataset.pcTag || '', row.dataset.pcText || '') === comment.noteKey) return row;
        }
        return null;
      };
      for (let i = 0; i < 11; i++) {
        const row = findRow();
        if (row && row.querySelector('.pc-note-comment-btn')) {
          row.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const thread = row.nextElementSibling;
          const isOpen = thread?.classList.contains('pc-note-thread') && thread.classList.contains('open');
          if (!isOpen) row.querySelector('.pc-note-comment-btn')?.click(); // toggle：未開(含尚未建立)就開
          return;
        }
        await new Promise(r => setTimeout(r, 60));
      }
      return;
    }

    const overlay = document.getElementById('pc-overlay');
    if (overlay && comment.x != null) {
      // B6: 高亮該 annotation 讓留言「跳出來」（同頁無換頁動畫時的視覺回饋）
      const annotationEl = overlay.querySelector(`.pc-annotation[data-comment-id="${comment.id}"]`);
      if (annotationEl) {
        annotationEl.classList.remove('pc-annotation-flash');
        void annotationEl.offsetWidth;            // reflow → 重新觸發 animation
        annotationEl.classList.add('pc-annotation-flash');
        setTimeout(() => annotationEl.classList.remove('pc-annotation-flash'), 1300);
      }
      const rect = overlay.getBoundingClientRect();
      const cx = rect.left + (comment.x / 100) * rect.width;
      const cy = rect.top  + (comment.y / 100) * rect.height - getScrollTop();
      showThreadPopover(cx, cy, comment.id);
    }
  }

  // ── Note Module (lazy init after store is ready) ───────────────────────────
  const noteModule = createNoteModule({
    store,
    getCurrentUser: () => currentUser,
    attachMentions,
    getScreenId,
    engNoteSelector,
    getComments:    () => comments,
    noteKey,
    el,
    timeAgo,
    buildCommentItem,
  });

  // ── Screen-change listener ─────────────────────────────────────────────────
  document.addEventListener('pc:screen-change', ({ detail }) => {
    setCommentMode(false);
    closeAllPopovers();
    setTimeout(() => {
      mountOverlay();
      renderAnnotations();
      noteModule.injectAll();
    }, 30);
    subscribe();
  });

  // ── Demo-end listener ──────────────────────────────────────────────────────
  // demo 導覽（react-joyride）會 scrollIntoView 捲動容器；關掉 demo 時 consumer dispatch
  // pc:demo-end → 重抓 scrollEl + 重錨標註，避免標註用到過時 scrollTop 跟著捲動飄走。
  document.addEventListener('pc:demo-end', () => {
    refreshScrollEl();
    renderAnnotations();
  });

  // ── 全域捲動防呆（不需 consumer 配合，純 pc.js 自癒）──────────────────────────
  // 用 capture 階段攔「任何元件」的捲動（含 demo 的 scrollIntoView、demo 關閉後捲動容器被
  // 換掉的情況）→ rAF throttle 後重算標註位置。renderAnnotations 內會 refreshScrollEl，
  // 偵測到舊 _scrollEl 已脫離 DOM 就重綁到新容器 → 標註不會在 demo 跑完關掉後跟著捲動飄走，
  // 即使 app 端沒 dispatch pc:demo-end（舊版 DemoMode）也能自動修正。
  let _scrollRaf = false;
  document.addEventListener('scroll', () => {
    if (_scrollRaf) return;
    _scrollRaf = true;
    requestAnimationFrame(() => { _scrollRaf = false; renderAnnotations(); });
  }, true);

  const observer = new MutationObserver(() => {
    if (!document.getElementById('pc-overlay')) mountOverlay();
    noteModule.injectAll();
    noteModule.refresh();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  // ── Auth State ─────────────────────────────────────────────────────────────
  fb.onAuthStateChanged(auth, user => {
    currentUser = user;
    console.log('[pc] auth state:', user ? `logged in as ${user.email}` : 'not logged in');
    renderAuthBar(user);
    if (user) {
      subscribe();
      subscribeAll();
      buildPanel();
    } else {
      if (unsub)       { unsub();         unsub       = null; }
      if (panel.unsub) { panel.unsub();   panel.unsub = null; }
      comments    = [];
      allComments = [];
      closePanel();
      // 已經畫出來的留言也要清掉：登出後不再訂閱，不會有下一次 snapshot 來蓋掉它。
      closeAllPopovers();
      document.querySelectorAll('.pc-reaction-users, .pc-mention-pop').forEach(e => { e.remove(); });
      if (panel.el) panel.el.replaceChildren();
      noteModule.refresh({ updateThreads: true });
      renderAnnotations();
    }
  });

  // ── 繪圖標注入口（localhost-gated，懶載入）──────────────────────────────────
  // 線上(非 localhost)完全不掛 → 部署站行為不變。本機掛一顆獨立浮鈕（不放 auth bar，
  // 因 auth bar 每次登入態變動會 innerHTML='' 清空；繪圖也不需登入）。
  let _draw = null; // 懶載入 handle：首點才 initDrawLayer，後續點重新進 draw。
  function mountDrawLauncher() {
    if (!shouldEnableDraw(enableDraw, location.hostname)) return;
    if (document.getElementById('pc-draw-launch')) return;
    const btn = document.createElement('button');
    btn.id = 'pc-draw-launch';
    btn.textContent = '✏️ 繪圖';
    btn.title = '繪圖標注（本機）';
    // 貼左下：auth bar 浮底角、draw 工具列浮底中，彼此不撞。樣式對齊 .pc-draw-toolbar 深色藥丸。
    btn.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483600;'
      + 'background:#1e1e1e;color:#fff;border:none;border-radius:20px;'
      + 'padding:8px 14px;font-size:13px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.3)';
    btn.addEventListener('click', () => {
      try {
        if (!_draw) {
          _draw = initDrawLayer(document.querySelector(designTarget) || document.body, { projectId });
        }
        _draw.setMode('draw');
      } catch (e) {
        console.error('[prototype-comments] draw-layer 啟動失敗（不影響留言系統）:', e);
      }
    });
    document.body.appendChild(btn);
  }

  // ── Bootstrap ─────────────────────────────────────────────────────────────
  mountAuthBar();
  mountOverlay();
  mountDrawLauncher();

  subscribe();

  setTimeout(() => noteModule.injectAll(), 200);

  document.addEventListener('click', e => {
    if (pop.el && !pop.el.contains(e.target)) {
      const isAnnotation = e.target.closest('.pc-annotation');
      if (!isAnnotation) { annotation.current = null; closeAllPopovers(); }
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && (movingAnnotationId || isDragging)) cancelMovingAnnotation();
    // C：快速切換留言模式（用 e.code 對抗注音/IME；打字中與含修飾鍵時不攔）。
    const tag = (e.target && e.target.tagName) || '';
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable);
    if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.code === 'KeyC' && currentUser) {
      e.preventDefault();
      setCommentMode(!commentMode);
    }
  });

  return {
    setCommentMode,
    getComments: () => comments,
    subscribe,
  };
}

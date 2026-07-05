'use client';

import { useEffect } from 'react';

export default function Home() {
  useEffect(() => {
    // ── State ──────────────────────────────────────────────────────────────
    // eslint-disable-next-line prefer-const
    let TASKS: Record<string, unknown>[] = [];
    let selectedTaskId = '';
    let rightTab = 'kit';

    // ── Helpers ──────────────────────────────────────────────────────────
    function statusLabel(s: string) { return ({ designing:'設計中', trialing:'試行中', operating:'運用中' } as Record<string,string>)[s] || s; }
    function statusTone(s: string)  { return ({ designing:'neutral', trialing:'info', operating:'success' } as Record<string,string>)[s] || 'neutral'; }
    function ownerLabel(o: string)  { return ({ human:'人間主導', ai_assisted:'AI補助', ai_led:'AI主導' } as Record<string,string>)[o] || o; }
    function changeTone(c: string)  { return ({ new:'added', removed:'deleted', changed:'info', merged:'warning', unchanged:'neutral' } as Record<string,string>)[c] || 'neutral'; }
    function changeLabel(c: string) { return ({ new:'新設', removed:'廃止', changed:'変更', merged:'統合' } as Record<string,string>)[c] || ''; }
    function stageToPhase(s: number) { return s <= 3 ? 1 : s <= 7 ? 2 : 3; }
    function getTask(id: string) { return TASKS.find((t: Record<string, unknown>) => t.id === id); }

    function pill(text: string, tone: string, isActive: boolean, isClickable = false, extra = '') {
      const cls = ['pill','sm', tone||'neutral', isActive?'active':'', isClickable?'clickable':''].filter(Boolean).join(' ');
      return `<span class="${cls}" ${extra}>${text}</span>`;
    }

    // ── Render: Left pane ────────────────────────────────────────────────
    function renderTaskList() {
      const wrap = document.getElementById('task-list');
      if (!wrap) return;
      let html = `<div class="section-label">タスク一覧（${TASKS.length}件）</div>`;
      TASKS.forEach((t: Record<string, unknown>) => {
        const sel = t.id === selectedTaskId;
        html += `
          <div class="task-card${sel?' selected':''}"
               draggable="true" data-task-id="${t.id}"
               ondragstart="window.__onDragStart(event)"
               ondragover="window.__onDragOver(event)"
               ondragleave="window.__onDragLeave(event)"
               ondragend="window.__onDragEnd(event)"
               ondrop="window.__onDrop(event)"
               onclick="window.__selectTask('${t.id}')">
            <div class="task-card-body">
              <div class="task-card-title">${t.title}</div>
            </div>
            <div class="task-card-status">
              ${pill(statusLabel(t.status as string), statusTone(t.status as string), sel)}
              <button class="task-delete-btn" title="削除" onclick="event.stopPropagation();window.__deleteTask('${t.id}')">✕</button>
            </div>
          </div>`;
      });
      wrap.innerHTML = html;
    }

    // ── メッセージ整形（改行・マークダウン→HTML） ───────────────────────────
    function formatMessage(text: string): string {
      if (!text) return '';
      // 既にHTMLタグが含まれている場合はそのまま
      if (/<(div|button|strong|hr|br)\b/.test(text)) return text;
      return text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/\n/g, '<br>');
    }

    // ── 過去のアクションボックスを削除（新メッセージ追加前に呼ぶ） ──────────
    function clearActionBoxes() {
      document.getElementById('chat-body')?.querySelectorAll('.action-box').forEach(el => el.remove());
    }

    // ── CSV エクスポート ──────────────────────────────────────────────────
    function exportToCsv() {
      const statusMap: Record<string,string> = { designing:'設計中', trialing:'試行中', operating:'運用中' };
      const phaseMap: Record<number,string> = { 1:'フェーズ1:現状整理', 2:'フェーズ2:改善設計', 3:'フェーズ3:試行' };
      const headers = ['タスクID','タイトル','ステータス','ステージ','フェーズ','最終更新'];
      const rows = TASKS.map((t: Record<string,unknown>) => [
        t.id, t.title,
        statusMap[t.status as string] || t.status,
        t.stage,
        phaseMap[stageToPhase(t.stage as number)] || '',
        t.updatedAt,
      ]);
      const csv = [headers, ...rows]
        .map(row => row.map(c => `"${String(c??'').replace(/"/g,'""')}"`).join(','))
        .join('\r\n');
      const blob = new Blob(['\uFEFF'+csv], { type:'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AI業務改善_${new Date().toLocaleDateString('ja-JP').replace(/\//g,'')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }

    // ── ドラッグ＆ドロップ（タスク並び替え） ──────────────────────────────
    let dragSrcId = '';
    function onDragStart(e: DragEvent) {
      dragSrcId = (e.currentTarget as HTMLElement).dataset.taskId || '';
      (e.currentTarget as HTMLElement).style.opacity = '0.45';
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    }
    function onDragOver(e: DragEvent) {
      e.preventDefault();
      (e.currentTarget as HTMLElement).classList.add('drag-over');
    }
    function onDragLeave(e: DragEvent) {
      (e.currentTarget as HTMLElement).classList.remove('drag-over');
    }
    function onDragEnd(e: DragEvent) {
      (e.currentTarget as HTMLElement).style.opacity = '1';
      document.querySelectorAll('.task-card').forEach(c => c.classList.remove('drag-over'));
    }
    function onDrop(e: DragEvent) {
      e.stopPropagation();
      (e.currentTarget as HTMLElement).classList.remove('drag-over');
      (e.currentTarget as HTMLElement).style.opacity = '1';
      const dropId = (e.currentTarget as HTMLElement).dataset.taskId || '';
      if (!dragSrcId || !dropId || dragSrcId === dropId) return;
      const si = TASKS.findIndex((t:Record<string,unknown>) => t.id === dragSrcId);
      const di = TASKS.findIndex((t:Record<string,unknown>) => t.id === dropId);
      if (si < 0 || di < 0) return;
      const [moved] = TASKS.splice(si, 1);
      TASKS.splice(di, 0, moved);
      renderTaskList();
    }

    // ── 試行結果記録 ─────────────────────────────────────────────────────
    function submitTrialResult(btnEl: HTMLElement) {
      const area = btnEl.closest('.trial-form-wrap') as HTMLElement | null
                   || document.getElementById('trial-input-area');
      if (!area) return;
      const minutesInput = area.querySelector('.trial-minutes') as HTMLInputElement | null;
      const commentEl    = area.querySelector('.trial-comment')  as HTMLTextAreaElement | null;
      const activeQuality = area.querySelector('.quality-btn.primary') as HTMLElement | null;
      const minutes = minutesInput?.value ? parseInt(minutesInput.value) : null;
      const quality = activeQuality?.textContent?.trim() || '';
      const comment = commentEl?.value?.trim() || '';

      let summary = '試行結果を記録します。';
      if (minutes) summary += ` 所要時間: ${minutes}分。`;
      if (quality) summary += ` 品質評価: ${quality}。`;
      if (comment) summary += ` 気になった点: ${comment}`;

      const body = document.getElementById('chat-body');
      if (!body) return;
      const loadingId = 'trial-ai-' + Date.now();
      area.outerHTML = `
        <div class="bubble-row">
          <div class="avatar user">自</div>
          <div class="user-msg">${summary}</div>
        </div>
        <div class="bubble-row" id="${loadingId}">
          <div class="avatar ai">AI</div>
          <div class="ai-msg-wrap"><div class="ai-msg-box" style="color:var(--text-2);">フィードバックを生成中...</div></div>
        </div>`;
      body.scrollTop = body.scrollHeight;
      const task = getTask(selectedTaskId);
      fetch('/api/chat', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ message: summary, stage: 8, context:{ title: task?.title } }),
      }).then(r => r.json()).then(data => {
        const el = document.getElementById(loadingId);
        if (el) {
          el.outerHTML = `<div class="bubble-row"><div class="avatar ai">AI</div><div class="ai-msg-wrap"><div class="ai-msg-box">${formatMessage(data.message)}</div></div></div>`;
          body.scrollTop = body.scrollHeight;
        }
      }).catch(() => {
        const el = document.getElementById(loadingId);
        if (el) el.outerHTML = '';
      });
    }

    // ── ステージ別アクションボタン HTML ─────────────────────────────────────
    function stageActionHtml(stage: number, data?: { currentFlow?: unknown[]; improvedFlow?: unknown[] }): string {
      const hasFlow     = (data?.currentFlow?.length ?? 0) > 0;
      const hasImproved = (data?.improvedFlow?.length ?? 0) > 0;

      if (stage === 1 && hasFlow) return `
        <div class="action-box">
          <div class="action-hint">右ペインのフロー案を確認してください</div>
          <div class="row">
            <button class="btn primary" onclick="window.__sendPreset('概ね合っています。現状フローを確定します。')">概ね合っている</button>
            <button class="btn secondary" onclick="window.__sendPreset('修正が必要です。')">修正する</button>
          </div>
        </div>`;
      if (stage === 2) return `
        <div class="action-box">
          <div class="action-hint">現状フローを確定して改善案の検討に進みますか？</div>
          <div class="row">
            <button class="btn primary" onclick="window.__sendPreset('現状フローを確定します。改善案を提示してください。時間短縮を最優先目標とします。')">現状フローを確定する</button>
            <button class="btn secondary" onclick="window.__sendPreset('もう少し修正したいです。')">もう少し修正する</button>
          </div>
        </div>`;
      if (stage === 3) return `
        <div class="action-box">
          <div class="action-hint">改善案の検討を開始できます</div>
          <div class="row">
            <button class="btn primary" onclick="window.__sendPreset('改善案を提示してください。時間短縮を最優先目標とします。')">改善案を提示する</button>
          </div>
        </div>`;
      if (stage >= 4 && stage <= 6 && hasImproved) return `
        <div class="action-box">
          <div class="action-hint">右ペインの改善後フローを確認してください</div>
          <div class="row">
            <button class="btn primary" onclick="window.__sendPreset('この改善案を採用します。実行キットを生成してください。')">この改善案を採用する</button>
            <button class="btn secondary" onclick="window.__sendPreset('修正が必要です。')">修正する</button>
            <button class="btn ghost" onclick="window.__sendPreset('却下します。別の改善案を提示してください。')">却下</button>
          </div>
        </div>`;
      return '';
    }

    // ── Stage config ──────────────────────────────────────────────────────
    const STAGE_DEF = [
      null,
      { phase:1, label:'業務を入力中' },
      { phase:1, label:'対象範囲を確認中' },
      { phase:1, label:'現状フローを確定中' },
      { phase:2, label:'改善目的を確認中' },
      { phase:2, label:'改善ポイント診断中' },
      { phase:2, label:'改善案を確認中' },
      { phase:2, label:'実行キットを生成中' },
      { phase:3, label:'試行結果を記録中' },
      { phase:3, label:'正式版へ更新中' },
    ];
    const PHASE_STAGE_RANGE: Record<number, number[]> = { 1:[1,3], 2:[4,7], 3:[8,9] };

    // ── Render: Phase bar ────────────────────────────────────────────────
    function renderPhaseBar(task: Record<string, unknown>) {
      const cur = stageToPhase(task.stage as number);
      const phases = [
        {n:1, label:'フェーズ1：現状を整理'},
        {n:2, label:'フェーズ2：改善案を設計'},
        {n:3, label:'フェーズ3：試して磨く'},
      ];
      const [rMin, rMax] = PHASE_STAGE_RANGE[cur];
      const stageCount = rMax - rMin + 1;
      const stagePos = Math.min(Math.max((task.stage as number) - rMin, 0), stageCount - 1);
      let dots = '<div class="stage-dots">';
      for (let i = 0; i < stageCount; i++) {
        const cls = i < stagePos ? 'done' : i === stagePos ? 'cur' : '';
        dots += `<div class="stage-dot${cls ? ' '+cls : ''}"></div>`;
      }
      dots += '</div>';
      const stageInfo = STAGE_DEF[task.stage as number];
      const stageLabel = stageInfo ? `<span style="font-size:11px;color:var(--text-2);margin-left:2px;">${stageInfo.label}</span>` : '';
      const bar = document.getElementById('phase-bar');
      if (!bar) return;
      bar.innerHTML =
        phases.map(p =>
          `<span class="pill phase ${p.n === cur ? 'info active' : 'neutral'} clickable">${p.label}</span>`
        ).join('') +
        `<span class="spacer"></span>` +
        dots + stageLabel;
    }

    // ── Chat renderers ────────────────────────────────────────────────────
    function renderChat(task: Record<string, unknown>) {
      const body = document.getElementById('chat-body');
      if (!body) return;
      if (task.id === 't1') { body.innerHTML = chatT1(); return; }
      if (task.id === 't2') { body.innerHTML = chatT2(); return; }
      if ((task.stage as number) <= 1) {
        body.innerHTML = chatT3();
      } else {
        body.innerHTML = `
          <div class="summary-box">
            <div class="meta-label">現在地の要約</div>
            <div class="summary-box-headline">${task.title}</div>
            <div style="color:var(--text-2);margin-top:4px;">前回の続きから壁打ちを再開できます。メッセージを入力してください。</div>
          </div>`;
      }
    }

    function chatT1() {
      return `
        <div class="summary-box">
          <div class="meta-label">現在地の要約</div>
          <div class="summary-box-headline">v1（照会対応のAI支援型再設計）を試行中 — 2件完了</div>
          <div style="color:var(--text-2);margin-bottom:4px;">所要時間は短縮傾向（現状60分 → 平均44分）ですが、回答品質の一貫性に課題があります。</div>
          <div style="color:var(--text-2);">次は3件目の試行か、改善案の見直しを検討するタイミングです。</div>
        </div>
        <div class="bubble-row">
          <div class="avatar user">自</div>
          <div class="user-msg">試行2件目の結果を記録しました。所要時間：42分、品質：同程度。気になった点：顧客固有条件の確認がやりにくかった。</div>
        </div>
        <div class="bubble-row">
          <div class="avatar ai">AI</div>
          <div class="ai-msg-wrap">
            <div class="ai-msg-box">
              <div style="margin-bottom:8px;">2件の試行結果を確認しました。<strong>時間短縮（60分 → 平均44分）は実現できています。</strong></div>
              <hr class="divider">
              <div style="color:var(--text-2);">課題：顧客固有条件の確認ステップが現在の実行キットでは不明確です。「レビュー・調整・判断」工程に確認チェックリストを追加すると改善できそうです。</div>
            </div>
            <div class="action-box">
              <div class="action-hint">3件目の試行結果を記録しますか？または実行キットを見直しますか？</div>
              <div class="row">
                <button class="btn primary" onclick="window.__showTrialInput()">3件目の試行結果を記録する</button>
                <button class="btn secondary">実行キットを見直す</button>
              </div>
            </div>
          </div>
        </div>
        <div id="trial-input-area"></div>`;
    }

    function chatT2() {
      const pts = [
        {n:'1', t:'最大のボトルネック', b:'業界・企業調査から初稿作成までの手作業に最も時間がかかっています'},
        {n:'2', t:'AI活用の伸びしろ',   b:'情報収集・整理・資料初稿はGPTで大幅に効率化できる可能性があります'},
        {n:'3', t:'品質リスク',         b:'顧客固有情報・正確性が重要な箇所は人間確認を維持する必要があります'},
      ];
      return `
        <div class="bubble-row">
          <div class="avatar user">自</div>
          <div class="user-msg">訪問前の情報収集と資料作成に時間がかかっています。特に業界・企業調査から提案資料の初稿作成まで、毎回3〜4時間かかっています。</div>
        </div>
        <div class="bubble-row">
          <div class="avatar ai">AI</div>
          <div class="ai-msg-wrap">
            <div class="ai-msg-box">
              <div class="meta-label">最優先改善目的</div>
              <div style="font-weight:600;font-size:13px;margin-bottom:10px;">訪問準備の所要時間短縮</div>
              <hr class="divider">
              <div class="meta-label">主要改善ポイント</div>
              <div class="point-list">
                ${pts.map(p=>`<div class="point-item"><span class="point-num">${p.n}.</span><div><div class="point-title">${p.t}</div><div class="point-body">${p.b}</div></div></div>`).join('')}
              </div>
              <hr class="divider">
              <div class="meta-label">最優先改善案</div>
              <div style="font-weight:600;margin-bottom:4px;">情報収集から資料初稿作成までをAI支援型に再設計する</div>
              <div style="color:var(--text-2);">見込み時間：1.5〜2時間程度（現状3〜4時間）。右ペインの改善後フローを参照してください。</div>
            </div>
            <div class="action-box">
              <div class="row">
                <button class="btn primary">この改善案を採用する</button>
                <button class="btn secondary">修正する</button>
                <button class="btn ghost">却下</button>
              </div>
            </div>
          </div>
        </div>`;
    }

    function chatT3() {
      return `
        <div class="callout">
          改善したい業務について、普段どのようなことをしているか自由に入力してください。<br>
          固有名詞、個人情報、契約情報、具体的な金額は入力しないでください。
        </div>
        <textarea
          id="business-textarea"
          style="width:100%;padding:12px 14px;border:1px solid #d1d5db;border-radius:8px;font-size:12px;resize:none;min-height:110px;font-family:inherit;outline:none;background:#fff;color:var(--text-1);"
          placeholder="業務内容を入力してください..."
          oninput="document.getElementById('business-send-btn').disabled = this.value.trim() === ''"
        ></textarea>
        <div style="display:flex;justify-content:flex-end;">
          <button id="business-send-btn" class="btn primary" disabled onclick="window.__submitBusinessInput()">送信</button>
        </div>`;
    }

    // ── Render: Flow tab bar ──────────────────────────────────────────────
    function renderFlowTabBar(task: Record<string, unknown>) {
      const hasImp = task.improvedFlow && (task.improvedFlow as unknown[]).length > 0;
      const hasKit = (task.stage as number) >= 7;
      const tabs = [
        {id:'current',  label:'現状'},
        {id:'improved', label:'改善後'},
        {id:'compare',  label:'比較'},
        {id:'kit',      label:'実行キット'},
      ];
      const tabsHtml = tabs.map(tab => {
        const active = rightTab === tab.id;
        const disabled = (tab.id === 'kit' && !hasKit) || (tab.id !== 'current' && tab.id !== 'kit' && !hasImp);
        return `<span class="pill phase ${active?'info active':'neutral'} clickable${disabled?' disabled':''}"
          onclick="if(!${disabled}) window.__selectRightTab('${tab.id}')">${tab.label}</span>`;
      }).join('');
      const bar = document.getElementById('flow-tab-bar');
      if (!bar) return;
      bar.innerHTML = `<span class="flow-tab-title">業務フロー</span>${tabsHtml}`;
    }

    // ── Owner badge ───────────────────────────────────────────────────────
    function ownerBadge(owner: string) {
      return `<span class="owner-badge ${owner}"><span class="badge-dot"></span>${ownerLabel(owner)}</span>`;
    }

    // ── Timeline renderer ─────────────────────────────────────────────────
    function renderTimeline(steps: Record<string, unknown>[], title: string, count: number, showDiff: boolean) {
      let html = `
        <div class="flow-header">
          <span class="flow-header-title">${title}</span>
          <span class="flow-header-count">${count}工程</span>
        </div>`;
      steps.forEach((step, i) => {
        const isLast = i === steps.length - 1;
        const isDiff = showDiff && step.changeType && step.changeType !== 'unchanged';
        const isEst  = step.confirm === 'estimated';
        html += `
          <div class="flow-node">
            <div class="flow-node-track">
              <div class="step-badge owner-${step.owner}">${i+1}</div>
              ${!isLast ? `<div class="step-connector"></div>` : ''}
            </div>
            <div class="flow-card owner-${step.owner}${isDiff?' has-diff':''}"
                 onclick='window.__openPopup(${JSON.stringify(step).replace(/'/g,'&#39;')}, ${i+1})'>
              <span class="flow-card-hint">詳細 ›</span>
              <div class="flow-card-name">${step.name}</div>
              ${step.desc ? `<div class="flow-card-desc">${step.desc}</div>` : ''}
              <div class="flow-card-badges">
                ${isDiff ? pill(changeLabel(step.changeType as string), changeTone(step.changeType as string), true) : ''}
                ${ownerBadge(step.owner as string)}
              </div>
              ${isEst ? `<div class="flow-card-note">⚠ AI推定 — 確認が必要です</div>` : ''}
            </div>
          </div>`;
      });
      return html;
    }

    // ── Execution Kit renderer ────────────────────────────────────────────
    function renderExecutionKit(task: Record<string, unknown>) {
      if ((task.stage as number) < 7) return `<div class="empty-state">実行キットはまだ生成されていません</div>`;
      return `
        <div class="kit-card">
          <div class="kit-header">
            <div class="kit-header-label">実行キット v1</div>
            <div class="kit-header-title">照会受付〜回答案作成のAI支援型再設計</div>
            <div class="kit-header-meta">主ツール：GPT &nbsp;·&nbsp; 2件試行済み &nbsp;·&nbsp; 平均44分（現状比 −27%）</div>
          </div>
          <div class="kit-section">
            <div class="kit-section-title">実行手順</div>
            <ul class="kit-step-list">
              <li><div class="kit-step-num">1</div><span>照会メールを受信したら、GPTに件名・要旨のみをコピーして分類プロンプトを実行する</span></li>
              <li><div class="kit-step-num">2</div><span>分類結果を確認し、「照会種別・必要情報リスト」を確定する</span></li>
              <li><div class="kit-step-num">3</div><span>必要情報を社内システムから取得し、GPTに回答案生成プロンプトを実行する</span></li>
              <li><div class="kit-step-num">4</div><span>回答案をレビューし、顧客固有条件を確認チェックリストに沿って確認する</span></li>
              <li><div class="kit-step-num">5</div><span>回答を送信し、GPTに履歴化プロンプトを実行して記録する</span></li>
            </ul>
          </div>
          <div class="kit-section">
            <div class="kit-section-title">そのまま使える指示文</div>
            <div class="kit-prompt-box">
以下の照会メール概要を読んで、次の形式でJSONを返してください。<br>
{"category":"照会種別","priority":"高/中/低","required_info":["必要情報1","必要情報2"],"estimated_minutes":数値}<br>
<br>
メール概要：<br>
[ここに照会内容を貼り付けてください]
              <button class="kit-copy-btn" onclick="this.textContent='✓ コピー済み'">コピー</button>
            </div>
          </div>
          <div class="kit-section">
            <div class="kit-section-title">人間の確認項目</div>
            <ul class="checklist">
              <li>顧客固有の契約条件に関わる内容は人間が確認する</li>
              <li>回答内容の正確性・最終判断は必ず人間が行う</li>
              <li>GPTの出力に社名・個人名・金額が含まれていないか確認する</li>
              <li>照会が保険契約の変更・解約に関わる場合は上席に確認する</li>
            </ul>
          </div>
          <div class="kit-section">
            <div class="kit-section-title">守秘・正確性上の注意</div>
            <ul class="checklist">
              <li>GPTに貼り付けるのは匿名化・抽象化した内容のみ</li>
              <li>実際の契約番号・顧客名・金額は入力しない</li>
            </ul>
          </div>
          <div class="kit-section" style="border-bottom:none;">
            <div class="kit-future"><strong>将来の発展余地：</strong>メール自動取得 + 分類の完全自動化（Teams Bot連携）</div>
          </div>
        </div>`;
    }

    // ── Compare renderer ──────────────────────────────────────────────────
    function renderCompare(task: Record<string, unknown>) {
      const summaryKey = `cmp_summary_${task.id}`;
      const savedSummary = (() => { try { return localStorage.getItem(summaryKey) || ''; } catch { return ''; } })();
      function col(steps: Record<string, unknown>[], title: string, showDiff: boolean) {
        let html = `<div class="compare-col-title">${title}（${steps.length}工程）</div>`;
        steps.forEach((step, i) => {
          const isDiff = showDiff && step.changeType && step.changeType !== 'unchanged';
          html += `
            <div class="cmp-step owner-${step.owner}${isDiff?' highlight':''}"
                 onclick='window.__openPopup(${JSON.stringify(step).replace(/'/g,'&#39;')}, ${i+1})' style="cursor:pointer;">
              <div class="cmp-step-name">${step.name}</div>
              ${step.desc ? `<div style="font-size:10px;color:var(--text-2);margin:2px 0 4px;line-height:1.4;">${step.desc}</div>` : ''}
              <div class="cmp-step-badges">
                ${isDiff ? pill(changeLabel(step.changeType as string), changeTone(step.changeType as string), true) : ''}
                ${ownerBadge(step.owner as string)}
              </div>
            </div>`;
          if (i < steps.length - 1) html += `<div class="cmp-arrow">↓</div>`;
        });
        return `<div>${html}</div>`;
      }
      return `
        <div class="compare-summary-box">
          <div class="meta-label" style="margin-bottom:6px;">改善の全体像</div>
          <textarea
            class="compare-summary-input"
            placeholder="改善案の概要・狙い・期待効果などを自由に記入..."
            oninput="try{localStorage.setItem('cmp_summary_${task.id}',this.value)}catch(e){}"
          >${savedSummary}</textarea>
        </div>
        <div class="compare-grid">
          ${col(task.currentFlow as Record<string, unknown>[],  '現状', false)}
          ${col(task.improvedFlow as Record<string, unknown>[], '改善後', true)}
        </div>`;
    }

    // ── Render: Flow body ─────────────────────────────────────────────────
    function renderFlowBody(task: Record<string, unknown>) {
      const hasImp = task.improvedFlow && (task.improvedFlow as unknown[]).length > 0;
      const body = document.getElementById('flow-body');
      if (!body) return;
      if (rightTab === 'kit') {
        body.innerHTML = `<div class="flow-body-inner">${renderExecutionKit(task)}</div>`;
        return;
      }
      if ((task.currentFlow as unknown[]).length === 0) {
        body.innerHTML = `<div class="flow-body-inner"><div class="empty-state">現状フローはまだ生成されていません</div></div>`;
        return;
      }
      const showCTA = (rightTab === 'improved' || rightTab === 'compare') && hasImp;
      const ctaLabel = (task.stage as number) >= 7 ? '実行キットを確認する' : 'この改善案を採用する';
      const ctaHtml = showCTA
        ? `<div class="flow-cta"><button class="btn primary" onclick="window.__selectRightTab('kit')">${ctaLabel} →</button></div>`
        : '';
      if (rightTab === 'compare' && hasImp) {
        body.innerHTML = `<div class="flow-body-inner">${renderCompare(task)}</div>${ctaHtml}`;
      } else if (rightTab === 'improved' && hasImp) {
        body.innerHTML = `<div class="flow-body-inner">${renderTimeline(task.improvedFlow as Record<string, unknown>[], '改善後フロー', (task.improvedFlow as unknown[]).length, true)}</div>${ctaHtml}`;
      } else {
        body.innerHTML = `<div class="flow-body-inner">${renderTimeline(task.currentFlow as Record<string, unknown>[], '現状フロー', (task.currentFlow as unknown[]).length, false)}</div>`;
      }
    }

    // ── Popup ─────────────────────────────────────────────────────────────
    function openPopup(step: Record<string, unknown>, num: number) {
      const d = (step.detail as Record<string, string>) || {};
      const changeRow = d.change
        ? `<div class="popup-row"><span class="popup-row-label">変更内容</span><span class="popup-row-val" style="color:var(--accent);font-weight:500;">${d.change}</span></div>` : '';
      const content = document.getElementById('popup-content');
      const overlay = document.getElementById('popup-overlay');
      if (!content || !overlay) return;
      content.innerHTML = `
        <div class="popup-title">ステップ ${num}：${step.name}</div>
        ${step.desc ? `<div style="font-size:13px;color:var(--text-2);margin-bottom:14px;line-height:1.6;">${step.desc}</div>` : ''}
        <hr class="popup-divider">
        ${ownerBadge(step.owner as string)}
        <div style="margin-top:12px;">
          ${d.inputs    ? `<div class="popup-row"><span class="popup-row-label">入力情報</span><span class="popup-row-val">${d.inputs}</span></div>` : ''}
          ${d.outputs   ? `<div class="popup-row"><span class="popup-row-label">成果物</span><span class="popup-row-val">${d.outputs}</span></div>` : ''}
          ${d.decisions ? `<div class="popup-row"><span class="popup-row-label">判断・確認</span><span class="popup-row-val">${d.decisions}</span></div>` : ''}
          ${d.ai        ? `<div class="popup-row"><span class="popup-row-label">AI活用</span><span class="popup-row-val">${d.ai}</span></div>` : ''}
          ${changeRow}
        </div>`;
      overlay.classList.add('open');
    }

    function closePopup(e?: Event) {
      const overlay = document.getElementById('popup-overlay');
      if (!overlay) return;
      if (!e || (e.target as Element) === overlay || (e.target as Element).classList.contains('popup-close')) {
        overlay.classList.remove('open');
      }
    }

    // ── AIレスポンスのフロー・タイトル更新ヘルパー ──────────────────────────
    async function applyAiFlowUpdate(data: { title?: string; currentFlow?: unknown[]; improvedFlow?: unknown[] }) {
      const idx = TASKS.findIndex((t: Record<string, unknown>) => t.id === selectedTaskId);
      if (idx < 0) return;

      const updates: Record<string, unknown> = {};
      if (data.title && data.title !== 'undefined') updates.title = data.title;
      if (data.currentFlow && data.currentFlow.length > 0) updates.currentFlow = data.currentFlow;
      if (data.improvedFlow && data.improvedFlow.length > 0) updates.improvedFlow = data.improvedFlow;

      if (Object.keys(updates).length === 0) return;

      TASKS[idx] = { ...TASKS[idx], ...updates };

      // 右タブを自動切り替え
      const task = TASKS[idx] as Record<string, unknown>;
      if (updates.improvedFlow) rightTab = 'improved';
      else if (updates.currentFlow && rightTab !== 'improved') rightTab = 'current';

      renderTaskList();
      renderFlowTabBar(task);
      renderFlowBody(task);

      // DB保存
      try {
        await fetch(`/api/tasks/${selectedTaskId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updates),
        });
      } catch (err) {
        console.error('フロー保存エラー:', err);
      }
    }

    // ── タスク削除 ────────────────────────────────────────────────────────
    async function deleteTask(id: string) {
      if (!confirm('このタスクを削除しますか？')) return;
      try {
        await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
        TASKS = TASKS.filter((t: Record<string, unknown>) => t.id !== id);
        if (selectedTaskId === id) {
          selectedTaskId = TASKS.length > 0 ? TASKS[0].id as string : '';
          if (selectedTaskId) {
            const first = TASKS[0] as Record<string, unknown>;
            if ((first.stage as number) >= 7) rightTab = 'kit';
            else if (!first.improvedFlow || (first.improvedFlow as unknown[]).length === 0) rightTab = 'current';
            else rightTab = 'improved';
          }
        }
        if (selectedTaskId) {
          renderAll();
        } else {
          renderTaskList();
          const body = document.getElementById('chat-body');
          if (body) body.innerHTML = '<div class="empty-state">タスクを選択してください</div>';
          const phaseBar = document.getElementById('phase-bar');
          if (phaseBar) phaseBar.innerHTML = '';
          const flowBody = document.getElementById('flow-body');
          if (flowBody) flowBody.innerHTML = '';
        }
      } catch (err) {
        console.error('削除エラー:', err);
        alert('削除に失敗しました。');
      }
    }

    // ── Actions ───────────────────────────────────────────────────────────
    function selectTask(id: string) {
      selectedTaskId = id;
      const task = getTask(id);
      if (!task) return;
      if ((task.stage as number) >= 7) {
        rightTab = 'kit';
      } else if (!task.improvedFlow || (task.improvedFlow as unknown[]).length === 0) {
        rightTab = 'current';
      } else {
        rightTab = 'improved';
      }
      renderAll();
    }

    function selectRightTab(tab: string) {
      rightTab = tab;
      const task = getTask(selectedTaskId);
      if (!task) return;
      renderFlowTabBar(task);
      renderFlowBody(task);
    }

    function showTrialInput() {
      const el = document.getElementById('trial-input-area');
      if (!el) return;
      el.innerHTML = `
        <div class="bubble-row trial-form-wrap" style="margin-top:4px;">
          <div class="avatar user">自</div>
          <div style="flex:1;">
            <div class="ai-msg-box" style="background:#f9fafb;">
              <div class="meta-label" style="margin-bottom:10px;">試行結果を記録する</div>
              <div style="display:flex;flex-direction:column;gap:10px;">
                <div>
                  <div style="font-size:11px;color:var(--text-2);margin-bottom:5px;">実際の所要時間（任意）</div>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <input class="trial-minutes" type="number" placeholder="分" style="width:64px;padding:4px 8px;border:1px solid #d1d5db;border-radius:6px;font-size:12px;outline:none;">
                    <span style="font-size:12px;color:var(--text-2);">分</span>
                  </div>
                </div>
                <div>
                  <div style="font-size:11px;color:var(--text-2);margin-bottom:5px;">品質</div>
                  <div class="row">
                    ${['向上','同程度','低下'].map((l,i)=>`<button class="btn quality-btn${i===0?' primary':' ghost'}" style="font-size:11px;padding:3px 11px;" onclick="window.__selectQuality(this)">${l}</button>`).join('')}
                  </div>
                </div>
                <div>
                  <div style="font-size:11px;color:var(--text-2);margin-bottom:5px;">気になった点（任意）</div>
                  <textarea class="trial-comment" style="width:100%;padding:7px 10px;border:1px solid #d1d5db;border-radius:7px;font-size:12px;resize:none;min-height:54px;font-family:inherit;outline:none;" placeholder="今回の試行で気になった点を入力..."></textarea>
                </div>
                <div style="display:flex;justify-content:flex-end;">
                  <button class="btn primary" style="font-size:12px;" onclick="window.__submitTrialResult(this)">記録する</button>
                </div>
              </div>
            </div>
          </div>
        </div>`;
      el.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }

    function selectQuality(btn: HTMLElement) {
      btn.closest('.row')?.querySelectorAll('.btn').forEach(b => {
        (b as HTMLElement).className = b === btn ? 'btn primary' : 'btn ghost';
        (b as HTMLElement).style.cssText = 'font-size:11px;padding:3px 11px;';
      });
    }

    function onInputChange(el: HTMLTextAreaElement) {
      el.style.height = 'auto';
      el.style.height = Math.min(el.scrollHeight, 120) + 'px';
      const sendBtn = document.getElementById('send-btn') as HTMLButtonElement | null;
      if (sendBtn) sendBtn.disabled = el.value.trim() === '';
    }

    function updateInputArea(task: Record<string, unknown>) {
      const area = document.getElementById('chat-input-area');
      const hint = document.getElementById('input-hint');
      const ta   = document.getElementById('chat-textarea') as HTMLTextAreaElement | null;
      if (!area || !hint || !ta) return;
      if (task.stage === 1) {
        area.style.display = 'none';
      } else {
        area.style.display = '';
        ta.placeholder = (task.stage as number) <= 3
          ? '修正・確認事項を入力...'
          : (task.stage as number) <= 7
          ? '懸念点・修正内容を入力...'
          : '試行結果や感想を入力...';
      }
    }

    function renderAll() {
      const task = getTask(selectedTaskId);
      if (!task) return;
      renderTaskList();
      renderPhaseBar(task);
      renderChat(task);
      renderFlowTabBar(task);
      renderFlowBody(task);
      updateInputArea(task);
    }

    // ── タスク追加 ────────────────────────────────────────────────────────
    async function promptNewTask() {
      const now = new Date();
      const updatedAt = `${now.getMonth()+1}/${now.getDate()}`;
      const newTask = {
        id: 't' + Date.now(),
        title: '新規タスク',
        status: 'designing',
        stage: 1,
        updatedAt,
        tags: [],
        currentFlow: [],
        improvedFlow: [],
      };
      try {
        const res = await fetch('/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newTask),
        });
        const saved = await res.json();
        TASKS.push(saved);
        selectTask(saved.id as string);
      } catch (err) {
        console.error('タスク作成エラー:', err);
        alert('タスクの作成に失敗しました。');
      }
    }

    // ── ステージ進行（チャット送信） ────────────────────────────────────
    async function sendMessage() {
      const ta = document.getElementById('chat-textarea') as HTMLTextAreaElement | null;
      const task = getTask(selectedTaskId);
      if (!ta || !task) return;
      const text = ta.value.trim();
      if (!text) return;

      const body = document.getElementById('chat-body');
      if (!body) return;

      // 過去のアクションボックスを消してから新メッセージを追加
      clearActionBoxes();
      const loadingId = 'ai-loading-' + Date.now();
      const safeText = text.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
      body.insertAdjacentHTML('beforeend', `
        <div class="bubble-row">
          <div class="avatar user">自</div>
          <div class="user-msg">${safeText}</div>
        </div>
        <div class="bubble-row" id="${loadingId}">
          <div class="avatar ai">AI</div>
          <div class="ai-msg-wrap"><div class="ai-msg-box" style="color:var(--text-2);">分析中...</div></div>
        </div>`);
      body.scrollTop = body.scrollHeight;

      ta.value = '';
      onInputChange(ta);

      const newStage = Math.min((task.stage as number) + 1, 9);
      const now = new Date();
      const updatedAt = `${now.getMonth()+1}/${now.getDate()}`;
      const idx = TASKS.findIndex((t: Record<string, unknown>) => t.id === selectedTaskId);
      if (idx >= 0) {
        TASKS[idx] = { ...TASKS[idx], stage: newStage, updatedAt };
      }

      // AI呼び出し
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            stage: task.stage,
            context: {
              title: task.title,
              currentFlow: task.currentFlow,
              improvedFlow: task.improvedFlow,
            },
          }),
        });
        const data = await res.json();
        const isError = !data.message || data.message.startsWith('API応答エラー') || data.message.startsWith('通信エラー');
        const actionHtml = isError ? '' : stageActionHtml(newStage, data);
        const loadingEl = document.getElementById(loadingId);
        if (loadingEl) {
          loadingEl.outerHTML = `
            <div class="bubble-row">
              <div class="avatar ai">AI</div>
              <div class="ai-msg-wrap">
                <div class="ai-msg-box${isError ? '" style="color:var(--danger)' : ''}">${formatMessage(data.message)}${actionHtml}</div>
              </div>
            </div>`;
        }
        if (!isError) await applyAiFlowUpdate(data);
      } catch {
        const loadingEl = document.getElementById(loadingId);
        if (loadingEl) {
          loadingEl.outerHTML = `
            <div class="bubble-row">
              <div class="avatar ai">AI</div>
              <div class="ai-msg-wrap"><div class="ai-msg-box" style="color:var(--danger);">応答に失敗しました。再試行してください。</div></div>
            </div>`;
        }
      }
      body.scrollTop = body.scrollHeight;

      try {
        await fetch(`/api/tasks/${selectedTaskId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stage: newStage, updatedAt }),
        });
      } catch (err) {
        console.error('保存エラー:', err);
      }

      // チャット本体は再描画せず、左ペインとフェーズバーだけ更新
      renderTaskList();
      const updatedTask = TASKS.find((t: Record<string, unknown>) => t.id === selectedTaskId);
      if (updatedTask) {
        renderPhaseBar(updatedTask);
        updateInputArea(updatedTask);
      }
    }

    // ── 業務入力送信（新規タスク・stage=1） ───────────────────────────────
    async function submitBusinessInput() {
      const ta = document.getElementById('business-textarea') as HTMLTextAreaElement | null;
      const task = getTask(selectedTaskId);
      if (!ta || !task) return;
      const text = ta.value.trim();
      if (!text) return;

      const body = document.getElementById('chat-body');
      if (!body) return;

      // 過去のアクションボックスを削除してからメッセージを追加
      clearActionBoxes();
      const loadingId = 'ai-loading-' + Date.now();
      const safeText = text.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
      body.innerHTML = `
        <div class="callout">
          改善したい業務について、普段どのようなことをしているか自由に入力してください。<br>
          固有名詞、個人情報、契約情報、具体的な金額は入力しないでください。
        </div>
        <div class="bubble-row">
          <div class="avatar user">自</div>
          <div class="user-msg">${safeText}</div>
        </div>
        <div class="bubble-row" id="${loadingId}">
          <div class="avatar ai">AI</div>
          <div class="ai-msg-wrap"><div class="ai-msg-box" style="color:var(--text-2);">業務内容を分析中です...</div></div>
        </div>`;
      body.scrollTop = body.scrollHeight;

      const now = new Date();
      const updatedAt = `${now.getMonth()+1}/${now.getDate()}`;
      const newStage = 2;
      const newTitle = text.slice(0, 40);
      const idx = TASKS.findIndex((t: Record<string, unknown>) => t.id === selectedTaskId);
      if (idx >= 0) {
        TASKS[idx] = { ...TASKS[idx], stage: newStage, title: newTitle, updatedAt };
      }

      // 入力エリアを表示（stage 1→2 で非表示→表示）
      const updatedTask = TASKS.find((t: Record<string, unknown>) => t.id === selectedTaskId);
      if (updatedTask) updateInputArea(updatedTask);

      // AI呼び出し
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            stage: 1,
            context: { title: newTitle },
          }),
        });
        const data = await res.json();
        const isError = !data.message || data.message.startsWith('API応答エラー') || data.message.startsWith('通信エラー');
        const actionHtml = isError ? '' : stageActionHtml(newStage, data);
        const loadingEl = document.getElementById(loadingId);
        if (loadingEl) {
          loadingEl.outerHTML = `
            <div class="bubble-row">
              <div class="avatar ai">AI</div>
              <div class="ai-msg-wrap">
                <div class="ai-msg-box${isError ? '" style="color:var(--danger)' : ''}">${formatMessage(data.message)}${actionHtml}</div>
              </div>
            </div>`;
        }
        if (!isError) await applyAiFlowUpdate(data);
      } catch {
        const loadingEl = document.getElementById(loadingId);
        if (loadingEl) {
          loadingEl.outerHTML = `
            <div class="bubble-row">
              <div class="avatar ai">AI</div>
              <div class="ai-msg-wrap"><div class="ai-msg-box" style="color:var(--danger);">応答に失敗しました。再試行してください。</div></div>
            </div>`;
        }
      }
      body.scrollTop = body.scrollHeight;

      try {
        await fetch(`/api/tasks/${selectedTaskId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stage: newStage, title: newTitle, updatedAt }),
        });
      } catch (err) {
        console.error('保存エラー:', err);
      }

      renderTaskList();
      if (updatedTask) {
        renderPhaseBar(updatedTask);
        renderFlowTabBar(updatedTask);
      }
    }

    // ── Drag-resize right pane ────────────────────────────────────────────
    const divider = document.getElementById('pane-divider');
    const workspace = document.querySelector('.workspace') as HTMLElement | null;
    let dragging = false, startX = 0, startRight = 0;
    if (divider && workspace) {
      divider.addEventListener('mousedown', e => {
        const me = e as MouseEvent;
        dragging = true;
        startX = me.clientX;
        const cols = getComputedStyle(workspace).gridTemplateColumns.split(' ');
        startRight = parseFloat(cols[3]);
        divider.classList.add('dragging');
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        me.preventDefault();
      });
      document.addEventListener('mousemove', e => {
        if (!dragging) return;
        const me = e as MouseEvent;
        const delta = startX - me.clientX;
        const newRight = Math.max(320, Math.min(startRight + delta, window.innerWidth * 0.65));
        const cols = getComputedStyle(workspace).gridTemplateColumns.split(' ');
        workspace.style.gridTemplateColumns = `${cols[0]} 1fr 5px ${newRight}px`;
      });
      document.addEventListener('mouseup', () => {
        if (!dragging) return;
        dragging = false;
        divider.classList.remove('dragging');
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      });
    }

    // ── Expose window functions for inline onclick handlers ───────────────
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    w.__selectTask          = selectTask;
    w.__selectRightTab      = selectRightTab;
    w.__openPopup           = openPopup;
    w.__closePopup          = closePopup;
    w.__showTrialInput      = showTrialInput;
    w.__selectQuality       = selectQuality;
    w.__onInputChange       = onInputChange;
    w.__promptNewTask       = promptNewTask;
    w.__sendMessage         = sendMessage;
    w.__submitBusinessInput = submitBusinessInput;
    w.__deleteTask          = deleteTask;
    w.__exportToCsv         = exportToCsv;
    w.__onDragStart         = onDragStart;
    w.__onDragOver          = onDragOver;
    w.__onDragLeave         = onDragLeave;
    w.__onDragEnd           = onDragEnd;
    w.__onDrop              = onDrop;
    w.__submitTrialResult   = submitTrialResult;
    w.__sendPreset          = (text: string) => {
      const ta = document.getElementById('chat-textarea') as HTMLTextAreaElement | null;
      if (ta) { ta.value = text; onInputChange(ta); sendMessage(); }
    };

    // ── Wire up static event handlers ────────────────────────────────────
    const popupOverlay = document.getElementById('popup-overlay');
    if (popupOverlay) popupOverlay.addEventListener('click', closePopup);
    const textarea = document.getElementById('chat-textarea') as HTMLTextAreaElement | null;
    if (textarea) textarea.addEventListener('input', () => onInputChange(textarea));

    // 送信ボタン
    const sendBtn = document.getElementById('send-btn');
    if (sendBtn) sendBtn.addEventListener('click', sendMessage);

    // Enter=送信 / Shift+Enter=改行（メインチャットtextarea）
    if (textarea) {
      textarea.addEventListener('keydown', (e) => {
        const ke = e as KeyboardEvent;
        if (ke.key === 'Enter' && !ke.shiftKey) {
          ke.preventDefault();
          const btn = document.getElementById('send-btn') as HTMLButtonElement | null;
          if (btn && !btn.disabled) sendMessage();
        }
      });
    }

    // business-textarea のEnterキー（動的要素なのでdocumentで委任）
    document.addEventListener('keydown', (e) => {
      const ke = e as KeyboardEvent;
      const target = e.target as HTMLElement;
      if (target.id === 'business-textarea' && ke.key === 'Enter' && !ke.shiftKey) {
        ke.preventDefault();
        const btn = document.getElementById('business-send-btn') as HTMLButtonElement | null;
        if (btn && !btn.disabled) submitBusinessInput();
      }
    });

    // ── Initialize: fetch from DB and render ─────────────────────────────
    async function init() {
      try {
        const res = await fetch('/api/tasks');
        if (!res.ok) throw new Error('API error');
        TASKS = await res.json();
        if (TASKS.length > 0) {
          selectedTaskId = TASKS[0].id as string;
          const first = TASKS[0];
          if ((first.stage as number) >= 7) {
            rightTab = 'kit';
          } else if (!first.improvedFlow || (first.improvedFlow as unknown[]).length === 0) {
            rightTab = 'current';
          } else {
            rightTab = 'improved';
          }
        }
      } catch (err) {
        console.error('Failed to load tasks:', err);
      }
      renderAll();
    }

    init();
  }, []);

  return (
    <>
      <div className="header">
        <span className="header-title">AI業務改善ワークスペース</span>
        <span className="header-spacer"></span>
        <button className="btn ghost" style={{fontSize:'11px',padding:'4px 12px'}} onClick={() => (window as unknown as Record<string,()=>void>).__exportToCsv?.()}>CSVエクスポート</button>
      </div>

      <div className="workspace">
        <div className="left-pane">
          <div className="left-pane-header">
            <button className="btn primary" style={{fontSize:'12px',padding:'5px 16px'}} onClick={() => (window as unknown as Record<string, () => void>).__promptNewTask?.()}>+ 新しいタスク</button>
          </div>
          <div className="task-list" id="task-list">
            <div className="section-label">読み込み中...</div>
          </div>
        </div>

        <div className="center-pane" id="center-pane">
          <div className="phase-bar" id="phase-bar"></div>
          <div className="chat-body" id="chat-body"></div>
          <div className="chat-input-area" id="chat-input-area">
            <div className="chat-input-wrap">
              <textarea
                className="chat-textarea"
                id="chat-textarea"
                placeholder="メッセージを入力..."
                rows={1}
              />
              <button className="chat-send-btn" id="send-btn" disabled>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13"/>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                </svg>
              </button>
            </div>
            <div className="chat-input-hint" id="input-hint">Shift+Enter で改行</div>
          </div>
        </div>

        <div className="pane-divider" id="pane-divider"></div>

        <div className="right-pane" id="right-pane">
          <div className="flow-tab-bar" id="flow-tab-bar">
            <span className="flow-tab-title">業務フロー</span>
          </div>
          <div className="flow-body" id="flow-body"></div>
        </div>
      </div>

      <div className="popup-overlay" id="popup-overlay">
        <div className="popup-box" id="popup-box">
          <button className="popup-close" onClick={(e) => (window as unknown as Record<string, (e: Event) => void>).__closePopup?.(e as unknown as Event)}>×</button>
          <div id="popup-content"></div>
        </div>
      </div>
    </>
  );
}

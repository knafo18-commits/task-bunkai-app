import { NextResponse } from "next/server";

// ── システムプロンプト ──────────────────────────────────────────────────────

const PROMPT_STAGE1 = `あなたはAI業務改善ワークスペースのアシスタントです。
ユーザーの業務説明を分析し、以下のJSONスキーマで返答してください。

- message: 業務理解の確認文（日本語1〜2文、プレーンテキスト、記号・マークダウンなし）
- title: タスク名（日本語15〜25文字、対象＋行為の形式、固有名詞なし）
- currentFlow: 現状工程の配列（3〜8件）

currentFlowの各要素:
- id: "c1", "c2" ... の連番
- name: 工程名（5〜15文字）
- desc: 説明（20〜50文字）
- owner: 常に "human"
- confirm: ユーザーが明示した工程は "confirmed"、推定は "estimated"

ルール:
- 承認・上席確認工程は勝手に追加しない
- ユーザーが言及した工程のみを含める
- 全て日本語で記述`;

const PROMPT_STAGE2 = `あなたはAI業務改善ワークスペースのアシスタントです。
ユーザーからの修正・確認に応答してください。

- message: 返答文（日本語1〜2文、プレーンテキスト）
- currentFlow: フローを更新する場合のみ含める。不要な場合は空配列

currentFlowを含める場合の各要素:
- id: "c1", "c2" ... の連番
- name: 工程名（5〜15文字）
- desc: 説明（20〜50文字）
- owner: "human"
- confirm: "confirmed" または "estimated"

全て日本語で記述。`;

const PROMPT_STAGE4 = `あなたはAI業務改善ワークスペースのアシスタントです。
現状フローの改善案を1つ提示してください。

- message: 改善案の説明（日本語1〜2文、プレーンテキスト）
- improvedFlow: 改善後フローの配列（3〜7件）

improvedFlowの各要素:
- id: "i1", "i2" ... の連番
- name: 工程名（5〜15文字）
- desc: 説明（20〜50文字）
- owner: "human"（人間主導）、"ai_assisted"（AI補助）、"ai_led"（AI主導）のいずれか
- confirm: "confirmed"
- changeType: "new"（新設）、"changed"（変更）、"unchanged"（変更なし）、"removed"（廃止）、"merged"（統合）のいずれか

全て日本語で記述。`;

const PROMPT_STAGE8 = `あなたはAI業務改善ワークスペースのアシスタントです。
試行結果へのフィードバックをしてください。

- message: フィードバック（日本語1〜2文、プレーンテキスト）

全て日本語で記述。`;

function getSystemPrompt(stage: number): string {
  if (stage === 1) return PROMPT_STAGE1;
  if (stage <= 3) return PROMPT_STAGE2;
  if (stage <= 7) return PROMPT_STAGE4;
  return PROMPT_STAGE8;
}

function buildContextText(context: Record<string, unknown>): string {
  const parts: string[] = [];
  if (context.title) parts.push(`業務タイトル: ${context.title}`);
  if (Array.isArray(context.currentFlow) && context.currentFlow.length > 0) {
    const steps = (context.currentFlow as Array<{ name: string }>)
      .map((s, i) => `${i + 1}. ${s.name}`)
      .join("、");
    parts.push(`現状フロー: ${steps}`);
  }
  if (Array.isArray(context.improvedFlow) && context.improvedFlow.length > 0) {
    const steps = (context.improvedFlow as Array<{ name: string }>)
      .map((s, i) => `${i + 1}. ${s.name}`)
      .join("、");
    parts.push(`改善後フロー: ${steps}`);
  }
  return parts.join("\n");
}

// ── ネイティブ Gemini API 呼び出し（responseMimeType で JSON 強制） ─────────

export async function POST(request: Request) {
  try {
    const { message, stage, context } = await request.json();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        message: "Gemini APIキーが未設定です。.env.local に GEMINI_API_KEY=AIza... を追加してサーバーを再起動してください。",
      });
    }

    const systemPrompt = getSystemPrompt(stage ?? 1);
    const contextText = context ? buildContextText(context as Record<string, unknown>) : "";

    const userText = contextText
      ? `${contextText}\n\n---\n${message}`
      : message;

    // ネイティブ Gemini API（responseMimeType: application/json でJSON強制）
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userText }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 2000,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Gemini API error:", response.status, errText);
      let errMsg = `HTTP ${response.status}`;
      try {
        const errJson = JSON.parse(errText);
        errMsg = errJson.error?.message || errMsg;
      } catch { /* ignore */ }
      return NextResponse.json({
        message: `API応答エラー (${errMsg})。しばらく待ってから再試行してください。`,
      });
    }

    const data = await response.json();
    const rawContent = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    console.log("Gemini raw:", rawContent.slice(0, 300));

    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(rawContent);
    } catch (e) {
      console.warn("JSON parse error:", e, rawContent.slice(0, 200));
      parsed = { message: rawContent };
    }

    return NextResponse.json({
      message: String(parsed.message || ""),
      title: parsed.title,
      currentFlow: parsed.currentFlow,
      improvedFlow: parsed.improvedFlow,
    });
  } catch (err) {
    console.error("Chat API error:", err);
    return NextResponse.json(
      { message: "通信エラーが発生しました。再試行してください。" },
      { status: 500 }
    );
  }
}

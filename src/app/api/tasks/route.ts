import { NextResponse } from "next/server";
import { getAllTasks, upsertTask, initSchema } from "@/lib/tasks";
import { Task } from "@/lib/types";

export async function GET() {
  try {
    await initSchema();
    const tasks = await getAllTasks();

    // If DB is empty, seed with initial data
    if (tasks.length === 0) {
      const seed = await seedInitialData();
      return NextResponse.json(seed);
    }

    return NextResponse.json(tasks);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "DB error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await initSchema();
    const task: Task = await request.json();
    const saved = await upsertTask(task);
    return NextResponse.json(saved, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "DB error" }, { status: 500 });
  }
}

async function seedInitialData(): Promise<Task[]> {
  const initial: Task[] = [
    {
      id: "t1",
      title: "代理店からの照会対応",
      status: "trialing",
      stage: 8,
      updatedAt: "7/4",
      tags: ["時間短縮", "GPT活用"],
      currentFlow: [
        { id:"c1", name:"照会受付", owner:"human", confirm:"confirmed",
          desc:"メール・電話で受付し、担当者へ転送する",
          detail:{ inputs:"メール・電話", outputs:"受付記録", decisions:"緊急度の判断", ai:"分類支援の余地あり" }},
        { id:"c2", name:"内容整理", owner:"human", confirm:"confirmed",
          desc:"照会内容を整理し、必要情報をリストアップする",
          detail:{ inputs:"照会メール原文", outputs:"必要情報リスト", decisions:"照会種別の判定", ai:"テキスト分析で補助可能" }},
        { id:"c3", name:"必要情報確認", owner:"human", confirm:"confirmed",
          desc:"社内システムや関連部署に問い合わせて情報を取得する",
          detail:{ inputs:"必要情報リスト", outputs:"確認済み情報", decisions:"追加確認の要否", ai:"定型照会は自動化余地あり" }},
        { id:"c4", name:"回答案作成", owner:"human", confirm:"confirmed",
          desc:"取得した情報をもとに回答文を作成する",
          detail:{ inputs:"確認済み情報", outputs:"回答案ドラフト", decisions:"表現・トーンの判断", ai:"ドラフト生成をAIで大幅効率化可能" }},
        { id:"c5", name:"最終確認", owner:"human", confirm:"confirmed",
          desc:"回答内容の正確性・守秘の観点でダブルチェックする",
          detail:{ inputs:"回答案ドラフト", outputs:"最終承認済み回答", decisions:"顧客固有条件の確認", ai:"チェックリスト補助は可能" }},
        { id:"c6", name:"回答・履歴化", owner:"human", confirm:"confirmed",
          desc:"顧客へ回答を送り、案件情報をシステムに記録する",
          detail:{ inputs:"最終承認済み回答", outputs:"送信メール・履歴記録", decisions:"履歴の粒度判断", ai:"自動履歴化が可能" }},
      ],
      improvedFlow: [
        { id:"i1", name:"照会受付・自動分類", owner:"ai_assisted", confirm:"confirmed", changeType:"changed",
          desc:"GPTが照会内容を受け取り、種別・優先度・必要情報を自動分類する",
          detail:{ inputs:"照会メール概要（匿名化）", outputs:"分類JSON・必要情報リスト", decisions:"人間が分類結果を確認", ai:"GPTプロンプトで照会分類・整理", change:"手動整理をAI補助に変更" }},
        { id:"i2", name:"内容分析・回答案生成", owner:"ai_led", confirm:"confirmed", changeType:"new",
          desc:"分類結果と社内情報をもとにGPTが回答案を自動生成する",
          detail:{ inputs:"分類結果・確認済み情報", outputs:"回答案ドラフト", decisions:"なし（AI主導）", ai:"GPTが回答文を自動生成", change:"新設ステップ（AI主導）" }},
        { id:"i3", name:"レビュー・調整・判断", owner:"human", confirm:"confirmed", changeType:"changed",
          desc:"回答案を確認し、顧客固有条件・正確性を人間がチェックして確定する",
          detail:{ inputs:"回答案ドラフト", outputs:"最終確定回答", decisions:"顧客固有条件・正確性の確認", ai:"チェックリスト表示で補助", change:"「内容整理＋確認＋最終確認」を1ステップに統合" }},
        { id:"i4", name:"回答送信・自動履歴化", owner:"ai_assisted", confirm:"confirmed", changeType:"changed",
          desc:"確定した回答を送信し、GPTが案件情報を自動でシステムに記録する",
          detail:{ inputs:"最終確定回答", outputs:"送信メール・履歴記録", decisions:"なし", ai:"GPTが履歴テキストを自動生成", change:"手動記録をAI自動化に変更" }},
      ],
    },
    {
      id: "t2",
      title: "企業訪問に向けた提案準備",
      status: "designing",
      stage: 6,
      updatedAt: "7/3",
      tags: ["品質向上"],
      currentFlow: [
        { id:"c1", name:"訪問目的の整理", owner:"human", confirm:"confirmed",
          desc:"訪問の目的・ゴール・制約をメモに整理する",
          detail:{ inputs:"過去商談記録", outputs:"訪問目的メモ", decisions:"重点提案テーマの設定", ai:"現状は活用なし" }},
        { id:"c2", name:"顧客情報収集", owner:"human", confirm:"confirmed",
          desc:"業界動向・企業情報・担当者情報を手動で収集する",
          detail:{ inputs:"Web・社内DB", outputs:"情報まとめメモ", decisions:"重要情報の取捨選択", ai:"情報収集・整理はAIで大幅効率化可能" }},
        { id:"c3", name:"提案方針決定", owner:"human", confirm:"confirmed",
          desc:"収集した情報をもとに提案の切り口・方針を決める",
          detail:{ inputs:"情報まとめメモ", outputs:"提案方針メモ", decisions:"訴求ポイントの優先順位", ai:"AI案の提示は補助として可能" }},
        { id:"c4", name:"資料作成", owner:"human", confirm:"confirmed",
          desc:"PowerPointで提案資料を一から作成する（平均2時間）",
          detail:{ inputs:"提案方針メモ", outputs:"提案資料（PPT）", decisions:"スライド構成・表現", ai:"初稿生成・叩き台作成はAIに任せられる" }},
        { id:"c5", name:"上司レビュー", owner:"human", confirm:"estimated",
          desc:"完成した資料を上司に確認してもらい、フィードバックを反映する",
          detail:{ inputs:"提案資料初稿", outputs:"承認済み資料", decisions:"修正方針の判断", ai:"AI推定ステップ — 実際の有無を要確認" }},
      ],
      improvedFlow: [
        { id:"i1", name:"訪問目的の整理", owner:"human", confirm:"confirmed", changeType:"unchanged",
          desc:"訪問の目的・ゴール・制約をメモに整理する",
          detail:{ inputs:"過去商談記録", outputs:"訪問目的メモ", decisions:"重点提案テーマの設定", ai:"変更なし" }},
        { id:"i2", name:"AI支援による情報収集・整理", owner:"ai_assisted", confirm:"confirmed", changeType:"changed",
          desc:"GPTが業界・企業情報を収集し、要点を自動整理する",
          detail:{ inputs:"訪問目的メモ", outputs:"情報サマリー", decisions:"重要情報の最終確認は人間", ai:"GPTで情報収集・整理を自動化", change:"手動収集 → AI支援による効率化" }},
        { id:"i3", name:"提案方針決定", owner:"human", confirm:"confirmed", changeType:"unchanged",
          desc:"AIの情報整理をもとに提案の切り口・方針を決める",
          detail:{ inputs:"情報サマリー", outputs:"提案方針メモ", decisions:"訴求ポイントの優先順位", ai:"変更なし（意思決定は人間）" }},
        { id:"i4", name:"AI支援による資料初稿作成", owner:"ai_assisted", confirm:"confirmed", changeType:"changed",
          desc:"GPTがスライド構成と各ページの文章初稿を自動生成する",
          detail:{ inputs:"提案方針メモ", outputs:"資料初稿（テキスト）", decisions:"構成・表現の最終調整は人間", ai:"GPTがスライド構成と文章を自動生成", change:"ゼロから作成 → 初稿をAIが生成し人間が仕上げる" }},
        { id:"i5", name:"上司レビュー", owner:"human", confirm:"estimated", changeType:"unchanged",
          desc:"完成した資料を上司に確認してもらい、フィードバックを反映する",
          detail:{ inputs:"提案資料初稿", outputs:"承認済み資料", decisions:"修正方針の判断", ai:"AI推定ステップ — 実際の有無を要確認" }},
      ],
    },
    {
      id: "t3",
      title: "実績データの集計・分析・報告",
      status: "designing",
      stage: 1,
      updatedAt: "7/1",
      tags: [],
      currentFlow: [],
      improvedFlow: [],
    },
  ];

  await Promise.all(initial.map(upsertTask));
  return initial;
}

# Claude Code Web自動貼り付け機能 設計仕様書

**バージョン**: 1.0
**作成日**: 2025-11-04
**対象プロジェクト**: Code to Clipboard VS Code Extension

---

## 1. 概要

### 1.1 目的
VS Code拡張機能「Code to Clipboard」に、開いているタブのコードとファイル名をマークダウン形式でコピーし、Claude Code Webブラウザに自動的に貼り付ける機能を追加する。

### 1.2 背景
現在の拡張機能では、コードをクリップボードにコピーすることはできるが、ユーザーは以下の手順を手動で行う必要がある：
1. VS Code拡張機能でコードをコピー
2. ブラウザでClaude Code Webを開く
3. 手動でCtrl+V（Cmd+V）で貼り付け

この工程を自動化することで、開発者の作業効率を大幅に向上させる。

### 1.3 ユーザーストーリー
```
開発者として、
VS Codeのタブメニューから「Claude Code Webに送信」を選択すると、
自動的にコードがClaude Code Webに貼り付けられた状態でブラウザが開き、
すぐにAIとの対話を開始できるようにしたい。
```

---

## 2. 技術的制約と課題分析

### 2.1 VS Code拡張機能からブラウザへの自動入力の制約

#### 2.1.1 セキュリティ制約
- **ブラウザサンドボックス**: 現代のブラウザは、外部アプリケーションからのDOM操作やフォーム入力を厳しく制限
- **CORS制約**: ブラウザとVS Code間の直接通信は、Same-Origin Policyにより制限される
- **クリップボードAPI制約**: ブラウザのクリップボードAPIは、ユーザーインタラクション（クリック等）が必要

#### 2.1.2 Claude Code Webの種類による違い

| 種類 | URL形式 | API利用可否 | 技術的アプローチ |
|------|---------|-------------|------------------|
| claude.ai (Web UI) | https://claude.ai/ | 非公式 | ブラウザ拡張機能が必要 |
| Claude API | API endpoint | 公式API有 | 直接API呼び出し可能 |
| ローカルClaude Code | localhost:port | 環境依存 | カスタムプロトコル可能 |

### 2.2 実現可能なアプローチの比較

#### アプローチ1: シンプルURL起動 + クリップボード方式 ⭐推奨
**難易度**: ★☆☆☆☆ (低)
**自動化レベル**: 70%（貼り付けは手動）

**メリット**:
- 実装が簡単かつ確実
- 追加の依存関係不要
- すべてのブラウザで動作
- メンテナンスコストが低い

**デメリット**:
- 最後の貼り付けステップは手動
- 完全な自動化ではない

**実装方法**:
1. コードをマークダウン形式でクリップボードにコピー
2. `vscode.env.openExternal()` でClaude Code WebのURLを開く
3. 通知メッセージで「Ctrl+V（Cmd+V）で貼り付けてください」と表示

**改善案**:
- ブラウザが開いた後、3秒後に「貼り付けのリマインダー」通知を表示
- オプションで、URLにクエリパラメータとしてコードをエンコード（ただし、URLの長さ制限に注意）

---

#### アプローチ2: VS Code + ブラウザ拡張機能連携
**難易度**: ★★★★☆ (高)
**自動化レベル**: 100%

**メリット**:
- 完全自動化が可能
- ユーザー体験が最高

**デメリット**:
- Chrome/Edge/Firefox用の別拡張機能開発が必要
- 2つの拡張機能のインストールが必要
- メンテナンスコストが2倍
- ブラウザごとに対応が必要

**実装方法**:
1. VS Code拡張機能がローカルHTTPサーバー（またはWebSocket）を起動
2. ブラウザ拡張機能がネイティブメッセージングAPIで接続
3. VS Code→ブラウザ拡張機能にコードを送信
4. ブラウザ拡張機能がDOM操作でテキストエリアに入力

**技術スタック**:
- VS Code側: Node.js HTTP/WebSocketサーバー
- ブラウザ側: Chrome Extension Manifest V3、Native Messaging

---

#### アプローチ3: Claude API直接呼び出し
**難易度**: ★★☆☆☆ (中)
**自動化レベル**: 100%（ただし、ブラウザUIは使わない）

**メリット**:
- 完全自動化
- ブラウザ不要
- プログラマティックな制御が可能

**デメリット**:
- Claude APIキーが必要（有料）
- Claude Code Web UIとは異なる体験
- 会話履歴の管理が必要

**実装方法**:
1. Claude APIにコードを送信
2. レスポンスをVS Codeのパネルまたはエディタに表示
3. 継続的な会話をサポート

---

#### アプローチ4: カスタムプロトコルハンドラ
**難易度**: ★★★☆☆ (中高)
**自動化レベル**: 90%

**メリット**:
- ブラウザ拡張機能不要
- 特定のURLスキーム（`vscode://`など）で通信可能

**デメリット**:
- Claude Code Webがカスタムプロトコルをサポートしている必要がある
- 現時点ではclaude.aiは未対応の可能性が高い

---

## 3. 推奨実装案（アプローチ1）の詳細設計

### 3.1 機能仕様

#### 3.1.1 新規コマンド
**コマンド名**: `code-to-clipboard.copyAndOpenInClaudeWeb`
**表示名**: "Copy Code and Open in Claude Code Web"

**動作フロー**:
```mermaid
sequenceDiagram
    participant User
    participant VSCode
    participant Clipboard
    participant Browser

    User->>VSCode: 右クリック > "Copy Code and Open in Claude Code Web"
    VSCode->>VSCode: 開いているタブのコードを収集
    VSCode->>VSCode: マークダウン形式にフォーマット
    VSCode->>Clipboard: コードをコピー
    VSCode->>Browser: Claude Code WebのURLを開く
    VSCode->>User: 通知: "コードをコピーしました。Ctrl+Vで貼り付けてください"
    User->>Browser: Ctrl+V で貼り付け
```

#### 3.1.2 対象ファイル
- **現在のタブのみ**: 単一ファイルのコードをコピー
- **すべての開いているタブ**: 複数ファイルのコードをコピー
- **選択したタブ（将来拡張）**: ユーザーが選択した複数のタブ

#### 3.1.3 出力形式
現在の `copyCurrentTabCode` と同じマークダウン形式を使用：

```markdown
# Project Name

## Copied Files

  - src/extension.ts
  - src/features/codeCopy/copyCurrentTab.ts

## File Contents

### src/extension.ts

```typescript
// コード内容
```

### src/features/codeCopy/copyCurrentTab.ts

```typescript
// コード内容
```
```

### 3.2 UI/UX設計

#### 3.2.1 メニュー配置
**エディタタブのコンテキストメニュー** (`editor/title/context`)
```
├─ Cut
├─ Copy
├─ Paste
├─ ───────────────────────────
├─ Copy Code from All Open Tabs to Clipboard
├─ Copy Code from Current Tab to Clipboard
├─ Copy All The open tab file names
├─ 【新規】Copy Code and Open in Claude Code Web ⭐
├─ 【新規】Copy All Tabs and Open in Claude Code Web ⭐
└─ Open Related Files
```

**エディタ内コンテキストメニュー** (`editor/context`)
- 同様に追加

#### 3.2.2 通知メッセージ
```typescript
// コピー成功時
"✓ Code copied! Opening Claude Code Web... Press Ctrl+V to paste."

// ブラウザを開けなかった場合
"✓ Code copied to clipboard! Please open Claude Code Web manually and paste."

// タブが開いていない場合
"⚠ No open tabs to copy."
```

#### 3.2.3 設定項目
**package.json** の `configuration` に追加：

```json
{
  "codeToClipboard.claudeWeb.url": {
    "type": "string",
    "default": "https://claude.ai/new",
    "description": "Claude Code Web URL to open"
  },
  "codeToClipboard.claudeWeb.showPasteReminder": {
    "type": "boolean",
    "default": true,
    "description": "Show reminder notification to paste after opening browser"
  },
  "codeToClipboard.claudeWeb.autoOpenBrowser": {
    "type": "boolean",
    "default": true,
    "description": "Automatically open browser after copying code"
  }
}
```

### 3.3 実装詳細

#### 3.3.1 ディレクトリ構造
```
src/
├── features/
│   └── claudeWeb/
│       ├── copyAndOpenInClaudeWeb.ts     // メイン機能
│       ├── openClaudeWeb.ts              // URL起動ロジック
│       └── formatCodeForClaude.ts        // マークダウンフォーマット（既存機能を再利用）
└── extension.ts                           // コマンド登録
```

#### 3.3.2 コア関数の擬似コード

**copyAndOpenInClaudeWeb.ts**:
```typescript
export async function copyAndOpenInClaudeWeb(scope: 'current' | 'all') {
  // 1. コードを収集
  const code = scope === 'current'
    ? await getCurrentTabCode()
    : await getAllTabsCode();

  if (!code) {
    vscode.window.showWarningMessage("No open tabs to copy.");
    return;
  }

  // 2. マークダウン形式にフォーマット
  const markdown = formatCodeForClaude(code);

  // 3. クリップボードにコピー
  await vscode.env.clipboard.writeText(markdown);

  // 4. ブラウザを開く（設定で有効な場合）
  const config = vscode.workspace.getConfiguration('codeToClipboard.claudeWeb');
  if (config.get('autoOpenBrowser')) {
    const url = config.get<string>('url') || 'https://claude.ai/new';
    await vscode.env.openExternal(vscode.Uri.parse(url));
  }

  // 5. ユーザーに通知
  const message = config.get('autoOpenBrowser')
    ? "✓ Code copied! Opening Claude Code Web... Press Ctrl+V to paste."
    : "✓ Code copied to clipboard!";

  vscode.window.showInformationMessage(message);

  // 6. オプション: 3秒後にリマインダー（設定で有効な場合）
  if (config.get('showPasteReminder')) {
    setTimeout(() => {
      vscode.window.showInformationMessage(
        "Reminder: Press Ctrl+V (Cmd+V) to paste in Claude Code Web"
      );
    }, 3000);
  }
}
```

**package.json のコマンド追加**:
```json
{
  "commands": [
    {
      "command": "code-to-clipboard.copyCurrentTabAndOpenInClaudeWeb",
      "title": "Copy Current Tab Code and Open in Claude Code Web"
    },
    {
      "command": "code-to-clipboard.copyAllTabsAndOpenInClaudeWeb",
      "title": "Copy All Tabs Code and Open in Claude Code Web"
    }
  ],
  "menus": {
    "editor/title/context": [
      {
        "when": "resourceScheme == file",
        "command": "code-to-clipboard.copyCurrentTabAndOpenInClaudeWeb",
        "group": "9_cutcopypaste"
      },
      {
        "when": "resourceScheme == file",
        "command": "code-to-clipboard.copyAllTabsAndOpenInClaudeWeb",
        "group": "9_cutcopypaste"
      }
    ]
  }
}
```

#### 3.3.3 既存コードの再利用
- `copyCurrentTabCode()` のロジックを再利用
- `copyCode()` （全タブコピー）のロジックを再利用
- `detectAndDecodeFile()` でエンコーディング検出

### 3.4 エラーハンドリング

| エラーケース | 対応 |
|-------------|------|
| 開いているタブがない | 警告メッセージ表示、処理中止 |
| ファイルの読み取り失敗 | 該当ファイルをスキップ、エラーログ出力 |
| クリップボードコピー失敗 | エラーメッセージ表示 |
| ブラウザ起動失敗 | クリップボードにはコピー済み、手動で開くよう促す |

### 3.5 テスト計画

#### 3.5.1 単体テスト
- [ ] マークダウンフォーマット関数のテスト
- [ ] コード収集ロジックのテスト
- [ ] 設定値の読み取りテスト

#### 3.5.2 統合テスト
- [ ] 単一タブからのコピー&起動
- [ ] 複数タブからのコピー&起動
- [ ] エンコーディング検出（日本語、中国語、韓国語）
- [ ] 設定変更時の動作確認

#### 3.5.3 手動テスト
- [ ] Windows環境でのテスト
- [ ] macOS環境でのテスト
- [ ] Linux環境でのテスト
- [ ] 各ブラウザ（Chrome、Edge、Firefox、Safari）での動作確認

---

## 4. 将来の拡張案（アプローチ2: ブラウザ拡張機能連携）

### 4.1 完全自動化の実現方法

#### 4.1.1 アーキテクチャ
```
┌─────────────────┐         ┌──────────────────┐
│  VS Code        │         │  Browser         │
│  Extension      │         │  Extension       │
│                 │         │                  │
│  ┌───────────┐  │         │  ┌────────────┐  │
│  │ Command   │  │  HTTP   │  │ Content    │  │
│  │ Handler   │──┼────────>│  │ Script     │  │
│  └───────────┘  │  POST   │  └────────────┘  │
│       │         │         │        │         │
│  ┌───────────┐  │         │  ┌────────────┐  │
│  │ HTTP      │  │         │  │ DOM        │  │
│  │ Server    │  │         │  │ Manipulator│  │
│  │ :37842    │  │         │  └────────────┘  │
│  └───────────┘  │         │                  │
└─────────────────┘         └──────────────────┘
```

#### 4.1.2 VS Code拡張機能側の実装
```typescript
// HTTPサーバーの起動
import * as http from 'http';

class ClaudeWebServer {
  private server: http.Server;
  private port = 37842; // 固定ポート

  start() {
    this.server = http.createServer((req, res) => {
      if (req.method === 'POST' && req.url === '/paste') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
          const { code } = JSON.parse(body);
          // ブラウザ拡張機能にコードを送信
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true }));
        });
      }
    });
    this.server.listen(this.port);
  }
}
```

#### 4.1.3 ブラウザ拡張機能側の実装
```javascript
// content_script.js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'pasteCode') {
    const textarea = document.querySelector('[contenteditable]');
    if (textarea) {
      // DOM操作でコードを挿入
      textarea.textContent = request.code;
      // 入力イベントをトリガー
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      sendResponse({ success: true });
    }
  }
});

// VS Code拡張機能からのリクエストを待機
fetch('http://localhost:37842/paste')
  .then(res => res.json())
  .then(data => {
    chrome.runtime.sendMessage({ action: 'pasteCode', code: data.code });
  });
```

#### 4.1.4 必要な開発作業
1. **VS Code拡張機能の拡張**
   - HTTPサーバーの実装
   - CORS対応
   - セキュリティトークンの実装

2. **ブラウザ拡張機能の開発**
   - Chrome Web Store用のマニフェスト
   - Content Scriptの実装
   - ネイティブメッセージング設定

3. **ドキュメント作成**
   - 2つの拡張機能のインストール手順
   - 設定ガイド

#### 4.1.5 開発コスト見積もり

| タスク | 工数（人日） |
|--------|-------------|
| VS Code側HTTPサーバー実装 | 3 |
| ブラウザ拡張機能開発（Chrome） | 5 |
| ブラウザ拡張機能開発（Firefox） | 3 |
| テスト＆デバッグ | 3 |
| ドキュメント作成 | 2 |
| **合計** | **16人日** |

---

## 5. リスクと対策

### 5.1 技術リスク

| リスク | 影響度 | 対策 |
|--------|--------|------|
| Claude.aiのURL変更 | 中 | 設定可能なURL、定期的な動作確認 |
| ブラウザのセキュリティポリシー変更 | 高 | アプローチ1では影響なし、アプローチ2では要対応 |
| VS CodeのAPI変更 | 低 | 公式APIのみ使用、Deprecation警告を監視 |

### 5.2 ユーザビリティリスク

| リスク | 影響度 | 対策 |
|--------|--------|------|
| ユーザーが貼り付けを忘れる | 中 | リマインダー通知の実装 |
| URLが正しく開かない環境 | 低 | フォールバック手順のドキュメント化 |
| 大量のコードでクリップボードが重くなる | 低 | ファイル数の警告、サイズ制限の検討 |

---

## 6. 実装ロードマップ

### フェーズ1: MVP実装（推奨：アプローチ1） - 1週間
- [ ] 新規コマンドの実装
  - [ ] `copyCurrentTabAndOpenInClaudeWeb`
  - [ ] `copyAllTabsAndOpenInClaudeWeb`
- [ ] メニューへの追加
- [ ] 設定項目の追加
- [ ] 基本的なテスト

### フェーズ2: 改善とポリッシュ - 3日
- [ ] リマインダー通知の実装
- [ ] エラーハンドリングの強化
- [ ] ユーザードキュメントの作成
- [ ] 統合テスト

### フェーズ3: 完全自動化（オプション：アプローチ2） - 3週間
- [ ] ブラウザ拡張機能の設計
- [ ] VS Code側HTTPサーバーの実装
- [ ] Chrome拡張機能の実装
- [ ] Firefox拡張機能の実装
- [ ] セキュリティ監査
- [ ] 公開とドキュメント

---

## 7. 成功指標（KPI）

### 7.1 技術指標
- [ ] コマンド実行成功率 > 95%
- [ ] ブラウザ起動成功率 > 90%
- [ ] エラー発生率 < 5%

### 7.2 ユーザー指標
- [ ] 機能利用率（インストールユーザーの30%以上が使用）
- [ ] ユーザーフィードバックスコア > 4.0/5.0
- [ ] 作業時間削減: 平均30秒/回

---

## 8. 代替案とトレードオフ

### 8.1 代替案1: URLパラメータでコードを渡す
**方法**: `https://claude.ai/new?code=base64encodedcode`

**メリット**:
- クリップボード不要
- 完全自動化

**デメリット**:
- URLの長さ制限（2,048文字）を超える可能性
- Claude.aiが対応している必要がある（現在未対応）

### 8.2 代替案2: 一時的なWeb共有
**方法**: コードを一時的にWeb上にアップロードし、そのURLを共有

**メリット**:
- 長いコードでも問題なし
- 共有が容易

**デメリット**:
- プライバシーとセキュリティの懸念
- 追加のインフラが必要

---

## 9. 参考資料

### 9.1 VS Code API
- [vscode.env.clipboard](https://code.visualstudio.com/api/references/vscode-api#env.clipboard)
- [vscode.env.openExternal](https://code.visualstudio.com/api/references/vscode-api#env.openExternal)
- [Command API](https://code.visualstudio.com/api/references/vscode-api#commands)

### 9.2 ブラウザ拡張機能開発
- [Chrome Extension Docs](https://developer.chrome.com/docs/extensions/)
- [Native Messaging](https://developer.chrome.com/docs/extensions/mv3/nativeMessaging/)
- [Content Scripts](https://developer.chrome.com/docs/extensions/mv3/content_scripts/)

### 9.3 関連プロジェクト
- [GitHub Codespaces](https://github.com/features/codespaces) - VS Code to Web統合の参考
- [Raycast](https://www.raycast.com/) - クリップボード＆URL起動のUX参考

---

## 10. 結論と推奨事項

### 10.1 短期的推奨（今すぐ実装すべき）
**アプローチ1: シンプルURL起動 + クリップボード方式**

**理由**:
1. **低リスク**: 実装が簡単で、バグの可能性が低い
2. **即効性**: 1週間以内にリリース可能
3. **高い互換性**: すべてのブラウザとOSで動作
4. **十分な効果**: 手動貼り付けは1秒で完了、ユーザーの負担は小さい

**実装優先度**:
1. 現在のタブをコピー＆起動（ユースケースが最も多い）
2. すべてのタブをコピー＆起動
3. リマインダー通知

### 10.2 中長期的検討（将来的に実装を検討）
**アプローチ2: ブラウザ拡張機能連携**

**条件**:
- ユーザーからの強い要望がある場合
- 開発リソースに余裕がある場合
- ブラウザ拡張機能のメンテナンスコストを許容できる場合

### 10.3 次のステップ
1. ✅ この設計仕様書のレビューと承認
2. ⏭ フェーズ1の実装開始
3. ⏭ MVP版のテストとフィードバック収集
4. ⏭ ユーザー反応に基づいてフェーズ2または3を検討

---

**作成者**: Claude (Anthropic AI)
**レビュー**: 承認待ち
**最終更新**: 2025-11-04

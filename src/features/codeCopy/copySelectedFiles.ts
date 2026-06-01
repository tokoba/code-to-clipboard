import * as fs from 'node:fs'
import * as path from 'node:path'
import * as vscode from 'vscode'
import { detectAndDecodeFile } from '../common/encoding'
import { isTextFile } from '../common/fileUtils'
import { listDirectoryFiles } from '../common/gitFiles'
import { outputChannel } from '../common/logger'

const CODE_BLOCK = '```'

interface CopiedFile {
  relativePath: string
  extension: string
  content: string
}

/**
 * エクスプローラーで選択されたファイル・ディレクトリのコードをクリップボードにコピーする。
 * ファイル、ディレクトリ、またはその混在選択に対応する。
 */
export async function copySelectedFilesCode(
  resource?: vscode.Uri | vscode.Uri[],
  selectedResources?: vscode.Uri[],
): Promise<void> {
  const targets = normalizeExplorerTargets(resource, selectedResources)

  if (targets.length === 0) {
    vscode.window.showWarningMessage('No files selected.')
    return
  }

  // 選択されたリソースを絶対ファイルパスの配列に展開
  const expandedFiles: string[] = []

  for (const uri of targets) {
    if (!uri.fsPath) {
      continue
    }

    let stat: fs.Stats
    try {
      stat = fs.statSync(uri.fsPath)
    } catch {
      outputChannel.appendLine(`[SKIP] Cannot stat: ${uri.fsPath}`)
      continue
    }

    if (stat.isFile()) {
      expandedFiles.push(uri.fsPath)
    } else if (stat.isDirectory()) {
      const dirFiles = listDirectoryFiles(uri.fsPath)
      for (const f of dirFiles) {
        expandedFiles.push(f)
      }
    }
  }

  // 重複排除（絶対パスベース、Windowsは大文字小文字無視）
  const seen = new Set<string>()
  const uniqueFiles: string[] = []
  for (const f of expandedFiles) {
    const key = fileKey(f)
    if (!seen.has(key)) {
      seen.add(key)
      uniqueFiles.push(f)
    }
  }

  // ファイル読み込み + フィルタリング
  const copiedFiles: CopiedFile[] = []
  let skippedCount = 0

  for (const filePath of uniqueFiles) {
    try {
      if (!isTextFile(filePath)) {
        skippedCount++
        outputChannel.appendLine(`[SKIP] Non-text: ${filePath}`)
        continue
      }

      const content = detectAndDecodeFile(filePath)
      if (content === null) {
        skippedCount++
        outputChannel.appendLine(`[SKIP] Decode failed: ${filePath}`)
        continue
      }

      const relativePath = vscode.workspace.asRelativePath(filePath)
      const extension = path.extname(filePath).slice(1)

      outputChannel.appendLine(`[DEBUG] File: ${filePath}, Extension: ${extension}`)
      copiedFiles.push({ relativePath, extension, content })
    } catch (error) {
      skippedCount++
      outputChannel.appendLine(`[SKIP] Read failed: ${filePath}: ${String(error)}`)
    }
  }

  if (copiedFiles.length === 0) {
    vscode.window.showWarningMessage('No text files found in selection.')
    return
  }

  const outputContent = formatOutput(copiedFiles)
  await vscode.env.clipboard.writeText(outputContent)

  const skippedSuffix = skippedCount > 0 ? ` (${skippedCount} skipped)` : ''
  vscode.window.showInformationMessage(
    `Copied ${copiedFiles.length} file(s) to clipboard${skippedSuffix}.`,
  )
}

// --- 内部関数 ---

function normalizeExplorerTargets(
  resource?: vscode.Uri | vscode.Uri[],
  selectedResources?: vscode.Uri[],
): vscode.Uri[] {
  const candidates: vscode.Uri[] = []

  if (Array.isArray(selectedResources)) {
    candidates.push(...selectedResources)
  }

  if (Array.isArray(resource)) {
    candidates.push(...resource)
  } else if (resource instanceof vscode.Uri) {
    candidates.push(resource)
  }

  // URI文字列ベースで重複排除
  const seen = new Set<string>()
  return candidates.filter((uri) => {
    const key = uri.toString()
    if (seen.has(key)) {
      return false
    }
    seen.add(key)
    return true
  })
}

function formatOutput(files: CopiedFile[]): string {
  const projectName = vscode.workspace.name || 'Untitled'

  const copiedFilesContent = files.map((f) => `  - ${f.relativePath}`).join('\n')

  const fileContents = files
    .map(
      (f) => `### ${f.relativePath}\n\n${CODE_BLOCK}${f.extension}\n${f.content}\n${CODE_BLOCK}\n`,
    )
    .join('\n')

  return `# ${projectName}\n\n## Copied Files\n\n${copiedFilesContent}\n\n## File Contents\n\n${fileContents}`
}

function fileKey(absPath: string): string {
  const resolved = path.resolve(absPath)
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

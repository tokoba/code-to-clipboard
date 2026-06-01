import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { minimatch } from "minimatch";
import * as vscode from "vscode";

const DEFAULT_FS_EXCLUDED_DIRS = new Set(["node_modules", ".git", "dist", "out", ".vscode-test"]);

const MINIMATCH_OPTS = {
  dot: true,
  nocase: process.platform === "win32",
};

/**
 * 指定ディレクトリ内のファイル一覧を絶対パスで返す。
 *
 * - Git管理下: git ls-files を優先（tracked + untracked、.gitignore尊重）
 * - Git非管理: fs.readdirSync による再帰探索にフォールバック
 * - clipWrap.excludePatterns を適用
 * - FSフォールバック時は node_modules, .git, dist, out, .vscode-test を除外
 */
export function listDirectoryFiles(dir: string): string[] {
  const excludePatterns = getExcludePatterns();
  const gitFiles = listGitFiles(dir, excludePatterns);
  if (gitFiles !== null) {
    return gitFiles;
  }
  return listFileSystemFiles(dir, excludePatterns);
}

/**
 * Git管理ファイルのみを絶対パスで返す（既存互換API）。
 * Git実行に失敗した場合は null を返す。
 */
export function listGitTrackedFiles(dir: string): string[] | null {
  const excludePatterns = getExcludePatterns();
  return listGitFiles(dir, excludePatterns, false);
}

// --- 内部関数 ---

function listGitFiles(
  dir: string,
  excludePatterns: string[],
  includeUntracked = true,
): string[] | null {
  const args = includeUntracked
    ? ["-C", dir, "ls-files", "-c", "-o", "--exclude-standard", "-z"]
    : ["-C", dir, "ls-files", "-z"];

  let stdout: Buffer;
  try {
    stdout = execFileSync("git", args, {
      encoding: null,
      maxBuffer: 50 * 1024 * 1024,
    });
  } catch {
    return null;
  }

  const relativePaths = stdout
    .toString("utf8")
    .split("\0")
    .filter((file) => file.length > 0)
    .map(toPosix);

  const files = relativePaths
    .filter((rel) => !isExcluded(rel, excludePatterns))
    .map((rel) => path.resolve(dir, rel))
    .filter(isExistingFile);

  return sortUnique(dir, files);
}

function listFileSystemFiles(rootDir: string, excludePatterns: string[]): string[] {
  const results: string[] = [];

  function walk(currentDir: string): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const absPath = path.join(currentDir, entry.name);
      const relPath = toPosix(path.relative(rootDir, absPath));

      if (entry.isDirectory()) {
        if (isDefaultExcludedDir(entry.name) || isExcludedDir(relPath, excludePatterns)) {
          continue;
        }
        walk(absPath);
        continue;
      }

      if (entry.isFile() && !isExcluded(relPath, excludePatterns)) {
        results.push(absPath);
      }
    }
  }

  walk(rootDir);
  return sortUnique(rootDir, results);
}

// --- ヘルパー ---

function getExcludePatterns(): string[] {
  const patterns = vscode.workspace.getConfiguration("clipWrap").get<string[]>("excludePatterns");
  return (patterns ?? [])
    .map((p) => toPosix(p.trim()).replace(/^\.\//, ""))
    .filter((p) => p.length > 0);
}

function isExcluded(relativePath: string, excludePatterns: string[]): boolean {
  return excludePatterns.some((pattern) => minimatch(relativePath, pattern, MINIMATCH_OPTS));
}

function isExcludedDir(relativeDir: string, excludePatterns: string[]): boolean {
  const normalized = relativeDir.replace(/\/$/, "");
  return (
    isExcluded(normalized, excludePatterns) ||
    isExcluded(`${normalized}/__placeholder__`, excludePatterns)
  );
}

function isDefaultExcludedDir(name: string): boolean {
  const key = process.platform === "win32" ? name.toLowerCase() : name;
  return DEFAULT_FS_EXCLUDED_DIRS.has(key);
}

function isExistingFile(absPath: string): boolean {
  try {
    return fs.statSync(absPath).isFile();
  } catch {
    return false;
  }
}

function sortUnique(rootDir: string, files: string[]): string[] {
  const unique = [...new Set(files.map((f) => path.normalize(f)))];
  return unique.sort((a, b) =>
    toPosix(path.relative(rootDir, a)).localeCompare(toPosix(path.relative(rootDir, b))),
  );
}

function toPosix(value: string): string {
  return value.replace(/\\/g, "/");
}

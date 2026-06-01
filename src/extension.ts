import * as vscode from "vscode";
import { copyCode } from "./features/codeCopy/copyAllTabs";
import { copyCurrentTabCode } from "./features/codeCopy/copyCurrentTab";
import { copySelectedFilesCode } from "./features/codeCopy/copySelectedFiles";
import { outputChannel } from "./features/common/logger";
import { copyDirectoryCode } from "./features/directoryCopy/copyDirectoryCode";
import { copyDirectoryTree } from "./features/directoryCopy/copyDirectoryTree";
import { copyOpenTabFileNames } from "./features/filenameCopy/copyOpenTabFileNames";
export function activate(context: vscode.ExtensionContext) {
  outputChannel.clear();
  outputChannel.appendLine("ClipWrap extension activated");

  // Register commands
  context.subscriptions.push(
    vscode.commands.registerCommand("clipwrap.copyCode", copyCode),
    vscode.commands.registerCommand("clipwrap.copyCurrentTabCode", copyCurrentTabCode),
    vscode.commands.registerCommand("clipwrap.copySelectedFilesCode", copySelectedFilesCode),
    vscode.commands.registerCommand("clipwrap.copyDirectoryCode", copyDirectoryCode),
    vscode.commands.registerCommand("clipwrap.copyDirectoryTree", copyDirectoryTree),
    vscode.commands.registerCommand("clipwrap.copyOpenTabFileNames", copyOpenTabFileNames),
  );

  outputChannel.appendLine("ClipWrap extension setup complete");
}

export function deactivate() {}

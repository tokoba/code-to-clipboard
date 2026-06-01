import * as assert from 'node:assert'
import * as path from 'node:path'
import * as vscode from 'vscode'
import { isTextFile } from '../../features/common/fileUtils'
import { generateDirectoryTree } from '../../features/directoryCopy/copyDirectoryCode'

suite('Extension Test Suite', () => {
  vscode.window.showInformationMessage('Start all tests.')
  const rootPath = path.join(__dirname, '../../..')
  const fixturesPath = path.join(rootPath, 'src', 'test', 'fixtures')

  const projectName = vscode.workspace.name || 'Untitled'
  const textFile = path.join(fixturesPath, 'sample.txt')
  const pngFile = path.join(fixturesPath, 'sample.png')
  const rsFile = path.join(fixturesPath, 'sample.rs')
  const jsonFile = path.join(fixturesPath, 'sample.json')
  const svgFile = path.join(fixturesPath, 'sample.svg')

  test('isTextFile should correctly identify text files', () => {
    assert.strictEqual(isTextFile(textFile), true)
    assert.strictEqual(isTextFile(pngFile), false)
    assert.strictEqual(isTextFile(rsFile), true)
    assert.strictEqual(isTextFile(jsonFile), true)
    assert.strictEqual(isTextFile(svgFile), false)
  })

  test('generateDirectoryTree should generate correct directory tree', () => {
    const actualOutput = generateDirectoryTree(rootPath, '', true)
    assert.ok(
      actualOutput.includes('# clipwrap'),
      'The output does not contain the expected project name header.',
    )
    assert.ok(
      actualOutput.includes('## Directory Structure'),
      'The output does not contain the expected directory structure header.',
    )
    assert.ok(
      actualOutput.includes('## File Contents'),
      'The output does not contain the expected file contents header.',
    )
  })

  test('clipwrap.copyCode should copy file paths and contents to clipboard', async () => {
    const textFile1Url = vscode.Uri.file(path.join(fixturesPath, 'sample.txt'))
    const textFile2Url = vscode.Uri.file(path.join(fixturesPath, 'sample.rs'))

    const textFile1 = await vscode.workspace.openTextDocument(textFile1Url)
    await vscode.window.showTextDocument(textFile1, vscode.ViewColumn.One)

    const textFile2 = await vscode.workspace.openTextDocument(textFile2Url)
    await vscode.window.showTextDocument(textFile2, vscode.ViewColumn.Two)

    await vscode.commands.executeCommand('clipwrap.copyCode')

    const clipboardContent = await vscode.env.clipboard.readText()

    const relativeFile1 = vscode.workspace.asRelativePath(textFile1Url)
    const relativeFile2 = vscode.workspace.asRelativePath(textFile2Url)

    assert.ok(
      clipboardContent.includes('# vsc-clipwrap'),
      'The clipboard content does not contain the expected project name header.',
    )
    assert.ok(
      clipboardContent.includes('## Copied Files'),
      'The clipboard content does not contain the expected copied files header.',
    )
    assert.ok(
      clipboardContent.includes(`  - ${relativeFile1}`),
      `The clipboard content does not include the relative path for ${relativeFile1}.`,
    )
    assert.ok(
      clipboardContent.includes(`  - ${relativeFile2}`),
      `The clipboard content does not include the relative path for ${relativeFile2}.`,
    )
    assert.ok(
      clipboardContent.includes('## File Contents'),
      'The clipboard content does not contain the expected file contents header.',
    )
    assert.ok(
      clipboardContent.includes('こんにちは世界😇'),
      'The clipboard content does not include the expected content for sample.txt.',
    )
    assert.ok(
      clipboardContent.includes('struct User'),
      'The clipboard content does not include the expected content for sample.rs.',
    )
  })

  test('clipwrap.copyDirectoryCode should copy directory structure and file contents to clipboard', async () => {
    const fixturesFolderUrl = vscode.Uri.file(fixturesPath)

    await vscode.commands.executeCommand('clipwrap.copyDirectoryCode', fixturesFolderUrl)

    const clipboardContent = await vscode.env.clipboard.readText()

    assert.ok(
      clipboardContent.includes('# fixtures'),
      'The clipboard content does not contain the expected project name header.',
    )
    assert.ok(
      clipboardContent.includes('## Directory Structure'),
      'The clipboard content does not contain the expected directory structure header.',
    )
    assert.ok(
      clipboardContent.includes('  - sample.txt'),
      'The clipboard content does not include the expected file entry for sample.txt.',
    )
    assert.ok(
      clipboardContent.includes('  - sample.rs'),
      'The clipboard content does not include the expected file entry for sample.rs.',
    )
    assert.ok(
      clipboardContent.includes('## File Contents'),
      'The clipboard content does not contain the expected file contents header.',
    )
    assert.ok(
      clipboardContent.includes('こんにちは世界😇'),
      'The clipboard content does not include the expected content for sample.txt.',
    )
    assert.ok(
      clipboardContent.includes('struct User'),
      'The clipboard content does not include the expected content for sample.rs.',
    )
  })

  test('clipwrap.copyDirectoryTree should copy directory structure without file contents', async () => {
    const fixturesFolderUrl = vscode.Uri.file(fixturesPath)

    await vscode.commands.executeCommand('clipwrap.copyDirectoryTree', fixturesFolderUrl)

    const clipboardContent = await vscode.env.clipboard.readText()

    assert.ok(
      clipboardContent.includes('# fixtures'),
      'The clipboard content does not contain the expected project name header.',
    )
    assert.ok(
      clipboardContent.includes('## Directory Structure'),
      'The clipboard content does not contain the expected directory structure header.',
    )

    assert.ok(
      clipboardContent.includes('- sample.txt'),
      'The directory structure does not include sample.txt.',
    )
    assert.ok(
      clipboardContent.includes('- sample.rs'),
      'The directory structure does not include sample.rs.',
    )
    assert.ok(
      clipboardContent.includes('- sample.json'),
      'The directory structure does not include sample.json.',
    )

    assert.ok(
      !clipboardContent.includes('## File Contents'),
      'The clipboard content should not contain file contents header.',
    )
    assert.ok(
      !clipboardContent.includes('こんにちは世界😇'),
      'The clipboard content should not include file contents.',
    )
    assert.ok(
      !clipboardContent.includes('struct User'),
      'The clipboard content should not include file contents.',
    )
  })

  test('clipwrap.copyDirectoryCode should exclude files matching the specified exclude patterns', async () => {
    const fixturesFolderUrl = vscode.Uri.file(fixturesPath)
    const config = vscode.workspace.getConfiguration('clipWrap')
    const previous = config.get<string[]>('excludePatterns')

    try {
      await config.update(
        'excludePatterns',
        ['*.json', '*.txt'],
        vscode.ConfigurationTarget.Workspace,
      )

      await vscode.commands.executeCommand('clipwrap.copyDirectoryCode', fixturesFolderUrl)

      const clipboardContent = await vscode.env.clipboard.readText()

      assert.ok(
        clipboardContent.includes('# fixtures'),
        'The clipboard content does not contain the expected project name header.',
      )
      assert.ok(
        clipboardContent.includes('## Directory Structure'),
        'The clipboard content does not contain the expected directory structure header.',
      )
      assert.ok(
        !clipboardContent.includes('  - sample.txt'),
        'The clipboard content includes the excluded file sample.txt.',
      )
      assert.ok(
        !clipboardContent.includes('  - sample.json'),
        'The clipboard content includes the excluded file sample.json.',
      )
      assert.ok(
        clipboardContent.includes('  - sample.rs'),
        'The clipboard content does not include the expected file entry for sample.rs.',
      )
      assert.ok(
        clipboardContent.includes('## File Contents'),
        'The clipboard content does not contain the expected file contents header.',
      )
      assert.ok(
        !clipboardContent.includes('こんにちは世界😇'),
        'The clipboard content includes the content of the excluded file sample.txt.',
      )
      assert.ok(
        clipboardContent.includes('struct User'),
        'The clipboard content does not include the expected content for sample.rs.',
      )
    } finally {
      await config.update('excludePatterns', previous, vscode.ConfigurationTarget.Workspace)
    }
  })

  test("clipwrap.copyCurrentTabCode should copy the current tab's file path and contents to clipboard", async () => {
    const rootFolderUrl = vscode.Uri.file(vscode.workspace.rootPath || '')
    await vscode.commands.executeCommand('vscode.openFolder', rootFolderUrl)

    const textFile1Url = vscode.Uri.file(path.join(fixturesPath, 'sample.txt'))
    const textFile2Url = vscode.Uri.file(path.join(fixturesPath, 'sample.rs'))

    const textFile1 = await vscode.workspace.openTextDocument(textFile1Url)
    await vscode.window.showTextDocument(textFile1, vscode.ViewColumn.One)

    const textFile2 = await vscode.workspace.openTextDocument(textFile2Url)
    await vscode.window.showTextDocument(textFile2, vscode.ViewColumn.Two)

    await vscode.commands.executeCommand('workbench.action.focusSecondEditorGroup')

    await vscode.commands.executeCommand('clipwrap.copyCurrentTabCode')

    const clipboardContent = await vscode.env.clipboard.readText()
    const relativeFile2 = vscode.workspace.asRelativePath(textFile2Url)

    assert.ok(
      clipboardContent.includes('# vsc-clipwrap'),
      'The clipboard content does not contain the expected project name header.',
    )
    assert.ok(
      clipboardContent.includes('## Copied Files'),
      'The clipboard content does not contain the expected copied files header.',
    )
    assert.ok(
      clipboardContent.includes(`  - ${relativeFile2}`),
      `The clipboard content does not include the relative path for ${relativeFile2}.`,
    )
    assert.ok(
      !clipboardContent.includes('sample.txt'),
      'The clipboard content includes the non-active file sample.txt.',
    )
    assert.ok(
      clipboardContent.includes('## File Contents'),
      'The clipboard content does not contain the expected file contents header.',
    )
    assert.ok(
      clipboardContent.includes('struct User'),
      'The clipboard content does not include the expected content for sample.rs.',
    )
  })

  test('clipwrap.copyDirectoryTree should output headers only once', async () => {
    const rootPath = vscode.Uri.file(vscode.workspace.rootPath || '')
    await vscode.commands.executeCommand('clipwrap.copyDirectoryTree', rootPath)

    const clipboardContent = await vscode.env.clipboard.readText()

    const projectName = path.basename(rootPath.fsPath)
    const headerOccurrences = (clipboardContent.match(new RegExp(`# ${projectName}`, 'g')) || [])
      .length
    const structureHeaderOccurrences = (clipboardContent.match(/## Directory Structure/g) || [])
      .length

    assert.strictEqual(
      headerOccurrences,
      1,
      'Project name header should appear only once in the output.',
    )
    assert.strictEqual(
      structureHeaderOccurrences,
      1,
      'Directory structure header should appear only once in the output.',
    )
  })

  test('clipwrap.copySelectedFilesCode should copy a single selected file', async () => {
    const textFileUrl = vscode.Uri.file(textFile)

    await vscode.commands.executeCommand('clipwrap.copySelectedFilesCode', textFileUrl)

    const clipboardContent = await vscode.env.clipboard.readText()
    const relativeFile = vscode.workspace.asRelativePath(textFileUrl)

    assert.ok(
      clipboardContent.includes(`# ${projectName}`),
      'The clipboard content does not contain the expected project name header.',
    )
    assert.ok(
      clipboardContent.includes('## Copied Files'),
      'The clipboard content does not contain the expected copied files header.',
    )
    assert.ok(
      clipboardContent.includes(`  - ${relativeFile}`),
      `The clipboard content does not include the relative path for ${relativeFile}.`,
    )
    assert.ok(
      clipboardContent.includes('## File Contents'),
      'The clipboard content does not contain the expected file contents header.',
    )
    assert.ok(
      clipboardContent.includes('こんにちは世界😇'),
      'The clipboard content does not include the expected content for sample.txt.',
    )
  })

  test('clipwrap.copySelectedFilesCode should copy multiple selected files', async () => {
    const textFileUrl = vscode.Uri.file(textFile)
    const rsFileUrl = vscode.Uri.file(rsFile)

    await vscode.commands.executeCommand('clipwrap.copySelectedFilesCode', [textFileUrl, rsFileUrl])

    const clipboardContent = await vscode.env.clipboard.readText()
    const relativeFile1 = vscode.workspace.asRelativePath(textFileUrl)
    const relativeFile2 = vscode.workspace.asRelativePath(rsFileUrl)

    assert.ok(
      clipboardContent.includes(`# ${projectName}`),
      'The clipboard content does not contain the expected project name header.',
    )
    assert.ok(
      clipboardContent.includes(`  - ${relativeFile1}`),
      `The clipboard content does not include ${relativeFile1}.`,
    )
    assert.ok(
      clipboardContent.includes(`  - ${relativeFile2}`),
      `The clipboard content does not include ${relativeFile2}.`,
    )
    assert.ok(
      clipboardContent.includes('こんにちは世界😇'),
      'The clipboard content does not include sample.txt content.',
    )
    assert.ok(
      clipboardContent.includes('struct User'),
      'The clipboard content does not include sample.rs content.',
    )
  })

  test('clipwrap.copySelectedFilesCode should copy directory contents', async () => {
    const fixturesFolderUrl = vscode.Uri.file(fixturesPath)

    await vscode.commands.executeCommand('clipwrap.copySelectedFilesCode', fixturesFolderUrl)

    const clipboardContent = await vscode.env.clipboard.readText()

    assert.ok(
      clipboardContent.includes(`# ${projectName}`),
      'The clipboard content does not contain the expected project name header.',
    )
    assert.ok(
      clipboardContent.includes('## Copied Files'),
      'The clipboard content does not contain the expected copied files header.',
    )
    assert.ok(
      clipboardContent.includes('sample.txt'),
      'The clipboard content does not include sample.txt.',
    )
    assert.ok(
      clipboardContent.includes('sample.rs'),
      'The clipboard content does not include sample.rs.',
    )
    assert.ok(
      !clipboardContent.includes('sample.png'),
      'The clipboard content should not include binary file sample.png.',
    )
    assert.ok(
      !clipboardContent.includes('sample.svg'),
      'The clipboard content should not include non-text file sample.svg.',
    )
    assert.ok(
      clipboardContent.includes('## File Contents'),
      'The clipboard content does not contain the expected file contents header.',
    )
  })

  test('clipwrap.copySelectedFilesCode should handle mixed file and directory selection', async () => {
    const textFileUrl = vscode.Uri.file(textFile)
    const fixturesFolderUrl = vscode.Uri.file(fixturesPath)

    await vscode.commands.executeCommand('clipwrap.copySelectedFilesCode', [
      textFileUrl,
      fixturesFolderUrl,
    ])

    const clipboardContent = await vscode.env.clipboard.readText()

    assert.ok(
      clipboardContent.includes(`# ${projectName}`),
      'The clipboard content does not contain the expected project name header.',
    )
    assert.ok(
      clipboardContent.includes('## Copied Files'),
      'The clipboard content does not contain the expected copied files header.',
    )
    assert.ok(
      clipboardContent.includes('## File Contents'),
      'The clipboard content does not contain the expected file contents header.',
    )

    // sample.txtは明示選択+ディレクトリ内に存在するが重複しないこと
    const relativeTxt = vscode.workspace.asRelativePath(textFileUrl)
    const txtHeaderOccurrences = (
      clipboardContent.match(new RegExp(`### ${escapeRegex(relativeTxt)}`, 'g')) || []
    ).length
    assert.strictEqual(
      txtHeaderOccurrences,
      1,
      'sample.txt should appear exactly once in file contents (deduplicated).',
    )
  })

  test('clipwrap.copySelectedFilesCode should apply excludePatterns to directory but not explicit files', async () => {
    const jsonFileUrl = vscode.Uri.file(jsonFile)
    const fixturesFolderUrl = vscode.Uri.file(fixturesPath)
    const config = vscode.workspace.getConfiguration('clipWrap')
    const previous = config.get<string[]>('excludePatterns')

    try {
      await config.update(
        'excludePatterns',
        ['*.json', '*.txt'],
        vscode.ConfigurationTarget.Workspace,
      )

      await vscode.commands.executeCommand('clipwrap.copySelectedFilesCode', [
        jsonFileUrl,
        fixturesFolderUrl,
      ])

      const clipboardContent = await vscode.env.clipboard.readText()

      // 明示選択されたjsonファイルはexclude対象外
      const relativeJson = vscode.workspace.asRelativePath(jsonFileUrl)
      assert.ok(
        clipboardContent.includes(`  - ${relativeJson}`),
        'Explicitly selected json file should not be excluded.',
      )
      assert.ok(
        clipboardContent.includes('## File Contents'),
        'The clipboard content does not contain the expected file contents header.',
      )

      // ディレクトリから展開されたtxt/jsonは除外される
      const relativeTxt = vscode.workspace.asRelativePath(
        vscode.Uri.file(path.join(fixturesPath, 'sample.txt')),
      )
      assert.ok(
        !clipboardContent.includes(`  - ${relativeTxt}`),
        'Directory-expanded sample.txt should be excluded by excludePatterns.',
      )
    } finally {
      await config.update('excludePatterns', previous, vscode.ConfigurationTarget.Workspace)
    }
  })
})

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

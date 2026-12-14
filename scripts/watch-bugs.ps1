# Bug Watcher - watches project files and runs a read-only Claude Code review on changes.
# Run from project root: powershell -ExecutionPolicy Bypass -File .\scripts\watch-bugs.ps1

param(
    [string]$WatchPath = (Get-Location).Path,
    [int]$DebounceSeconds = 4
)

# UTF-8 so non-ASCII characters in file contents survive the pipe to claude
$OutputEncoding = New-Object System.Text.UTF8Encoding($false)

$script:ReviewInProgress = $false
$script:ReviewCount = 0
$script:LastModified = @{}      # path -> last write time
$script:Pending = @{}           # paths collected for the next review
$script:LastChangeTime = $null

$ValidExtensions = @(".js", ".jsx", ".ts", ".tsx", ".mjs", ".css", ".json", ".java", ".xml")
$ExcludedDirNames = @("node_modules", ".git", "dist", "build", "gradle", "out", ".claude", "scripts", "assets")

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Bug Watcher Starting" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Watch Path: $WatchPath"
Write-Host "Debounce: $DebounceSeconds seconds"
Write-Host "Press Ctrl+C to stop"
Write-Host ""

function Get-ValidFiles {
    # Walk the tree but skip excluded directories entirely, so huge folders
    # like node_modules are never scanned.
    $files = @()
    $dirsToVisit = [System.Collections.Generic.Stack[string]]::new()
    $dirsToVisit.Push($WatchPath)

    while ($dirsToVisit.Count -gt 0) {
        $dir = $dirsToVisit.Pop()

        foreach ($sub in @(Get-ChildItem -LiteralPath $dir -Directory -ErrorAction SilentlyContinue)) {
            if ($ExcludedDirNames -notcontains $sub.Name) {
                $dirsToVisit.Push($sub.FullName)
            }
        }

        foreach ($f in @(Get-ChildItem -LiteralPath $dir -File -ErrorAction SilentlyContinue)) {
            if ($f.Name -eq "package-lock.json") { continue }  # generated, huge
            $ext = [System.IO.Path]::GetExtension($f.FullName).ToLower()
            if ($ValidExtensions -contains $ext) { $files += $f }
        }
    }
    return $files
}

function Start-Review {
    param([string[]]$ChangedFiles)

    if ($script:ReviewInProgress) {
        Write-Host "[SKIP] Review already in progress..." -ForegroundColor DarkGray
        return
    }

    $script:ReviewInProgress = $true
    $script:ReviewCount++
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "[$timestamp] Review #$($script:ReviewCount)" -ForegroundColor Cyan
    Write-Host "Changed Files:" -ForegroundColor Cyan
    foreach ($file in $ChangedFiles) {
        $relPath = $file.Substring($WatchPath.Length).TrimStart("\")
        Write-Host "  - $relPath" -ForegroundColor Gray
    }
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""

    try {
        $promptTemplatePath = Join-Path $PSScriptRoot "bug-hunter-prompt.md"
        if (-not (Test-Path $promptTemplatePath)) {
            throw "bug-hunter-prompt.md not found at $promptTemplatePath"
        }

        # The template holds the rules; changed files are appended below it.
        $prompt = [System.IO.File]::ReadAllText($promptTemplatePath)
        $prompt = $prompt.Replace("[CHANGED_FILES_PLACEHOLDER]", "changed")

        foreach ($file in $ChangedFiles) {
            $relPath = $file.Substring($WatchPath.Length).TrimStart("\")
            $content = [System.IO.File]::ReadAllText($file)
            $prompt += "`n`n--- File: $relPath ---`n$content"
        }

        # Prompt goes through stdin so long file contents never hit the
        # Windows command-line length limit.
        $result = $prompt | & claude -p --allowed-tools "Read" --max-turns 10 2>&1

        foreach ($line in $result) {
            if ($line -match "^\[") {
                Write-Host $line -ForegroundColor Yellow
            } elseif ($line -match "No confirmed bugs") {
                Write-Host $line -ForegroundColor Green
            } else {
                Write-Host $line
            }
        }
    } catch {
        Write-Host "ERROR: Claude Code review failed" -ForegroundColor Red
        Write-Host $_.Exception.Message -ForegroundColor Red
    } finally {
        $script:ReviewInProgress = $false
    }
}

Write-Host "Watcher active. Monitoring for file changes..." -ForegroundColor Green
Write-Host ""

# Snapshot current files so existing files do not count as "changed" at startup
foreach ($f in Get-ValidFiles) {
    $script:LastModified[$f.FullName] = $f.LastWriteTime
}

try {
    while ($true) {
        $files = @(Get-ValidFiles)

        foreach ($f in $files) {
            $path = $f.FullName
            $current = $f.LastWriteTime
            if (-not $script:LastModified.ContainsKey($path) -or $current -gt $script:LastModified[$path]) {
                $script:LastModified[$path] = $current
                $script:Pending[$path] = $true
                $script:LastChangeTime = Get-Date
            }
        }

        # Forget files that were deleted
        $currentPaths = @($files | ForEach-Object { $_.FullName })
        foreach ($path in @($script:LastModified.Keys)) {
            if ($currentPaths -notcontains $path) {
                $script:LastModified.Remove($path)
            }
        }

        # Start one review once changes have settled for the debounce period.
        # Changes made during a running review stay in $Pending and are
        # reviewed right after the current one finishes.
        if ($script:Pending.Count -gt 0 -and -not $script:ReviewInProgress -and $null -ne $script:LastChangeTime) {
            $quietFor = ((Get-Date) - $script:LastChangeTime).TotalSeconds
            if ($quietFor -ge $DebounceSeconds) {
                $batch = @($script:Pending.Keys)
                $script:Pending = @{}
                Start-Review -ChangedFiles $batch
                $script:LastChangeTime = $null
            }
        }

        Start-Sleep -Milliseconds 500
    }
} catch {
    Write-Host "ERROR: watcher stopped unexpectedly" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}

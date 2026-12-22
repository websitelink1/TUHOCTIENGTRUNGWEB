<#
.SYNOPSIS
  Mirrors Hán Ngữ Studio files into your GitHub Desktop repository folder
  and optionally auto-commits & pushes changes using GitHub Desktop's bundled git.exe.

.EXAMPLE
  # One-time sync (review & push manually in GitHub Desktop):
  powershell -ExecutionPolicy Bypass -File scripts/auto_sync_github.ps1

  # Watch continuously and auto-commit + push whenever a file changes:
  powershell -ExecutionPolicy Bypass -File scripts/auto_sync_github.ps1 -Watch -AutoPush

  # Custom cloned repo path:
  powershell -ExecutionPolicy Bypass -File scripts/auto_sync_github.ps1 -RepoPath "D:\GitHub\TUHOCTIENGTRUNGWEB" -Watch
#>
param(
  [string]$RepoPath = (Join-Path $env:USERPROFILE "Documents\GitHub\TUHOCTIENGTRUNGWEB"),
  [switch]$Watch,
  [switch]$AutoPush
)

$SourceRoot = Split-Path -Parent $PSScriptRoot

function Find-GitExe {
  $sys = Get-Command git -ErrorAction SilentlyContinue
  if ($sys) { return $sys.Source }
  $ghdRoot = Join-Path $env:LOCALAPPDATA "GitHubDesktop"
  if (Test-Path $ghdRoot) {
    $found = Get-ChildItem $ghdRoot -Filter "app-*" -Directory |
      Sort-Object Name -Descending |
      ForEach-Object { Join-Path $_.FullName "resources\app\git\cmd\git.exe" } |
      Where-Object { Test-Path $_ } |
      Select-Object -First 1
    if ($found) { return $found }
  }
  return $null
}

$GitExe = Find-GitExe
if (-not (Test-Path $RepoPath)) {
  Write-Host "ERROR: GitHub Desktop repository folder not found:" -ForegroundColor Red
  Write-Host "  $RepoPath"
  Write-Host ""
  Write-Host "How to fix (1 minute):" -ForegroundColor Yellow
  Write-Host "  1. Open GitHub Desktop -> File -> Clone repository..."
  Write-Host "  2. Select 'websitelink1/TUHOCTIENGTRUNGWEB'"
  Write-Host "  3. Set Local Path to: $env:USERPROFILE\Documents\GitHub\TUHOCTIENGTRUNGWEB"
  Write-Host "  4. Click Clone, then run this script again!"
  exit 1
}

$IncludeDirs  = @("css", "js", "data", "audio", "scripts", "supabase")
$IncludeFiles = @("index.html", "README.md", "QUALITY_AUDIT.md")

function Sync-ProjectFiles {
  Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Syncing to $RepoPath ..." -ForegroundColor Cyan
  foreach ($f in $IncludeFiles) {
    $src = Join-Path $SourceRoot $f
    if (Test-Path $src) {
      Copy-Item -Path $src -Destination (Join-Path $RepoPath $f) -Force
    }
  }
  foreach ($d in $IncludeDirs) {
    $srcDir = Join-Path $SourceRoot $d
    $dstDir = Join-Path $RepoPath $d
    if (Test-Path $srcDir) {
      # Mirror folder contents cleanly (deletes removed files like old world.js)
      & robocopy $srcDir $dstDir /MIR /NFL /NDL /NJH /NJS /NC /NS /NP | Out-Null
    }
  }
  Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Files synced!" -ForegroundColor Green

  if ($AutoPush -and $GitExe -and (Test-Path (Join-Path $RepoPath ".git"))) {
    Push-Location $RepoPath
    try {
      $status = & $GitExe status --porcelain
      if ($status) {
        $msg = "Auto-update $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
        & $GitExe add -A
        & $GitExe commit -m $msg
        & $GitExe push
        Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Committed & pushed: $msg" -ForegroundColor Green
      } else {
        Write-Host "[$(Get-Date -Format 'HH:mm:ss')] No git changes to push." -ForegroundColor DarkGray
      }
    } finally {
      Pop-Location
    }
  } elseif ($GitExe -and (Test-Path (Join-Path $RepoPath ".git"))) {
    Write-Host "Open GitHub Desktop to review, commit, and push your changes." -ForegroundColor Yellow
  }
}

Sync-ProjectFiles

if (-not $Watch) { exit 0 }

Write-Host ""
Write-Host "Watching for changes in: $SourceRoot  (Press Ctrl+C to stop)" -ForegroundColor Cyan
$watcher = New-Object System.IO.FileSystemWatcher
$watcher.Path = $SourceRoot
$watcher.IncludeSubdirectories = $true
$watcher.EnableRaisingEvents = $true

$script:lastSync = [DateTime]::MinValue
$handler = {
  $path = $Event.SourceEventArgs.FullPath
  if ($path -match '\\_backup\\|\\\.git\\') { return }
  $now = [DateTime]::UtcNow
  if (($now - $script:lastSync).TotalSeconds -lt 3) { return }
  $script:lastSync = $now
  Start-Sleep -Milliseconds 600
  Sync-ProjectFiles
}

Register-ObjectEvent $watcher Changed -Action $handler | Out-Null
Register-ObjectEvent $watcher Created -Action $handler | Out-Null
Register-ObjectEvent $watcher Deleted -Action $handler | Out-Null
Register-ObjectEvent $watcher Renamed -Action $handler | Out-Null

try {
  while ($true) { Start-Sleep -Seconds 1 }
} finally {
  Get-EventSubscriber | Unregister-Event
  $watcher.Dispose()
}

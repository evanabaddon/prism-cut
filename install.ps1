<#
.SYNOPSIS
  Install or update the Prism Cut skill for Google Antigravity, Claude Code, Cursor, Codex, or the current project.
.EXAMPLE
  irm https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.ps1 | iex
.EXAMPLE
  .\install.ps1 -Target claude
#>
param(
  [ValidateSet("antigravity", "claude", "cursor", "codex", "project")]
  [string]$Target = "antigravity"
)

$ErrorActionPreference = "Stop"
$RepoUrl = "https://github.com/evanabaddon/prism-cut.git"

$Dest = switch ($Target) {
  "antigravity" { Join-Path $env:USERPROFILE ".gemini\config\skills\prism-cut" }
  "claude"      { Join-Path $env:USERPROFILE ".claude\skills\prism-cut" }
  "cursor"      { Join-Path $env:USERPROFILE ".cursor\skills\prism-cut" }
  "codex"       { Join-Path $env:USERPROFILE ".codex\skills\prism-cut" }
  "project"     { Join-Path (Get-Location) ".agents\skills\prism-cut" }
}

if (Test-Path (Join-Path $Dest ".git")) {
  Write-Host "Updating Prism Cut in $Dest..." -ForegroundColor Cyan
  git -C $Dest pull --ff-only
} else {
  $Parent = Split-Path -Parent $Dest
  New-Item -ItemType Directory -Force -Path $Parent | Out-Null
  Write-Host "Installing Prism Cut for '$Target' -> $Dest..." -ForegroundColor Cyan
  git clone --depth 1 $RepoUrl $Dest
}

Write-Host "Done! Prism Cut is ready at: $Dest" -ForegroundColor Green

$Py = Get-Command python, py -ErrorAction SilentlyContinue | Select-Object -First 1
$Doctor = Join-Path $Dest "scripts\doctor.py"
$Root = Join-Path $env:USERPROFILE "prism-clips"
if ($Py) {
  Write-Host "`nChecking dependencies (projects root: $Root):" -ForegroundColor Cyan
  & $Py.Source $Doctor --root $Root
  Write-Host "`nFix what is missing above, or let Prism Cut install the Python parts and the whisper model:"
  Write-Host "  $($Py.Source) `"$Doctor`" --root `"$Root`" --install"
} else {
  Write-Host "Python 3.10+ not found: winget install Python.Python.3.12, then run: python `"$Doctor`" --root `"$Root`" --install" -ForegroundColor Yellow
}

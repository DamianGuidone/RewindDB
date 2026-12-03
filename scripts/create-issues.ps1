param(
  [string]$Repo = 'DamianGuidone/RewindDB',
  [string]$GhPath = 'C:\Program Files\GitHub CLI\gh.exe',
  [string]$Only = ''
)

# ASCII-only on purpose: Windows PowerShell 5.1 reads .ps1 as ANSI without a BOM.
$root = Split-Path -Parent $PSScriptRoot
$draft = Join-Path $root 'docs/ISSUES_BORRADOR.md'
$raw = [System.IO.File]::ReadAllText($draft, [System.Text.Encoding]::UTF8)
$parts = [regex]::Split($raw, '(?m)^## Issue ')
$utf8 = New-Object System.Text.UTF8Encoding($false)

for ($i = 1; $i -lt $parts.Count; $i++) {
  $section = $parts[$i]
  $numberMatch = [regex]::Match($section, '^(\d+)')
  if (-not $numberMatch.Success) { continue }
  $num = $numberMatch.Groups[1].Value
  if ($Only -and $num -notin ($Only -split ',')) { continue }

  $lines = $section -split "`n"
  $title = $lines[0].Trim()

  $labelsLine = $lines | Where-Object { $_ -match '^\*\*Etiquetas:\*\*' } | Select-Object -First 1
  $labels = @()
  if ($labelsLine) {
    $labels = @(
      ($labelsLine -replace '^\*\*Etiquetas:\*\*', '').Trim().Split(',') |
        ForEach-Object { $_.Trim().Trim('`') } | Where-Object { $_.Length -gt 0 }
    )
  }

  $bodyStart = -1
  for ($j = 0; $j -lt $lines.Count; $j++) {
    if ($lines[$j] -match '^\*\*Cuerpo:\*\*') { $bodyStart = $j; break }
  }
  if ($bodyStart -lt 0) { Write-Output "SIN CUERPO: $title"; continue }

  $body = ($lines[($bodyStart + 1)..($lines.Count - 1)] -join "`n")
  $body = ($body -split '(?m)^---\s*$')[0].Trim()

  $temp = Join-Path $env:TEMP ("rewind-issue-$num-" + [guid]::NewGuid().ToString('N') + '.md')
  [System.IO.File]::WriteAllText($temp, $body, $utf8)

  $issueArgs = @('issue', 'create', '--repo', $Repo, '--title', $title, '--body-file', $temp)
  foreach ($label in $labels) { $issueArgs += @('--label', $label) }

  if ($num -in @('1', '2', '3')) { $milestone = 'Backlog' }
  elseif ($num -in @('4', '5')) { $milestone = 'v0.2.0 - GUI real' }
  else { $milestone = 'v0.1.0 - Publicacion' }
  $issueArgs += @('--milestone', $milestone)

  $result = & $GhPath @issueArgs 2>&1
  Write-Output ("Issue {0}: {1}" -f $num, ($result | Select-Object -Last 1))
  Remove-Item $temp -ErrorAction SilentlyContinue
}

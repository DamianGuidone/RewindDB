# ASCII-only: strip the draft number prefix from issue titles.
param(
  [string]$Repo = 'DamianGuidone/RewindDB',
  [string]$GhPath = 'C:\Program Files\GitHub CLI\gh.exe'
)

for ($n = 1; $n -le 7; $n++) {
  $json = & $GhPath issue view $n --repo $Repo --json title 2>&1 | ConvertFrom-Json
  if (-not $json) { continue }
  $title = [string]$json.title
  $clean = [regex]::Replace($title, '^\d+\s+.\s+', '')
  if ($clean -ne $title) {
    & $GhPath issue edit $n --repo $Repo --title $clean 2>&1 | Out-Null
    Write-Output ("{0}: {1}" -f $n, $clean)
  }
}

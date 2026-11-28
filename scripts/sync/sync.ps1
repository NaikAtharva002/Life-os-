param(
  [Parameter(Position = 0)]
  [ValidateSet('start', 'status', 'sync', 'finish', 'sync-start', 'sync-status', 'sync-finish')]
  [string]$Command = 'status',

  [Parameter(ValueFromRemainingArguments = $true)]
  [string[]]$RestArgs
)

$scriptPath = Join-Path $PSScriptRoot 'git-sync.mjs'
& node $scriptPath $Command @RestArgs
exit $LASTEXITCODE

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
& node (Join-Path $RepoRoot 'scripts\git-sync.mjs') 'sync' @args
exit $LASTEXITCODE

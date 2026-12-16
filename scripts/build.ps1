param()
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $repoRoot
try {
    dotnet restore 'backend/QalamAkhar.slnx'
    if ($LASTEXITCODE -ne 0) { throw 'dotnet restore failed' }
    dotnet build 'backend/QalamAkhar.slnx' --no-restore
    if ($LASTEXITCODE -ne 0) { throw 'dotnet build failed' }
    pnpm --dir 'frontend' install --frozen-lockfile
    if ($LASTEXITCODE -ne 0) { throw 'pnpm install failed' }
    pnpm --dir 'frontend' build
    if ($LASTEXITCODE -ne 0) { throw 'frontend build failed' }
} finally {
    Pop-Location
}

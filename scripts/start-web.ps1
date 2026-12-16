# راه‌اندازی فرانت‌اند (Next.js)
# استفاده:  .\scripts\start-web.ps1            (حالت توسعه)
#           .\scripts\start-web.ps1 -Prod      (اجرای بیلد آماده)

param(
    [switch]$Prod
)

$ErrorActionPreference = 'Stop'

try {
    [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
    $OutputEncoding = [Console]::OutputEncoding
}
catch { }

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Definition)
$frontend = Join-Path $root 'frontend'

# نوشتن کش ابزارهای Node در پروفایل کاربر
$profileDir = [Environment]::GetFolderPath('UserProfile')
if (-not $env:USERPROFILE) { $env:USERPROFILE = $profileDir }
if (-not $env:HOME) { $env:HOME = $profileDir }
if (-not $env:APPDATA) { $env:APPDATA = [Environment]::GetFolderPath('ApplicationData') }
if (-not $env:LOCALAPPDATA) { $env:LOCALAPPDATA = [Environment]::GetFolderPath('LocalApplicationData') }

Set-Location $frontend

if (-not (Test-Path (Join-Path $frontend 'node_modules'))) {
    Write-Host 'نصب وابستگی‌ها…' -ForegroundColor Yellow
    npm install
}

if ($Prod) {
    if (-not (Test-Path (Join-Path $frontend '.next'))) {
        Write-Host 'ساخت بیلد تولیدی…' -ForegroundColor Yellow
        npm run build
    }
    Write-Host 'فرانت‌اند: http://localhost:3000' -ForegroundColor Cyan
    npx next start -p 3000
}
else {
    Write-Host 'فرانت‌اند: http://localhost:3000' -ForegroundColor Cyan
    npx next dev -p 3000
}

# راه‌اندازی سرور API (بک‌اند .NET)
# استفاده:  .\scripts\start-api.ps1
# اختیاری: -Password 'NewPass1!' -ResetAdminPassword

param(
    [string]$Password,
    [switch]$ResetAdminPassword
)

$ErrorActionPreference = 'Stop'

function New-RandomPassword {
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%*-_'
    $bytes = New-Object byte[] 20
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $generator.GetBytes($bytes)
        return -join ($bytes | ForEach-Object { $alphabet[[int]$_ % $alphabet.Length] })
    }
    finally { $generator.Dispose() }
}

$generatedResetPassword = $false
if ($ResetAdminPassword -and [string]::IsNullOrWhiteSpace($Password) -and [string]::IsNullOrWhiteSpace($env:AdminSeed__Password)) {
    $Password = New-RandomPassword
    $generatedResetPassword = $true
}
if (-not [string]::IsNullOrWhiteSpace($Password)) { $env:AdminSeed__Password = $Password }
if ($generatedResetPassword) { Write-Warning "رمز جدید مدیر؛ آن را اکنون ذخیره کنید: $Password" }

try {
    [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
    $OutputEncoding = [Console]::OutputEncoding
}
catch { }

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Definition)
$backend = Join-Path $root 'backend'

# انتخاب یک dotnet که SDK دارد (برخی نصب‌های همراه برنامه فقط runtime دارند)
$probe = @(
    'C:\Program Files\dotnet\dotnet.exe',
    (Join-Path $env:ProgramFiles 'dotnet\dotnet.exe'),
    $(if ($env:DOTNET_ROOT) { Join-Path $env:DOTNET_ROOT 'dotnet.exe' }),
    (Get-Command dotnet -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source)
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -Unique

$dotnetExe = $null
foreach ($candidate in $probe) {
    $sdks = & $candidate --list-sdks 2>$null
    if ($LASTEXITCODE -eq 0 -and $sdks) {
        $dotnetExe = $candidate
        break
    }
}

if (-not $dotnetExe) {
    throw '.NET SDK یافت نشد. .NET SDK 10 را نصب کنید (https://aka.ms/dotnet/download).'
}

$dotnetRoot = Split-Path -Parent $dotnetExe
$env:DOTNET_ROOT = $dotnetRoot
$env:PATH = "$dotnetRoot;$env:PATH"

# متغیرهای محیطی پروفایل کاربر (برای NuGet و کش ابزارها الزامی است)
$profileDir = [Environment]::GetFolderPath('UserProfile')
if (-not $env:USERPROFILE) { $env:USERPROFILE = $profileDir }
if (-not $env:HOME) { $env:HOME = $profileDir }
if (-not $env:APPDATA) { $env:APPDATA = [Environment]::GetFolderPath('ApplicationData') }
if (-not $env:LOCALAPPDATA) { $env:LOCALAPPDATA = [Environment]::GetFolderPath('LocalApplicationData') }
$env:NUGET_PACKAGES = Join-Path $profileDir '.nuget\packages'

# تنظیمات اجرا
$env:ASPNETCORE_URLS = 'http://localhost:5000'
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:AdminSeed__ResetPassword = if ($ResetAdminPassword) { 'true' } else { 'false' }

Write-Host "API: http://localhost:5000" -ForegroundColor Cyan
Write-Host "کاربر مدیر: admin" -ForegroundColor Cyan
if ($ResetAdminPassword) {
    Write-Host 'رمز مدیر با مقدار داده‌شده بازنشانی می‌شود.' -ForegroundColor Yellow
}

Set-Location $backend
& $dotnetExe run --project QalamAkhar.Api --no-launch-profile

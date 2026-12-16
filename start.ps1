# اجرای یک‌کلیکی «قلم آخر»: API روی پورت 5000 و فرانت‌اند روی پورت 3000
#
#   .\start.ps1                      اجرای معمولی
#   .\start.ps1 -ResetAdminPassword  بازنشانی رمز مدیر به رمز تصادفی
#   .\start.ps1 -Password 'NewPass1!' -ResetAdminPassword
#   .\start.ps1 -Prod               اجرای بیلد تولیدی فرانت‌اند
#
# اگر PowerShell از اجرای اسکریپت جلوگیری کرد، یک بار این را اجرا کنید:
#   Set-ExecutionPolicy -Scope CurrentUser RemoteSigned

param(
    [string]$Password,
    [switch]$ResetAdminPassword,
    [switch]$Prod,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'

try {
    [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
    $OutputEncoding = [Console]::OutputEncoding
}
catch { }

$root = Split-Path -Parent $MyInvocation.MyCommand.Definition
$apiScript = Join-Path $root 'scripts\start-api.ps1'
$webScript = Join-Path $root 'scripts\start-web.ps1'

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

if ($ResetAdminPassword -and [string]::IsNullOrWhiteSpace($Password) -and [string]::IsNullOrWhiteSpace($env:AdminSeed__Password)) {
    $Password = New-RandomPassword
}
if ($ResetAdminPassword -and [string]::IsNullOrWhiteSpace($Password)) { $Password = $env:AdminSeed__Password }
if (-not [string]::IsNullOrWhiteSpace($Password)) { $env:AdminSeed__Password = $Password }

function Test-Port([int]$port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $client.Connect('127.0.0.1', $port)
        return $true
    }
    catch {
        return $false
    }
    finally {
        $client.Dispose()
    }
}

# ۱) پایگاه داده
if (-not (Test-Port 5432)) {
    Write-Host 'PostgreSQL روی پورت 5432 پاسخ نمی‌دهد؛ تلاش برای اجرای سرویس…' -ForegroundColor Yellow
    $service = Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($service) {
        try { Start-Service $service.Name }
        catch { Write-Host "اجرای سرویس $($service.Name) ناموفق بود: $($_.Exception.Message)" -ForegroundColor Red }
    }
    else {
        Write-Host 'سرویس PostgreSQL پیدا نشد.' -ForegroundColor Red
    }
}

# ۲) API
if (Test-Port 5000) {
    if ($ResetAdminPassword) { throw 'API از قبل در حال اجراست؛ ابتدا API را متوقف کنید و سپس بازنشانی را اجرا کنید.' }
    Write-Host 'API از قبل روی پورت 5000 در حال اجراست.' -ForegroundColor Yellow
}
else {
    $apiCommand = "& '$apiScript'"
    if ($ResetAdminPassword) { $apiCommand += ' -ResetAdminPassword' }

    Start-Process -FilePath 'powershell.exe' `
        -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $apiCommand `
        -WorkingDirectory $root | Out-Null

    Write-Host 'در حال آماده‌سازی API…' -ForegroundColor Cyan
    $ready = $false
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Seconds 1
        if (Test-Port 5000) { $ready = $true; break }
    }
    if (-not $ready) {
        Write-Host 'API بالا نیامد؛ پنجرهٔ آن را برای دیدن خطا بررسی کنید.' -ForegroundColor Red
    }
}

# ۳) فرانت‌اند
if (Test-Port 3000) {
    Write-Host 'فرانت‌اند از قبل روی پورت 3000 در حال اجراست.' -ForegroundColor Yellow
}
else {
    $webCommand = "& '$webScript'"
    if ($Prod) { $webCommand += ' -Prod' }

    Start-Process -FilePath 'powershell.exe' `
        -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $webCommand `
        -WorkingDirectory $root | Out-Null

    Write-Host 'در حال آماده‌سازی فرانت‌اند…' -ForegroundColor Cyan
    for ($i = 0; $i -lt 90; $i++) {
        Start-Sleep -Seconds 1
        if (Test-Port 3000) { break }
    }
}

Write-Host ''
Write-Host 'آدرس سایت : http://localhost:3000' -ForegroundColor Green
Write-Host 'نام کاربری : admin' -ForegroundColor Green
if ($ResetAdminPassword) {
    Write-Host "رمز عبور  : $Password  (بازنشانی شد)" -ForegroundColor Green
}
else {
    Write-Host 'رمز عبور  : همان رمزی که پیش‌تر تعیین شده است.' -ForegroundColor Green
    Write-Host 'برای بازنشانی رمز تصادفی:  .\start.ps1 -ResetAdminPassword' -ForegroundColor DarkGray
}
Write-Host ''
Write-Host 'نکته: سایت را با آدرس localhost باز کنید (نه با IP یا فایل).' -ForegroundColor DarkGray

if (-not $NoBrowser) {
    Start-Sleep -Seconds 2
    Start-Process 'http://localhost:3000'
}

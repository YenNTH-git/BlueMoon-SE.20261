<#
.SYNOPSIS
  Starts BlueMoon locally (MySQL check, backend, frontend) with one command.

.DESCRIPTION
  First run asks for the MySQL schema and the two accounts created by Setup-BlueMoonMySql.ps1
  and stores them in .local\profile-<name>.clixml (ignored by Git, passwords encrypted by
  Windows DPAPI for your user). Later runs need no input:

    .\scripts\Start-BlueMoon.ps1                 # profile "default" (bluemoon_db)
    .\scripts\Start-BlueMoon.ps1 -Profile demo   # profile created by New-BlueMoonDemo.ps1
    .\scripts\Stop-BlueMoon.ps1                  # stop backend and frontend

  Backend and frontend run in the background; logs are written to .local\logs\.

.PARAMETER Setup            Ask for the connection details again and overwrite the profile.
.PARAMETER BootstrapAdmin   Create the first ADMIN on this start (only when the schema has none).
.PARAMETER Force            Stop java/node processes that already listen on the backend/frontend ports.
#>
[CmdletBinding()]
param(
    [ValidatePattern('^[a-z0-9_-]{1,32}$')]
    [string]$Profile = 'default',
    [switch]$Setup,
    [switch]$BootstrapAdmin,
    [switch]$Force,
    [switch]$NoBrowser,
    [int]$TimeoutSeconds = 240
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'BlueMoonDev.psm1') -Force
$repo = Get-BlueMoonRepo

# ---------------------------------------------------------------- profile
$config = Read-BlueMoonProfile $Profile
if ($Setup -or -not $config) {
    Write-Host "Thiết lập hồ sơ '$Profile' (chỉ hỏi một lần, lưu mã hóa trong .local\)." -ForegroundColor Cyan
    $read = { param($label, $default) $v = Read-Host "$label [$default]"; if ([string]::IsNullOrWhiteSpace($v)) { $default } else { $v.Trim() } }
    $db = & $read 'Schema MySQL' 'bluemoon_db'
    $config = [pscustomobject]@{
        MySqlHost         = & $read 'MySQL host' '127.0.0.1'
        MySqlPort         = [int](& $read 'MySQL port' '3306')
        Database          = $db
        AppUser           = & $read 'Tài khoản ứng dụng' 'bluemoon_app'
        AppPassword       = Read-Host 'Mật khẩu tài khoản ứng dụng' -AsSecureString
        MigrationUser     = & $read 'Tài khoản migration' 'bluemoon_migrate'
        MigrationPassword = Read-Host 'Mật khẩu tài khoản migration' -AsSecureString
        BackendPort       = [int](& $read 'Cổng backend' '8080')
        FrontendPort      = [int](& $read 'Cổng frontend' '5173')
    }
    Save-BlueMoonProfile $Profile $config
}

# ---------------------------------------------------------------- checks
if (-not (Test-TcpPort $config.MySqlHost $config.MySqlPort)) {
    $svc = Get-Service -Name 'MySQL*' -ErrorAction SilentlyContinue | Select-Object -First 1
    $hint = if ($svc) { "Dịch vụ $($svc.Name) đang $($svc.Status). Mở PowerShell quyền Administrator và chạy: Start-Service $($svc.Name)" } else { 'Hãy khởi động MySQL Server.' }
    throw "Không kết nối được MySQL tại $($config.MySqlHost):$($config.MySqlPort). $hint"
}
$runPath = Get-BlueMoonRunPath $Profile
foreach ($port in @($config.BackendPort, $config.FrontendPort)) {
    $owner = Get-PortOwner $port
    if (-not $owner) { continue }
    if ($Force -and $owner.ProcessName -in @('java', 'node')) {
        Write-Host "Dừng $($owner.ProcessName) (pid $($owner.Id)) đang giữ cổng $port." -ForegroundColor Yellow
        Stop-ProcessTree $owner.Id
        Start-Sleep -Seconds 2
    } else {
        throw "Cổng $port đang được $($owner.ProcessName) (pid $($owner.Id)) sử dụng. Chạy .\scripts\Stop-BlueMoon.ps1 -Profile $Profile hoặc thêm -Force."
    }
}
foreach ($tool in 'java', 'npm.cmd') {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "Thiếu $tool trong PATH (cần JDK 17+ và Node.js)." }
}

# ---------------------------------------------------------------- start
$logDir = Join-Path $repo '.local\logs'
New-Item -ItemType Directory -Force $logDir | Out-Null
$backendLog = Join-Path $logDir "backend-$Profile.log"
$frontendLog = Join-Path $logDir "frontend-$Profile.log"

if (-not (Test-Path (Join-Path $repo 'frontend\node_modules'))) {
    Write-Host 'Cài thư viện frontend (npm ci, chỉ lần đầu)...' -ForegroundColor Cyan
    Push-Location (Join-Path $repo 'frontend')
    try { & npm.cmd ci --no-audit --no-fund; if ($LASTEXITCODE -ne 0) { throw 'npm ci thất bại.' } } finally { Pop-Location }
}

# Secrets go to the child processes through inherited environment variables only,
# then are removed from this session. Nothing is written to disk in plain text.
$envNames = 'DB_URL', 'DB_USERNAME', 'DB_PASSWORD', 'DB_MIGRATION_USERNAME', 'DB_MIGRATION_PASSWORD', 'SERVER_PORT',
            'BLUEMOON_BOOTSTRAP_ADMIN', 'BLUEMOON_ADMIN_LOGIN', 'BLUEMOON_ADMIN_PASSWORD', 'BLUEMOON_API_TARGET'
$saved = @{}
foreach ($n in $envNames) { $saved[$n] = [Environment]::GetEnvironmentVariable($n, 'Process') }
try {
    $env:DB_URL = "jdbc:mysql://$($config.MySqlHost):$($config.MySqlPort)/$($config.Database)"
    $env:DB_USERNAME = $config.AppUser
    $env:DB_PASSWORD = ConvertTo-PlainText $config.AppPassword
    $env:DB_MIGRATION_USERNAME = $config.MigrationUser
    $env:DB_MIGRATION_PASSWORD = ConvertTo-PlainText $config.MigrationPassword
    $env:SERVER_PORT = "$($config.BackendPort)"
    if ($BootstrapAdmin) {
        $env:BLUEMOON_BOOTSTRAP_ADMIN = 'true'
        if (-not $env:BLUEMOON_ADMIN_LOGIN) { $env:BLUEMOON_ADMIN_LOGIN = Read-Host 'Tên đăng nhập ADMIN đầu tiên' }
        if (-not $env:BLUEMOON_ADMIN_PASSWORD) {
            $env:BLUEMOON_ADMIN_PASSWORD = ConvertTo-PlainText (Read-Host 'Mật khẩu ADMIN đầu tiên (8–72 byte)' -AsSecureString)
        }
    } else {
        Remove-Item Env:BLUEMOON_BOOTSTRAP_ADMIN -ErrorAction SilentlyContinue
    }
    Write-Host "Khởi động backend (cổng $($config.BackendPort), schema $($config.Database))..." -ForegroundColor Cyan
    $backend = Start-Process -FilePath (Join-Path $repo 'backend\mvnw.cmd') -ArgumentList 'spring-boot:run', '-q' `
        -WorkingDirectory (Join-Path $repo 'backend') -RedirectStandardOutput $backendLog `
        -RedirectStandardError "$backendLog.err" -WindowStyle Hidden -PassThru

    foreach ($n in 'DB_PASSWORD', 'DB_MIGRATION_PASSWORD', 'BLUEMOON_ADMIN_PASSWORD') { Remove-Item "Env:$n" -ErrorAction SilentlyContinue }
    $env:BLUEMOON_API_TARGET = "http://127.0.0.1:$($config.BackendPort)"
    Write-Host "Khởi động frontend (cổng $($config.FrontendPort))..." -ForegroundColor Cyan
    $frontend = Start-Process -FilePath 'npm.cmd' -ArgumentList 'run', 'dev', '--', '--port', "$($config.FrontendPort)" `
        -WorkingDirectory (Join-Path $repo 'frontend') -RedirectStandardOutput $frontendLog `
        -RedirectStandardError "$frontendLog.err" -WindowStyle Hidden -PassThru
} finally {
    foreach ($n in $envNames) { [Environment]::SetEnvironmentVariable($n, $saved[$n], 'Process') }
}
@{ backend = $backend.Id; frontend = $frontend.Id; started = (Get-Date).ToString('s') } |
    ConvertTo-Json | Set-Content -Path $runPath -Encoding utf8

# ---------------------------------------------------------------- wait
$url = "http://127.0.0.1:$($config.FrontendPort)"
$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
$healthy = $false
Write-Host 'Chờ backend chạy Flyway và sẵn sàng' -NoNewline
while ((Get-Date) -lt $deadline) {
    if ($backend.HasExited) { break }
    try {
        $health = Invoke-RestMethod "$url/api/v1/health" -TimeoutSec 3
        if ($health.status -eq 'UP' -and $health.database -eq 'UP') { $healthy = $true; break }
    } catch { }
    Write-Host '.' -NoNewline
    Start-Sleep -Seconds 3
}
Write-Host ''
if (-not $healthy) {
    Write-Host 'Backend chưa sẵn sàng. 30 dòng log cuối:' -ForegroundColor Red
    Get-Content $backendLog, "$backendLog.err" -Tail 30 -ErrorAction SilentlyContinue
    & (Join-Path $PSScriptRoot 'Stop-BlueMoon.ps1') -Profile $Profile
    throw "Khởi động thất bại. Xem log: $backendLog"
}
Write-Host "BlueMoon đã chạy: $url" -ForegroundColor Green
Write-Host "  Log: $logDir"
Write-Host "  Dừng: .\scripts\Stop-BlueMoon.ps1$(if ($Profile -ne 'default') { " -Profile $Profile" })"
if (-not $NoBrowser) { Start-Process $url }

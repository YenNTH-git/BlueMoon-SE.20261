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
.PARAMETER Force            Restart only processes previously recorded for this profile.
.PARAMETER ConfigureOnly    Save the profile through secure prompts without launching.
.PARAMETER SkipBuild        Run an already packaged backend JAR.
.PARAMETER UseExistingSchema Verify Flyway V21 and launch without applying migrations.
#>
[CmdletBinding()]
param(
    [ValidatePattern('^[a-z0-9_-]{1,32}$')]
    [string]$Profile = 'default',
    [switch]$Setup,
    [switch]$BootstrapAdmin,
    [switch]$Force,
    [switch]$NoBrowser,
    [switch]$ConfigureOnly,
    [switch]$SkipBuild,
    [switch]$UseExistingSchema,
    [int]$TimeoutSeconds = 240
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'BlueMoonDev.psm1') -Force
$repo = Get-BlueMoonRepo
$smart = $Profile -eq 'smart'
$existingSchema = $smart -or $UseExistingSchema
if ($existingSchema -and $BootstrapAdmin) { throw 'Hồ sơ dùng schema hiện có không tạo tài khoản ADMIN.' }
$lock = Lock-BlueMoonLauncher
try {
    # ---------------------------------------------------------------- profile
    $config = Read-BlueMoonProfile $Profile
    if ($Setup -or $ConfigureOnly -or -not $config) {
        Write-Host "Thiết lập hồ sơ '$Profile' (chỉ hỏi một lần, lưu mã hóa trong .local\)." -ForegroundColor Cyan
        $read = { param($label, $default) $v = Read-Host "$label [$default]"; if ([string]::IsNullOrWhiteSpace($v)) { $default } else { $v.Trim() } }
        $db = & $read 'Schema MySQL' $(if ($smart) { 'bluemoon_smart_demo' } else { 'bluemoon_db' })
        $config = [pscustomobject]@{
            MySqlHost         = & $read 'MySQL host' '127.0.0.1'
            MySqlPort         = [int](& $read 'MySQL port' '3306')
            Database          = $db
            AppUser           = & $read 'Tài khoản ứng dụng' $(if ($smart) { 'smart_app' } else { 'bluemoon_app' })
            AppPassword       = Read-Host 'Mật khẩu tài khoản ứng dụng' -AsSecureString
            MigrationUser     = & $read 'Tài khoản migration' $(if ($smart) { 'smart_migrate' } else { 'bluemoon_migrate' })
            MigrationPassword = Read-Host 'Mật khẩu tài khoản migration' -AsSecureString
            BackendPort       = [int](& $read 'Cổng backend' '8080')
            FrontendPort      = [int](& $read 'Cổng frontend' '5173')
        }
        if ($config.Database -notmatch '^[a-zA-Z0-9_]{1,64}$' -or $config.BackendPort -eq $config.FrontendPort) {
            throw 'Tên schema hoặc cặp cổng backend/frontend không hợp lệ.'
        }
        Save-BlueMoonProfile $Profile $config
    }
    if ($ConfigureOnly) { return }

    # ---------------------------------------------------------------- checks
    if (-not (Test-TcpPort $config.MySqlHost $config.MySqlPort)) {
        $svc = Get-Service -Name 'MySQL*' -ErrorAction SilentlyContinue | Select-Object -First 1
        $hint = if ($svc) { "Dịch vụ $($svc.Name) đang $($svc.Status). Mở PowerShell quyền Administrator và chạy: Start-Service $($svc.Name)" } else { 'Hãy khởi động MySQL Server.' }
        throw "Không kết nối được MySQL tại $($config.MySqlHost):$($config.MySqlPort). $hint"
    }
    $runPath = Get-BlueMoonRunPath $Profile
    $owned = @(Get-BlueMoonOwnedProcesses $Profile)
    if ($owned.Count -and -not $Force) { throw "BlueMoon ($Profile) đang chạy. Dùng lệnh Stop-BlueMoon.ps1 hoặc -Force để khởi động lại." }
    foreach ($process in $owned) { Stop-BlueMoonOwnedProcess $process }
    if (Test-Path -LiteralPath $runPath) { Remove-Item -LiteralPath $runPath -Force }
    foreach ($port in @($config.BackendPort, $config.FrontendPort)) {
        if ((Test-TcpPort '127.0.0.1' $port) -or (Get-PortOwner $port)) {
            throw "Cổng $port đang được tiến trình khác sử dụng. Dùng cổng khác hoặc dừng tiến trình đó riêng."
        }
    }
    if ($existingSchema) {
        $version = Invoke-MySql -User $config.MigrationUser -Password $config.MigrationPassword -HostName $config.MySqlHost `
            -Port $config.MySqlPort -Database $config.Database -Batch `
            -Sql "SELECT version FROM flyway_schema_history WHERE version='21' AND success=1;"
        if (($version -split '\r?\n') -notcontains '21') { throw 'Schema chưa ghi nhận Flyway V21 thành công. Sao lưu và chạy migration bằng hồ sơ thường trước.' }
    }
    foreach ($tool in 'java', 'npm.cmd', 'node') {
        if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "Thiếu $tool trong PATH (cần JDK 17+ và Node.js)." }
    }
    $javaExe = Find-BlueMoonJava
    $backendDir = Join-Path $repo 'backend'
    $frontendDir = Join-Path $repo 'frontend'
    if (-not $SkipBuild) {
        Push-Location $backendDir
        try { & .\mvnw.cmd -q package; if ($LASTEXITCODE -ne 0) { throw 'Maven package thất bại.' } }
        finally { Pop-Location }
    }
    $jar = @(Get-ChildItem -LiteralPath (Join-Path $backendDir 'target') -Filter 'bluemoon-*.jar' -File)
    if ($jar.Count -ne 1) { throw 'Cần đúng một file JAR BlueMoon trong backend/target. Chạy Maven Wrapper clean package.' }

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
                'BLUEMOON_BOOTSTRAP_ADMIN', 'BLUEMOON_ADMIN_LOGIN', 'BLUEMOON_ADMIN_PASSWORD', 'BLUEMOON_API_TARGET',
                'SPRING_FLYWAY_ENABLED', 'SERVER_ADDRESS'
    $saved = @{}
    foreach ($n in $envNames) { $saved[$n] = [Environment]::GetEnvironmentVariable($n, 'Process') }
    $backend = $null
    $frontend = $null
    try {
        try {
            $env:DB_URL = "jdbc:mysql://$($config.MySqlHost):$($config.MySqlPort)/$($config.Database)"
            $env:DB_USERNAME = $config.AppUser
            $env:DB_PASSWORD = ConvertTo-PlainText $config.AppPassword
            $env:DB_MIGRATION_USERNAME = $config.MigrationUser
            $env:DB_MIGRATION_PASSWORD = ConvertTo-PlainText $config.MigrationPassword
            $env:SERVER_PORT = "$($config.BackendPort)"
            $env:SERVER_ADDRESS = '127.0.0.1'
            if ($existingSchema) { $env:SPRING_FLYWAY_ENABLED = 'false' }
            if ($BootstrapAdmin) {
                $env:BLUEMOON_BOOTSTRAP_ADMIN = 'true'
                if (-not $env:BLUEMOON_ADMIN_LOGIN) { $env:BLUEMOON_ADMIN_LOGIN = Read-Host 'Tên đăng nhập ADMIN đầu tiên' }
                if (-not $env:BLUEMOON_ADMIN_PASSWORD) {
                    $env:BLUEMOON_ADMIN_PASSWORD = ConvertTo-PlainText (Read-Host 'Mật khẩu ADMIN đầu tiên (8–72 byte)' -AsSecureString)
                }
            } else {
                Remove-Item Env:BLUEMOON_BOOTSTRAP_ADMIN, Env:BLUEMOON_ADMIN_LOGIN, Env:BLUEMOON_ADMIN_PASSWORD -ErrorAction SilentlyContinue
            }
            Write-Host "Khởi động backend (cổng $($config.BackendPort), schema $($config.Database))..." -ForegroundColor Cyan
            $backend = Start-Process -FilePath $javaExe -ArgumentList '-jar', ('"{0}"' -f $jar[0].FullName) `
                -WorkingDirectory $backendDir -RedirectStandardOutput $backendLog `
                -RedirectStandardError "$backendLog.err" -WindowStyle Hidden -PassThru

            foreach ($n in 'DB_PASSWORD', 'DB_MIGRATION_PASSWORD', 'BLUEMOON_ADMIN_PASSWORD') { Remove-Item "Env:$n" -ErrorAction SilentlyContinue }
            $env:BLUEMOON_API_TARGET = "http://127.0.0.1:$($config.BackendPort)"
            Write-Host "Khởi động frontend (cổng $($config.FrontendPort))..." -ForegroundColor Cyan
            $frontend = Start-Process -FilePath (Get-Command node).Source `
                -ArgumentList 'node_modules/vite/bin/vite.js', '--configLoader', 'runner', '--port', "$($config.FrontendPort)" `
                -WorkingDirectory $frontendDir -RedirectStandardOutput $frontendLog `
                -RedirectStandardError "$frontendLog.err" -WindowStyle Hidden -PassThru
        } finally {
            foreach ($n in $envNames) { [Environment]::SetEnvironmentVariable($n, $saved[$n], 'Process') }
        }
        @{ profile = $Profile; backend = Get-BlueMoonProcessIdentity $backend; frontend = Get-BlueMoonProcessIdentity $frontend } |
            ConvertTo-Json | Set-Content -Path $runPath -Encoding utf8

        # ---------------------------------------------------------------- wait
        $url = "http://127.0.0.1:$($config.FrontendPort)"
        $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
        $healthy = $false
        Write-Host 'Chờ BlueMoon sẵn sàng' -NoNewline
        while ((Get-Date) -lt $deadline) {
            if ($backend.HasExited -or $frontend.HasExited) { break }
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
            throw "Khởi động thất bại. Xem log: $backendLog"
        }
    } catch {
        foreach ($process in $frontend, $backend) {
            if ($process) { Stop-BlueMoonOwnedProcess $process }
        }
        if (Test-Path -LiteralPath $runPath) { Remove-Item -LiteralPath $runPath -Force }
        throw
    }
    Write-Host "BlueMoon đã chạy: $url" -ForegroundColor Green
    Write-Host "  Log: $logDir"
    Write-Host "  Dừng: .\scripts\Stop-BlueMoon.ps1$(if ($Profile -ne 'default') { " -Profile $Profile" })"
    if (-not $NoBrowser) { Start-Process $url }
} finally {
    $lock.Dispose()
}

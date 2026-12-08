<#
.SYNOPSIS
  One command to build a local demo: schema, MySQL accounts, Flyway, first ADMIN, fictional seed.

.DESCRIPTION
  Asks for the MySQL root password and the shared demo password (or reads
  $env:BLUEMOON_MYSQL_ROOT_PASSWORD / $env:BLUEMOON_DEMO_PASSWORD), then:
    1. creates the demo schema and two MySQL accounts with random passwords (grants from
       Setup-BlueMoonMySql.ps1, including TRIGGER and log_bin_trust_function_creators),
    2. saves them as launcher profile "demo" (.local\, encrypted with Windows DPAPI),
    3. starts backend + frontend, lets Flyway migrate and creates the ADMIN,
    4. loads scripts/seed-demo.sql and opens the browser.
  Afterwards: .\scripts\Start-BlueMoon.ps1 -Profile demo  /  .\scripts\Stop-BlueMoon.ps1 -Profile demo

  Only schema names containing "demo" are accepted, so the real bluemoon_db is never touched.
  -Recreate drops the schema first, and only if it was created by the demo seed.
#>
[CmdletBinding()]
param(
    [ValidatePattern('^[a-z][a-z0-9_]{0,63}$')]
    [string]$Database = 'bluemoon_demo',
    [ValidatePattern('^[a-z][a-z0-9_]{0,31}$')]
    [string]$AppUser = 'bluemoon_demo_app',
    [ValidatePattern('^[a-z][a-z0-9_]{0,31}$')]
    [string]$MigrationUser = 'bluemoon_demo_migrate',
    [ValidatePattern('^[A-Za-z0-9._-]{3,120}$')]
    [string]$AdminLogin = 'admin',
    [string]$MySqlHost = '127.0.0.1',
    [int]$MySqlPort = 3306,
    [string]$RootUser = 'root',
    [int]$BackendPort = 8080,
    [int]$FrontendPort = 5173,
    [switch]$Recreate,
    [switch]$Force
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'BlueMoonDev.psm1') -Force
$repo = Get-BlueMoonRepo
if ($Database -notmatch 'demo') { throw "Tên schema phải chứa 'demo' (ví dụ bluemoon_demo) để không đụng vào dữ liệu thật." }
if ($AppUser -eq $MigrationUser) { throw 'Dùng hai tài khoản MySQL riêng cho ứng dụng và migration.' }
if (-not (Test-TcpPort $MySqlHost $MySqlPort)) { throw "Không kết nối được MySQL tại ${MySqlHost}:$MySqlPort. Hãy khởi động MySQL Server." }

$rootPassword = if ($env:BLUEMOON_MYSQL_ROOT_PASSWORD) { ConvertTo-SecureString $env:BLUEMOON_MYSQL_ROOT_PASSWORD -AsPlainText -Force } `
                else { Read-Host "Mật khẩu MySQL của '$RootUser'" -AsSecureString }
if ($env:BLUEMOON_DEMO_PASSWORD) {
    $demoPassword = $env:BLUEMOON_DEMO_PASSWORD
} else {
    $demoPassword = ConvertTo-PlainText (Read-Host 'Mật khẩu demo dùng chung cho mọi tài khoản web (8–72 byte)' -AsSecureString)
    $again = ConvertTo-PlainText (Read-Host 'Nhập lại mật khẩu demo' -AsSecureString)
    if ($demoPassword -ne $again) { throw 'Hai lần nhập mật khẩu demo không khớp.' }
}
if ($demoPassword.Length -lt 8 -or [Text.Encoding]::UTF8.GetByteCount($demoPassword) -gt 72) { throw 'Mật khẩu demo phải từ 8 ký tự đến 72 byte.' }
$mysql = @{ User = $RootUser; Password = $rootPassword; HostName = $MySqlHost; Port = $MySqlPort }

# ------------------------------------------------------------ 1. schema
$tables = [int](Invoke-MySql @mysql -Batch -Sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$Database';")
$existingUsers = [int](Invoke-MySql @mysql -Batch -Sql "SELECT COUNT(*) FROM mysql.user WHERE Host='localhost' AND User IN ('$AppUser','$MigrationUser');")
if ($existingUsers -gt 0) {
    $previousDemo = Read-BlueMoonProfile 'demo'
    $reuse = $Recreate -and $tables -gt 0 -and $previousDemo -and $previousDemo.Database -eq $Database -and
        $previousDemo.MySqlHost -eq $MySqlHost -and $previousDemo.MySqlPort -eq $MySqlPort -and
        $previousDemo.AppUser -eq $AppUser -and $previousDemo.MigrationUser -eq $MigrationUser
    if (-not $reuse) { throw 'Tên tài khoản MySQL đã được sử dụng. Chọn hai tài khoản riêng cho demo.' }
}
if ($tables -gt 0) {
    $isDemo = [int](Invoke-MySql @mysql -Batch -Sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$Database' AND table_name='audit_events';")
    if ($isDemo) { $isDemo = [int](Invoke-MySql @mysql -Batch -Sql "SELECT COUNT(*) FROM ``$Database``.audit_events WHERE action='DEMO_SEED';") }
    if (-not $Recreate) {
        throw "Schema $Database đã có dữ liệu. Nếu đã dựng demo trước đó, chạy .\scripts\Start-BlueMoon.ps1 -Profile demo. Muốn dựng lại từ đầu, thêm -Recreate."
    }
    if (-not $isDemo) { throw "Từ chối xóa $Database vì schema này không do seed demo tạo ra." }
    & (Join-Path $PSScriptRoot 'Stop-BlueMoon.ps1') -Profile demo
    Write-Host "Xóa schema demo cũ $Database..." -ForegroundColor Yellow
    Invoke-MySql @mysql -Sql "DROP DATABASE ``$Database``;" | Out-Null
}

$appSecret = New-RandomSecret
$migSecret = New-RandomSecret
$setup = & (Join-Path $PSScriptRoot 'Setup-BlueMoonMySql.ps1') -Database $Database -AppUser $AppUser -MigrationUser $MigrationUser
$setup = $setup -replace "'$AppUser'@'localhost' IDENTIFIED BY RANDOM PASSWORD", "'$AppUser'@'localhost' IDENTIFIED BY '$appSecret'" `
                -replace "'$MigrationUser'@'localhost' IDENTIFIED BY RANDOM PASSWORD", "'$MigrationUser'@'localhost' IDENTIFIED BY '$migSecret'"
$setup += "ALTER USER '$AppUser'@'localhost' IDENTIFIED BY '$appSecret';"
$setup += "ALTER USER '$MigrationUser'@'localhost' IDENTIFIED BY '$migSecret';"
Write-Host "Tạo schema $Database và tài khoản $AppUser / $MigrationUser..." -ForegroundColor Cyan
Invoke-MySql @mysql -Sql ($setup -join "`n") | Out-Null

# ------------------------------------------------------------ 2. profile
Save-BlueMoonProfile 'demo' ([pscustomobject]@{
    MySqlHost = $MySqlHost; MySqlPort = $MySqlPort; Database = $Database
    AppUser = $AppUser; AppPassword = (ConvertTo-SecureString $appSecret -AsPlainText -Force)
    MigrationUser = $MigrationUser; MigrationPassword = (ConvertTo-SecureString $migSecret -AsPlainText -Force)
    BackendPort = $BackendPort; FrontendPort = $FrontendPort
})
Remove-Variable appSecret, migSecret

# ------------------------------------------------------------ 3. start + ADMIN
$env:BLUEMOON_ADMIN_LOGIN = $AdminLogin
$env:BLUEMOON_ADMIN_PASSWORD = $demoPassword
try {
    & (Join-Path $PSScriptRoot 'Start-BlueMoon.ps1') -Profile demo -BootstrapAdmin -NoBrowser -Force:$Force
} finally {
    Remove-Item Env:BLUEMOON_ADMIN_LOGIN, Env:BLUEMOON_ADMIN_PASSWORD -ErrorAction SilentlyContinue
}

# ------------------------------------------------------------ 4. seed
Write-Host 'Nạp dữ liệu demo...' -ForegroundColor Cyan
$callerDemoPassword = $env:BLUEMOON_DEMO_PASSWORD
$env:BLUEMOON_DEMO_PASSWORD = $demoPassword
try {
    $hashLine = & (Join-Path $PSScriptRoot 'New-BlueMoonDemoPasswordSql.ps1') | Select-Object -Last 1
} finally {
    if ($callerDemoPassword) { $env:BLUEMOON_DEMO_PASSWORD = $callerDemoPassword } else { Remove-Item Env:BLUEMOON_DEMO_PASSWORD -ErrorAction SilentlyContinue }
}
$seedPath = (Join-Path $repo 'scripts\seed-demo.sql').Replace('\', '/')
$summary = Invoke-MySql @mysql -Sql "USE ``$Database``;`n$hashLine`nSET @bluemoon_demo_confirm = '$Database';`nsource $seedPath"
Write-Host $summary

$url = "http://127.0.0.1:$FrontendPort"
Write-Host ''
Write-Host "Demo sẵn sàng: $url" -ForegroundColor Green
Write-Host '  Đăng nhập bằng mật khẩu demo vừa nhập:'
Write-Host "    $AdminLogin, bqt.thanh          Ban quản trị"
Write-Host '    thuquy.lan (A), thuquy.minh (B), thuquy.hoa (B, C), thuquy.son (C)   Thủ quỹ'
Write-Host '    thuquy.cu                     Đã khóa (bị từ chối đăng nhập)'
Write-Host '  Lần sau: .\scripts\Start-BlueMoon.ps1 -Profile demo    Dừng: .\scripts\Stop-BlueMoon.ps1 -Profile demo'
Start-Process $url

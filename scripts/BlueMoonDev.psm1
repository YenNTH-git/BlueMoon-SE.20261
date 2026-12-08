# Shared helpers for the local launcher scripts (Windows PowerShell 5.1 compatible).
# Profiles live in <repo>\.local\ (ignored by Git). Passwords are stored as SecureString
# with Export-Clixml, i.e. encrypted by Windows DPAPI for the current user and machine.

$script:Repo = Split-Path -Parent $PSScriptRoot
$script:LocalDir = Join-Path $script:Repo '.local'

function Get-BlueMoonRepo { $script:Repo }

function Get-BlueMoonProfilePath([string]$Name) {
    if ($Name -notmatch '^[a-z0-9_-]{1,32}$') { throw "Invalid profile name '$Name'." }
    Join-Path $script:LocalDir "profile-$Name.clixml"
}

function Get-BlueMoonRunPath([string]$Name) { Join-Path $script:LocalDir "run-$Name.json" }

function Save-BlueMoonProfile([string]$Name, $Data) {
    New-Item -ItemType Directory -Force $script:LocalDir | Out-Null
    $Data | Export-Clixml -Path (Get-BlueMoonProfilePath $Name)
}

function Read-BlueMoonProfile([string]$Name) {
    $path = Get-BlueMoonProfilePath $Name
    if (-not (Test-Path $path)) { return $null }
    Import-Clixml -Path $path
}

function ConvertTo-PlainText([Security.SecureString]$Secure) {
    [Net.NetworkCredential]::new('', $Secure).Password
}

function New-RandomSecret([int]$Length = 24) {
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
    $bytes = New-Object byte[] $Length
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    -join ($bytes | ForEach-Object { $alphabet[$_ % $alphabet.Length] })
}

function Find-MySqlClient {
    $cmd = Get-Command mysql.exe -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $found = Get-ChildItem 'C:\Program Files\MySQL' -Recurse -Filter mysql.exe -ErrorAction SilentlyContinue |
        Where-Object { $_.DirectoryName -like '*\bin' } | Select-Object -First 1
    if ($found) { return $found.FullName }
    throw 'mysql.exe not found. Install MySQL Server 8 or add its bin folder to PATH.'
}

function Test-TcpPort([string]$HostName, [int]$Port) {
    $client = New-Object Net.Sockets.TcpClient
    try {
        $async = $client.BeginConnect($HostName, $Port, $null, $null)
        $async.AsyncWaitHandle.WaitOne(800) -and $client.Connected
    } catch { $false } finally { $client.Close() }
}

function Get-PortOwner([int]$Port) {
    $c = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($c) { Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue }
}

# Runs SQL through the mysql client; the password travels in MYSQL_PWD, never on the command line.
function Invoke-MySql {
    param([string]$Sql, [string]$User, [Security.SecureString]$Password, [string]$HostName = '127.0.0.1',
          [int]$Port = 3306, [string]$Database, [switch]$Batch)
    $mysql = Find-MySqlClient
    $OutputEncoding = New-Object Text.UTF8Encoding $false   # PowerShell 5.1 pipes ASCII by default
    $cliArgs = @('--no-defaults', '--protocol=TCP', "--host=$HostName", "--port=$Port", "--user=$User",
              '--default-character-set=utf8mb4')
    if ($Batch) { $cliArgs += @('--batch', '--skip-column-names') }
    if ($Database) { $cliArgs += $Database }
    $previous = $env:MYSQL_PWD
    try {
        $env:MYSQL_PWD = if ($Password) { ConvertTo-PlainText $Password } else { '' }
        $output = $Sql | & $mysql @cliArgs 2>&1
        $failed = $LASTEXITCODE -ne 0
    } finally {
        if ($null -eq $previous) { Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue } else { $env:MYSQL_PWD = $previous }
    }
    $text = ($output | ForEach-Object { "$_" }) -join "`n"
    if ($failed) { throw "MySQL error: $text" }
    $text
}

# Stops a process and its children (mvnw -> java, npm -> node).
function Stop-ProcessTree([int]$ProcessId) {
    if (Get-Process -Id $ProcessId -ErrorAction SilentlyContinue) {
        & taskkill.exe /T /F /PID $ProcessId 2>&1 | Out-Null
    }
}

Export-ModuleMember -Function *

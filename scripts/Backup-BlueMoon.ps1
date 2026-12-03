param(
    [ValidatePattern('^[A-Za-z0-9_]+$')][string]$Database = 'bluemoon_db',
    [Parameter(Mandatory)][string]$Destination,
    [ValidateRange(1,65535)][int]$Port = 3306,
    [Parameter(Mandatory)][ValidatePattern('^[A-Za-z0-9_.-]+$')][string]$Username,
    [ValidatePattern('^[A-Za-z0-9_.-]+$')][string]$LoginPath
)

$ErrorActionPreference = 'Stop'
$directory = [IO.Directory]::CreateDirectory([IO.Path]::GetFullPath($Destination)).FullName
$started = [DateTimeOffset]::UtcNow
$name = "$Database-$($started.ToString('yyyyMMddTHHmmssZ'))-$([guid]::NewGuid().ToString('N')).sql"
$target = Join-Path $directory $name
$partial = "$target.partial"
$result = [ordered]@{
    startedAt = $started.ToString('o')
    database = $Database
    file = $name
    status = 'FAILED'
}
try {
    $mysqlDump = (Get-Command mysqldump.exe -ErrorAction Stop).Source
    $connection = @('--no-defaults')
    if ($LoginPath) { $connection += "--login-path=$LoginPath" }
    $connection += @('--protocol=TCP', '--host=127.0.0.1', "--port=$Port", "--user=$Username")
    $capabilities = & $mysqlDump --no-defaults --help
    $options = @()
    if ($capabilities -match '^\s*--masking-policies\s') { $options += '--skip-masking-policies' }
    & $mysqlDump @connection @options --single-transaction --no-tablespaces --set-gtid-purged=OFF --no-create-db --skip-add-drop-table --skip-add-locks "--result-file=$partial" $Database
    if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $partial) -or (Get-Item -LiteralPath $partial).Length -eq 0) {
        throw 'MySQL backup failed. Check the connection and privileges for the backup account.'
    }
    Move-Item -LiteralPath $partial -Destination $target
    $result.status = 'SUCCESS'
    Write-Output $target
} finally {
    $result.finishedAt = [DateTimeOffset]::UtcNow.ToString('o')
    Add-Content -LiteralPath (Join-Path $directory 'backup-results.jsonl') -Encoding UTF8 -Value ($result | ConvertTo-Json -Compress)
}

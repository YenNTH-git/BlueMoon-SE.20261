param(
    [Parameter(Mandatory)][ValidatePattern('^[A-Za-z0-9_]+_restore[A-Za-z0-9_]*$')][string]$Database,
    [Parameter(Mandatory)][string]$Dump,
    [ValidateRange(1,65535)][int]$Port = 3306,
    [Parameter(Mandatory)][ValidatePattern('^[A-Za-z0-9_.-]+$')][string]$Username,
    [ValidatePattern('^[A-Za-z0-9_.-]+$')][string]$LoginPath
)

$ErrorActionPreference = 'Stop'
$mysql = (Get-Command mysql.exe -ErrorAction Stop).Source
$connection = @('--no-defaults')
if ($LoginPath) { $connection += "--login-path=$LoginPath" }
$connection += @('--protocol=TCP', '--host=127.0.0.1', "--port=$Port", "--user=$Username")
$path = (Resolve-Path -LiteralPath $Dump).Path
if ([IO.Path]::GetExtension($path) -ine '.sql') { throw 'Select a complete SQL backup.' }
$existing = & $mysql @connection --batch --skip-column-names $Database -e 'SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()'
if ($LASTEXITCODE -ne 0 -or $existing -ne '0') { throw 'Restore requires a pre-created empty test schema.' }

$process = [Diagnostics.Process]::new()
$process.StartInfo.FileName = $mysql
$process.StartInfo.Arguments = ($connection + @('--binary-mode', $Database)) -join ' '
$process.StartInfo.UseShellExecute = $false
$process.StartInfo.RedirectStandardInput = $true
$stream = [IO.File]::OpenRead($path)
try {
    if (!$process.Start()) { throw 'Could not start MySQL restore.' }
    try { $stream.CopyTo($process.StandardInput.BaseStream) }
    finally { $process.StandardInput.Close() }
    $process.WaitForExit()
    if ($process.ExitCode -ne 0) { throw 'MySQL restore failed. Keep this test schema for investigation.' }
} finally {
    $stream.Dispose()
    $process.Dispose()
}
Write-Output "Restored $Database from the selected SQL backup."

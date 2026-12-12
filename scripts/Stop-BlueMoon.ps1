<#
.SYNOPSIS
  Stops the backend and frontend started by Start-BlueMoon.ps1. MySQL keeps running.
#>
[CmdletBinding()]
param(
    [ValidatePattern('^[a-z0-9_-]{1,32}$')]
    [string]$Profile = 'default'
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'BlueMoonDev.psm1') -Force

$lock = Lock-BlueMoonLauncher
try {
    $runPath = Get-BlueMoonRunPath $Profile
    $processes = @(Get-BlueMoonOwnedProcesses $Profile)
    foreach ($process in $processes) { Stop-BlueMoonOwnedProcess $process }
    if (Test-Path -LiteralPath $runPath) { Remove-Item -LiteralPath $runPath -Force }
    if ($processes.Count) { Write-Host "Đã dừng BlueMoon ($Profile)." -ForegroundColor Green }
    else { Write-Host "Không có tiến trình BlueMoon ($Profile) nào đang chạy." }
} finally {
    $lock.Dispose()
}

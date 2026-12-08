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

$runPath = Get-BlueMoonRunPath $Profile
$config = Read-BlueMoonProfile $Profile
$stopped = 0
if (Test-Path $runPath) {
    $run = Get-Content $runPath -Raw | ConvertFrom-Json
    foreach ($id in @($run.backend, $run.frontend)) {
        if ($id -and (Get-Process -Id $id -ErrorAction SilentlyContinue)) { Stop-ProcessTree $id; $stopped++ }
    }
    Remove-Item $runPath -Force
}
# Children (java, node) may outlive their launcher; clear our ports if they still listen.
if ($config) {
    foreach ($port in @($config.BackendPort, $config.FrontendPort)) {
        $owner = Get-PortOwner $port
        if ($owner -and $owner.ProcessName -in @('java', 'node')) { Stop-ProcessTree $owner.Id; $stopped++ }
    }
}
if ($stopped) { Write-Host "Đã dừng BlueMoon ($Profile)." -ForegroundColor Green } else { Write-Host "Không có tiến trình BlueMoon ($Profile) nào đang chạy." }

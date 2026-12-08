[CmdletBinding()]
param(
    # Maven local repository holding spring-security-crypto (filled by any backend build).
    [string]$MavenRepository = (Join-Path $env:USERPROFILE '.m2\repository')
)
# Prints one SQL line: SET @bluemoon_demo_password_hash = '{bcrypt}...';
# Paste it into the same mysql session before scripts/seed-demo.sql or
# scripts/reset-demo-passwords.sql. The plaintext password comes from
# $env:BLUEMOON_DEMO_PASSWORD or a hidden prompt and is never written to disk or Git.

$ErrorActionPreference = 'Stop'
$crypto = Get-ChildItem (Join-Path $MavenRepository 'org\springframework\security\spring-security-crypto') -Recurse -Filter 'spring-security-crypto-*.jar' |
    Where-Object { $_.Name -notmatch 'sources|javadoc' } | Sort-Object FullName -Descending | Select-Object -First 1
$jcl = Get-ChildItem (Join-Path $MavenRepository 'org\springframework\spring-jcl') -Recurse -Filter 'spring-jcl-*.jar' |
    Where-Object { $_.Name -notmatch 'sources|javadoc' } | Sort-Object FullName -Descending | Select-Object -First 1
if (-not $crypto -or -not $jcl) {
    throw 'spring-security-crypto not found. Build the backend once: cd backend; .\mvnw.cmd -DskipTests package'
}

$hadPassword = [bool]$env:BLUEMOON_DEMO_PASSWORD
if (-not $hadPassword) {
    $secure = Read-Host 'Demo password' -AsSecureString
    $env:BLUEMOON_DEMO_PASSWORD = [Net.NetworkCredential]::new('', $secure).Password
}
try {
    $source = Join-Path $PSScriptRoot 'demo\DemoPasswordHash.java'
    $classpath = "$($crypto.FullName);$($jcl.FullName)"
    $hash = (& java -cp $classpath $source | Select-Object -Last 1)
    if ($LASTEXITCODE -ne 0 -or $hash -notmatch '^\{bcrypt\}\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$') {
        throw 'Could not produce a {bcrypt} hash.'
    }
    "SET @bluemoon_demo_password_hash = '$hash';"
} finally {
    if (-not $hadPassword) { Remove-Item Env:BLUEMOON_DEMO_PASSWORD -ErrorAction SilentlyContinue }
}

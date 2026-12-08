[CmdletBinding()]
param(
    [ValidatePattern('^[a-z][a-z0-9_]{0,63}$')]
    [string]$Database = 'bluemoon_db',
    [ValidatePattern('^[a-z][a-z0-9_]{0,31}$')]
    [string]$AppUser = 'bluemoon_app',
    [ValidatePattern('^[a-z][a-z0-9_]{0,31}$')]
    [string]$MigrationUser = 'bluemoon_migrate',
    [switch]$GrantsOnly
)

if ($AppUser -eq $MigrationUser -or $AppUser -eq 'root' -or $MigrationUser -eq 'root') {
    throw 'Use separate non-root application and migration accounts.'
}

if (-not $GrantsOnly) {
    "CREATE DATABASE IF NOT EXISTS ``$Database`` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;"
    "CREATE USER IF NOT EXISTS '$AppUser'@'localhost' IDENTIFIED BY RANDOM PASSWORD;"
    "CREATE USER IF NOT EXISTS '$MigrationUser'@'localhost' IDENTIFIED BY RANDOM PASSWORD;"
}

# Escape underscores because schema-level grants can interpret them as wildcards.
$grantDatabase = $Database.Replace('_', '\_')
"GRANT SELECT, INSERT, UPDATE, DELETE ON ``$grantDatabase``.* TO '$AppUser'@'localhost';"
"GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, CREATE VIEW, SHOW VIEW, TRIGGER ON ``$grantDatabase``.* TO '$MigrationUser'@'localhost';"
# V12+ create triggers. With binary logging on (MySQL 8 default) a non-SUPER account
# can create triggers only when this server-wide flag is set; it persists across restarts.
"SET PERSIST log_bin_trust_function_creators = 1;"

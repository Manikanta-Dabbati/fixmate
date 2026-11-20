# Use a fresh schema on the caller's native PostgreSQL 17 test server.
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$pom = Join-Path $root 'backend/pom.xml'
if (Get-ChildItem Env: | Where-Object Name -match '^SPRING_(DATASOURCE|FLYWAY|CONFIG|APPLICATION_JSON)') {
    throw 'Use a clean test shell without Spring datasource, Flyway or external configuration overrides.'
}
$user = $env:FIXMATE_TEST_DB_USER
$password = $env:FIXMATE_TEST_DB_PASSWORD
if ([string]::IsNullOrWhiteSpace($user) -or [string]::IsNullOrWhiteSpace($password)) {
    throw 'Set FIXMATE_TEST_DB_USER and FIXMATE_TEST_DB_PASSWORD for the local fixmate_test database.'
}
$port = 5432
if ($env:FIXMATE_TEST_DB_PORT -and
    (-not [int]::TryParse($env:FIXMATE_TEST_DB_PORT, [ref]$port) -or $port -lt 1 -or $port -gt 65535)) {
    throw 'FIXMATE_TEST_DB_PORT must be a port number between 1 and 65535.'
}
$maven = (Get-Command mvn).Source
$psql = (Get-Command psql).Source
$connection = @('-X', '-w', '-h', '127.0.0.1', '-p', "$port", '-U', $user, '-d', 'fixmate_test', '-v', 'ON_ERROR_STOP=1')
$runId = [guid]::NewGuid().ToString('N')
$schema = "fixmate_run_$runId"
$settings = @{
    PGPASSWORD = $password
    FIXMATE_TEST_DATABASE = 'true'
    DATABASE_URL = "jdbc:postgresql://127.0.0.1:$port/fixmate_test?currentSchema=$schema"
    DATABASE_USERNAME = $user
    DATABASE_PASSWORD = $password
    SPRING_FLYWAY_DEFAULT_SCHEMA = $schema
    FIXMATE_ADMIN_SUBJECT = 'owner'
    OIDC_CLIENT_ID = 'test'
    OIDC_CLIENT_SECRET = 'test'
    OIDC_ISSUER = 'https://id.test'
    PUBLIC_ORIGIN = 'https://fixmate.test'
}
$previous = @{}
$created = $false
try {
    foreach ($key in $settings.Keys) {
        $previous[$key] = [Environment]::GetEnvironmentVariable($key)
        [Environment]::SetEnvironmentVariable($key, $settings[$key])
    }
    $version = & $psql @connection -Atc "SELECT current_setting('server_version_num')::int / 10000"
    if ($LASTEXITCODE -ne 0 -or $version -ne '17') { throw 'A reachable PostgreSQL 17 fixmate_test database is required.' }
    & $psql @connection -c "CREATE SCHEMA $schema"
    if ($LASTEXITCODE -ne 0) { throw 'Could not create an isolated test schema.' }
    $created = $true

    & $maven -B -ntp -f $pom "-Dsurefire.reportNameSuffix=$runId" clean verify
    $mavenExit = $LASTEXITCODE
    if ($mavenExit -ne 0) { Write-Warning "Maven verify exited with code $mavenExit." }
    & (Join-Path $PSScriptRoot 'check-backend-report.ps1') -RunId $runId
    if ($mavenExit -ne 0) { throw "Maven verify failed with exit code $mavenExit." }
} finally {
    try {
        if ($created) {
            & $psql @connection -c "DROP SCHEMA $schema CASCADE"
            if ($LASTEXITCODE -ne 0) { throw "Could not remove test schema $schema from fixmate_test." }
        }
    } finally {
        foreach ($key in $previous.Keys) {
            if ($null -eq $previous[$key]) {
                Remove-Item -LiteralPath "Env:$key" -ErrorAction SilentlyContinue
            } else {
                [Environment]::SetEnvironmentVariable($key, $previous[$key])
            }
        }
    }
}

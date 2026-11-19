# Runs the Fixmate integration suite against a fresh PostgreSQL 17 instance.
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$pom = Join-Path $root 'backend/pom.xml'
$maven = (Get-Command mvn).Source
if (Get-ChildItem Env: | Where-Object Name -match '^SPRING_(DATASOURCE|FLYWAY|CONFIG|APPLICATION_JSON)') {
    throw 'Use a clean test shell without Spring datasource, Flyway or external configuration overrides.'
}
$null = docker info --format '{{.ServerVersion}}'
if ($LASTEXITCODE -ne 0) { throw 'A running Docker engine is required for disposable PostgreSQL.' }

$testPassword = [guid]::NewGuid().ToString('N')
$container = docker run --detach --rm --tmpfs /var/lib/postgresql/data -p '127.0.0.1::5432' `
    -e 'POSTGRES_DB=fixmate_test' -e "POSTGRES_PASSWORD=$testPassword" postgres:17-alpine
if ($LASTEXITCODE -ne 0) { throw 'Could not start the disposable PostgreSQL container.' }

$previous = @{}
try {
    $binding = docker port $container 5432/tcp
    if ($LASTEXITCODE -ne 0 -or $binding -notmatch '^127\.0\.0\.1:(\d+)$') { throw 'Missing loopback port binding.' }
    $port = $Matches[1]
    $deadline = [datetime]::UtcNow.AddSeconds(60)
    do {
        $null = docker exec $container pg_isready -h 127.0.0.1 -U postgres -d fixmate_test
        if ($LASTEXITCODE -eq 0) { break }
        if ([datetime]::UtcNow -ge $deadline) { throw 'PostgreSQL startup timed out.' }
        Start-Sleep -Seconds 1
    } while ($true)

    $testSettings = @{
        FIXMATE_TEST_DATABASE = 'true'
        DATABASE_URL = "jdbc:postgresql://127.0.0.1:$port/fixmate_test"
        DATABASE_USERNAME = 'postgres'
        DATABASE_PASSWORD = $testPassword
        FIXMATE_ADMIN_SUBJECT = 'owner'
        OIDC_CLIENT_ID = 'test'
        OIDC_CLIENT_SECRET = 'test'
        OIDC_ISSUER = 'https://id.test'
        PUBLIC_ORIGIN = 'https://fixmate.test'
    }
    foreach ($key in $testSettings.Keys) {
        $previous[$key] = [Environment]::GetEnvironmentVariable($key)
        [Environment]::SetEnvironmentVariable($key, $testSettings[$key])
    }
    & $maven -B -ntp -f $pom '-Dtest=BookingFlowTest' test
    if ($LASTEXITCODE -ne 0) { throw 'Maven integration test run failed.' }
    & (Join-Path $PSScriptRoot "check-backend-report.ps1")
} finally {
    foreach ($key in $previous.Keys) { [Environment]::SetEnvironmentVariable($key, $previous[$key]) }
    $null = docker stop $container
    if ($LASTEXITCODE -ne 0) { Write-Warning 'Could not stop the disposable test container.' }
}

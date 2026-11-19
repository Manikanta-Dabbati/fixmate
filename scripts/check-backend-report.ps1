# Check individual Surefire cases. Only names and outcomes go into the CI artifact.
param(
    [string]$Report = (Join-Path $PSScriptRoot '../backend/target/surefire-reports/TEST-in.fixmate.api.operations.BookingFlowTest.xml')
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $Report)) {
    Write-Output 'BookingFlowTest report missing. No execution count is available.'
    throw 'Check the Maven compile and test logs.'
}
$suite = ([xml](Get-Content -LiteralPath $Report -Raw)).testsuite
$cases = @($suite.SelectNodes('testcase'))
foreach ($case in $cases) {
    $outcome = $case.SelectSingleNode('failure|error|skipped')
    $label = if ($outcome) { $outcome.LocalName } else { 'passed' }
    Write-Output "$label  $($case.GetAttribute('name'))"
}
Write-Output "Tests=$($suite.tests) Failures=$($suite.failures) Errors=$($suite.errors) Skipped=$($suite.skipped)"
$expected = @{
    bookingPhotoAccessUsesCurrentRoleAndAssignment = 6
    protectedDispatchAndQuote = 1
    scheduledVisitReservesOneSlot = 1
}
foreach ($method in $expected.Keys) {
    $invocations = @($cases | Where-Object { $_.GetAttribute('classname') -eq 'in.fixmate.api.operations.BookingFlowTest' -and ($_.GetAttribute('name') -split '[\(\[]',2)[0] -eq $method })
    if ($invocations.Count -ne $expected[$method]) {
        throw "Expected $($expected[$method]) invocation(s) of $method, found $($invocations.Count)."
    }
}
if ($cases.Count -ne [int]$suite.tests -or $suite.SelectNodes('testcase/failure|testcase/error|testcase/skipped').Count -gt 0 -or
    ([int]$suite.failures + [int]$suite.errors + [int]$suite.skipped) -ne 0) {
    throw 'Integration suite contains a failure, error, skip or inconsistent count.'
}

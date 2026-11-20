# Verify this Maven invocation. Print case names and counts only, never XML properties or test logs.
[CmdletBinding()]
param(
    [string]$ReportDirectory = $(if ($PSScriptRoot) { Join-Path $PSScriptRoot '../backend/target/surefire-reports' } else { 'backend/target/surefire-reports' }),
    [string]$RunId = $env:FIXMATE_TEST_RUN_ID
)
$ErrorActionPreference = 'Stop'
if ([string]::IsNullOrWhiteSpace($RunId)) {
    throw 'Pass the same -RunId used for -Dsurefire.reportNameSuffix, or set FIXMATE_TEST_RUN_ID.'
}

# These cases must continue to exist. Every additional Surefire suite and case is checked as well.
$required = [ordered]@{
    'in.fixmate.api.operations.BookingFlowTest' = @(
        'protectedDispatchAndQuote'
        'scheduledVisitReservesOneSlot'
        'urgentOfferExpiresInTwoMinutes'
        'expiredOfferCannotBeAcceptedAndAdvancesToNextCandidate'
        'declinedOfferAdvancesToNextCandidateOrUnavailable'
        foreach ($viewer in 'CUSTOMER', 'OTHER_CUSTOMER', 'ASSIGNED_TECHNICIAN', 'REMOVED_TECHNICIAN', 'OTHER_TECHNICIAN', 'ADMIN') {
            "bookingPhotoAccessUsesCurrentRoleAndAssignment(PhotoViewer) viewer=$viewer"
        }
    )
    'in.fixmate.api.operations.TechnicianSkillTest' = @(
        'technicianCanRequestMultipleSkills'
        'pendingSkillIsNotEligibleForDispatchOrSlotBooking'
        'adminCanApproveSkillAndEnableDispatch'
        'adminCanSuspendSkillWhileOtherApprovedSkillsRemainUsable'
        'authorizationEnforcedOnSkillManagement'
    )
    'in.fixmate.api.operations.TechnicianPresenceTest' = @(
        'technicianCanGoOnlineAndReportLocationHeartbeat'
        'heartbeatRejectedWhenTechnicianIsOffline'
        'staleLocationHeartbeatExcludesTechnicianFromImmediateDispatch'
        'goingOfflineAdvancesPendingOfferToNextCandidate'
        'authorizationEnforcedOnPresenceEndpoints'
    )
    'in.fixmate.api.operations.ScheduledAcceptanceTest' = @(
        'scheduledSlotBookingCreatesOfferWith300sTimeoutAndRequiresAcceptance'
        'declinedScheduledOfferFreesSlotAndAdvances'
        'expiredScheduledOfferCannotBeAcceptedAndFreesSlot'
        'durationAwareCapacityRejectsOverlappingAppointment'
        'scheduledFallbackTriesNextCandidateWithProvisionalHoldBeforeUnavailable'
        'scheduledOfferTimeoutAdvancesToNextEligibleCandidate'
    )
    'in.fixmate.api.operations.UnifiedDispatchTest' = @(
        'immediateDispatchWorksAcrossAllServicesWith120sTimeout'
        'progressiveSearchRadiusExpandsFrom15kmTo25km'
        'declinedOfferAdvancesAcrossProgressiveRadius'
        'exhaustedCandidatesAcrossOperatingAreaMarksBookingUnavailable'
        'tyreRequirementEnforcedOnlyOnPunctureAssistance'
    )
    'in.fixmate.api.operations.OperationsEscalationTest' = @(
        'adminCanViewEscalatedBookingsQueue'
        'adminCanRedispatchUnavailableBooking'
        'authorizationEnforcedOnEscalationEndpoints'
        'dashboardIncludesEscalationsCountForAdmin'
    )
    'in.fixmate.api.operations.MigrationUpgradeTest' = @(
        'cleanV1ThroughV8MigrationAppliesCleanly'
        'cleanV1ThroughV9MigrationAppliesCleanly'
        'upgradeFromV1ToV5BaselineToV8SucceedsWithoutRepairAndPreservesBookings'
        'upgradeFromV8ToV9AppliesCleanlyAndPreservesHistoricalData'
    )
    'in.fixmate.api.operations.TechnicianJourneyTest' = @(
        'onlyAssignedTechnicianCanMarkEnroute'
        'enrouteCannotOccurBeforeAcceptance'
        'validEnrouteToArrivedTransitionSucceeds'
        'scheduledAppointmentRejectsPrematureEnroute'
        'invalidStateTransitionsFail'
        'quoteApproveCompletePaymentFlowSucceeds'
        'technicianDemotionRejectedWhileEnroute'
    )
    'in.fixmate.api.operations.LiveTrackingTest' = @(
        'customerCannotTrackBeforeEnroute'
        'assignedCustomerCanTrackWhileEnroute'
        'otherCustomerCannotTrackBooking'
        'unassignedTechnicianCannotPostJourneyLocation'
        'journeyLocationRejectedWhenNotEnroute'
        'staleLocationProducesAppropriateStatus'
        'arrivalAndCancellationTerminateTracking'
    )
    'in.fixmate.api.operations.CustomerRecoveryTest' = @(
        'customerCanRequestReplacementWhenTechnicianIsDelayedOrUnavailable'
        'oldTechnicianCannotActAfterReplacement'
        'cancelWithReasonRecordsCancelReason'
        'customerCanAcknowledgeDelayWithWaitAction'
    )
    'in.fixmate.api.operations.DelayDetectionTest' = @(
        'scheduledJobPastStartTimeWithoutDepartureIsFlagged'
        'enrouteJobExceedingArrivalThresholdIsFlagged'
        'adminCanViewDelaysAndResolveDelay'
    )
    'in.fixmate.api.operations.TechnicianCapacityTest' = @(
        'immediateDispatchSkipsTechnicianCommittedToNearbyScheduledVisit'
        'manualAssignmentRejectsTechnicianCommittedToNearbyScheduledVisit'
        'manualAssignmentAllowsTechnicianWhoseScheduledVisitIsOutsideTheWindow'
        'concurrentBookingsCannotShareOneScheduledSlot'
        'concurrentImmediateAndScheduledRequestsCannotShareOneTechnician'
        'nonConflictingAppointmentsAndImmediateWorkArePreserved'
        'cancellationReleasesTechnicianCapacity'
    )
    'in.fixmate.api.operations.FutureSchedulingTest' = @(
        'activeImmediateJobBlocksSecondImmediateDispatch'
        'busyTechnicianStillAcceptsAppointmentTenDaysAhead'
        'appointmentCloseToExistingScheduledVisitIsRejected'
        'slotNearBusyTechnicianIsNotAdvertised'
    )
    'in.fixmate.api.operations.FutureManualAssignmentTest' = @(
        'futureAssignmentCreatesScheduledCommitment'
        'customerCannotReserveSlotOverlappingFutureAssignment'
        'futureAssignmentRejectedWhenScheduledVisitIsAlreadyNearby'
        'distantAppointmentDoesNotBlockImmediateAssignmentToday'
        'distantAppointmentDoesNotBlockImmediatePunctureDispatch'
        'immediateAssignmentsStillCannotOverlap'
        'earlyArrivalIsRejected'
        'cancellationAndReschedulingReleaseReservations'
        'futureAssignmentClaimsTechniciansOpenSlotAtThatTime'
        'manualAssignmentRejectsDifferentPublishedService'
        'manualAssignmentReusesCompatibleFourWheelOpening'
        'manualAssignmentRejectsInsufficientPublishedWheelCapacity'
        'manualAssignmentRejectsInsufficientTechnicianWheelCapacity'
        'manualAssignmentRejectsPublishedSlotOutsideServiceRadius'
        'concurrentFutureAssignmentsCannotShareTechnicianCapacity'
    )
    'in.fixmate.api.operations.QuotationInspectionTest' = @(
        'inspectionFeeRemainsZeroWhenUnapprovedAndPopulatesWhenFounderApproves'
        'itemizedQuotationSubmissionAndVersioning'
        'quotationValidationRejectsInvalidQuantitiesAndNegativePrices'
        'quotationRevisionAndApprovalFlow'
        'customerDeclinesQuoteAndSettlesOnInspectionFee'
    )
    'in.fixmate.api.operations.BookingChatTest' = @(
        'customerAndTechnicianCanChatOnAssignedBooking'
        'attachmentSecurityAndValidation'
        'adminCanMonitorAndPostMessagesOnAnyBooking'
        'unauthorizedUsersCannotAccessBookingChat'
        'chatValidationAndNotFoundHandling'
    )
    'in.fixmate.api.operations.PaymentReceiptTest' = @(
        'cashPaymentCollectionByTechnicianAtLocation'
        'companyUpiPaymentFlowAndIntentGeneration'
        'digitalReceiptGenerationAfterPayment'
        'preventDoublePaymentAndRepeatedVerification'
        'paymentRejectionFlowAndUnauthorizedAccessChecks'
    )
    'in.fixmate.api.operations.ReconciliationTest' = @(
        'adminCanViewReconciliationSummaryAndPaymentsList'
        'adminCanVerifyAndRejectPayments'
        'nonAdminUsersCannotAccessReconciliationOrVerifyPayments'
    )
}

$seenSuites = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
$problems = [Collections.Generic.List[string]]::new()
$totals = @{ tests = 0; failures = 0; errors = 0; skipped = 0 }
$suiteSuffix = "($RunId)"
Write-Output "Verifying Surefire run $RunId"
$reports = if (Test-Path -LiteralPath $ReportDirectory -PathType Container) {
    Get-ChildItem -LiteralPath $ReportDirectory -File -Filter 'TEST-*.xml' | Sort-Object Name
}
foreach ($report in $reports) {
    $xml = [xml]::new()
    $xml.XmlResolver = $null
    try { $xml.Load($report.FullName) } catch {
        $problems.Add("Invalid XML in $($report.Name).")
        continue
    }
    $suite = $xml.DocumentElement
    $reportedName = $suite.GetAttribute('name')
    if ($suite.LocalName -cne 'testsuite' -or [string]::IsNullOrWhiteSpace($reportedName)) {
        $problems.Add("Missing named testsuite in $($report.Name).")
        continue
    }
    # Surefire writes this suffix into both identities, including for fully skipped suites.
    if (-not $report.Name.EndsWith("-$RunId.xml", [StringComparison]::Ordinal) -or
        -not $reportedName.EndsWith($suiteSuffix, [StringComparison]::Ordinal)) {
        $problems.Add("Stale or unmarked report $($report.Name).")
        continue
    }
    $suiteName = $reportedName.Substring(0, $reportedName.Length - $suiteSuffix.Length)
    if (-not $seenSuites.Add($suiteName)) {
        $problems.Add("Duplicate report for $suiteName.")
        continue
    }

    $cases = $suite.SelectNodes('testcase')
    $counts = @{ tests = $cases.Count; failures = 0; errors = 0; skipped = 0 }
    $names = [Collections.Generic.List[string]]::new()
    Write-Output $suiteName
    foreach ($case in $cases) {
        $name = $case.GetAttribute('name')
        $class = $case.GetAttribute('classname')
        if ([string]::IsNullOrWhiteSpace($name) -or [string]::IsNullOrWhiteSpace($class)) {
            $problems.Add("Unnamed testcase or missing classname in $suiteName.")
        }
        if ($class -ceq $suiteName) {
            # Match the actual enum value even if JUnit changes the invocation order.
            $names.Add(($name -creplace '\[\d+\](?= viewer=)', ''))
        }
        $outcome = $case.SelectSingleNode('failure|error|skipped')
        $label = if ($outcome) { $outcome.LocalName } else { 'passed' }
        switch ($label) {
            'failure' { $counts.failures++ }
            'error'   { $counts.errors++ }
            'skipped' { $counts.skipped++ }
        }
        Write-Output "  $label  $name"
    }

    foreach ($expected in $required[$suiteName]) {
        if (@($names -ceq $expected).Count -ne 1) {
            $problems.Add("Expected exactly one $suiteName / $expected.")
        }
    }
    foreach ($key in $counts.Keys) {
        if ($suite.GetAttribute($key) -cne [string]$counts[$key]) {
            $problems.Add("Inconsistent $key count in $suiteName.")
        }
        $totals[$key] += $counts[$key]
    }
    Write-Output "  Tests=$($counts.tests) Failures=$($counts.failures) Errors=$($counts.errors) Skipped=$($counts.skipped)"
}
foreach ($suiteName in $required.Keys) {
    if (-not $seenSuites.Contains($suiteName)) { $problems.Add("Missing current report for $suiteName.") }
}

$unsuccessful = $totals.failures + $totals.errors + $totals.skipped
$summary = "Suites=$($seenSuites.Count) Tests=$($totals.tests) Passed=$($totals.tests - $unsuccessful) Failures=$($totals.failures) Errors=$($totals.errors) Skipped=$($totals.skipped)"
if ($problems.Count -gt 0 -or $unsuccessful -gt 0) {
    foreach ($problem in $problems) { Write-Output "  $problem" }
    Write-Output "FAIL  $summary"
    throw 'Backend regression verification failed.'
}
Write-Output "PASS  $summary"

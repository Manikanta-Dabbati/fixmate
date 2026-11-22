import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Pure decision and state resolution functions mirroring TechnicianActiveJob.tsx
 * to verify financial accounting and cash handover semantics.
 */
function resolveTechnicianCashStatus(job) {
  const isEnRoute = job.state === "ENROUTE";
  const isArrived = job.state === "ARRIVED";
  const isWorking = job.state === "WORKING";
  const isQuoted = job.state === "QUOTED";
  const isCompleted = job.state === "COMPLETED";

  // Pending cash handover displays ONLY when confirmed server payment status is
  // COLLECTED_BY_TECHNICIAN and company handover is not verified. Never solely on payment_method="CASH".
  const isCashHandoverPending =
    job.payment_status === "COLLECTED_BY_TECHNICIAN" &&
    job.company_handover_status !== "VERIFIED";

  // Use only actual recorded cash collection amounts. No hardcoded fallback.
  const collectedAmt =
    job.amount_collected ??
    job.collected_amount ??
    null;

  const hasNextOperationalAction =
    ["SCHEDULED", "ASSIGNED"].includes(job.state) ||
    isEnRoute ||
    isArrived ||
    isQuoted ||
    isWorking ||
    (isCompleted && isCashHandoverPending);

  const shouldRenderPaidStatusCard = Boolean(
    isCompleted &&
    (isCashHandoverPending || job.paid || job.company_handover_status === "VERIFIED" || job.payment_status === "VERIFIED")
  );

  const operationalActionNotice =
    isCompleted && isCashHandoverPending
      ? (collectedAmt != null
          ? `deposit collected cash of ₹${collectedAmt}`
          : `deposit collected cash (amount pending reconciliation)`)
      : null;

  const statusBadgeText = shouldRenderPaidStatusCard
    ? (isCashHandoverPending
        ? `✓ Customer Payment Received — Cash in Hand (${collectedAmt != null ? `₹${collectedAmt}` : "Amount Pending Reconciliation"})`
        : "✓ Customer Payment Settled")
    : null;

  const statusSubtitleText = shouldRenderPaidStatusCard
    ? (isCashHandoverPending
        ? (collectedAmt != null
            ? "Customer balance ₹0 · Physical cash handover pending at shift end"
            : "Customer balance ₹0 · Physical cash handover pending · Actual recorded collection amount unavailable")
        : `Method: ${job.payment_method || "Recorded"} · Official digital receipt generated`)
    : null;

  return {
    isCashHandoverPending,
    collectedAmt,
    hasNextOperationalAction,
    shouldRenderPaidStatusCard,
    operationalActionNotice,
    statusBadgeText,
    statusSubtitleText
  };
}

describe('Fixmate Phase 5 — Technician Cash Handover Status Accuracy', () => {

  describe('1. Unpaid State Regression Tests', () => {
    it('does not display cash collected or pending handover when booking is completed but unpaid', () => {
      const job = {
        id: 'job-unpaid-1',
        state: 'COMPLETED',
        paid: false,
        payment_method: 'CASH',
        payment_status: null,
        company_handover_status: null,
        amount_collected: null,
        collected_amount: null
      };

      const status = resolveTechnicianCashStatus(job);

      assert.equal(status.isCashHandoverPending, false, 'isCashHandoverPending must be false when payment_status is not COLLECTED_BY_TECHNICIAN');
      assert.equal(status.hasNextOperationalAction, false, 'Operational action panel must not render handover action when unpaid');
      assert.equal(status.shouldRenderPaidStatusCard, false, 'Paid / Handover status card must not render when unpaid');
      assert.equal(status.statusBadgeText, null);
      assert.equal(status.operationalActionNotice, null);
    });

    it('never displays Cash Collected based solely on payment_method="CASH"', () => {
      // In this scenario, customer has selected CASH as intended method, but no cash has been collected or confirmed by server
      const job = {
        id: 'job-unpaid-cash-intent',
        state: 'COMPLETED',
        paid: false,
        payment_method: 'CASH',
        payment_status: 'UNPAID',
        company_handover_status: null,
        amount_collected: null
      };

      const status = resolveTechnicianCashStatus(job);

      assert.equal(status.isCashHandoverPending, false);
      assert.equal(status.shouldRenderPaidStatusCard, false);
      assert.equal(status.statusBadgeText, null, 'Must never render Cash in Hand badge for uncollected payment');
    });
  });

  describe('2. Collected State with Actual Recorded Amount Tests', () => {
    it('displays pending cash handover with exact actual recorded amount', () => {
      const job = {
        id: 'job-collected-1',
        state: 'COMPLETED',
        paid: false,
        payment_method: 'CASH',
        payment_status: 'COLLECTED_BY_TECHNICIAN',
        company_handover_status: 'PENDING_HANDOVER',
        amount_collected: 420,
        collected_amount: 420
      };

      const status = resolveTechnicianCashStatus(job);

      assert.equal(status.isCashHandoverPending, true, 'isCashHandoverPending must be true when COLLECTED_BY_TECHNICIAN and handover unverified');
      assert.equal(status.collectedAmt, 420, 'collectedAmt must equal actual server recorded amount');
      assert.equal(status.hasNextOperationalAction, true, 'Operational action required must be true');
      assert.equal(status.operationalActionNotice, 'deposit collected cash of ₹420');
      assert.equal(status.shouldRenderPaidStatusCard, true);
      assert.equal(status.statusBadgeText, '✓ Customer Payment Received — Cash in Hand (₹420)');
      assert.equal(status.statusSubtitleText, 'Customer balance ₹0 · Physical cash handover pending at shift end');
    });

    it('prefers amount_collected or collected_amount without falling back to hardcoded ₹301', () => {
      const jobWithAltField = {
        id: 'job-collected-alt',
        state: 'COMPLETED',
        payment_status: 'COLLECTED_BY_TECHNICIAN',
        company_handover_status: 'PENDING_HANDOVER',
        amount_collected: null,
        collected_amount: 250 // alternative server column
      };

      const status = resolveTechnicianCashStatus(jobWithAltField);

      assert.equal(status.collectedAmt, 250);
      assert.notEqual(status.collectedAmt, 301, 'Must not fallback to 301 when actual amount is present');
      assert.equal(status.statusBadgeText, '✓ Customer Payment Received — Cash in Hand (₹250)');
    });
  });

  describe('3. Missing Amount State (Honest Unavailable) Tests', () => {
    it('displays honest unavailable state instead of fabricating ₹0 or ₹301 when collected amount is null', () => {
      const jobMissingAmount = {
        id: 'job-collected-missing-amt',
        state: 'COMPLETED',
        paid: false,
        payment_method: 'CASH',
        payment_status: 'COLLECTED_BY_TECHNICIAN',
        company_handover_status: 'PENDING_HANDOVER',
        amount_collected: null,
        collected_amount: null
      };

      const status = resolveTechnicianCashStatus(jobMissingAmount);

      assert.equal(status.isCashHandoverPending, true, 'isCashHandoverPending is true because server confirmed collection');
      assert.equal(status.collectedAmt, null, 'collectedAmt must remain null, never fabricated');
      assert.notEqual(status.collectedAmt, 0, 'Must never fabricate ₹0');
      assert.notEqual(status.collectedAmt, 301, 'Must never fabricate ₹301');

      // Check honest text in operational action
      assert.equal(status.hasNextOperationalAction, true);
      assert.equal(status.operationalActionNotice, 'deposit collected cash (amount pending reconciliation)');

      // Check honest text in status card
      assert.equal(status.shouldRenderPaidStatusCard, true);
      assert.equal(status.statusBadgeText, '✓ Customer Payment Received — Cash in Hand (Amount Pending Reconciliation)');
      assert.equal(status.statusSubtitleText, 'Customer balance ₹0 · Physical cash handover pending · Actual recorded collection amount unavailable');
    });
  });

  describe('4. Verified State Tests', () => {
    it('clears pending cash handover when company handover is verified by operations staff', () => {
      const jobVerified = {
        id: 'job-verified-deposit',
        state: 'COMPLETED',
        paid: true,
        payment_method: 'CASH',
        payment_status: 'VERIFIED',
        company_handover_status: 'VERIFIED',
        amount_collected: 350
      };

      const status = resolveTechnicianCashStatus(jobVerified);

      assert.equal(status.isCashHandoverPending, false, 'isCashHandoverPending must be false once verified');
      assert.equal(status.hasNextOperationalAction, false, 'Handover operational action warning must be hidden');
      assert.equal(status.operationalActionNotice, null);
      assert.equal(status.shouldRenderPaidStatusCard, true, 'Settled receipt card remains visible');
      assert.equal(status.statusBadgeText, '✓ Customer Payment Settled');
      assert.equal(status.statusSubtitleText, 'Method: CASH · Official digital receipt generated');
    });

    it('clears pending cash handover when company_handover_status is VERIFIED even if payment_status still has legacy COLLECTED_BY_TECHNICIAN', () => {
      const jobVerifiedHandover = {
        id: 'job-verified-legacy',
        state: 'COMPLETED',
        paid: true,
        payment_method: 'CASH',
        payment_status: 'COLLECTED_BY_TECHNICIAN',
        company_handover_status: 'VERIFIED',
        amount_collected: 300
      };

      const status = resolveTechnicianCashStatus(jobVerifiedHandover);

      assert.equal(status.isCashHandoverPending, false, 'Handover verified must clear pending handover status');
      assert.equal(status.hasNextOperationalAction, false);
      assert.equal(status.statusBadgeText, '✓ Customer Payment Settled');
    });
  });

  describe('5. Cross-State Safety Boundaries', () => {
    it('does not display cash handover for jobs in ENROUTE or WORKING states', () => {
      const enRouteJob = {
        state: 'ENROUTE',
        paid: false,
        payment_method: 'CASH',
        payment_status: null,
        company_handover_status: null
      };

      const status = resolveTechnicianCashStatus(enRouteJob);

      assert.equal(status.isCashHandoverPending, false);
      assert.equal(status.shouldRenderPaidStatusCard, false);
    });

    it('does not treat COMPANY_UPI pending verification as cash collected in hand', () => {
      const upiJob = {
        state: 'COMPLETED',
        paid: false,
        payment_method: 'COMPANY_UPI',
        payment_status: 'PENDING_VERIFICATION',
        company_handover_status: null,
        amount_collected: null
      };

      const status = resolveTechnicianCashStatus(upiJob);

      assert.equal(status.isCashHandoverPending, false, 'UPI pending verification must not trigger cash handover');
      assert.equal(status.shouldRenderPaidStatusCard, false);
    });
  });
});

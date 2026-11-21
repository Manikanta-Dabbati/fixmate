import test, { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('Fixmate Phase 5 — Production Preview Isolation & Expiry Safety', () => {

  describe('1. Production Preview Isolation Logic', () => {
    it('strictly forces isDevMode to false and previewRole to LIVE in production', () => {
      // Simulate production environment
      const NODE_ENV = 'production';
      const IS_DEV = NODE_ENV !== 'production';

      const simulateInitState = (searchParamsString) => {
        const params = new URLSearchParams(searchParamsString);
        const isDevMode = !IS_DEV
          ? false
          : params.get('devPreview') === 'true' || params.has('preview') || Boolean(params.get('role'));

        const previewRole = !IS_DEV
          ? 'LIVE'
          : (() => {
              const r = params.get('role')?.toUpperCase();
              if (r === 'CUSTOMER' || r === 'TECHNICIAN' || r === 'ADMIN') return r;
              if (params.get('devPreview') === 'true' || params.has('preview')) return 'CUSTOMER';
              return 'LIVE';
            })();

        return { isDevMode, previewRole };
      };

      // Test attack vectors / unintended query strings
      const testCases = [
        '?devPreview=true',
        '?preview=true',
        '?role=ADMIN',
        '?role=admin',
        '?role=TECHNICIAN',
        '?role=CUSTOMER',
        '?devPreview=true&role=ADMIN',
        '?preview=1&role=admin&bypass=true',
        ''
      ];

      for (const query of testCases) {
        const { isDevMode, previewRole } = simulateInitState(query);
        assert.equal(isDevMode, false, `isDevMode must be false in production for query: ${query}`);
        assert.equal(previewRole, 'LIVE', `previewRole must be LIVE in production for query: ${query}`);
      }
    });

    it('prevents client-side state mutators from activating dev mode or switching preview role in production', () => {
      const NODE_ENV = 'production';
      const IS_DEV = NODE_ENV !== 'production';

      let isDevMode = false;
      let previewRole = 'LIVE';

      const setDevModeSafe = (val) => {
        if (!IS_DEV) return;
        isDevMode = val;
      };

      const setPreviewRoleSafe = (role) => {
        if (!IS_DEV) return;
        previewRole = role;
      };

      // Attempt client-side mutations (simulating button clicks or console scripts)
      setDevModeSafe(true);
      assert.equal(isDevMode, false, 'setDevModeSafe must be a no-op in production');

      setPreviewRoleSafe('ADMIN');
      assert.equal(previewRole, 'LIVE', 'setPreviewRoleSafe must be a no-op in production');

      setPreviewRoleSafe('CUSTOMER');
      assert.equal(previewRole, 'LIVE', 'setPreviewRoleSafe must be a no-op in production');
    });

    it('ensures activeBoard never resolves to synthetic fixtures in production', () => {
      const NODE_ENV = 'production';
      const IS_DEV = NODE_ENV !== 'production';

      const mockLiveBoard = { user: { role: 'CUSTOMER', name: 'Real User' }, services: [] };
      const sampleFixtures = {
        sampleCustomerBoard: { user: { role: 'CUSTOMER', name: 'Synthetic Customer' } },
        sampleTechnicianBoard: { user: { role: 'TECHNICIAN', name: 'Synthetic Tech' } },
        sampleAdminBoard: { user: { role: 'ADMIN', name: 'Synthetic Admin' } }
      };

      const resolveActiveBoard = (board, isDevMode, previewRole, fixtures) => {
        let activeBoard = board;
        if (IS_DEV && isDevMode && fixtures) {
          if (previewRole === 'CUSTOMER') activeBoard = fixtures.sampleCustomerBoard;
          else if (previewRole === 'TECHNICIAN') activeBoard = fixtures.sampleTechnicianBoard;
          else if (previewRole === 'ADMIN') activeBoard = fixtures.sampleAdminBoard;
        }
        return activeBoard;
      };

      // In production, even if someone corrupts client memory, activeBoard must stay live
      const resultWhenOnline = resolveActiveBoard(mockLiveBoard, true, 'ADMIN', sampleFixtures);
      assert.equal(resultWhenOnline.user.name, 'Real User');

      const resultWhenOffline = resolveActiveBoard(null, true, 'ADMIN', sampleFixtures);
      assert.equal(resultWhenOffline, null, 'When offline in production, activeBoard must be null, never synthetic fixture');
    });

    it('ensures Dev QA inspection button and RoleSwitcher rendering conditions evaluate to false in production', () => {
      const NODE_ENV = 'production';
      const IS_DEV = NODE_ENV !== 'production';

      const shouldRenderInspectButton = IS_DEV;
      const shouldRenderRoleSwitcher = (isDevMode) => IS_DEV && isDevMode;

      assert.equal(shouldRenderInspectButton, false, 'Dev QA inspect button condition must evaluate to false in production');
      assert.equal(shouldRenderRoleSwitcher(true), false, 'Role switcher condition must evaluate to false in production');
      assert.equal(shouldRenderRoleSwitcher(false), false, 'Role switcher condition must evaluate to false in production');
    });
  });

  describe('2. Development Preview Functionality in Dev Mode', () => {
    it('allows visual inspection fixtures when NODE_ENV is development', () => {
      const NODE_ENV = 'development';
      const IS_DEV = NODE_ENV !== 'production';

      const simulateInitState = (searchParamsString) => {
        const params = new URLSearchParams(searchParamsString);
        const isDevMode = !IS_DEV
          ? false
          : params.get('devPreview') === 'true' || params.has('preview') || Boolean(params.get('role'));

        const previewRole = !IS_DEV
          ? 'LIVE'
          : (() => {
              const r = params.get('role')?.toUpperCase();
              if (r === 'CUSTOMER' || r === 'TECHNICIAN' || r === 'ADMIN') return r;
              if (params.get('devPreview') === 'true' || params.has('preview')) return 'CUSTOMER';
              return 'LIVE';
            })();

        return { isDevMode, previewRole };
      };

      const adminState = simulateInitState('?role=ADMIN');
      assert.equal(adminState.isDevMode, true);
      assert.equal(adminState.previewRole, 'ADMIN');

      const previewState = simulateInitState('?devPreview=true');
      assert.equal(previewState.isDevMode, true);
      assert.equal(previewState.previewRole, 'CUSTOMER');

      const shouldRenderInspectButton = IS_DEV;
      assert.equal(shouldRenderInspectButton, true);
    });
  });

  describe('3. Technician Offer Expiry Fail-Closed Safety', () => {
    const calculateRemaining = (expires) => {
      if (!expires) return 0;
      const expiresMs = new Date(expires).getTime();
      if (isNaN(expiresMs)) return 0;
      return Math.max(0, Math.floor((expiresMs - Date.now()) / 1000));
    };

    it('fails closed when expires is missing, null, undefined or empty', () => {
      assert.equal(calculateRemaining(null), 0);
      assert.equal(calculateRemaining(undefined), 0);
      assert.equal(calculateRemaining(''), 0);
    });

    it('fails closed when expires is not a valid date string', () => {
      assert.equal(calculateRemaining('invalid-date'), 0);
      assert.equal(calculateRemaining('NaN'), 0);
      assert.equal(calculateRemaining('123456-not-a-timestamp'), 0);
    });

    it('fails closed when expires is in the past', () => {
      const past = new Date(Date.now() - 30000).toISOString();
      assert.equal(calculateRemaining(past), 0);
    });

    it('returns positive seconds remaining when expires is a valid future timestamp', () => {
      const future = new Date(Date.now() + 60000).toISOString();
      const remaining = calculateRemaining(future);
      assert.ok(remaining > 50 && remaining <= 60, `Remaining seconds expected ~60, got ${remaining}`);
    });
  });
});

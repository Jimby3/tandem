# Phase 7: Testing & PWA

## Phase Goal
Comprehensive test coverage and offline-first PWA capabilities

## Requirements Covered
- TEST-01: Backend unit tests for scheduling service (propose, accept, cancel)
- TEST-02: Backend unit tests for calendar service (OAuth, event CRUD)
- TEST-03: Backend unit tests for notification service (batch, immediate)
- TEST-04: Backend integration tests for schedule workflow end-to-end
- TEST-05: Frontend tests for countdown widget
- TEST-06: Frontend tests for schedule proposal flow
- TEST-07: Test coverage for timezone handling (UTC storage, display conversion)
- PWA-01: Service worker supports offline-first activity viewing
- PWA-02: Changes made offline sync when connection returns
- PWA-03: Push notification permissions requested at appropriate time
- PWA-04: App manifest configured for installation
- PWA-05: Optimistic updates for scheduling actions

## Decisions

### Testing Strategy
**Decision:** 
- **Backend:** Jest unit tests for services, Supertest integration tests for API endpoints
- **Frontend:** Vitest component tests, React Testing Library for UI interactions
- **E2E:** Manual testing (automated E2E deferred to v2)
**Rationale:** Unit + integration covers most bugs. E2E testing adds complexity/maintenance burden for 2-user app.
**Impact:** Fast test suite, good coverage, manageable CI/CD

### Backend Test Coverage Targets
**Decision:** 
- scheduleService.js: 80% coverage (all state transitions, edge cases)
- calendarService.js: 70% coverage (OAuth flow, event CRUD, error handling)
- notificationService.js: 80% coverage (batching logic, deduplication)
**Rationale:** High coverage for complex business logic, acceptable coverage for integration code
**Impact:** Confidence in refactoring, catch regressions early

### Frontend Test Coverage Targets
**Decision:**
- Countdown widget: 90% coverage (time calculations, edge cases)
- Schedule proposal flow: 70% coverage (happy path + errors)
- Other components: 50% coverage (critical paths only)
**Rationale:** Test complex logic heavily, simple presentational components lightly
**Impact:** Fast tests, focus on high-risk areas

### Timezone Testing Approach
**Decision:** Test with multiple browser timezone settings (UTC, America/New_York, Asia/Tokyo), mock Date constructor to control "now", verify UTC storage and display conversion
**Rationale:** Timezone bugs are subtle, need explicit testing with different timezones
**Impact:** Catches timezone bugs before production

### Service Worker Strategy
**Decision:** vite-plugin-pwa with "GenerateSW" mode, cache activities list + activity details for offline viewing, use "NetworkFirst" strategy (fetch from network, fallback to cache)
**Rationale:** GenerateSW is simpler than custom service worker. NetworkFirst keeps data fresh when online, works offline.
**Impact:** Activities viewable offline, data updates when online

### Offline Sync Implementation
**Decision:** When offline, queue mutations (create activity, update score) in IndexedDB, send to server when connection returns (online event listener), optimistic UI updates immediately
**Rationale:** Optimistic updates provide instant feedback. Queue + replay on reconnect ensures no data loss.
**Impact:** App feels fast, works offline, syncs when online

### Optimistic Update Pattern
**Decision:** On schedule proposal:
1. Update Redux state immediately (activity status = "Proposed")
2. Send API request
3. If request fails, revert state + show error toast
**Rationale:** Instant UI response improves perceived performance. Rollback on failure keeps state consistent.
**Impact:** App feels snappy, rare failures gracefully handled

### PWA Manifest Configuration
**Decision:**
- Name: "Tandem"
- Short name: "Tandem"
- Theme color: Dark mode primary color
- Background color: Dark mode background
- Display: "standalone" (hides browser chrome)
- Icons: 192x192, 512x512 (generated from logo)
**Rationale:** Standard PWA manifest, dark mode theme matches app design
**Impact:** Professional installed app experience

### Push Permission Timing
**Decision:** Request push permission when user first schedules an activity, show dialog: "Allow notifications so [partner] knows when you propose plans?"
**Rationale:** Contextual permission request has higher acceptance rate, explains value
**Impact:** Better permission acceptance, users understand benefit

### Offline Indicators
**Decision:** Show banner at top of screen when offline: "Offline. Changes will sync when you reconnect.", hide when online
**Rationale:** Clear feedback about connection state, sets expectations
**Impact:** Users know why real-time features don't work offline

## Implementation Notes

### Existing Infrastructure
- Jest already configured for backend (29.7.0, upgrade to 30.3.0)
- Vitest already configured for frontend (3.0.5, upgrade to 4.1.2)
- Just needs test files and PWA setup

### New Components
- **Backend Tests:**
  - `backend/tests/services/schedule.test.js`
  - `backend/tests/services/calendar.test.js`
  - `backend/tests/services/notification.test.js`
  - `backend/tests/integration/schedule-workflow.test.js`
- **Frontend Tests:**
  - `frontend/src/components/Scheduling/CountdownWidget.test.jsx`
  - `frontend/src/components/Scheduling/ScheduleProposal.test.jsx`
  - `frontend/src/utils/timezone.test.js`
- **PWA Setup:**
  - vite-plugin-pwa configuration in `vite.config.js`
  - App manifest in `public/manifest.json`
  - Service worker generated automatically
  - Offline queue in `src/services/offlineQueue.js`

### Test Utilities
- Mock PostgreSQL pool for backend tests (pg-mock)
- Mock fetch for calendar API calls
- Mock Date for timezone tests
- React Testing Library for component tests
- MSW (Mock Service Worker) for frontend API mocking

### Success Criteria Checklist
- [ ] Backend has unit tests for scheduling, calendar, and notification services
- [ ] Backend has integration tests for complete schedule workflow
- [ ] Frontend has tests for countdown widget and schedule proposal flow
- [ ] All timezone handling is tested with different browser timezone settings
- [ ] Service worker supports offline viewing of activities
- [ ] Changes made offline sync automatically when connection returns
- [ ] Push notification permissions are requested at appropriate time with context

## Out of Scope
- Automated E2E tests (Playwright/Cypress) - v2, too heavy for 2-user app
- Visual regression tests (Percy, Chromatic) - v2, manual QA sufficient
- Performance tests (Lighthouse CI) - v2, not needed for self-hosted
- Cross-browser testing automation - manual testing on Chrome/Safari sufficient

## Risks & Mitigations
- **Risk:** Service worker caching stale data
  - **Mitigation:** NetworkFirst strategy fetches fresh data when online, cache is fallback only
- **Risk:** Offline queue grows indefinitely (never reconnects)
  - **Mitigation:** Limit queue to 100 items, show warning if queue full
- **Risk:** Tests flaky due to timing (async operations, animations)
  - **Mitigation:** Use waitFor(), avoid arbitrary timeouts, mock timers in tests
- **Risk:** PWA not installable (manifest issues, HTTPS required)
  - **Mitigation:** Test installation on real device, validate manifest with Lighthouse

## References
- Research: `.planning/research/STACK.md` (testing library recommendations)
- Research: `.planning/research/PITFALLS.md` (common testing mistakes)
- vite-plugin-pwa docs: https://vite-pwa-org.netlify.app/
- Web Push API: https://developer.mozilla.org/en-US/docs/Web/API/Push_API

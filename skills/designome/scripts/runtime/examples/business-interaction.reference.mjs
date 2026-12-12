import { capturePlaywrightPage } from '../src/index.mjs';

// Use the target's own locators and completion signal. This example runs against
// the dispute fixture in tests/browser/business-interaction.test.mjs.
export async function recordDisputeReply(session, page, check, screenshotPath) {
  const [context] = check.targetContexts;
  await page.setViewportSize(context.viewport);
  const query = page.getByRole('searchbox', { name: 'Payment' });
  await query.fill(check.business.expect.filter.value);
  const results = page.locator('ul[data-ready="true"]');
  await results.waitFor({ state: 'visible' });
  const filter = {
    scope: await results.getAttribute('aria-label'),
    value: await query.inputValue(),
    recordIds: await results.locator('li:visible .record').allInnerTexts(),
  };

  await page.getByRole('button', { name: 'Prepare reply' }).click();
  const capture = await capturePlaywrightPage(session, page, {
    ...context,
    id: `${check.id}.dialog`,
    screenshotPath,
    readiness: {
      selectors: ['dialog[open] .record', 'dialog[open] .payment'],
      fonts: [],
    },
  });
  const dialog = page.getByRole('dialog');
  const action = {
    openedId: await dialog.locator('.record').innerText(),
    relatedId: await dialog.locator('.payment').innerText(),
  };
  return session.recordInteraction({
    id: `${check.id}.open`,
    routeId: context.routeId,
    flowId: check.business.flowId,
    kind: 'dialog',
    captureRef: capture.id,
    checkRefs: [check.id],
    expected: 'The reply dialog opens.',
    observed: `The dialog shows ${action.openedId} for ${action.relatedId}.`,
    passed: await dialog.isVisible(),
    business: { filter, action },
  });
}

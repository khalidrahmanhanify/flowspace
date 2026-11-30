import { expect, test } from '@playwright/test';

test.describe('public pages', () => {
  test('landing page has CTAs and legal links', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('flow');
    await expect(page.getByRole('link', { name: /Create your workspace/ })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Privacy' })).toBeVisible();
  });

  test('privacy page is marked as a draft', async ({ page }) => {
    await page.goto('/privacy');
    await expect(page.getByRole('note')).toContainText('Draft');
  });
});

test.describe('dashboard (design preview)', () => {
  test('renders the three-column dashboard from workspace data', async ({ page }) => {
    await page.goto('/app/studio-north/dashboard');
    await expect(page.getByRole('heading', { level: 1, name: 'Studio North' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Project', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Task Completed' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Average time spent' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Upcoming/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'My Task' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Task timeline' })).toBeVisible();
    // No page-level horizontal overflow.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('timeline bar opens details', async ({ page }) => {
    await page.goto('/app/studio-north/dashboard');
    await page.getByRole('button', { name: /^UI design\./ }).click();
    await page.getByRole('button', { name: 'See details' }).click();
    await expect(page.getByRole('dialog', { name: 'UI design' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Comments' })).toBeVisible();
  });

  test('CSV report downloads', async ({ page }) => {
    await page.goto('/app/studio-north/dashboard');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download report', exact: true }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^flowspace-studio-north-completed-tasks-.*\.csv$/);
  });
});

test.describe('tasks (design preview)', () => {
  test('create a task and see it on the board', async ({ page }) => {
    await page.goto('/app/studio-north/tasks');
    await page.getByRole('button', { name: 'New task' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'New task' });
    await dialog.getByLabel('Title').fill('Prepare demo script');
    await dialog.getByRole('button', { name: 'Create task' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Prepare demo script')).toBeVisible();
  });

  test('validation blocks an empty title', async ({ page }) => {
    await page.goto('/app/studio-north/tasks');
    await page.getByRole('button', { name: 'New task' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'New task' });
    await dialog.getByRole('button', { name: 'Create task' }).click();
    await expect(dialog.getByRole('alert')).toContainText('Title is required');
  });

  test('list view and keyboard-accessible board exist', async ({ page }) => {
    await page.goto('/app/studio-north/tasks?view=list');
    await expect(page.getByRole('table')).toBeVisible();
    await page.goto('/app/studio-north/tasks');
    await expect(page.getByRole('heading', { name: /In progress/ })).toBeVisible();
  });
});

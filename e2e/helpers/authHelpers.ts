import { expect, type Page } from '@playwright/test';

export async function signInAs(
  page: Page,
  email: string,
  password: string,
  expectedGreetingName = email,
): Promise<void> {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('button', { name: 'Sign In' })
    .click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await dialog.getByLabel('Campus or personal email').fill(email);
  await dialog.getByLabel('Password', { exact: true }).fill(password);
  await dialog.getByRole('button', { name: 'Sign In' }).click();

  await expect(
    page.getByRole('heading', {
      name: new RegExp(`Hello,\\s*${expectedGreetingName}!`, 'i'),
    }),
  ).toBeVisible();
}

export async function submitReport(
  page: Page,
  options: {
    type: 'lost' | 'found';
    itemName: string;
    category: string;
    location: string;
    description: string;
  },
): Promise<void> {
  const openButtonLabel =
    options.type === 'lost' ? 'Report Lost Item' : 'Report Found Item';
  const submitButtonLabel =
    options.type === 'lost'
      ? 'Submit Lost Item Report'
      : 'Submit Found Item Report';

  await page.getByRole('button', { name: openButtonLabel }).click();

  await page.getByLabel(/Item name/).fill(options.itemName);
  await page.getByLabel(/Category/).selectOption(options.category);
  await page
    .getByLabel(
      options.type === 'lost' ? /Last seen location/ : /Found location/,
    )
    .fill(options.location);
  await page.getByLabel(/Item description/).fill(options.description);

  await page.getByRole('button', { name: submitButtonLabel }).click();

  await expect(page.getByRole('status').first()).toContainText(
    options.type === 'lost'
      ? 'Lost item report submitted!'
      : 'Found item report submitted!',
  );
}

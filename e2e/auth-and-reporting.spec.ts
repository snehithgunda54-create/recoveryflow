import { expect, test } from '@playwright/test';
import { signInAs, submitReport } from './helpers/authHelpers';
import { createMockSupabaseBackend } from './helpers/mockSupabase';
import { attachNetworkGuard } from './helpers/networkGuard';

test.describe('Authentication and Lost/Found reporting', () => {
  test('shows error on invalid credentials, signs in, persists across reload, creates lost and found reports, and signs out', async ({
    page,
    context,
  }) => {
    const backend = createMockSupabaseBackend();
    const guard = await attachNetworkGuard(context, {
      onSupabaseRequest: backend.handleRoute,
    });

    await page.goto('/');

    // 1. Invalid sign-in displays clear error alert
    await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('button', { name: 'Sign In' })
      .click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByLabel('Username')).toHaveCount(0);
    await dialog.getByLabel('Campus or personal email').fill('alice@campus.edu');
    await dialog.getByLabel('Password', { exact: true }).fill('wrongpass');
    await dialog.getByRole('button', { name: 'Sign In' }).click();

    await expect(dialog.getByRole('alert')).toContainText(
      'Incorrect email or password.',
    );

    // 2. Valid sign-in enters dashboard
    await dialog.getByLabel('Password', { exact: true }).fill('Password123!');
    await dialog.getByRole('button', { name: 'Sign In' }).click();

    await expect(
      page.getByRole('heading', { name: /Hello,\s*alice@campus\.edu!/i }),
    ).toBeVisible();

    // 3. Session persists across full page reload
    await page.reload();
    await expect(
      page.getByRole('heading', { name: /Hello,\s*alice@campus\.edu!/i }),
    ).toBeVisible();

    // 4. Create a Lost report
    await submitReport(page, {
      type: 'lost',
      itemName: 'Blue Backpack',
      category: 'Bags & Backpacks',
      location: 'Main Library 2F',
      description: 'Navy backpack with water bottle pocket and silver zipper',
    });

    // Close lost form and create a matching Found report
    await page.getByRole('button', { name: 'Close report form' }).click();
    await submitReport(page, {
      type: 'found',
      itemName: 'Navy Blue Backpack',
      category: 'Bags & Backpacks',
      location: 'Main Library Second Floor',
      description: 'Found backpack with silver zipper and side bottle pocket',
    });

    const reportsSection = page.getByRole('region', {
      name: 'Available Campus Reports',
    });
    await expect(
      reportsSection.getByRole('heading', {
        name: 'Blue Backpack',
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      reportsSection.getByRole('heading', {
        name: 'Navy Blue Backpack',
        exact: true,
      }),
    ).toBeVisible();

    const matchesSection = page.getByRole('region', {
      name: 'Possible Lost & Found Matches',
    });
    await expect(matchesSection).toContainText('Possible matches only');
    await expect(matchesSection).toContainText('% Match');

    // 5. Sign out returns to public landing page and remains signed out on reload
    await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('button', { name: 'Sign Out' })
      .click();

    await expect(
      page.getByRole('heading', {
        name: /Recover lost belongings across campus/i,
      }),
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole('heading', {
        name: /Recover lost belongings across campus/i,
      }),
    ).toBeVisible();

    guard.assertNoBlockedRequests();
  });

  test('supports sign-up with immediate session and email-confirmation notice', async ({
    browser,
  }) => {
    const backend = createMockSupabaseBackend({
      emailConfirmationRequired: false,
    });

    // Immediate session sign-up
    const contextImmediate = await browser.newContext();
    const guardImmediate = await attachNetworkGuard(contextImmediate, {
      onSupabaseRequest: backend.handleRoute,
    });
    const pageImmediate = await contextImmediate.newPage();

    await pageImmediate.goto('/');
    await pageImmediate
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('button', { name: 'Sign Up' })
      .click();

    const dialogImmediate = pageImmediate.getByRole('dialog');
    const signUpInputNames = await dialogImmediate
      .locator('input')
      .evaluateAll((inputs) =>
        inputs.map((el) => el.getAttribute('name')),
      );
    expect(signUpInputNames).toEqual(['username', 'email', 'password']);

    await dialogImmediate.getByLabel('Username').fill('  new_student  ');
    await dialogImmediate
      .getByLabel('Campus or personal email')
      .fill('newstudent@campus.edu');
    await dialogImmediate.getByLabel('Password', { exact: true }).fill('SecurePass1!');
    await dialogImmediate
      .getByRole('button', { name: 'Create Account' })
      .click();

    await expect(
      pageImmediate.getByRole('heading', {
        name: 'Hello, new_student!',
      }),
    ).toBeVisible();
    await expect(
      pageImmediate
        .getByRole('navigation', { name: 'Primary navigation' })
        .getByText('new_student'),
    ).toBeVisible();
    await expect(
      pageImmediate.getByText('newstudent@campus.edu'),
    ).toHaveCount(0);
    expect(
      backend.profiles.find((p) => p.username === 'new_student'),
    ).toBeTruthy();
    guardImmediate.assertNoBlockedRequests();
    await contextImmediate.close();

    // Email-confirmation sign-up
    backend.setEmailConfirmationRequired(true);
    const contextConfirm = await browser.newContext();
    const guardConfirm = await attachNetworkGuard(contextConfirm, {
      onSupabaseRequest: backend.handleRoute,
    });
    const pageConfirm = await contextConfirm.newPage();

    await pageConfirm.goto('/');
    await pageConfirm
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('button', { name: 'Sign Up' })
      .click();

    const dialogConfirm = pageConfirm.getByRole('dialog');
    await dialogConfirm.getByLabel('Username').fill('pending.verify');
    await dialogConfirm
      .getByLabel('Campus or personal email')
      .fill('pendingverify@campus.edu');
    await dialogConfirm.getByLabel('Password', { exact: true }).fill('SecurePass1!');
    await dialogConfirm
      .getByRole('button', { name: 'Create Account' })
      .click();

    await expect(dialogConfirm.getByRole('status')).toContainText(
      'Confirmation email sent to pendingverify@campus.edu',
    );
    expect(
      backend.profiles.find((p) => p.username === 'pending.verify'),
    ).toBeTruthy();
    guardConfirm.assertNoBlockedRequests();
    await contextConfirm.close();
  });

  test('authenticated user can sign in cleanly via helper', async ({
    page,
    context,
  }) => {
    const backend = createMockSupabaseBackend();
    const guard = await attachNetworkGuard(context, {
      onSupabaseRequest: backend.handleRoute,
    });

    await signInAs(page, 'bob@campus.edu', 'Password123!');
    expect(backend.sessions.size).toBe(1);
    guard.assertNoBlockedRequests();
  });

  test('displays profiles.username and full_name fallback without showing email when available', async ({
    browser,
  }) => {
    const backend = createMockSupabaseBackend({
      users: [
        {
          id: 'user-harsha',
          email: 'harsha@campus.edu',
          password: 'Password123!',
          confirmed: true,
        },
        {
          id: 'user-legacy',
          email: 'legacy@campus.edu',
          password: 'Password123!',
          confirmed: true,
        },
      ],
      profiles: [
        {
          id: 'user-harsha',
          username: 'Harsha',
          full_name: 'Harsha Reddy',
          created_at: '2026-12-10T10:00:00Z',
        },
        {
          id: 'user-legacy',
          username: null,
          full_name: 'Legacy Member',
          created_at: '2026-12-10T10:00:00Z',
        },
      ],
    });

    const contextOne = await browser.newContext();
    const guardOne = await attachNetworkGuard(contextOne, {
      onSupabaseRequest: backend.handleRoute,
    });
    const pageOne = await contextOne.newPage();

    await signInAs(pageOne, 'harsha@campus.edu', 'Password123!', 'Harsha');
    await expect(
      pageOne
        .getByRole('navigation', { name: 'Primary navigation' })
        .getByText('Harsha'),
    ).toBeVisible();
    await expect(pageOne.getByText('harsha@campus.edu')).toHaveCount(0);
    guardOne.assertNoBlockedRequests();
    await contextOne.close();

    const contextTwo = await browser.newContext();
    const guardTwo = await attachNetworkGuard(contextTwo, {
      onSupabaseRequest: backend.handleRoute,
    });
    const pageTwo = await contextTwo.newPage();

    await signInAs(
      pageTwo,
      'legacy@campus.edu',
      'Password123!',
      'Legacy Member',
    );
    await expect(pageTwo.getByText('legacy@campus.edu')).toHaveCount(0);
    guardTwo.assertNoBlockedRequests();
    await contextTwo.close();
  });

  test('rejects invalid usernames, case-insensitive duplicate usernames, and duplicate email registration', async ({
    page,
    context,
  }) => {
    const backend = createMockSupabaseBackend({
      emailConfirmationRequired: false,
      users: [
        {
          id: 'user-existing',
          email: 'existing@campus.edu',
          password: 'Password123!',
          confirmed: true,
          username: 'new_student',
        },
      ],
    });
    const guard = await attachNetworkGuard(context, {
      onSupabaseRequest: backend.handleRoute,
    });

    await page.goto('/');
    await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('button', { name: 'Sign Up' })
      .click();

    const dialog = page.getByRole('dialog');

    // 1. Short/invalid username rejected client-side
    await dialog.getByLabel('Username').fill('ab');
    await dialog.getByLabel('Campus or personal email').fill('other@campus.edu');
    await dialog.getByLabel('Password', { exact: true }).fill('SecurePass1!');
    await dialog.getByRole('button', { name: 'Create Account' }).click();
    await expect(dialog.getByRole('alert')).toContainText(
      'Username must be between 3 and 30 characters.',
    );

    // 2. Duplicate username with different capitalization rejected by backend uniqueness constraint
    await dialog.getByLabel('Username').fill('NEW_STUDENT');
    await dialog.getByRole('button', { name: 'Create Account' }).click();
    await expect(dialog.getByRole('alert')).toContainText(
      'This username is already taken.',
    );

    // 3. Duplicate email rejected cleanly
    await dialog.getByLabel('Username').fill('unique_user');
    await dialog.getByLabel('Campus or personal email').fill('existing@campus.edu');
    await dialog.getByRole('button', { name: 'Create Account' }).click();
    await expect(dialog.getByRole('alert')).toContainText(
      'An account with this email already exists.',
    );

    guard.assertNoBlockedRequests();
  });
});

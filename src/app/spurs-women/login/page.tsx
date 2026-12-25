import LoginClient from './LoginClient';
import { safeNextPath } from '@/lib/supabase/auth-redirect';

const ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed: 'Sign-in did not complete. Please try again.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  const { next, error } = await searchParams;
  const errorKey = Array.isArray(error) ? error[0] : error;

  return (
    <LoginClient
      next={safeNextPath(next)}
      initialError={errorKey ? (ERROR_MESSAGES[errorKey] ?? ERROR_MESSAGES.auth_callback_failed) : null}
    />
  );
}

import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/Button'
import SignOutButton from '@/components/spurs-women/SignOutButton'
import { createClient } from '@/lib/supabase/server'
import { loginPathWithNext } from '@/lib/supabase/auth-redirect'

// A server component so the admin check can read ADMIN_EMAIL, which is never
// sent to the browser. As a client component it read it as undefined, so the
// Role was always "User" and the admin panel link never showed (WEB-322).
export default async function ProfilePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // The middleware already sends signed-out visitors to the login page; this
  // only covers the page being reached some other way.
  if (!user) {
    redirect(loginPathWithNext('/spurs-women/profile'))
  }

  const adminEmail = process.env.ADMIN_EMAIL
  const isAdmin = Boolean(adminEmail) && user.email === adminEmail

  return (
    <div className="flex-grow p-4">
      <div className="max-w-4xl mx-auto">
        <div className="spurs-accent-card rounded-lg p-8">
          <div className="flex justify-between items-center mb-6">
            <h1 className="spurs-text font-bold">Profile</h1>
            <SignOutButton />
          </div>

          <div className="space-y-6">
            <div>
              {/* Not a <label>: this pairs with a plain read-only display div below, not a form control */}
              <div className="block text-sm font-medium mb-2 text-[var(--spurs-text-body-dark)]">Email</div>
              <div className="p-3 bg-[var(--spurs-field-bg)] rounded text-[var(--spurs-input-text)]">
                {user.email}
              </div>
            </div>

            <div>
              <div className="block text-sm font-medium mb-2 text-[var(--spurs-text-body-dark)]">Role</div>
              <div className="p-3 bg-[var(--spurs-field-bg)] rounded text-[var(--spurs-input-text)]">
                {isAdmin ? 'Admin' : 'User'}
              </div>
            </div>

            {isAdmin && (
              <div className="pt-4 border-t border-[var(--spurs-divider-dark)]">
                <h2 className="spurs-text font-semibold mb-4">Admin Access</h2>
                <Button variant="spurs" asChild>
                  <Link href="/spurs-women/admin">
                    Go to Admin Panel
                  </Link>
                </Button>
              </div>
            )}

            <div className="pt-4 border-t border-[var(--spurs-divider-dark)]">
              <h2 className="spurs-text font-semibold mb-4">Account Settings</h2>
              <p className="text-[var(--spurs-text-subtle-dark)] text-sm">
                More profile features coming soon...
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

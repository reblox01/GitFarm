import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import Link from 'next/link';
import { LoginForm } from '@/components/forms/login-form';

// Auth.js sends OAuth failures to this page as /login?error=<code>.
// They used to be ignored, so a failed GitHub sign-in looked like a
// silent bounce back to the login form.
const AUTH_ERROR_MESSAGES: Record<string, string> = {
    OAuthAccountNotLinked:
        'This email is already registered with a password. Sign in with your password first, then connect GitHub from Settings.',
    OAuthCallback: 'GitHub sign-in failed while returning to GitFarm. Please try again.',
    OAuthCreateAccount: 'We could not create your account from GitHub. Please try again or register with email.',
    Callback: 'Sign-in failed. Please try again.',
    AccessDenied: 'Access was denied. Please try again.',
    Configuration: 'Sign-in is misconfigured on our side. Please try again later.',
    CredentialsSignin: 'Invalid email or password.',
    Default: 'Sign-in failed. Please try again.',
};

export default async function LoginPage({
    searchParams,
}: {
    searchParams: Promise<{ error?: string }>;
}) {
    const session = await auth();

    if (session) {
        redirect('/dashboard');
    }

    const { error } = await searchParams;
    const errorMessage = error
        ? AUTH_ERROR_MESSAGES[error] || AUTH_ERROR_MESSAGES.Default
        : null;

    return (
        <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[350px]">
            <div className="flex flex-col space-y-2 text-center">
                <h1 className="text-2xl font-semibold tracking-tight">
                    Welcome back
                </h1>
                <p className="text-sm text-muted-foreground">
                    Enter your email to sign in to your account
                </p>
            </div>
            {errorMessage && (
                <div
                    role="alert"
                    className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                >
                    {errorMessage}
                </div>
            )}
            <LoginForm />
            <p className="px-8 text-center text-sm text-muted-foreground">
                <Link href="/register" className="hover:text-brand underline underline-offset-4">
                    Don&apos;t have an account? Sign Up
                </Link>
            </p>
        </div>
    );
}

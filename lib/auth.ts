import NextAuth, { NextAuthConfig } from 'next-auth';
import GitHub from 'next-auth/providers/github';
import Credentials from 'next-auth/providers/credentials';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { prisma } from './db';
import bcrypt from 'bcryptjs';

export const authConfig: NextAuthConfig = {
    trustHost: true,
    debug: process.env.NODE_ENV === 'development',
    adapter: PrismaAdapter(prisma),
    providers: [
        Credentials({
            name: 'credentials',
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" }
            },
            async authorize(credentials) {
                if (!credentials?.email || !credentials?.password) {
                    return null;
                }

                const user = await prisma.user.findUnique({
                    where: { email: credentials.email as string }
                });

                if (!user || !user.password) {
                    return null;
                }

                const isPasswordValid = await bcrypt.compare(
                    credentials.password as string,
                    user.password
                );

                if (!isPasswordValid) {
                    return null;
                }

                return {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    role: user.role,
                };
            }
        }),
        GitHub({
            clientId: process.env.GITHUB_CLIENT_ID!,
            clientSecret: process.env.GITHUB_CLIENT_SECRET!,
            // Users who registered with email/password must be able to sign
            // in and connect GitHub with the same email. Without this,
            // Auth.js rejects them with OAuthAccountNotLinked. GitHub only
            // returns verified primary emails for the user:email scope.
            allowDangerousEmailAccountLinking: true,
            // GitHub sends an `iss` parameter on OAuth callbacks (RFC 9207).
            // Without an explicit issuer, Auth.js validates it against the
            // placeholder https://authjs.dev and every GitHub sign-in fails
            // with CallbackRouteError / error=Configuration.
            issuer: 'https://github.com/login/oauth',
            authorization: {
                params: {
                    scope: 'repo user:email read:user',
                },
            },
        }),
    ],
    callbacks: {
        async signIn() {
            // Allow all sign-ins. Never log `account` here: it contains the
            // GitHub access token.
            return true;
        },
        async jwt({ token, user, account }) {
            // Initial sign in
            if (user) {
                token.id = user.id;
                token.role = (user as any).role || 'USER';
            }

            // Store account info if available
            if (account) {
                token.accessToken = account.access_token;
            }

            return token;
        },
        async session({ session, token }) {
            // Add user data from JWT token to session
            if (session.user) {
                session.user.id = token.id as string;
                session.user.role = token.role as string;
            }
            return session;
        },
    },
    pages: {
        signIn: '/login',
        error: '/login',
    },
    session: {
        strategy: 'jwt',
    },
    cookies: {
        sessionToken: {
            options: {
                httpOnly: true,
                sameSite: 'lax',
                secure: process.env.NODE_ENV === 'production',
            },
        },
    },
    events: {
        async linkAccount({ user, account }) {
            console.log('Account linked:', { userId: user.id, provider: account.provider });
        },
        async signIn({ account }) {
            // Keep the stored GitHub token current. The adapter only writes
            // it when the account is first linked, so a revoked or rotated
            // token would otherwise stay in the database forever and every
            // integration call (repos, commits) would keep failing.
            if (account?.provider !== 'github' || !account.access_token) {
                return;
            }
            try {
                await prisma.account.updateMany({
                    where: {
                        provider: 'github',
                        providerAccountId: account.providerAccountId,
                    },
                    data: {
                        access_token: account.access_token,
                        refresh_token: account.refresh_token ?? undefined,
                        expires_at: account.expires_at ?? undefined,
                        token_type: account.token_type ?? undefined,
                        scope: account.scope ?? undefined,
                    },
                });
            } catch (error) {
                console.error('Failed to refresh stored GitHub token:', error);
            }
        },
        async createUser({ user }) {
            // Provision OAuth sign-ups the same way email registration does
            // after verification: verified email, free credits, default
            // plan. Without this, GitHub users land with 0 credits, no
            // subscription, and a verification banner they cannot clear.
            try {
                const userId = user.id;
                if (!userId) return;

                const defaultPlan = await prisma.plan.findFirst({
                    where: { isDefault: true },
                });
                const freeCredits = defaultPlan?.credits || 200;

                await prisma.user.update({
                    where: { id: userId },
                    data: {
                        emailVerified: new Date(),
                        avatarUrl: user.image ?? undefined,
                        credits: freeCredits,
                        lastCreditGrant: new Date(),
                    },
                });

                if (defaultPlan) {
                    const existing = await prisma.userSubscription.findUnique({
                        where: { userId },
                    });
                    if (!existing) {
                        await prisma.userSubscription.create({
                            data: {
                                userId,
                                planId: defaultPlan.id,
                                status: 'ACTIVE',
                                provider: 'STRIPE',
                            },
                        });
                    }
                }
            } catch (error) {
                console.error('Failed to provision OAuth user:', error);
            }
        },
    },
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);


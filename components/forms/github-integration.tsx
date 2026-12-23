'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Github, CheckCircle2, XCircle } from 'lucide-react';
import { disconnectGitHub } from '@/app/actions/github'; // Removed initiateGitHubLink
import { toast } from 'sonner';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function GitHubIntegration({ userId }: { userId: string }) {
    const [loading, setLoading] = useState(false);
    const [connected, setConnected] = useState(false);
    const [tokenInvalid, setTokenInvalid] = useState(false);
    const [username, setUsername] = useState<string | null>(null);
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const [checking, setChecking] = useState(true);

    const checkConnection = useCallback(async () => {
        try {
            const response = await fetch('/api/github/status');
            const data = await response.json();
            setConnected(data.connected);
            setTokenInvalid(data.reason === 'token_invalid');
            setUsername(data.username);
            setAvatarUrl(data.avatarUrl);
        } catch (error) {
            console.error('Failed to check GitHub connection:', error);
        } finally {
            setChecking(false);
        }
    }, []);

    useEffect(() => {
        checkConnection();

        // Listen for popup success message
        const handleMessage = (event: MessageEvent) => {
            if (event.origin !== window.location.origin) return;

            if (event.data === 'github-connected') {
                toast.success('GitHub connected successfully!');
                checkConnection();
            }
        };

        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, [checkConnection]);

    const handleConnect = () => {
        const width = 600;
        const height = 700;
        const left = window.screen.width / 2 - width / 2;
        const top = window.screen.height / 2 - height / 2;

        window.open(
            '/api/auth/start-github',
            'GitHub Connect',
            `width=${width},height=${height},left=${left},top=${top}`
        );
    };

    async function handleDisconnect() {
        setLoading(true);
        const result = await disconnectGitHub();
        if (result?.success) {
            setConnected(false);
            setUsername(null);
            setAvatarUrl(null);
            toast.success('GitHub account disconnected');
        } else if (result?.error) {
            toast.error('Failed to disconnect', {
                description: result.error,
            });
        }
        setLoading(false);
    }

    if (checking) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>GitHub Integration</CardTitle>
                    <CardDescription>
                        Connect your GitHub account to commit to repositories
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <p className="text-sm text-muted-foreground">Checking connection...</p>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>GitHub Integration</CardTitle>
                <CardDescription>
                    Connect your GitHub account to commit to repositories
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        {connected && avatarUrl ? (
                            <Avatar className="h-10 w-10">
                                <AvatarImage src={avatarUrl} alt={username || 'GitHub'} />
                                <AvatarFallback><Github className="h-5 w-5" /></AvatarFallback>
                            </Avatar>
                        ) : (
                            <Github className="h-10 w-10" />
                        )}
                        <div>
                            <p className="font-medium flex items-center gap-2">
                                {connected && username ? `@${username}` : 'GitHub Account'}
                                {connected ? (
                                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                                ) : (
                                    <XCircle className="h-4 w-4 text-gray-400" />
                                )}
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {connected
                                    ? 'Connected'
                                    : tokenInvalid
                                        ? 'Connection expired or revoked. Reconnect to restore access.'
                                        : 'Not connected'}
                            </p>
                        </div>
                    </div>
                    {connected ? (
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button
                                    variant="destructive"
                                    disabled={loading}
                                >
                                    Disconnect
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>Disconnect GitHub Account?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                        Are you sure you want to disconnect your GitHub account?
                                        You will no longer be able to generate commits or sync repositories.
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={handleDisconnect}>
                                        Disconnect
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    ) : (
                        <Button onClick={handleConnect} disabled={loading}>
                            <Github className="mr-2 h-4 w-4" />
                            {tokenInvalid ? 'Reconnect GitHub' : 'Connect GitHub'}
                        </Button>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}

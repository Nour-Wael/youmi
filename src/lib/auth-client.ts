export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  emailVerified: boolean;
  hasPassword: boolean;
  hasGoogle: boolean;
}

export interface AuthConfig {
  googleEnabled: boolean;
  emailRecoveryEnabled: boolean;
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, {
    ...init,
    headers,
    credentials: 'include',
  });
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as {error?: string};
    if (typeof body.error === 'string' && body.error.trim()) {
      return body.error;
    }
  } catch {
    // Ignore non-JSON error bodies
  }
  return fallback;
}

export async function getAuthConfig(): Promise<AuthConfig> {
  try {
    const res = await fetch('/api/auth/config', {credentials: 'include'});
    if (!res.ok) return {googleEnabled: false, emailRecoveryEnabled: false};
    const data = (await res.json()) as Partial<AuthConfig>;
    return {
      googleEnabled: Boolean(data.googleEnabled),
      emailRecoveryEnabled: Boolean(data.emailRecoveryEnabled),
    };
  } catch {
    return {googleEnabled: false, emailRecoveryEnabled: false};
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const res = await fetch('/api/auth/me', {credentials: 'include'});
  if (res.status === 401) return null;
  if (!res.ok) return null;
  const data = (await res.json()) as {user?: AuthUser};
  return data.user ?? null;
}

export async function registerWithEmail(payload: {
  displayName: string;
  email: string;
  password: string;
}): Promise<AuthUser> {
  const res = await authFetch('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not create your account.'));
  }
  const data = (await res.json()) as {user: AuthUser};
  return data.user;
}

export async function loginWithEmail(payload: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  const res = await authFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Invalid email or password.'));
  }
  const data = (await res.json()) as {user: AuthUser};
  return data.user;
}

export async function logoutSession(): Promise<void> {
  try {
    await authFetch('/api/auth/logout', {method: 'POST'});
  } catch {
    // Allow local sign-out even if network is offline
  }
}

export async function requestPasswordReset(email: string): Promise<string> {
  const res = await authFetch('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({email}),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Password recovery is not available right now.'));
  }
  const data = (await res.json()) as {message?: string};
  return data.message || 'If an account matches that email, a password reset link has been sent.';
}

export async function confirmPasswordReset(token: string, password: string): Promise<string> {
  const res = await authFetch('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({token, password}),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'This reset link is invalid or has expired.'));
  }
  const data = (await res.json()) as {message?: string};
  return data.message || 'Your password has been updated. Please sign in.';
}

function isInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export async function signInWithGoogleOAuth(): Promise<AuthUser | null> {
  const res = await fetch('/api/auth/google/url', {credentials: 'include'});
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Google Sign-In is not available right now.'));
  }
  const {url} = (await res.json()) as {url?: string};
  if (!url) {
    throw new Error('Could not start Google Sign-In.');
  }

  // On standalone mobile / top-level browser tabs, direct navigation avoids popup blockers
  if (!isInIframe()) {
    const popup = window.open(url, 'youmi_google_oauth', 'width=520,height=640,noopener=no');
    if (!popup) {
      window.location.assign(url);
      return null;
    }
    return await waitForOAuthPopup(popup);
  }

  // Inside embedded preview iframe, always use popup + exact same-origin postMessage
  const popup = window.open(url, 'youmi_google_oauth', 'width=520,height=640,noopener=no');
  if (!popup) {
    throw new Error('Pop-up was blocked. Please allow pop-ups and try again.');
  }
  return await waitForOAuthPopup(popup);
}

function waitForOAuthPopup(popup: Window): Promise<AuthUser | null> {
  return new Promise((resolve, reject) => {
    const expectedOrigin = window.location.origin;
    let settled = false;

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(pollTimer);
    };

    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== expectedOrigin) return;
      const data = event.data as {type?: string; error?: string} | null;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        settled = true;
        cleanup();
        try {
          const user = await getCurrentUser();
          if (!user) {
            reject(new Error('Sign-in completed, but session could not be loaded.'));
            return;
          }
          resolve(user);
        } catch {
          reject(new Error('Could not verify your session after Google sign-in.'));
        }
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        settled = true;
        cleanup();
        reject(new Error(data.error || 'Google sign-in could not be completed.'));
      }
    };

    window.addEventListener('message', onMessage);

    const pollTimer = window.setInterval(async () => {
      if (popup.closed && !settled) {
        settled = true;
        cleanup();
        // Double-check if session cookie was set just before popup closed
        try {
          const user = await getCurrentUser();
          if (user) {
            resolve(user);
            return;
          }
        } catch {
          // Ignore network errors while handling cancellation
        }
        reject(new Error('Sign-in window was closed before completing.'));
      }
    }, 500);
  });
}

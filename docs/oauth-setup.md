# Google OAuth & Supabase Auth Setup Guide

This guide walks through configuring real Google OAuth with Supabase Auth for both local development and production.

---

## 1. Google Cloud Console Setup

1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project named `Trip Buddy` or select an existing project.
3. In the navigation menu, go to **APIs & Services** > **OAuth consent screen**.
   - Select User Type: **External**.
   - Fill in App name: `Trip Buddy`.
   - User support email: Select your email.
   - Developer contact information: Enter your email.
   - Click **Save and Continue**.
4. In **Scopes**, click **Add or Remove Scopes**:
   - Select `userinfo.email` and `userinfo.profile`.
   - Click **Update** and **Save and Continue**.
5. Go to **Credentials** > **Create Credentials** > **OAuth client ID**:
   - Application type: **Web application**.
   - Name: `Trip Buddy Web Client`.
   - **Authorized JavaScript origins**:
     - `http://localhost:5173` (Local frontend)
     - `https://your-production-app.vercel.app` (Production frontend)
     - `https://<your-supabase-project-id>.supabase.co`
   - **Authorized redirect URIs**:
     - `https://<your-supabase-project-id>.supabase.co/auth/v1/callback`
   - Click **Create**.
6. Note down the generated **Client ID** and **Client Secret**.

---

## 2. Supabase Dashboard Configuration

1. Log in to your [Supabase Dashboard](https://supabase.com/dashboard) and open your project.
2. Go to **Authentication** > **Providers**.
3. Locate **Google** in the provider list and expand it:
   - Toggle **Enable Google provider** to ON.
   - Enter your **Google Client ID**.
   - Enter your **Google Client Secret**.
   - Click **Save**.
4. Go to **Authentication** > **URL Configuration**:
   - **Site URL**:
     - For local development: `http://localhost:5173`
     - For production: `https://your-production-app.vercel.app`
   - **Redirect URLs**:
     - `http://localhost:5173/auth/callback`
     - `https://your-production-app.vercel.app/auth/callback`
   - Click **Save**.

---

## 3. Frontend Environment Configuration

In your `frontend/.env` file:

```env
VITE_SUPABASE_URL=https://<your-project-id>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
VITE_API_BASE_URL=http://localhost:8000
```

When a user clicks "Continue with Google":
1. Supabase directs the browser to Google's authentication consent screen.
2. Google returns the authorization code to `https://<project-id>.supabase.co/auth/v1/callback`.
3. Supabase issues the JWT access token and redirects to `http://localhost:5173/auth/callback`.
4. The `OAuthCallbackPage` component verifies the session, queries the backend profile, and routes first-time users to `/onboarding` and returning users to `/dashboard`.

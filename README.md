# StaffDesk employee workspace

The React client and Express API share one browser origin. A superadmin registers an employee's email, then the employee chooses a password on the account setup screen.

## Start the demo on Windows

Use Node.js 24 and two PowerShell windows. The API reads the existing `G:\Task\server\.env`. For a fresh installation, copy `.env.example` to `.env`, supply your MongoDB connection string and set a private, randomly generated JWT secret.

**Window 1 — API**

```powershell
Set-Location 'G:\Task\server'
npm.cmd ci
npm.cmd run dev
```

If you need your first superadmin, run `npm.cmd run seed:admin` in this directory before starting the API. Enter the name, email and password at the interactive prompts.

**Window 2 — React**

```powershell
Set-Location 'G:\Task\client'
npm.cmd ci
npm.cmd run dev
```

Open **http://localhost:5173/login**. Vite proxies relative `/api` requests to the API port in `server/.env` (currently 3000).

## Demo walkthrough

1. Sign in as the seeded superadmin. Under **Employees**, choose **Add employee** and enter Anu's name, a fresh email and, optionally, her department and designation.
2. Save and point out **Pending setup**. Submit the same email again to show the duplicate-email message and retained form values. Choose **Cancel**.
3. Open an InPrivate window at the login page. Follow **First time? Set up your account**, enter Anu's registered email and choose her password. The confirmation field is checked in React. The API enforces at least 8 characters and at most 72 UTF-8 bytes.
4. Sign in as Anu. Refresh **My profile** to show the session persists. Enter `/admin/employees` in Anu's window to demonstrate the role redirect.
5. Refresh the original admin window. Anu now shows **Active**. Log out in Anu's window and reopen `/profile` to show the return to login.

## Session and deployment settings

| Server setting | Purpose |
| --- | --- |
| `PORT` | Express listener and local Vite proxy target |
| `MONGODB_URI` | MongoDB connection for the API and interactive seed |
| `JWT_SECRET` | Signs and verifies the one-hour JWT |
| `APP_ORIGIN` | Browser-facing scheme, hostname and port. Defaults to `http://localhost:5173` in development. Set explicitly to the public HTTPS origin in production. |

For an HTTPS deployment, set `NODE_ENV=production` and `APP_ORIGIN` on the server. Serve `client/dist` and proxy `/api` to Express under that origin. Configure the static host to serve `index.html` for React routes. Express sets a host-only, HttpOnly, SameSite=Lax cookie on `/` for one hour and enables Secure for an HTTPS application origin. Logout expires the cookie with the same scope. API writes check a supplied Origin against `APP_ORIGIN`. Command-line clients can omit Origin.

At startup and after login, React asks `/api/auth/me` for the current user. Express verifies the JWT, loads the active account from MongoDB and checks its current role for employee-directory requests.

## PowerShell cookie-session example

With both apps running, use the Vite origin so the requests follow the same proxy as the browser. The credential dialog masks the password. Print only the user profile.

```powershell
$base = 'http://localhost:5173/api'
$credential = Get-Credential -Message 'Enter the registered email and password'
$body = @{ email = $credential.UserName; password = $credential.GetNetworkCredential().Password } | ConvertTo-Json -Compress
try {
  $login = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body $body -SessionVariable staffDeskSession
  $login.user
} finally {
  Remove-Variable body,credential
}
(Invoke-RestMethod -Uri "$base/auth/me" -WebSession $staffDeskSession).user
Invoke-RestMethod -Method Post -Uri "$base/auth/logout" -WebSession $staffDeskSession
try {
  Invoke-RestMethod -Uri "$base/auth/me" -WebSession $staffDeskSession -ErrorAction Stop
} catch {
  [int]$_.Exception.Response.StatusCode  # Expected 401
}
```

## Repeat verification

```powershell
Set-Location 'G:\Task\server'
npm.cmd run typecheck
npm.cmd run build
Set-Location 'G:\Task\client'
npm.cmd run typecheck
npm.cmd run build
Set-Location 'G:\Task\verification'
npm.cmd ci
npm.cmd test
```

The journey test starts a disposable local MongoDB, the compiled Express app, Vite and two isolated headless Edge contexts. It generates test credentials in memory and uses temporary ports. The first run downloads a MongoDB binary. To use an installed Chrome browser, set the browser-channel environment variable used by the [journey test](verification/journey.test.mjs) to `chrome`.

# Starts (or reuses) the dedicated, headed Edge that the E2E tests attach to over CDP. Run: npm run e2e:login
# Sign in to Power BI by hand in the window it opens; the session stays in the profile for later runs.
# Edge is used because tenant Conditional Access can require a compliant browser. The profile lives under %TEMP%
# (never in the repo) and is separate from your everyday browser profile.
param([int]$Port = 0)

# Same port as the tests: -Port, then E2E_CDP_PORT (environment or e2e/.env), then 9344.
if ($Port -eq 0) {
  $fromEnv = $env:E2E_CDP_PORT
  $envFile = Join-Path $PSScriptRoot '..\.env'
  if (-not $fromEnv -and (Test-Path $envFile)) {
    $line = Get-Content $envFile | Where-Object { $_ -match '^\s*E2E_CDP_PORT\s*=\s*(\d+)' } | Select-Object -First 1
    if ($line) { $fromEnv = $Matches[1] }
  }
  $Port = if ($fromEnv) { [int]$fromEnv } else { 9344 }
}

$listener = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listener) { "already running: pid $($listener.OwningProcess) on 127.0.0.1:$Port"; return }

$exe = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") |
  Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $exe) { throw 'Microsoft Edge not found.' }

$profileDir = Join-Path $env:TEMP 'aster-e2e-profile'
New-Item -ItemType Directory -Force $profileDir | Out-Null

Start-Process -FilePath $exe -ArgumentList @(
  "--remote-debugging-port=$Port", "--user-data-dir=`"$profileDir`"", '--no-first-run',
  '--no-default-browser-check', '--window-size=1600,1000', 'about:blank') | Out-Null
Start-Sleep 3
"Edge started | CDP 127.0.0.1:$Port listening: $([bool](Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue))"

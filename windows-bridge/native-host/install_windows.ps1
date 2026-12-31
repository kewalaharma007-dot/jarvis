param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[a-p]{32}$')]
    [string]$ExtensionId
)

$ErrorActionPreference = "Stop"

Write-Host "=== JARVIS Windows Native Host Installer ===" -ForegroundColor Cyan

# 1. Check Python
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Error "Python 3 is not installed or not in PATH. Install Python 3.10+ from https://www.python.org/downloads/ and re-run."
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$batPath = Join-Path $scriptDir "run_agent.bat"
$manifestPath = Join-Path $scriptDir "com.jarvis.windows_agent.json"
$reqPath = Join-Path $scriptDir "requirements.txt"

# 2. Install Python dependencies
Write-Host "Installing Python packages..." -ForegroundColor Green
python -m pip install --upgrade pip
python -m pip install -r $reqPath

# 3. Write Native Messaging manifest bound ONLY to your Extension ID
$manifest = @{
    name            = "com.jarvis.windows_agent"
    description     = "JARVIS Secure Windows PC Control Native Messaging Host"
    path            = $batPath
    type            = "stdio"
    allowed_origins = @("chrome-extension://$ExtensionId/")
} | ConvertTo-Json -Depth 4

Set-Content -Path $manifestPath -Value $manifest -Encoding UTF8

# 4. Register in current user Chrome registry hive (no admin required)
$regPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.jarvis.windows_agent"
New-Item -Path $regPath -Force | Out-Null
Set-ItemProperty -Path $regPath -Name "(Default)" -Value $manifestPath

Write-Host ""
Write-Host "SUCCESS! Native messaging host registered." -ForegroundColor Green
Write-Host "Manifest : $manifestPath"
Write-Host "Launcher : $batPath"
Write-Host "Allowed  : chrome-extension://$ExtensionId/"
Write-Host ""
Write-Host "Next: Reload the Chrome extension and click 'Test Connection' in the JARVIS PC BRIDGE dialog." -ForegroundColor Cyan

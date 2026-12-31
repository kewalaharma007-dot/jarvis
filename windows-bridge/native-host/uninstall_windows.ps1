$ErrorActionPreference = "SilentlyContinue"
$regPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.jarvis.windows_agent"
if (Test-Path $regPath) {
    Remove-Item -Path $regPath -Force
    Write-Host "Removed JARVIS Native Messaging registry entry." -ForegroundColor Green
} else {
    Write-Host "No JARVIS Native Messaging registry entry found." -ForegroundColor Yellow
}

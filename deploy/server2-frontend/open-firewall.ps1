#Requires -RunAsAdministrator
# S2: allow the frontend port (3000) from Tailscale addresses only.
$ErrorActionPreference = 'Stop'
$name = 'IMMO Tailscale TCP'

if (Get-NetFirewallRule -DisplayName $name -ErrorAction SilentlyContinue) {
    Write-Output "Rule '$name' already exists, nothing changed."
} else {
    New-NetFirewallRule -DisplayName $name -Direction Inbound -Protocol TCP -LocalPort 3000 -RemoteAddress 100.64.0.0/10 -Action Allow | Out-Null
    Write-Output "Rule '$name' created for port 3000."
}

# A blocking rule wins over the rule above. Only report it here.
$blocking = Get-NetFirewallRule -Direction Inbound -Action Block -Enabled True -ErrorAction SilentlyContinue |
    Where-Object { $_.DisplayName -match 'docker|node' }
if ($blocking) {
    Write-Warning 'These blocking rules may stop teammates from reaching port 3000:'
    $blocking | Select-Object DisplayName, Profile | Format-Table -AutoSize
}

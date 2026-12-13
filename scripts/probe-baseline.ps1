#requires -Version 5.1
<#
.SYNOPSIS
  目标机基线快照（P2 黑屏 spike 用）。建议以管理员 PowerShell 运行。
.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/probe-baseline.ps1
#>

$ErrorActionPreference = 'SilentlyContinue'

$os  = Get-CimInstance Win32_OperatingSystem
$cs  = Get-CimInstance Win32_ComputerSystem
$cpu = Get-CimInstance Win32_Processor
$gpu = Get-CimInstance Win32_VideoController

$px = (Get-ItemProperty 'HKCU:\Control Panel\Desktop' -Name LogPixels).LogPixels

$wv2 = (Get-ItemProperty 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}' -Name pv).pv
if (-not $wv2) {
  $wv2 = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}' -Name pv).pv
}

"OS       : {0} build {1}" -f $os.Caption, $os.BuildNumber
"IsVM     : {0}" -f ($cs.Model -match 'Virtual|VMware|VirtualBox|Hyper-V')
"Model    : {0} {1}" -f $cs.Manufacturer, $cs.Model
"CPU      : {0}" -f $cpu.Name
"RAM_GB   : {0}" -f [math]::Round($cs.TotalPhysicalMemory / 1GB, 1)
"LogPixels: {0}  (96=100% 120=125% 144=150%)" -f $px
"WebView2 : {0}" -f $wv2
"GPU/Display:"
$gpu | ForEach-Object {
  "  - {0} | driver {1} | {2}x{3}" -f $_.Name, $_.DriverVersion, $_.CurrentHorizontalResolution, $_.CurrentVerticalResolution
}
"PowerPlan:"
powercfg /getactivescheme
"SleepStates:"
powercfg /a
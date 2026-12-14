#requires -Version 5.1
<#
.SYNOPSIS
  P2 判定机设备体检（只读诊断，不修改系统）。
.DESCRIPTION
  自动列出 MuMu/虚拟显示设备、汇总蓝屏 BugCheck 事件与 minidump、检查内存/磁盘健康、
  输出结构化报告与处置建议。不改动任何系统设置；处置命令仅作为建议打印，需你确认后自行执行。
.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/diagnose-device.ps1
#>

$ErrorActionPreference = 'SilentlyContinue'

function Section($title) { Write-Host ("`n=== " + $title + " ===") -ForegroundColor Cyan }

Section 'MuMu / 虚拟显示适配器'
$mumu = Get-PnpDevice -PresentOnly | Where-Object { $_.FriendlyName -match 'MuMu|Virtual Display|虚拟显示' }
if ($mumu) {
  $mumu | Select-Object Status, FriendlyName, InstanceId | Format-Table -Auto
} else {
  Write-Host '未发现 MuMu/虚拟显示设备'
}

Section '蓝屏 BugCheck 事件（System 日志 1001）'
$bc = Get-WinEvent -FilterHashtable @{ LogName = 'System'; Id = 1001 } -MaxEvents 10
if ($bc) {
  $bc | Select-Object TimeCreated, @{ n = 'Msg'; e = { ($_.Message -replace '\s+', ' ').Substring(0, [math]::Min(220, $_.Message.Length)) } } | Format-List
} else {
  Write-Host '无 BugCheck 事件'
}

Section 'Minidump 文件'
$dmps = Get-ChildItem 'C:\Windows\Minidump\*.dmp'
if ($dmps) {
  $dmps | Sort-Object LastWriteTime -Descending | Select-Object LastWriteTime, @{ n = 'KB'; e = { [math]::Round($_.Length / 1KB) } }, Name | Format-Table -Auto
  Write-Host '提示：用 BlueScreenView 或 WinDbg(!analyze -v) 打开 dmp 查看 "Caused By Driver"'
} else {
  Write-Host '无 minidump'
}

Section '内存'
Get-CimInstance Win32_PhysicalMemory | Select-Object Manufacturer, @{ n = 'GB'; e = { [math]::Round($_.Capacity / 1GB) } }, Speed, PartNumber | Format-Table -Auto
Write-Host '提示：内存错误需运行 mdsched.exe（Windows 内存诊断）或 MemTest86 检测'

Section '磁盘健康'
$disks = Get-PhysicalDisk
$badDisks = @()
if ($disks) {
  $disks | Select-Object FriendlyName, MediaType, HealthStatus, OperationalStatus | Format-Table -Auto
  $badDisks = @($disks | Where-Object { $_.HealthStatus -and $_.HealthStatus -ne 'Healthy' })
}
Get-Volume | Where-Object { $_.DriveLetter } |
  Select-Object DriveLetter, FileSystem, @{ n = 'SizeGB'; e = { [math]::Round($_.Size / 1GB, 1) } }, @{ n = 'FreeGB'; e = { [math]::Round($_.SizeRemaining / 1GB, 1) } } | Format-Table -Auto

Section 'DWM / 系统运行时长'
$dwm = Get-Process dwm | Select-Object -First 1
if ($dwm) { Write-Host ("DWM PID=" + $dwm.Id + " 启动=" + $dwm.StartTime) }
Write-Host ("系统启动时间: " + (Get-CimInstance Win32_OperatingSystem).LastBootUpTime)

Section '======== 处置建议 ========'
$advice = New-Object System.Collections.Generic.List[string]
if ($mumu) {
  $advice.Add('MuMu/虚拟显示存在 → 建议禁用（可恢复）：Get-PnpDevice -PresentOnly | ? {$_.FriendlyName -match "MuMu"} | Disable-PnpDevice -Confirm:$false；恢复：Enable-PnpDevice -InstanceId <上面 InstanceId> -Confirm:$false')
}
if ($badDisks.Count -gt 0) {
  $advice.Add('磁盘 HealthStatus 非 Healthy → 立即备份，检测 SMART/硬件')
}
if (-not $dmps) {
  $advice.Add('无 minidump 可分析；如再蓝屏请保留 dmp')
}
$advice.Add('内存疑似错误 → 运行 mdsched.exe 或 MemTest86（有错=硬件问题，该机不宜作判定机）')
$advice.Add('若 dmp 指向 nvlddmkm.sys → 用 DDU 干净卸载后重装稳定版 NVIDIA 驱动')
$advice.Add('系统文件修复 → sfc /scannow；DISM /Online /Cleanup-Image /RestoreHealth；chkdsk C: /f')
$advice.Add('频繁 0x50 且横跨多驱动 → 疑内存/主板硬件，建议换干净机做 Go/No-Go')
$advice | ForEach-Object { Write-Host (' - ' + $_) }

Write-Host "`n（本脚本仅诊断，未修改任何系统设置。）" -ForegroundColor Yellow
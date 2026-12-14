#requires -Version 5.1
<#
.SYNOPSIS
  ASUS 判定机净化（P2 黑屏 spike 跑前准备）。管理员 PowerShell 运行。
.DESCRIPTION
  改高性能电源、禁待机/休眠/合盖、禁关显示器、禁屏保/锁屏、禁用 MuMu 虚拟显示；
  并提示需手动完成的项（插电/断网/暂停更新）。
  默认只打印将执行的命令（预览），加 -Apply 才真正修改系统（电源/注册表/禁用 MuMu）。
.PARAMETER Apply
  真正执行变更；缺省仅预览。
.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/prepare-soak.ps1
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/prepare-soak.ps1 -Apply
#>
param([switch]$Apply)

$ErrorActionPreference = 'Stop'

$steps = @(
  @{ Name = '高性能电源计划'; Cmd = 'powercfg /setactive SCHEME_MIN' },
  @{ Name = '禁用交流待机超时'; Cmd = 'powercfg /change standby-timeout-ac 0' },
  @{ Name = '禁用交流休眠超时'; Cmd = 'powercfg /change hibernate-timeout-ac 0' },
  @{ Name = '合盖不采取动作(AC)'; Cmd = 'powercfg /setacvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION 0; powercfg /setactive SCHEME_CURRENT' },
  @{ Name = '禁用关闭显示器(AC/DC)'; Cmd = 'powercfg /change monitor-timeout-ac 0; powercfg /change monitor-timeout-dc 0' },
  @{ Name = '禁用屏保/锁屏'; Cmd = "Set-ItemProperty 'HKCU:\Control Panel\Desktop' -Name ScreenSaveActive -Value '0'; Set-ItemProperty 'HKCU:\Control Panel\Desktop' -Name ScreenSaverIsSecure -Value '0'" },
  @{ Name = '禁用 MuMu 虚拟显示(可恢复)'; Cmd = 'Get-PnpDevice -PresentOnly | Where-Object { $_.FriendlyName -match "MuMu|Virtual Display|虚拟显示" } | Disable-PnpDevice -Confirm:$false -ErrorAction SilentlyContinue' }
)

Write-Host '== ASUS 判定机净化 ==' -ForegroundColor Cyan
foreach ($s in $steps) {
  if ($Apply) {
    Write-Host "[执行] $($s.Name)" -ForegroundColor Green
    Invoke-Expression $s.Cmd | Out-Null
  } else {
    Write-Host "[预览] $($s.Name) :: $($s.Cmd)" -ForegroundColor Yellow
  }
}

Write-Host "`n=== 需手动完成（脚本不自动改，避免风险）===" -ForegroundColor Cyan
Write-Host '- MuMu 虚拟显示已在 -Apply 时自动禁用；恢复：设备管理器→显示适配器→启用，或 Enable-PnpDevice -InstanceId <Id> -Confirm:$false'
Write-Host '- 插电运行、垫高散热；跑 soak 前断开网络'
Write-Host '- 设置 → Windows 更新 → 暂停更新 7 天（或保持断网）'
Write-Host '- 系统属性→高级→启动和故障恢复→取消“自动重新启动”'

if (-not $Apply) {
  Write-Host "`n（以上为预览；确认无误后加 -Apply 实际执行变更）" -ForegroundColor Yellow
}
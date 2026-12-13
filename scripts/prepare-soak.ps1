#requires -Version 5.1
<#
.SYNOPSIS
  ASUS 判定机净化（P2 黑屏 spike 跑前准备）。管理员 PowerShell 运行。
.DESCRIPTION
  改高性能电源、禁待机/休眠超时、合盖不动作；并提示需手动完成的项
  （禁用 MuMu 虚拟显示、断网、暂停更新）。默认只打印将执行的命令（预览），
  加 -Apply 才真正修改电源；电源变更对系统有副作用，故此设计防误触。
.PARAMETER Apply
  真正执行电源变更；缺省仅预览。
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
  @{ Name = '合盖不采取动作(AC)'; Cmd = 'powercfg /setacvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION 0; powercfg /setactive SCHEME_CURRENT' }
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
Write-Host '- 设备管理器 → 显示适配器 → 禁用 MuMu Virtual Display Adapter（或卸载 MuMu）'
Write-Host '- 插电运行、垫高散热；跑 soak 前断开网络'
Write-Host '- 设置 → Windows 更新 → 暂停更新 7 天（或保持断网）'
Write-Host '- 系统属性→高级→启动和故障恢复→取消“自动重新启动”'

if (-not $Apply) {
  Write-Host "`n（以上为预览；确认无误后加 -Apply 实际执行电源变更）" -ForegroundColor Yellow
}
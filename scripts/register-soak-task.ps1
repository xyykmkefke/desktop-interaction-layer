# 注册并启动 P2-Soak 计划任务（OS 级，交互会话运行 exe+soak）。
# 运行：powershell -NoProfile -ExecutionPolicy Bypass -File scripts/register-soak-task.ps1
$ErrorActionPreference = 'Stop'
try {
  $task = 'P2-Soak'
  $script = (Resolve-Path (Join-Path $PSScriptRoot 'run-soak-session.ps1')).Path
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$script`""
  $principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive
  $settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Hours 9) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
  Register-ScheduledTask -TaskName $task -Action $action -Principal $principal -Settings $settings -Force | Out-Null
  Start-ScheduledTask -TaskName $task
  Start-Sleep -Seconds 4
  Get-ScheduledTask -TaskName $task | Select-Object TaskName, State | Format-Table -Auto
  Get-ScheduledTaskInfo -TaskName $task | Select-Object LastRunTime, LastTaskResult | Format-Table -Auto
  Write-Host 'REGISTERED_OK'
} catch {
  Write-Host ('REGISTER_FAILED: ' + $_.Exception.Message)
}
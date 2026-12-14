# 由 Windows 计划任务(P2-Soak)调用：启动 exe 并运行 8h soak。
# OS 任务承载，脱离任意终端/工具会话，最稳。
$root = $PSScriptRoot
$exe = (Resolve-Path (Join-Path $root '..\exe-out\desktop-interaction-layer.exe')).Path
$soak = Join-Path $root 'soak.ps1'
$out = Join-Path $root '..\g0-soak'

Start-Sleep -Seconds 2
Start-Process -FilePath $exe
Start-Sleep -Seconds 4

& $soak -Minutes 480 -MoveIntervalSec 2 -ScreenshotSec 300 -OutDir $out -ProcessName 'desktop-interaction-layer'
<#
.SYNOPSIS
  P2 黑屏 spike · Windows soak 采集脚本。

.DESCRIPTION
  自动化：周期性移动鼠标（模拟穿越碰撞盒）、定时截图、采样目标进程内存/CPU/响应性、
  对截图做近黑网格检测，输出 metrics.csv + 截图序列，供黑屏 spike 判定使用。

.PARAMETER Minutes
  运行时长（分钟）。默认 60。

.PARAMETER ProcessName
  目标进程名（不含 .exe）。默认 desktop-interaction-layer。

.PARAMETER MoveIntervalSec
  每次移动鼠标的间隔（秒）。默认 2。

.PARAMETER ScreenshotSec
  截图间隔（秒）。默认 30。

.PARAMETER OutDir
  输出根目录。默认 soak-out。

.PARAMETER DryRun
  只采集指标与截图，不真实移动鼠标（用于快速自检）。

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/soak.ps1 -Minutes 120 -ProcessName desktop-interaction-layer
#>
param(
  [double]$Minutes = 60,
  [string]$ProcessName = 'desktop-interaction-layer',
  [int]$MoveIntervalSec = 2,
  [int]$ScreenshotSec = 30,
  [string]$OutDir = 'soak-out',
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$runDir = Join-Path $OutDir $stamp
New-Item -ItemType Directory -Force -Path $runDir | Out-Null
$csvPath = Join-Path $runDir 'metrics.csv'
's,timestamp,workingSetMB,cpuSec,responding,blackRatioPct,screenshot' | Set-Content -Path $csvPath -Encoding UTF8

$screen = [System.Windows.Forms.SystemInformation]::VirtualScreen
$rng = New-Object System.Random
$deadline = (Get-Date).AddMinutes($Minutes)
$lastShot = Get-Date
$iter = 0

function Get-Target {
  Get-Process -Name $ProcessName -ErrorAction SilentlyContinue | Select-Object -First 1
}

Write-Host "soak 开始：$Minutes 分钟，输出 $runDir（DryRun=$DryRun）"

while ((Get-Date) -lt $deadline) {
  $iter++
  $t = Get-Date

  if (-not $DryRun) {
    $x = $rng.Next($screen.Left, $screen.Left + $screen.Width)
    $y = $rng.Next($screen.Top, $screen.Top + $screen.Height)
    [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point($x, $y)
  }

  $proc = Get-Target
  $ws = 0
  $cpu = 0
  $responding = $false
  if ($proc) {
    $ws = [math]::Round($proc.WorkingSet64 / 1MB, 1)
    $cpu = [math]::Round($proc.TotalProcessorTime.TotalSeconds, 2)
    $responding = $proc.Responding
  }

  $shot = ''
  $blackRatio = ''
  if (((Get-Date) - $lastShot).TotalSeconds -ge $ScreenshotSec) {
    $lastShot = Get-Date
    $bmp = New-Object System.Drawing.Bitmap($screen.Width, $screen.Height)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.CopyFromScreen($screen.Left, $screen.Top, 0, 0, $bmp.Size)
    $fileName = 'frame-{0:D4}.png' -f $iter
    $bmp.Save((Join-Path $runDir $fileName), [System.Drawing.Imaging.ImageFormat]::Png)

    $total = 0
    $dark = 0
    for ($gx = 0; $gx -lt 20; $gx++) {
      for ($gy = 0; $gy -lt 12; $gy++) {
        $px = [int]($gx * $bmp.Width / 20)
        $py = [int]($gy * $bmp.Height / 12)
        $c = $bmp.GetPixel($px, $py)
        $total++
        if ($c.R -lt 16 -and $c.G -lt 16 -and $c.B -lt 16) { $dark++ }
      }
    }
    $blackRatio = [math]::Round(100.0 * $dark / $total, 1)
    $g.Dispose()
    $bmp.Dispose()
    $shot = $fileName
  }

  '{0},{1:o},{2},{3},{4},{5},{6}' -f $iter, $t, $ws, $cpu, $responding, $blackRatio, $shot |
    Add-Content -Path $csvPath -Encoding UTF8

  Start-Sleep -Seconds $MoveIntervalSec
}

Write-Host "soak 完成：$iter 次迭代，输出 $runDir"
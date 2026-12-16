<#
.SYNOPSIS
  P2 黑屏 spike · Windows soak 采集脚本（v2：状态埋点 + 边界交替 + 崩溃即停）。

.DESCRIPTION
  - 鼠标用 mouse_event 真实输入移动（兼防输入空闲类锁屏/关屏）；默认「边界交替」：
    在目标窗口内一点与窗口外一点之间交替，制造有效穿透 toggle 压力。
  - 状态埋点（每行）：locked(LogonUI 是否存在=锁屏)、前景进程、DWM 进程 PID、窗口矩形。
    用于事后区分「锁屏/关屏」与「真 DWM 黑屏」。
  - 崩溃即停：目标进程消失/workingSet<1 连续 CrashAbortCount 次，写 ABORT 并中止。
  - 截图近黑网格检测 blackRatioPct。

.PARAMETER Minutes          运行时长（分钟）。
.PARAMETER ProcessName      目标进程名（不含 .exe）。
.PARAMETER MoveIntervalSec  鼠标移动间隔（秒），默认 2。
.PARAMETER ScreenshotSec    截图间隔（秒），默认 300。
.PARAMETER OutDir           输出根目录，默认 soak-out。
.PARAMETER CrashAbortCount  连续多少次探测不到进程即中止，默认 5。
.PARAMETER RandomMove       指定则用全屏随机移动（默认边界交替）。
.PARAMETER DryRun           只采集状态/截图、不移动鼠标（自检用；无 exe 会触发崩溃即停）。
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/soak.ps1 -Minutes 480 -ProcessName desktop-interaction-layer
#>
param(
  [double]$Minutes = 60,
  [string]$ProcessName = 'desktop-interaction-layer',
  [double]$MoveIntervalSec = 2,
  [int]$ScreenshotSec = 300,
  [string]$OutDir = 'soak-out',
  [int]$CrashAbortCount = 5,
  [switch]$RandomMove,
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class Win32 {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, int dx, int dy, uint dwData, IntPtr dwExtraInfo);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
}
"@

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$runDir = Join-Path $OutDir $stamp
New-Item -ItemType Directory -Force -Path $runDir | Out-Null
$csvPath = Join-Path $runDir 'metrics.csv'
's,timestamp,workingSetMB,cpuSec,responding,blackRatioPct,locked,fgProc,dwmPid,winRect,screenshot,note' |
  Set-Content -Path $csvPath -Encoding UTF8

$screen = [System.Windows.Forms.SystemInformation]::VirtualScreen
$rng = New-Object System.Random
$deadline = (Get-Date).AddMinutes($Minutes)
$lastShot = Get-Date
$iter = 0
$crashStreak = 0
$side = 0

function Get-Target {
  Get-Process -Name $ProcessName -ErrorAction SilentlyContinue | Select-Object -First 1
}
function Get-FgProc {
  try {
    $h = [Win32]::GetForegroundWindow()
    $fpid = 0
    [Win32]::GetWindowThreadProcessId($h, [ref]$fpid) | Out-Null
    (Get-Process -Id $fpid -ErrorAction SilentlyContinue).ProcessName
  } catch { '' }
}
function Get-WinRect($proc) {
  try {
    if ($proc -and $proc.MainWindowHandle -ne 0) {
      $r = New-Object Win32+RECT
      if ([Win32]::GetWindowRect($proc.MainWindowHandle, [ref]$r)) {
        return [pscustomobject]@{ L = $r.Left; T = $r.Top; R = $r.Right; B = $r.Bottom }
      }
    }
  } catch {}
  return $null
}

Write-Host "soak v2 开始：$Minutes 分钟，输出 $runDir（DryRun=$DryRun, RandomMove=$RandomMove）"

while ((Get-Date) -lt $deadline) {
  $iter++
  $t = Get-Date
  $note = ''

  $proc = Get-Target
  $ws = 0; $cpu = 0; $responding = $false; $winRect = $null
  if ($proc) {
    $ws = [math]::Round($proc.WorkingSet64 / 1MB, 1)
    $cpu = [math]::Round($proc.TotalProcessorTime.TotalSeconds, 2)
    $responding = $proc.Responding
    $winRect = Get-WinRect $proc
  }

  # 崩溃即停：连续探测不到进程 / workingSet 极低
  if ((-not $proc) -or ($ws -lt 1)) { $crashStreak++ } else { $crashStreak = 0 }
  if ($crashStreak -ge $CrashAbortCount) {
    $note = 'ABORT_exe_gone'
  }

  # 鼠标移动（DryRun 跳过）
  if (-not $DryRun) {
    $tx = 0; $ty = 0
    if ((-not $RandomMove) -and $winRect -and ($winRect.R -gt $winRect.L)) {
      # 边界交替：窗口内(左上一带，靠近交互区) ↔ 窗口外(左侧 40px)
      $wy = [int]($winRect.T + ($winRect.B - $winRect.T) * 0.3)
      if ($side -eq 0) {
        $tx = [int]($winRect.L + ($winRect.R - $winRect.L) * 0.25); $ty = $wy; $side = 1
      } else {
        $tx = [int]($winRect.L - 40); $ty = $wy; $side = 0
      }
    } else {
      $tx = $rng.Next($screen.Left, $screen.Left + $screen.Width)
      $ty = $rng.Next($screen.Top, $screen.Top + $screen.Height)
    }
    $absX = [int](($tx - $screen.Left) * 65535 / [math]::Max(1, $screen.Width))
    $absY = [int](($ty - $screen.Top) * 65535 / [math]::Max(1, $screen.Height))
    [Win32]::mouse_event(0x0001 -bor 0x8000, $absX, $absY, 0, [IntPtr]::Zero)
  }

  $locked = [bool](Get-Process LogonUI -ErrorAction SilentlyContinue)
  $fgProc = Get-FgProc
  $dwmPid = 0
  $dwm = Get-Process dwm -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($dwm) { $dwmPid = $dwm.Id }
  $winRectStr = ''
  if ($winRect) { $winRectStr = '{0};{1};{2};{3}' -f $winRect.L, $winRect.T, $winRect.R, $winRect.B }

  $shot = ''
  $blackRatio = ''
  if (((Get-Date) - $lastShot).TotalSeconds -ge $ScreenshotSec) {
    $lastShot = Get-Date
    $bmp = New-Object System.Drawing.Bitmap($screen.Width, $screen.Height)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.CopyFromScreen($screen.Left, $screen.Top, 0, 0, $bmp.Size)
    $fileName = 'frame-{0:D4}.png' -f $iter
    $bmp.Save((Join-Path $runDir $fileName), [System.Drawing.Imaging.ImageFormat]::Png)
    $total = 0; $dark = 0
    for ($gx = 0; $gx -lt 20; $gx++) {
      for ($gy = 0; $gy -lt 12; $gy++) {
        $px = [int]($gx * $bmp.Width / 20); $py = [int]($gy * $bmp.Height / 12)
        $c = $bmp.GetPixel($px, $py); $total++
        if ($c.R -lt 16 -and $c.G -lt 16 -and $c.B -lt 16) { $dark++ }
      }
    }
    $blackRatio = [math]::Round(100.0 * $dark / $total, 1)
    $g.Dispose(); $bmp.Dispose()
    $shot = $fileName
  }

  '{0},{1:o},{2},{3},{4},{5},{6},{7},{8},{9},{10},{11}' -f `
    $iter, $t, $ws, $cpu, $responding, $blackRatio, $locked, $fgProc, $dwmPid, $winRectStr, $shot, $note |
    Add-Content -Path $csvPath -Encoding UTF8

  if ($note -eq 'ABORT_exe_gone') {
    Write-Host "检测到目标进程连续 $CrashAbortCount 次不在，soak 中止（第 $iter 次）"
    break
  }

  Start-Sleep -Milliseconds ([int]($MoveIntervalSec * 1000))
}

Write-Host "soak v2 完成：$iter 次迭代，输出 $runDir"
# 程序化生成径向菜单主题的托盘图标（占位美术资源）。
# 运行：powershell -NoProfile -ExecutionPolicy Bypass -File scripts/gen-tray-icon.ps1
Add-Type -AssemblyName System.Drawing

$out = Join-Path $PSScriptRoot '..\src-tauri\icons\tray.png'
$size = 256
$bmp = New-Object System.Drawing.Bitmap($size, $size)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias

$bg = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 43, 52, 68))
$g.FillEllipse($bg, 0, 0, $size - 1, $size - 1)

$ring = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 79, 111, 168)), 18
$g.DrawEllipse($ring, 48, 48, $size - 96, $size - 96)

$fg = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 223, 229, 238))
for ($i = 0; $i -lt 6; $i++) {
  $ang = ($i * 60 - 90) * [math]::PI / 180
  $cx = 128 + [math]::Cos($ang) * 70
  $cy = 128 + [math]::Sin($ang) * 70
  $g.FillEllipse($fg, $cx - 14, $cy - 14, 28, 28)
}

$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
Write-Host "wrote $out"
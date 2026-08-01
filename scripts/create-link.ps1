$name = [char]0x62FC + [char]0x8C46 + 'Pro BeadStudio'
$desktop = [Environment]::GetFolderPath('Desktop')
$lnkPath = "$desktop\$name.lnk"

if (Test-Path $lnkPath) { Remove-Item $lnkPath -Force }

$WshShell = New-Object -ComObject WScript.Shell
$sc = $WshShell.CreateShortcut($lnkPath)
$sc.TargetPath = "$PSScriptRoot\..\launch-silent.vbs"
$sc.WorkingDirectory = "$PSScriptRoot\.."
$sc.IconLocation = "$PSScriptRoot\..\build\icon.ico"
$sc.Description = $name
$sc.Save()

Write-Host "OK"

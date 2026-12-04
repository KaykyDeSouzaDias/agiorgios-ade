# SPIKE: memory of the whole process tree of the app with N real terminals.
# Usage: pwsh docs/spikes/harness/measure-terminals.ps1 -Terminals 5 [-Load "<shell command>"] [-Seconds 20]
param(
  [int]$Terminals = 1,
  [string]$Load = "",
  [int]$Seconds = 20,
  [string]$Exe = "$PSScriptRoot\..\..\..\src-tauri\target\release\agiorgios.exe"
)

$env:AGIORGIOS_SPIKE_TERMINALS = "$Terminals"
$env:AGIORGIOS_SPIKE_LOAD = $Load
if (-not (Test-Path $Exe)) { throw "App not found: $Exe (build it first)" }
$app = Start-Process -FilePath (Resolve-Path $Exe) -PassThru
if (-not $app) { throw "The app did not start" }
Start-Sleep -Seconds $Seconds

function Get-Descendants([int]$RootId) {
  $all = Get-CimInstance Win32_Process
  $found = [System.Collections.Generic.List[int]]::new()
  $found.Add($RootId)
  for ($i = 0; $i -lt $found.Count; $i++) {
    foreach ($child in ($all | Where-Object { $_.ParentProcessId -eq $found[$i] })) {
      if (-not $found.Contains([int]$child.ProcessId)) { $found.Add([int]$child.ProcessId) }
    }
  }
  $found
}

$ids = Get-Descendants $app.Id
$procs = $ids | ForEach-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue }
$rows = $procs | Group-Object ProcessName | ForEach-Object {
  [pscustomobject]@{
    Name       = $_.Name
    Count      = $_.Count
    WorkingMB  = [math]::Round((($_.Group | Measure-Object WorkingSet64 -Sum).Sum) / 1MB, 1)
    PrivateMB  = [math]::Round((($_.Group | Measure-Object PrivateMemorySize64 -Sum).Sum) / 1MB, 1)
    CpuSeconds = [math]::Round((($_.Group | Measure-Object CPU -Sum).Sum), 1)
  }
}
$rows | Sort-Object PrivateMB -Descending | Format-Table -AutoSize | Out-String | Write-Host
$totalWs = [math]::Round((($procs | Measure-Object WorkingSet64 -Sum).Sum) / 1MB, 1)
$totalPriv = [math]::Round((($procs | Measure-Object PrivateMemorySize64 -Sum).Sum) / 1MB, 1)
$cpu = [math]::Round((($procs | Measure-Object CPU -Sum).Sum), 1)
Write-Host "TERMINALS=$Terminals LOAD='$Load' processes=$($procs.Count) workingSetMB=$totalWs privateMB=$totalPriv cpuSeconds=$cpu"

Stop-Process -Id $app.Id -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
# leftovers after closing the app (orphaned shells?)
$left = Get-Process -Id $ids -ErrorAction SilentlyContinue | Where-Object { $_.Id -ne $app.Id }
Write-Host "processes still alive after closing the app: $(@($left).Count)"
$left | Stop-Process -Force -ErrorAction SilentlyContinue

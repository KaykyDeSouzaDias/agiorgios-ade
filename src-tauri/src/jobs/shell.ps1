# Agiorgios job status (ADR 0018): tells the app when a command starts and ends, and registers the
# Claude Code hooks for a `claude` typed here. Runs after the user's profile; keep it free of double quotes.
$global:AgiorgiosPrompt = $function:prompt
function global:prompt {
  $ok = $?
  $code = 0
  if (-not $ok) { $code = 1; if ($global:LASTEXITCODE) { $code = $global:LASTEXITCODE } }
  [Console]::Write(([string][char]27) + ']6973;done;' + $code + [char]7)
  # The user's prompt reads $? too.
  if (-not $ok) { Write-Error 'agiorgios' -ErrorAction Ignore }
  & $global:AgiorgiosPrompt
}

Import-Module PSReadLine -ErrorAction SilentlyContinue
if (Test-Path Function:\PSConsoleHostReadLine) {
  $global:AgiorgiosReadLine = $function:PSConsoleHostReadLine
  function global:PSConsoleHostReadLine {
    $line = & $global:AgiorgiosReadLine
    if ($line -and $line.Trim()) {
      $head = $line.Substring(0, [Math]::Min(300, $line.Length))
      [Console]::Write(([string][char]27) + ']6973;start;' + [Uri]::EscapeDataString($head) + [char]7)
    }
    $line
  }
}

# A claude function or alias of the user's own is left alone.
$agiorgiosClaude = Get-Command claude -ErrorAction SilentlyContinue | Select-Object -First 1
if ($env:AGIORGIOS_HOOKS -and $agiorgiosClaude -and ($agiorgiosClaude.CommandType -in 'Application', 'ExternalScript')) {
  function global:claude {
    $exe = (Get-Command claude -CommandType Application, ExternalScript | Select-Object -First 1).Source
    if ($MyInvocation.ExpectingInput) { $input | & $exe --settings $env:AGIORGIOS_HOOKS @args }
    else { & $exe --settings $env:AGIORGIOS_HOOKS @args }
  }
}
Remove-Variable agiorgiosClaude

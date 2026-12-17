# Windows packaging, after npm run portable. All source files are explicitly listed.
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$Output = Join-Path $Root 'output'
$Names = 'Jogar-RTX.cmd', 'Jogar-Online-RTX.cmd', 'Linha-Viva.html', 'Leia-me.txt'
$Files = foreach ($Name in $Names) { Join-Path $Output $Name }
$Archive = Join-Path $Output 'Linha-Viva-Windows.zip'

Copy-Item -LiteralPath (Join-Path $Root 'docs/Leia-me.txt') -Destination $Output
foreach ($File in $Files) {
  if (-not (Test-Path -LiteralPath $File -PathType Leaf)) { throw "Missing $File. Run npm run portable first." }
}
Compress-Archive -LiteralPath $Files -DestinationPath $Archive -CompressionLevel Optimal -Force
$Verify = Join-Path $Root ('.tmp/zip-' + [guid]::NewGuid().ToString('N'))
Expand-Archive -LiteralPath $Archive -DestinationPath $Verify
$Included = Get-ChildItem -LiteralPath $Verify -Force -Recurse
if ($Included.Count -ne $Names.Count) { throw 'Unexpected number of entries' }
foreach ($Name in $Names) {
  $Original = Get-FileHash -LiteralPath (Join-Path $Output $Name) -Algorithm SHA256
  $Unpacked = Get-FileHash -LiteralPath (Join-Path $Verify $Name) -Algorithm SHA256
  if ($Original.Hash -ne $Unpacked.Hash) { throw "Hash mismatch for $Name" }
}
$Digest = (Get-FileHash -LiteralPath $Archive -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText("$Archive.sha256", "$Digest  Linha-Viva-Windows.zip`n", [Text.Encoding]::ASCII)
Write-Output "Verified $Archive"
Write-Output "SHA256 $Digest"

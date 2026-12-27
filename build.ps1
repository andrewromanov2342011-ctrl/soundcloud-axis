$ErrorActionPreference = 'Stop'
$out = Join-Path $PSScriptRoot 'SoundCloud Axis'
$null = New-Item -ItemType Directory -Force -Path $out
$src = Join-Path $PSScriptRoot 'src'
$files = Get-ChildItem -LiteralPath $src -File | Where-Object Extension -in '.html','.js','.json','.css','.png','.svg','.webm','.gif'
$files | Copy-Item -Destination $out -Force
Compress-Archive -LiteralPath $out -DestinationPath (Join-Path $PSScriptRoot 'SoundCloud Axis.zip') -Force

$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot '../unity/Assets/Scripts/RoomLayout.cs'
$checks = Join-Path $PSScriptRoot 'RoomLayoutChecks.cs'
Add-Type -Path $source,$checks
[RoomLayoutChecks]::Run()

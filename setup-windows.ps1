$ErrorActionPreference = "Stop"

$Repo = Split-Path -Parent $MyInvocation.MyCommand.Path

function Set-ConfigLink {
    param(
        [Parameter(Mandatory = $true)][string]$Source,
        [Parameter(Mandatory = $true)][string]$Target
    )

    $parent = Split-Path -Parent $Target
    New-Item -ItemType Directory -Force -Path $parent | Out-Null
    $item = Get-Item -LiteralPath $Target -Force -ErrorAction SilentlyContinue

    if ($null -ne $item -and $item.LinkType -eq "SymbolicLink") {
        if ([IO.Path]::GetFullPath([string]$item.Target) -eq [IO.Path]::GetFullPath($Source)) {
            Write-Host "ok: $Target"
            return
        }
        Remove-Item -LiteralPath $Target -Force
        $item = $null
        Write-Host "relinking: $Target"
    }

    if ($null -ne $item) {
        $sameFile = -not $item.PSIsContainer -and
            -not (Get-Item -LiteralPath $Source).PSIsContainer -and
            (Get-FileHash -LiteralPath $Target).Hash -eq (Get-FileHash -LiteralPath $Source).Hash

        if ($sameFile) {
            Remove-Item -LiteralPath $Target -Force
        } else {
            $backup = "$Target.backup-$(Get-Date -Format 'yyyyMMddHHmmss')"
            Move-Item -LiteralPath $Target -Destination $backup
            Write-Host "backed up: $Target -> $backup"
        }
    }

    New-Item -ItemType SymbolicLink -Path $Target -Target $Source | Out-Null
    Write-Host "linked: $Target"
}

$zedRoot = Join-Path $env:APPDATA "Zed"
foreach ($item in @("settings.json", "keymap.json")) {
    Set-ConfigLink -Source (Join-Path $Repo "zed\$item") -Target (Join-Path $zedRoot $item)
}

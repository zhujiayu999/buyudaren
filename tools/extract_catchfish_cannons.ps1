param(
    [string]$AtlasPath = (Join-Path $PSScriptRoot "..\..\catchFish\assets\res\atlas\texture.png"),
    [string]$PlistPath = (Join-Path $PSScriptRoot "..\..\catchFish\assets\res\atlas\texture.plist"),
    [string]$OutputDir = (Join-Path $PSScriptRoot "..\images\skins\catchfish")
)

$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

$cannonCells = @{
    1 = @{ W = 74; H = 74 }
    2 = @{ W = 74; H = 76 }
    3 = @{ W = 74; H = 76 }
    4 = @{ W = 74; H = 83 }
    5 = @{ W = 74; H = 85 }
    6 = @{ W = 74; H = 90 }
    7 = @{ W = 74; H = 94 }
}

function Get-ElementChildren($node) {
    @($node.ChildNodes | Where-Object { $_.NodeType -eq [System.Xml.XmlNodeType]::Element })
}

function Read-Rect($value) {
    $numbers = [regex]::Matches($value, "-?\d+") | ForEach-Object { [int]$_.Value }
    if ($numbers.Count -ne 4) {
        throw "Invalid textureRect: $value"
    }
    @{
        X = $numbers[0]
        Y = $numbers[1]
        W = $numbers[2]
        H = $numbers[3]
    }
}

function Read-BoolNode($node) {
    if (!$node) {
        return $false
    }
    return $node.Name -eq "true" -or $node.InnerText -eq "true"
}

function Get-FrameTable($plistPath) {
    [xml]$plist = Get-Content -Raw -LiteralPath $plistPath
    $rootItems = Get-ElementChildren $plist.plist.dict
    $framesDict = $null
    for ($i = 0; $i -lt $rootItems.Count - 1; $i += 1) {
        if ($rootItems[$i].Name -eq "key" -and $rootItems[$i].InnerText -eq "frames") {
            $framesDict = $rootItems[$i + 1]
            break
        }
    }
    if (!$framesDict) {
        throw "Cannot find frames dict in $plistPath"
    }

    $items = Get-ElementChildren $framesDict
    $frames = @()
    for ($i = 0; $i -lt $items.Count - 1; $i += 2) {
        $keyNode = $items[$i]
        $dictNode = $items[$i + 1]
        if ($keyNode.Name -ne "key" -or $dictNode.Name -ne "dict") {
            continue
        }
        $name = $keyNode.InnerText
        $match = [regex]::Match($name, "^weapon_level_(\d+)_(\d+)\.png$")
        if (!$match.Success) {
            continue
        }

        $props = @{}
        $propItems = Get-ElementChildren $dictNode
        for ($j = 0; $j -lt $propItems.Count - 1; $j += 2) {
            if ($propItems[$j].Name -eq "key") {
                $props[$propItems[$j].InnerText] = $propItems[$j + 1]
            }
        }
        $rect = Read-Rect $props["textureRect"].InnerText
        $frames += [pscustomobject]@{
            Name = $name
            Level = [int]$match.Groups[1].Value
            Frame = [int]$match.Groups[2].Value
            X = $rect.X
            Y = $rect.Y
            W = $rect.W
            H = $rect.H
            Rotated = Read-BoolNode $props["textureRotated"]
        }
    }
    return $frames | Sort-Object Level, Frame
}

function Copy-Frame($atlas, $frame) {
    $sourceW = if ($frame.Rotated) { $frame.H } else { $frame.W }
    $sourceH = if ($frame.Rotated) { $frame.W } else { $frame.H }
    $crop = New-Object System.Drawing.Bitmap -ArgumentList @($sourceW, $sourceH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $graphics = [System.Drawing.Graphics]::FromImage($crop)
    try {
        $graphics.Clear([System.Drawing.Color]::Transparent)
        $destRect = New-Object System.Drawing.Rectangle -ArgumentList @(0, 0, $sourceW, $sourceH)
        $sourceRect = New-Object System.Drawing.Rectangle -ArgumentList @($frame.X, $frame.Y, $sourceW, $sourceH)
        $graphics.DrawImage($atlas, $destRect, $sourceRect, [System.Drawing.GraphicsUnit]::Pixel)
    } finally {
        $graphics.Dispose()
    }

    if ($frame.Rotated) {
        $crop.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone)
    }
    return $crop
}

function Get-FrameSequence($count) {
    if ($count -ge 5) {
        return @(0, 1, 2, 3, 4)
    }
    if ($count -eq 4) {
        return @(0, 1, 2, 3, 2)
    }
    if ($count -eq 3) {
        return @(0, 1, 2, 1, 0)
    }
    if ($count -eq 2) {
        return @(0, 1, 0, 1, 0)
    }
    return @(0, 0, 0, 0, 0)
}

$resolvedAtlas = Resolve-Path -LiteralPath $AtlasPath
$resolvedPlist = Resolve-Path -LiteralPath $PlistPath
New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null

$frames = Get-FrameTable $resolvedPlist
$atlas = [System.Drawing.Bitmap]::FromFile($resolvedAtlas)

try {
    for ($level = 1; $level -le 7; $level += 1) {
        $levelFrames = @($frames | Where-Object { $_.Level -eq $level } | Sort-Object Frame)
        if (!$levelFrames.Count) {
            throw "No frames found for weapon level $level"
        }

        $cell = $cannonCells[$level]
        $cellW = [int]$cell["W"]
        $cellH = [int]$cell["H"]
        $sheet = New-Object System.Drawing.Bitmap -ArgumentList @($cellW, ($cellH * 5), [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $graphics = [System.Drawing.Graphics]::FromImage($sheet)
        try {
            $graphics.Clear([System.Drawing.Color]::Transparent)
            $sequence = Get-FrameSequence $levelFrames.Count
            for ($row = 0; $row -lt 5; $row += 1) {
                $sourceFrame = $levelFrames[$sequence[$row]]
                $frameImage = Copy-Frame $atlas $sourceFrame
                try {
                    $dx = [int][Math]::Floor(($cellW - $frameImage.Width) / 2)
                    $dy = [int][Math]::Floor(($cellH - $frameImage.Height) / 2)
                    $destRect = New-Object System.Drawing.Rectangle -ArgumentList @($dx, ($row * $cellH + $dy), $frameImage.Width, $frameImage.Height)
                    $graphics.DrawImage($frameImage, $destRect)
                } finally {
                    $frameImage.Dispose()
                }
            }
        } finally {
            $graphics.Dispose()
        }

        $outPath = Join-Path $OutputDir ("catchfish_cannon{0}.png" -f $level)
        $sheet.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
        $sheet.Dispose()
        Write-Output ("generated {0}" -f $outPath)
    }
} finally {
    $atlas.Dispose()
}

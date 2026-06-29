param(
    [string]$MoveAtlasPath = (Join-Path $PSScriptRoot "..\..\catchFish\assets\res\atlas\fish_move1.png"),
    [string]$MovePlistPath = (Join-Path $PSScriptRoot "..\..\catchFish\assets\res\atlas\fish_move1.plist"),
    [string]$DeadAtlasPath = (Join-Path $PSScriptRoot "..\..\catchFish\assets\res\atlas\fish_dead.png"),
    [string]$DeadPlistPath = (Join-Path $PSScriptRoot "..\..\catchFish\assets\res\atlas\fish_dead.plist"),
    [string]$OutputDir = (Join-Path $PSScriptRoot "..\images\fish\catchfish")
)

$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

$fishTypes = @(6, 7, 8, 9, 10, 16, 17, 18)

function Get-ElementChildren($node) {
    @($node.ChildNodes | Where-Object { $_.NodeType -eq [System.Xml.XmlNodeType]::Element })
}

function Read-Rect($value) {
    $numbers = [regex]::Matches($value, "-?\d+") | ForEach-Object { [int]$_.Value }
    if ($numbers.Count -ne 4) {
        throw "Invalid frame rect: $value"
    }
    @{
        X = $numbers[0]
        Y = $numbers[1]
        W = $numbers[2]
        H = $numbers[3]
    }
}

function Read-Size($value) {
    $numbers = [regex]::Matches($value, "\d+") | ForEach-Object { [int]$_.Value }
    if ($numbers.Count -ne 2) {
        throw "Invalid source size: $value"
    }
    @{
        W = $numbers[0]
        H = $numbers[1]
    }
}

function Read-BoolNode($node) {
    if (!$node) {
        return $false
    }
    return $node.Name -eq "true" -or $node.InnerText -eq "true"
}

function Get-FrameTable($plistPath, $prefix) {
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
        $match = [regex]::Match($name, "^$prefix`_(\d+)_(\d+)\.png$")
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
        $rect = Read-Rect $props["frame"].InnerText
        $sourceSize = Read-Size $props["sourceSize"].InnerText
        $frames += [pscustomobject]@{
            Name = $name
            Type = [int]$match.Groups[1].Value
            Frame = [int]$match.Groups[2].Value
            X = $rect.X
            Y = $rect.Y
            W = $rect.W
            H = $rect.H
            SourceW = $sourceSize.W
            SourceH = $sourceSize.H
            Rotated = Read-BoolNode $props["rotated"]
        }
    }
    return $frames | Sort-Object Type, Frame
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

function Save-VerticalSheet($atlasPath, $plistPath, $prefix, $outPrefix) {
    $resolvedAtlas = Resolve-Path -LiteralPath $atlasPath
    $resolvedPlist = Resolve-Path -LiteralPath $plistPath
    $frames = Get-FrameTable $resolvedPlist $prefix
    $atlas = [System.Drawing.Bitmap]::FromFile($resolvedAtlas)
    try {
        foreach ($type in $fishTypes) {
            $typeFrames = @($frames | Where-Object { $_.Type -eq $type } | Sort-Object Frame)
            if (!$typeFrames.Count) {
                Write-Warning "No frames found for $prefix type $type"
                continue
            }
            $cellW = [int](($typeFrames | Measure-Object SourceW -Maximum).Maximum)
            $cellH = [int](($typeFrames | Measure-Object SourceH -Maximum).Maximum)
            $sheet = New-Object System.Drawing.Bitmap -ArgumentList @($cellW, ($cellH * $typeFrames.Count), [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
            $graphics = [System.Drawing.Graphics]::FromImage($sheet)
            try {
                $graphics.Clear([System.Drawing.Color]::Transparent)
                for ($row = 0; $row -lt $typeFrames.Count; $row += 1) {
                    $sourceFrame = $typeFrames[$row]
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
            $outPath = Join-Path $OutputDir ("{0}{1}.png" -f $outPrefix, $type)
            $sheet.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
            $sheet.Dispose()
            Write-Output ("generated {0} ({1}x{2}, {3} frames)" -f $outPath, $cellW, $cellH, $typeFrames.Count)
        }
    } finally {
        $atlas.Dispose()
    }
}

New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
Save-VerticalSheet $MoveAtlasPath $MovePlistPath "fishMove" "catchfish_fish"
Save-VerticalSheet $DeadAtlasPath $DeadPlistPath "fishDead" "catchfish_fish_dead"

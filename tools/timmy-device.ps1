param(
    [Parameter(Mandatory=$true)]
    [string]$Action,
    [string]$IP = "192.168.100.201",
    [int]$Port = 5005,
    [int]$Password = 0,
    [int]$MachineNumber = 1
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

try {
    $toolsDir = Split-Path -Parent $MyInvocation.MyCommand.Path
    $asmPath = Join-Path $toolsDir "Interop.FP_CLOCKLib.dll"
    $ocxPath = Join-Path $toolsDir "FP_CLOCK.ocx"
    if ($env:PATH -notlike "*$toolsDir*") {
        $env:PATH = "$toolsDir;$env:PATH"
    }

    $regPath = "HKCU:\Software\Classes\WOW6432Node\CLSID\{87733EE1-D095-442B-A200-6DE90C5C8318}\InprocServer32"
    if (!(Test-Path $regPath)) {
        New-Item -Path $regPath -Force | Out-Null
    }
    Set-ItemProperty -Path $regPath -Name "(default)" -Value $ocxPath
    Set-ItemProperty -Path $regPath -Name "ThreadingModel" -Value "Apartment"

    $regPath2 = "HKCU:\Software\Classes\CLSID\{87733EE1-D095-442B-A200-6DE90C5C8318}\InprocServer32"
    if (!(Test-Path $regPath2)) {
        New-Item -Path $regPath2 -Force | Out-Null
    }
    Set-ItemProperty -Path $regPath2 -Name "(default)" -Value $ocxPath
    Set-ItemProperty -Path $regPath2 -Name "ThreadingModel" -Value "Apartment"

    [System.Reflection.Assembly]::LoadFrom($asmPath) | Out-Null
    $clock = New-Object FP_CLOCKLib.FP_CLOCKClass

    try {
        $clock.SetIPAddress([ref]$IP, $Port, $Password) | Out-Null
        $opened = $clock.OpenCommPort($MachineNumber)

        if (-not $opened) {
            $errCode = 0
            $clock.GetLastError([ref]$errCode)
            [PSCustomObject]@{
                success = $false
                error = "Failed to open comm port. Error code: $errCode"
            } | ConvertTo-Json -Compress
            exit 1
        }

        $serial = ""
        $clock.GetSerialNumber($MachineNumber, [ref]$serial) | Out-Null

        if ($Action -eq "check") {
            [PSCustomObject]@{
                success = $true
                serial = $serial
                ip = $IP
                port = $Port
                online = $true
            } | ConvertTo-Json -Compress
            exit 0
        }

        if ($Action -eq "fetch") {
            $readRes = $clock.ReadGeneralLogData($MachineNumber)
            if (-not $readRes) {
                $errCode = 0
                $clock.GetLastError([ref]$errCode)
                [PSCustomObject]@{
                    success = $false
                    error = "Failed to read general log data. Error code: $errCode"
                } | ConvertTo-Json -Compress
                exit 1
            }

            $records = [System.Collections.Generic.List[PSObject]]::new()
            $dwTMachineNumber = 0
            $dwEnrollNumber = 0
            $dwEMachineNumber = 0
            $dwVerifyMode = 0
            $dwInout = 0
            $dwEvent = 0
            $dwYear = 0
            $dwMonth = 0
            $dwDay = 0
            $dwHour = 0
            $dwMinute = 0
            $dwSecond = 0

            while ($clock.GetGeneralLogDataWithSecond(
                $MachineNumber,
                [ref]$dwTMachineNumber,
                [ref]$dwEnrollNumber,
                [ref]$dwEMachineNumber,
                [ref]$dwVerifyMode,
                [ref]$dwInout,
                [ref]$dwEvent,
                [ref]$dwYear,
                [ref]$dwMonth,
                [ref]$dwDay,
                [ref]$dwHour,
                [ref]$dwMinute,
                [ref]$dwSecond
            )) {
                $recordedAtRaw = "{0:D4}-{1:D2}-{2:D2} {3:D2}:{4:D2}:{5:D2}" -f $dwYear, $dwMonth, $dwDay, $dwHour, $dwMinute, $dwSecond
                $records.Add([PSCustomObject]@{
                    enrollNumber = [string]$dwEnrollNumber
                    recordedAtRaw = $recordedAtRaw
                    inout = $dwInout
                    verifyMode = $dwVerifyMode
                })
            }

            [PSCustomObject]@{
                success = $true
                serial = $serial
                total = $records.Count
                records = $records
            } | ConvertTo-Json -Compress -Depth 5
            exit 0
        }

        if ($Action -eq "users") {
            if (-not ("TimmyUserNameHelper" -as [type])) {
                Add-Type -ReferencedAssemblies $asmPath -TypeDefinition @"
using System;
using FP_CLOCKLib;
public static class TimmyUserNameHelper {
    public static string GetName(FP_CLOCKClass clock, int machineNumber, int enrollNumber, int eMachineNumber) {
        object obj = null;
        try {
            if (clock.GetUserName(1, machineNumber, enrollNumber, eMachineNumber, ref obj)) {
                return obj == null ? "" : obj.ToString().Replace("\0", "").Trim();
            }
        } catch {}
        return "";
    }
}
"@
            }

            $readRes = $clock.ReadAllUserID($MachineNumber)
            if (-not $readRes) {
                $errCode = 0
                $clock.GetLastError([ref]$errCode)
                [PSCustomObject]@{
                    success = $false
                    error = "Failed to read all user IDs. Error code: $errCode"
                } | ConvertTo-Json -Compress
                exit 1
            }

            $seen = @{}
            $users = [System.Collections.Generic.List[PSObject]]::new()
            $dwEnrollNumber = 0
            $dwEMachineNumber = 0
            $dwBackupNumber = 0
            $dwMachinePrivilege = 0
            $dwEnable = 0

            while ($clock.GetAllUserID(
                $MachineNumber,
                [ref]$dwEnrollNumber,
                [ref]$dwEMachineNumber,
                [ref]$dwBackupNumber,
                [ref]$dwMachinePrivilege,
                [ref]$dwEnable
            )) {
                if ($dwEnrollNumber -le 0) { continue }
                if ($seen.ContainsKey($dwEnrollNumber)) { continue }
                $seen[$dwEnrollNumber] = $true

                $cleanName = [TimmyUserNameHelper]::GetName($clock, $MachineNumber, $dwEnrollNumber, $dwEMachineNumber)
                $users.Add([PSCustomObject]@{
                    enrollNumber = [int]$dwEnrollNumber
                    name = $cleanName
                    privilege = [int]$dwMachinePrivilege
                    enabled = [int]$dwEnable
                })
            }

            [PSCustomObject]@{
                success = $true
                serial = $serial
                total = $users.Count
                users = $users
            } | ConvertTo-Json -Compress -Depth 5
            exit 0
        }
    } finally {
        $clock.CloseCommPort()
    }
} catch {
    [PSCustomObject]@{
        success = $false
        error = $_.Exception.Message
    } | ConvertTo-Json -Compress
    exit 1
}

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
try {
    $res = Invoke-WebRequest -Uri 'https://www.osssc.gov.in/Public/Pages/Old_Questions.aspx' -UseBasicParsing -TimeoutSec 15
    Write-Output "Status: $($res.StatusCode)"
    Write-Output "Length: $($res.Content.Length)"
    $res.Links | Where-Object { $_.href -match 'pdf|DocumentDownload|Old' } | Select-Object -First 20 href, innerText | Format-Table -AutoSize
} catch {
    Write-Output "Error: $_"
}

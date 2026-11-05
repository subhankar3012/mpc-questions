[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$wc = New-Object System.Net.WebClient
$wc.Headers.Add('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)')
$wc.Headers.Add('Referer', 'https://www.opsc.gov.in/Public/OPSC/Default.aspx')
try {
    $html = $wc.DownloadString('https://www.opsc.gov.in/Public/Pages/View_Content.aspx?id=p/5qRxj7CZtpXYhZHF7BXQ==')
    Write-Output "Downloaded length: $($html.Length)"
    if ($html -match 'Question') {
        Write-Output "Found Question match!"
    }
    # Check for PDFs or tables
    $matches = [regex]::Matches($html, 'href=["'']([^"'']+\.pdf)["'']')
    Write-Output "PDFs count: $($matches.Count)"
    foreach ($m in $matches) {
        Write-Output $m.Groups[1].Value
    }
} catch {
    Write-Output "Error: $_"
}

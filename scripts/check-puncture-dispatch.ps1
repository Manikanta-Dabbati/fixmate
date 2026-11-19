# Run against a local demo API with both four-wheeler technicians available.
$ErrorActionPreference = 'Stop'
$endpoint = 'http://localhost:8080/api/v1/demo/punctures'
$client = [System.Net.Http.HttpClient]::new()
$offers = @()
try {
    $pending = foreach ($i in 1..2) {
        $body = @{
            id = [guid]::NewGuid()
            wheels = 4
            tyre = 'UNKNOWN'
            lat = 17.414
            lon = 78.448
        } | ConvertTo-Json
        $content = [System.Net.Http.StringContent]::new($body, [Text.Encoding]::UTF8, 'application/json')
        # Launch both requests before awaiting either response.
        [pscustomobject]@{ Task = $client.PostAsync($endpoint, $content); Content = $content }
    }
    foreach ($request in $pending) {
        $response = $request.Task.GetAwaiter().GetResult()
        try {
            $null = $response.EnsureSuccessStatusCode()
            $offers += ($response.Content.ReadAsStringAsync().GetAwaiter().GetResult() | ConvertFrom-Json)
        } finally {
            $response.Dispose()
            $request.Content.Dispose()
        }
    }
    if ($offers.Count -ne 2 -or @($offers | Where-Object state -eq 'OFFERED').Count -ne 2) {
        throw 'Expected two offers. Check that both demo technicians are available.'
    }
    if ($offers[0].tech -eq $offers[1].tech) { throw 'The same technician received overlapping offers.' }
    foreach ($offer in $offers) {
        $url = "$endpoint/$($offer.id)"
        foreach ($step in @(@('accept','ACCEPTED'), @('complete','COMPLETED'))) {
            $body = @{ tech = $offer.tech; action = $step[0] } | ConvertTo-Json
            $null = Invoke-RestMethod "$url/reply" -Method Post -Body $body -ContentType 'application/json'
            $saved = Invoke-RestMethod $url
            if ($saved.state -ne $step[1] -or $saved.tech -ne $offer.tech) {
                throw "Unexpected persisted assignment for $($offer.id)"
            }
        }
    }
    'Passed: simultaneous requests received distinct technicians and both repairs reached completion.'
} finally {
    $client.Dispose()
}

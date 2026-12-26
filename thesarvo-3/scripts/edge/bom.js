// CloudFront Function (viewer request) on /bom/*: a cached pass-through to the Bureau of Meteorology's API, which
// browsers on our site may not call. Only the few paths the weather pages need reach it, each with a fixed query
// string, so a caller cannot use it for anything else or get round the cache by adding parameters.
// Published by scripts/cloudfront-bom.sh in the private repo.

var TZ = 'Australia%2FHobart'

function handler(event) {
  var request = event.request
  var uri = request.uri
  var m
  // Forecast grid cells: the box around Tasmania and its islands.
  if ((m = /^\/bom\/forecasts\/(daily|1hourly)\/(5[4-9]\d|6[0-3]\d)\/([2-9]\d|1[0-2]\d)$/.exec(uri))) {
    return to(request, 'forecasts/' + m[1] + '/' + m[2] + '/' + m[3], { timezone: { value: TZ } })
  }
  if ((m = /^\/bom\/forecasts\/texts\/(TAS_P[TW]\d{3})$/.exec(uri))) {
    return to(request, 'forecasts/texts', { aac: { value: m[1] }, timezone: { value: TZ } })
  }
  if ((m = /^\/bom\/observations\/(9\d{4})$/.exec(uri))) {
    return to(request, 'observations/latest/' + m[1] + '/atm/surf_air', { include_qc_results: { value: 'false' } })
  }
  // Never 404: the distribution turns that into the guide home page.
  return { statusCode: 400, statusDescription: 'Bad Request' }
}

function to(request, path, querystring) {
  request.uri = '/apikey/v1/' + path
  request.querystring = querystring
  // CloudFront passes Origin on to a custom origin, and the Bureau refuses any request from another site's page.
  delete request.headers.origin
  delete request.headers.referer
  return request
}

package com.demo.coffee.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Looks songs up in free, official, key-less music APIs (no scraping):
 *  1. Apple iTunes Search API (https://itunes.apple.com) - works in India and most countries
 *  2. Deezer API (https://api.deezer.com) as a backup - adds BPM, but hides results in some countries (e.g. India)
 * Only metadata is fetched. Every image/audio/link URL passed to the browser is checked
 * to be HTTPS on the provider's own domains.
 */
@Service
public class MusicLookupService {

    private static final Logger log = LoggerFactory.getLogger(MusicLookupService.class);

    private static final int MAX_QUERY_LENGTH = 120;
    private static final int CACHE_SIZE = 200;
    private static final long CACHE_TTL_MS = 10 * 60 * 1000;

    private final HttpClient client = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)   // some CDNs misbehave with Java's HTTP/2 client
            .connectTimeout(Duration.ofSeconds(6))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    private final String country;

    /** Small cache so typing doesn't hit Apple's rate limit (about 20 searches per minute). */
    private final Map<String, CachedResult> cache = new LinkedHashMap<>(64, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, CachedResult> eldest) {
            return size() > CACHE_SIZE;
        }
    };

    private record CachedResult(long at, List<TrackInfo> tracks) { }

    /** Last outcome per music host ("ok", "HTTP 403", or the exception), for /api/music/status. */
    private final Map<String, String> lastProblem = new java.util.concurrent.ConcurrentHashMap<>();

    public record ProviderStatus(String provider, int results, String outcome) { }

    /** Live check of both providers with a sample search (no caching). Used by /api/music/status. */
    public List<ProviderStatus> status() {
        int apple = itunesSearch("coffee", 2).size();
        int deezer = deezerSearch("coffee", 2).size();
        return List.of(
                new ProviderStatus("itunes (country " + country + ")", apple, lastProblem.getOrDefault("itunes.apple.com", "not called")),
                new ProviderStatus("deezer", deezer, lastProblem.getOrDefault("api.deezer.com", "not called")));
    }

    public MusicLookupService(@Value("${music.country:IN}") String country) {
        this.country = country == null || country.isBlank() ? "IN" : country.trim().toUpperCase(Locale.ROOT);
    }

    /** Song details passed to Gemini and to the browser. */
    public record TrackInfo(
            String provider,      // "itunes" or "deezer"
            long id,
            String title,
            String artist,
            String album,
            String coverUrl,
            String previewUrl,
            String link,
            int durationSec,
            Double bpm,
            String releaseDate,
            List<String> genres,
            boolean explicit) {
    }

    // ------------------------------------------------------------------ public API

    /** Up to {@code limit} matches for live suggestions. */
    public List<TrackInfo> search(String query, int limit) {
        String q = cleanQuery(query);
        if (q.length() < 2) {
            return List.of();
        }
        int n = Math.max(1, Math.min(limit, 8));
        String key = q.toLowerCase(Locale.ROOT) + "|" + n;
        synchronized (cache) {
            CachedResult hit = cache.get(key);
            if (hit != null && System.currentTimeMillis() - hit.at() < CACHE_TTL_MS) {
                return hit.tracks();
            }
        }

        List<TrackInfo> results = itunesSearch(q, n);
        if (results.isEmpty()) {
            results = deezerSearch(q, n);
        }
        if (results.isEmpty()) {
            log.info("Music search found nothing for \"{}\" (country {})", q, country);
        }
        List<TrackInfo> copy = List.copyOf(results);
        if (!copy.isEmpty()) { // never remember a failure, so a retry can succeed
            synchronized (cache) {
                cache.put(key, new CachedResult(System.currentTimeMillis(), copy));
            }
        }
        return copy;
    }

    /** Best match for free text, with as many details as the provider has. */
    public Optional<TrackInfo> find(String query) {
        List<TrackInfo> hits = search(query, 1);
        if (hits.isEmpty()) {
            return Optional.empty();
        }
        TrackInfo first = hits.get(0);
        return byId(first.provider(), first.id()).or(() -> Optional.of(first));
    }

    /** Full details for one track the user picked from the suggestions. */
    public Optional<TrackInfo> byId(String provider, long trackId) {
        if (trackId <= 0) {
            return Optional.empty();
        }
        if ("deezer".equalsIgnoreCase(provider)) {
            return deezerById(trackId);
        }
        return itunesById(trackId);
    }

    // ------------------------------------------------------------------ Apple iTunes

    private List<TrackInfo> itunesSearch(String q, int limit) {
        String url = "https://itunes.apple.com/search?media=music&entity=song"
                + "&limit=" + limit
                + "&country=" + enc(country)
                + "&term=" + enc(q);
        return itunesResults(getJson(url));
    }

    private Optional<TrackInfo> itunesById(long id) {
        String url = "https://itunes.apple.com/lookup?entity=song&country=" + enc(country) + "&id=" + id;
        List<TrackInfo> list = itunesResults(getJson(url));
        return list.isEmpty() ? Optional.empty() : Optional.of(list.get(0));
    }

    private static List<TrackInfo> itunesResults(Object body) {
        List<TrackInfo> out = new ArrayList<>();
        if (body instanceof Map<?, ?> map && map.get("results") instanceof List<?> results) {
            for (Object o : results) {
                if (o instanceof Map<?, ?> t && "track".equals(t.get("wrapperType"))) {
                    TrackInfo info = fromItunes(t);
                    if (info != null) {
                        out.add(info);
                    }
                }
            }
        }
        return out;
    }

    private static TrackInfo fromItunes(Map<?, ?> t) {
        if (!(t.get("trackId") instanceof Number id) || !(t.get("trackName") instanceof String title)) {
            return null;
        }
        String artist = t.get("artistName") instanceof String a ? a : "Unknown artist";
        String album = t.get("collectionName") instanceof String c ? c : null;
        String art = t.get("artworkUrl100") instanceof String a100 ? a100.replace("100x100bb", "600x600bb") : null;
        String cover = safeMediaUrl(art);
        String preview = safeMediaUrl(t.get("previewUrl"));
        String link = t.get("trackViewUrl") instanceof String l && l.startsWith("https://music.apple.com/") ? l : null;
        int duration = t.get("trackTimeMillis") instanceof Number ms ? (int) (ms.longValue() / 1000) : 0;
        String release = t.get("releaseDate") instanceof String r && r.length() >= 10 ? r.substring(0, 10) : null;
        List<String> genres = t.get("primaryGenreName") instanceof String g ? List.of(g) : List.of();
        boolean explicit = "explicit".equals(t.get("trackExplicitness"));
        return new TrackInfo("itunes", id.longValue(), title, artist, album, cover, preview, link,
                duration, null, release, genres, explicit);
    }

    // ------------------------------------------------------------------ Deezer (backup)

    private List<TrackInfo> deezerSearch(String q, int limit) {
        Object body = getJson("https://api.deezer.com/search?limit=" + limit + "&q=" + enc(q));
        List<TrackInfo> out = new ArrayList<>();
        if (body instanceof Map<?, ?> map && map.get("data") instanceof List<?> data) {
            for (Object o : data) {
                if (o instanceof Map<?, ?> t) {
                    TrackInfo info = fromDeezer(t, null, List.of());
                    if (info != null) {
                        out.add(info);
                    }
                }
            }
        }
        return out;
    }

    private Optional<TrackInfo> deezerById(long trackId) {
        if (!(getJson("https://api.deezer.com/track/" + trackId) instanceof Map<?, ?> track) || track.containsKey("error")) {
            return Optional.empty();
        }
        List<String> genres = new ArrayList<>();
        if (track.get("album") instanceof Map<?, ?> album && album.get("id") instanceof Number albumId
                && getJson("https://api.deezer.com/album/" + albumId.longValue()) instanceof Map<?, ?> albumBody
                && albumBody.get("genres") instanceof Map<?, ?> g && g.get("data") instanceof List<?> list) {
            for (Object o : list) {
                if (o instanceof Map<?, ?> genre && genre.get("name") instanceof String name) {
                    genres.add(name);
                }
            }
        }
        return Optional.ofNullable(fromDeezer(track, track, genres));
    }

    private static TrackInfo fromDeezer(Map<?, ?> t, Map<?, ?> details, List<String> genres) {
        if (!(t.get("id") instanceof Number id) || !(t.get("title") instanceof String title)) {
            return null;
        }
        String artist = t.get("artist") instanceof Map<?, ?> a && a.get("name") instanceof String n ? n : "Unknown artist";
        String album = null;
        String cover = null;
        if (t.get("album") instanceof Map<?, ?> al) {
            album = al.get("title") instanceof String s ? s : null;
            cover = firstSafe(al.get("cover_xl"), al.get("cover_big"), al.get("cover_medium"));
        }
        String preview = safeMediaUrl(t.get("preview"));
        String link = t.get("link") instanceof String l && l.startsWith("https://www.deezer.com/") ? l : null;
        int duration = t.get("duration") instanceof Number d ? d.intValue() : 0;
        Double bpm = null;
        String release = null;
        if (details != null) {
            if (details.get("bpm") instanceof Number b && b.doubleValue() > 0) {
                bpm = Math.round(b.doubleValue() * 10) / 10.0;
            }
            release = details.get("release_date") instanceof String r ? r : null;
        }
        boolean explicit = Boolean.TRUE.equals(t.get("explicit_lyrics"));
        return new TrackInfo("deezer", id.longValue(), title, artist, album, cover, preview, link,
                duration, bpm, release, List.copyOf(genres), explicit);
    }

    // ------------------------------------------------------------------ helpers

    /** GET a URL and parse its JSON body (any content type). Returns null on any problem, after logging it. */
    private Object getJson(String url) {
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(8))
                    .header("Accept", "application/json, text/javascript, */*")
                    .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) CoffeeBarista/1.0")
                    .GET()
                    .build();
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            String host = URI.create(url).getHost();
            if (response.statusCode() != 200) {
                lastProblem.put(host, "HTTP " + response.statusCode());
                log.warn("Music API {} answered HTTP {}", host, response.statusCode());
                return null;
            }
            Object parsed = SimpleJson.parse(response.body());
            lastProblem.put(host, "ok");
            return parsed;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return null;
        } catch (Exception e) {
            String host = URI.create(url).getHost();
            lastProblem.put(host, e.toString());
            log.warn("Music API {} failed: {}", host, e.toString());
            return null;
        }
    }

    private static String firstSafe(Object... candidates) {
        for (Object c : candidates) {
            String safe = safeMediaUrl(c);
            if (safe != null) {
                return safe;
            }
        }
        return null;
    }

    /** Only HTTPS links on the providers' own media domains are ever passed to the page. */
    static String safeMediaUrl(Object value) {
        if (!(value instanceof String s) || s.isBlank()) {
            return null;
        }
        try {
            URI uri = URI.create(s);
            String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
            boolean allowed = host.equals("dzcdn.net") || host.endsWith(".dzcdn.net")
                    || host.endsWith(".mzstatic.com")
                    || host.endsWith(".apple.com");
            if ("https".equals(uri.getScheme()) && allowed) {
                return uri.toString();
            }
        } catch (IllegalArgumentException ignored) {
            // malformed URL
        }
        return null;
    }

    static String cleanQuery(String query) {
        if (query == null) {
            return "";
        }
        String q = query.replaceAll("[\\p{Cntrl}]", " ").replaceAll("\\s+", " ").trim();
        return q.length() > MAX_QUERY_LENGTH ? q.substring(0, MAX_QUERY_LENGTH) : q;
    }

    private static String enc(String v) {
        return URLEncoder.encode(v, StandardCharsets.UTF_8);
    }
}

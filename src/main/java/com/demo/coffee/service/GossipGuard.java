package com.demo.coffee.service;

import org.springframework.stereotype.Component;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * Keeps the gossip corner anonymous and calm:
 * hides e-mail addresses / phone numbers / links, limits length, and rate-limits writes per visitor.
 */
@Component
public class GossipGuard {

    private static final Pattern EMAIL = Pattern.compile("[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+");
    private static final Pattern PHONE = Pattern.compile("(?<!\\w)(\\+?\\d[\\d\\s-]{7,}\\d)(?!\\w)");
    private static final Pattern LINK = Pattern.compile("(?i)\\b(https?://|www\\.)\\S+");
    private static final Pattern HANDLE = Pattern.compile("(?<![\\w@])@[A-Za-z0-9_.]{2,}");

    private static final int WINDOW_MS = 60_000;

    private final Map<String, Deque<Long>> writes = new ConcurrentHashMap<>();

    /** Trims, collapses blank lines and masks contact details. Returns null when empty or too long. */
    public String clean(String raw, int maxLength) {
        if (raw == null) {
            return null;
        }
        String text = raw.replaceAll("[\\p{Cntrl}&&[^\n]]", " ")
                .replaceAll("\n{3,}", "\n\n")
                .strip();
        if (text.isEmpty() || text.length() > maxLength) {
            return null;
        }
        text = EMAIL.matcher(text).replaceAll("[email hidden]");
        text = LINK.matcher(text).replaceAll("[link hidden]");
        text = PHONE.matcher(text).replaceAll("[number hidden]");
        text = HANDLE.matcher(text).replaceAll("@someone");
        return text;
    }

    /** true when this visitor may write again (max {@code perMinute} writes in the last minute). */
    public boolean allow(String visitorKey, int perMinute) {
        long now = System.currentTimeMillis();
        Deque<Long> times = writes.computeIfAbsent(visitorKey == null ? "?" : visitorKey, k -> new ArrayDeque<>());
        synchronized (times) {
            while (!times.isEmpty() && now - times.peekFirst() > WINDOW_MS) {
                times.pollFirst();
            }
            if (times.size() >= perMinute) {
                return false;
            }
            times.addLast(now);
        }
        if (writes.size() > 10_000) {
            writes.clear(); // simple memory cap for a small demo app
        }
        return true;
    }
}

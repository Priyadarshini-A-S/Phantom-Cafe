package com.demo.coffee.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** Emoji reaction counters shared by gossip posts and replies. */
@Embeddable
public class Reactions {

    public static final java.util.List<String> KEYS = java.util.List.of("coffee", "fire", "laugh", "heart", "wow");

    @Column(name = "react_coffee", nullable = false)
    private int coffee;

    @Column(name = "react_fire", nullable = false)
    private int fire;

    @Column(name = "react_laugh", nullable = false)
    private int laugh;

    @Column(name = "react_heart", nullable = false)
    private int heart;

    @Column(name = "react_wow", nullable = false)
    private int wow;

    public Reactions() {
    }

    /** Adds +1 or -1 to one counter (never below zero). Returns false for unknown keys. */
    public boolean change(String key, int delta) {
        int step = delta >= 0 ? 1 : -1;
        switch (key == null ? "" : key) {
            case "coffee" -> coffee = Math.max(0, coffee + step);
            case "fire" -> fire = Math.max(0, fire + step);
            case "laugh" -> laugh = Math.max(0, laugh + step);
            case "heart" -> heart = Math.max(0, heart + step);
            case "wow" -> wow = Math.max(0, wow + step);
            default -> {
                return false;
            }
        }
        return true;
    }

    public int getCoffee() { return coffee; }
    public int getFire() { return fire; }
    public int getLaugh() { return laugh; }
    public int getHeart() { return heart; }
    public int getWow() { return wow; }
}


package com.demo.coffee.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "coffee_recommendations")
public class CoffeeRecommendation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String mood;

    private String temperature;

    @Column(columnDefinition = "TEXT")
    private String recommendation;

    private LocalDateTime createdAt;

    // ---- Optional extras (nullable, added by ddl-auto=update; old rows keep working) ----

    /** Anonymous nickname shown on the recipe card and in memory lane. Never the user's story. */
    @Column(length = 60)
    private String nickname;

    /** "mood" or "song". Null for rows created before this column existed. */
    @Column(length = 10)
    private String source;

    @Column(length = 200)
    private String songTitle;

    @Column(length = 200)
    private String songArtist;

    @Column(length = 500)
    private String coverUrl;

    @Column(length = 500)
    private String previewUrl;

    // Default constructor
    public CoffeeRecommendation() {
    }

    // Constructor
    public CoffeeRecommendation(
            String mood,
            String temperature,
            String recommendation) {

        this.mood = mood;
        this.temperature = temperature;
        this.recommendation = recommendation;
        this.createdAt = LocalDateTime.now();
        this.source = "mood";
    }

    public CoffeeRecommendation withNickname(String nickname) {
        this.nickname = nickname;
        return this;
    }

    public CoffeeRecommendation withSong(String title, String artist, String coverUrl, String previewUrl) {
        this.source = "song";
        this.songTitle = title;
        this.songArtist = artist;
        this.coverUrl = coverUrl;
        this.previewUrl = previewUrl;
        return this;
    }

    // Getters

    public Long getId() {
        return id;
    }

    public String getMood() {
        return mood;
    }

    public String getTemperature() {
        return temperature;
    }

    public String getRecommendation() {
        return recommendation;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public String getNickname() {
        return nickname;
    }

    public String getSource() {
        return source;
    }

    public String getSongTitle() {
        return songTitle;
    }

    public String getSongArtist() {
        return songArtist;
    }

    public String getCoverUrl() {
        return coverUrl;
    }

    public String getPreviewUrl() {
        return previewUrl;
    }
}

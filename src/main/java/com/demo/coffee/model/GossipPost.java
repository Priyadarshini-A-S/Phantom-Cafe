package com.demo.coffee.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/** An anonymous post in the Ghost Café gossip corner. */
@Entity
@Table(name = "gossip_posts")
public class GossipPost {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 40)
    private String alias;

    @Column(nullable = false, length = 600)
    private String content;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    @Embedded
    private Reactions reactions = new Reactions();

    protected GossipPost() {
    }

    public GossipPost(String alias, String content) {
        this.alias = alias;
        this.content = content;
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public String getAlias() { return alias; }
    public String getContent() { return content; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public Reactions getReactions() {
        if (reactions == null) {
            reactions = new Reactions();
        }
        return reactions;
    }
}

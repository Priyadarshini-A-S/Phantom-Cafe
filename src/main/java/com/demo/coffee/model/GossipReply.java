package com.demo.coffee.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/** An anonymous reply to a gossip post. */
@Entity
@Table(name = "gossip_replies", indexes = @Index(name = "idx_gossip_reply_post", columnList = "postId"))
public class GossipReply {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long postId;

    @Column(nullable = false, length = 40)
    private String alias;

    @Column(nullable = false, length = 400)
    private String content;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    @Embedded
    private Reactions reactions = new Reactions();

    protected GossipReply() {
    }

    public GossipReply(Long postId, String alias, String content) {
        this.postId = postId;
        this.alias = alias;
        this.content = content;
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public Long getPostId() { return postId; }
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

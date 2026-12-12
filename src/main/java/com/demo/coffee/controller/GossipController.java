package com.demo.coffee.controller;

import com.demo.coffee.model.GossipPost;
import com.demo.coffee.model.GossipReply;
import com.demo.coffee.model.Reactions;
import com.demo.coffee.repository.GossipPostRepository;
import com.demo.coffee.repository.GossipReplyRepository;
import com.demo.coffee.service.AliasGenerator;
import com.demo.coffee.service.GossipGuard;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Ghost Café: anonymous gossip posts, replies and emoji reactions. */
@RestController
@RequestMapping("/api/gossip")
public class GossipController {

    private static final int MAX_POST = 280;
    private static final int MAX_REPLY = 200;

    private final GossipPostRepository posts;
    private final GossipReplyRepository replies;
    private final AliasGenerator aliases;
    private final GossipGuard guard;

    public GossipController(GossipPostRepository posts, GossipReplyRepository replies,
                            AliasGenerator aliases, GossipGuard guard) {
        this.posts = posts;
        this.replies = replies;
        this.aliases = aliases;
        this.guard = guard;
    }

    // ---------- DTOs ----------
    public record AliasResponse(String alias) { }
    public record WriteRequest(String alias, String content) { }
    public record ReactRequest(String reaction, Boolean active) { }
    public record ReplyView(Long id, String alias, String content, LocalDateTime createdAt, Reactions reactions) { }
    public record PostView(Long id, String alias, String content, LocalDateTime createdAt,
                           Reactions reactions, List<ReplyView> replies) { }

    // ---------- Endpoints ----------
    @GetMapping("/alias")
    public AliasResponse alias() {
        return new AliasResponse(aliases.next());
    }

    @GetMapping("/posts")
    public List<PostView> latest() {
        List<GossipPost> recent = posts.findTop50ByOrderByCreatedAtDescIdDesc();
        if (recent.isEmpty()) {
            return List.of();
        }
        Map<Long, List<ReplyView>> byPost = new LinkedHashMap<>();
        for (GossipPost p : recent) {
            byPost.put(p.getId(), new ArrayList<>());
        }
        for (GossipReply r : replies.findByPostIdInOrderByCreatedAtAscIdAsc(byPost.keySet())) {
            byPost.get(r.getPostId()).add(toView(r));
        }
        List<PostView> result = new ArrayList<>();
        for (GossipPost p : recent) {
            result.add(toView(p, byPost.get(p.getId())));
        }
        return result;
    }

    @PostMapping("/posts")
    @ResponseStatus(HttpStatus.CREATED)
    public PostView create(@RequestBody WriteRequest body, HttpServletRequest http) {
        rateLimit(http, 4);
        String content = guard.clean(body == null ? null : body.content(), MAX_POST);
        if (content == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Write between 1 and " + MAX_POST + " characters.");
        }
        GossipPost saved = posts.save(new GossipPost(safeAlias(body.alias()), content));
        return toView(saved, List.of());
    }

    @PostMapping("/posts/{id}/replies")
    @ResponseStatus(HttpStatus.CREATED)
    public ReplyView reply(@PathVariable Long id, @RequestBody WriteRequest body, HttpServletRequest http) {
        rateLimit(http, 8);
        if (!posts.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "That gossip has vanished.");
        }
        if (replies.countByPostId(id) >= 100) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This thread is full. Start a new one!");
        }
        String content = guard.clean(body == null ? null : body.content(), MAX_REPLY);
        if (content == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Write between 1 and " + MAX_REPLY + " characters.");
        }
        return toView(replies.save(new GossipReply(id, safeAlias(body.alias()), content)));
    }

    @PostMapping("/posts/{id}/reactions")
    @Transactional
    public Reactions reactToPost(@PathVariable Long id, @RequestBody ReactRequest body, HttpServletRequest http) {
        rateLimit(http, 40);
        GossipPost post = posts.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "That gossip has vanished."));
        applyReaction(post.getReactions(), body);
        return posts.save(post).getReactions();
    }

    @PostMapping("/replies/{id}/reactions")
    @Transactional
    public Reactions reactToReply(@PathVariable Long id, @RequestBody ReactRequest body, HttpServletRequest http) {
        rateLimit(http, 40);
        GossipReply reply = replies.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "That reply has vanished."));
        applyReaction(reply.getReactions(), body);
        return replies.save(reply).getReactions();
    }

    /** Sends the friendly reason ("Whoa, slow down!") to the page as {"message": ...}. */
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> friendlyError(ResponseStatusException e) {
        String reason = e.getReason() == null ? "Something went wrong at the café." : e.getReason();
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("message", reason));
    }

    // ---------- Helpers ----------
    private void applyReaction(Reactions reactions, ReactRequest body) {
        String key = body == null ? null : body.reaction();
        boolean active = body == null || body.active() == null || body.active();
        if (!reactions.change(key, active ? 1 : -1)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Unknown reaction. Use one of " + Reactions.KEYS + ".");
        }
    }

    private String safeAlias(String requested) {
        return aliases.isValid(requested) ? requested : aliases.next();
    }

    private void rateLimit(HttpServletRequest http, int perMinute) {
        String visitor = http == null ? "?" : http.getRemoteAddr();
        if (!guard.allow(visitor + ":" + perMinute, perMinute)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Whoa, slow down! Sip your coffee and try again in a minute.");
        }
    }

    private static ReplyView toView(GossipReply r) {
        return new ReplyView(r.getId(), r.getAlias(), r.getContent(), r.getCreatedAt(), r.getReactions());
    }

    private static PostView toView(GossipPost p, List<ReplyView> replyViews) {
        return new PostView(p.getId(), p.getAlias(), p.getContent(), p.getCreatedAt(), p.getReactions(), replyViews);
    }
}

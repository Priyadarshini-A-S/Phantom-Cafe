package com.demo.coffee.controller;

import com.demo.coffee.model.CoffeeRecommendation;
import com.demo.coffee.repository.CoffeeRepository;
import com.demo.coffee.service.MusicLookupService;
import com.demo.coffee.service.MusicLookupService.TrackInfo;
import com.demo.coffee.service.NicknameService;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Optional;

/** "Brew by song": a song goes in, a coffee that matches its sound comes out. */
@RestController
public class SongController {

    private final ChatClient chatClient;
    private final CoffeeRepository coffeeRepository;
    private final MusicLookupService music;
    private final NicknameService nicknameService;

    public SongController(ChatClient.Builder builder,
                          CoffeeRepository coffeeRepository,
                          MusicLookupService music,
                          NicknameService nicknameService) {
        this.chatClient = builder.build();
        this.coffeeRepository = coffeeRepository;
        this.music = music;
        this.nicknameService = nicknameService;
    }

    /** Live suggestions while typing (title, artist, cover). */
    @GetMapping("/api/music/search")
    public List<TrackInfo> search(@RequestParam("q") String query) {
        return music.search(query, 5);
    }

    /** Diagnostics: can the server reach the music providers? Shows only status, never secrets. */
    @GetMapping("/api/music/status")
    public List<MusicLookupService.ProviderStatus> musicStatus() {
        return music.status();
    }

    public record SongBrewRequest(String song, Long trackId, String provider, String temperature) {
    }

    public record SongBrewResponse(Long id, String nickname, String recommendation, TrackInfo track) {
    }

    @PostMapping("/coffee/song")
    public SongBrewResponse brewFromSong(@RequestBody SongBrewRequest request) {
        String song = request == null ? "" : NicknameService.clean(request.song(), 120);
        if (song.length() < 2 && (request == null || request.trackId() == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Type a song name first.");
        }
        String temperature = request.temperature() == null || request.temperature().isBlank()
                ? "any" : NicknameService.clean(request.temperature(), 20);

        Optional<TrackInfo> found = request.trackId() != null
                ? music.byId(request.provider(), request.trackId())
                : music.find(song);
        TrackInfo track = found.orElse(null);

        String songFacts = track == null
                ? "Song (not found in the music catalogue, use only what the customer typed): " + song
                : """
                  Title: %s
                  Artist: %s
                  Album: %s
                  Genres: %s
                  Tempo: %s
                  Length: %s
                  Released: %s
                  """.formatted(
                        track.title(),
                        track.artist(),
                        orUnknown(track.album()),
                        track.genres().isEmpty() ? "unknown" : String.join(", ", track.genres()),
                        track.bpm() == null ? "unknown (judge it from the genre and the song's reputation)" : track.bpm() + " BPM",
                        track.durationSec() > 0 ? (track.durationSec() / 60) + "m " + (track.durationSec() % 60) + "s" : "unknown",
                        orUnknown(track.releaseDate()));

        String response = chatClient.prompt()
                .system("""
                        You are Coffee Barista, a funny and creative Bengaluru coffee expert
                        who also runs the café's record player.

                        Turn the customer's song into ONE unique coffee.
                        Use the song's energy: tempo (slow = mellow, fast = strong and bright),
                        genre, era and the feeling the song is known for. Respect the temperature preference.
                        Never quote song lyrics.

                        Add Bengaluru humour and coffee emojis. Keep it engaging and concise.

                        Format the answer exactly like this (plain Markdown):
                        # <Creative coffee name inspired by the song>
                        ## Ingredients
                        - item
                        ## Why it matches the song
                        A few sentences connecting the taste to the music.
                        ## How to make it
                        1. step
                        """)
                .user("""
                        %s
                        Coffee preference: %s
                        """.formatted(songFacts, temperature))
                .call()
                .content();

        String title = track != null ? track.title() : song;
        String artist = track != null ? track.artist() : null;
        String nickname = nicknameService.generate("music",
                "Listening to a " + (track != null && !track.genres().isEmpty() ? track.genres().get(0) : "") + " song");

        CoffeeRecommendation saved = coffeeRepository.save(
                new CoffeeRecommendation("music", temperature, response)
                        .withNickname(nickname)
                        .withSong(title, artist,
                                track != null ? track.coverUrl() : null,
                                track != null ? track.previewUrl() : null));

        return new SongBrewResponse(saved.getId(), nickname, response, track);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> friendlyError(ResponseStatusException e) {
        String reason = e.getReason() == null ? "Something went wrong at the café." : e.getReason();
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("message", reason));
    }

    private static String orUnknown(String value) {
        return value == null || value.isBlank() ? "unknown" : value;
    }
}

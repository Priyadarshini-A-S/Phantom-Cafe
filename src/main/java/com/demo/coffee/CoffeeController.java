
package com.demo.coffee;

import com.demo.coffee.model.CoffeeRecommendation;
import com.demo.coffee.repository.CoffeeRepository;
import com.demo.coffee.service.NicknameService;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/coffee")
public class CoffeeController {

        /** Header carrying the id of the row that was just saved (body stays plain text). */
        public static final String RECOMMENDATION_ID_HEADER = "X-Recommendation-Id";

        private static final int MAX_MOOD_LENGTH = 40;

        private final ChatClient chatClient;
        private final CoffeeRepository coffeeRepository;
        private final NicknameService nicknameService;

        public CoffeeController(
                        ChatClient.Builder builder,
                        CoffeeRepository coffeeRepository,
                        NicknameService nicknameService) {

                this.chatClient = builder.build();
                this.coffeeRepository = coffeeRepository;
                this.nicknameService = nicknameService;
        }

        /**
         * Original endpoint, same parameters and same plain-text body as before.
         * Optional "nickname" (already generated, anonymous) is stored with the row.
         * The saved row's id is exposed in the X-Recommendation-Id header.
         */
        @GetMapping
        public ResponseEntity<String> recommend(
                        @RequestParam(defaultValue = "sleepy") String mood,
                        @RequestParam(defaultValue = "any") String temperature,
                        @RequestParam(required = false) String nickname) {

                // Generate recommendation using Gemini
                String response = chatClient.prompt()
                                .system("""
                                                You are Coffee Barista, a funny and creative Bengaluru coffee expert.

                                                Recommend one unique coffee based on the customer's mood
                                                and temperature preference.

                                                Include:
                                                1. Creative coffee name
                                                2. Ingredients
                                                3. Why it matches the mood
                                                4. Short preparation instructions

                                                Add Bengaluru humour and coffee emojis.
                                                Keep the response engaging and concise.

                                                Format the answer exactly like this (plain Markdown):
                                                # <Creative coffee name>
                                                ## Ingredients
                                                - item
                                                ## Why it matches your mood
                                                A few sentences.
                                                ## How to make it
                                                1. step
                                                """)
                                .user("""
                                                Customer mood: %s
                                                Coffee preference: %s
                                                """.formatted(mood, temperature))
                                .call()
                                .content();

                // Save recommendation in MySQL (nickname only if it passes the same safety filter)
                String safeNickname = NicknameService.sanitizeNickname(nickname, "");
                CoffeeRecommendation recommendation = new CoffeeRecommendation(
                                mood,
                                temperature,
                                response).withNickname(safeNickname);

                CoffeeRecommendation saved = coffeeRepository.save(recommendation);

                // Return original Gemini response (plus the new row id as a header)
                ResponseEntity.BodyBuilder ok = ResponseEntity.ok();
                if (saved != null && saved.getId() != null) {
                        ok.header(RECOMMENDATION_ID_HEADER, String.valueOf(saved.getId()))
                                        .header("Access-Control-Expose-Headers", RECOMMENDATION_ID_HEADER);
                }
                return ok.body(response);
        }

        /**
         * "Spill the beans": turns an OPTIONAL, private note into a short anonymous nickname.
         * The note is sent in the POST body (never in a URL), is never saved and never logged.
         */
        @PostMapping("/nickname")
        public NicknameResponse nickname(@RequestBody(required = false) NicknameRequest request) {
                String mood = NicknameService.clean(request == null ? null : request.mood(), MAX_MOOD_LENGTH);
                String story = request == null ? null : request.story();
                return new NicknameResponse(nicknameService.generate(mood, story));
        }

        public record NicknameRequest(String mood, String story) {
        }

        public record NicknameResponse(String nickname) {
        }
}

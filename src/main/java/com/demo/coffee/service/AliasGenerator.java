package com.demo.coffee.service;

import org.springframework.stereotype.Component;

import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Random anonymous usernames like "SleepyMocha42".
 * The server only accepts aliases this generator could have produced,
 * so nobody can post as a real name or an offensive handle.
 */
@Component
public class AliasGenerator {

    static final List<String> ADJECTIVES = List.of(
            "Sleepy", "Sneaky", "Frothy", "Cosy", "Jittery", "Mellow", "Spicy", "Dreamy", "Bubbly",
            "Grumpy", "Sunny", "Moody", "Toasty", "Fizzy", "Velvet", "Midnight", "Lazy", "Zesty",
            "Wobbly", "Chirpy", "Misty", "Caramel", "Hazy", "Peppy");

    static final List<String> NOUNS = List.of(
            "Mocha", "Latte", "Bean", "Espresso", "Cortado", "Frappe", "Cappuccino", "Macchiato",
            "Croissant", "Biscotti", "Muffin", "Decoction", "Filter", "Ghost", "Teaspoon", "Saucer",
            "Drizzle", "Crema", "Barista", "Cookie");

    private static final Pattern SHAPE = Pattern.compile("^([A-Z][a-z]+)([A-Z][a-z]+)(\\d{1,2})$");

    public String next() {
        ThreadLocalRandom r = ThreadLocalRandom.current();
        return ADJECTIVES.get(r.nextInt(ADJECTIVES.size()))
                + NOUNS.get(r.nextInt(NOUNS.size()))
                + (r.nextInt(99) + 1);
    }

    public boolean isValid(String alias) {
        if (alias == null || alias.length() > 40) {
            return false;
        }
        Matcher m = SHAPE.matcher(alias);
        return m.matches() && ADJECTIVES.contains(m.group(1)) && NOUNS.contains(m.group(2));
    }
}

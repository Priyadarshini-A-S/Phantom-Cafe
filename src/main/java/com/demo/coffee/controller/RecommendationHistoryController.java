
package com.demo.coffee.controller;

import com.demo.coffee.model.CoffeeRecommendation;
import com.demo.coffee.repository.CoffeeRepository;

import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/recommendations")
@CrossOrigin
public class RecommendationHistoryController {

    private final CoffeeRepository repository;

    public RecommendationHistoryController(
            CoffeeRepository repository) {
        this.repository = repository;
    }

    // Get all previous recommendations (newest first)
    @GetMapping
    public List<CoffeeRecommendation> getAllRecommendations() {
        return repository.findAll(
                Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
    }

    // Get one recommendation by ID (404 instead of 500 when it does not exist)
    @GetMapping("/{id}")
    public CoffeeRecommendation getRecommendation(
            @PathVariable Long id) {

        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Recommendation not found"));
    }
}

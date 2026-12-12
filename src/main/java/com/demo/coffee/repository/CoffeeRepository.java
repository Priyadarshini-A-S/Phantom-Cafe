
package com.demo.coffee.repository;

import com.demo.coffee.model.CoffeeRecommendation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CoffeeRepository
                extends JpaRepository<CoffeeRecommendation, Long> {

}

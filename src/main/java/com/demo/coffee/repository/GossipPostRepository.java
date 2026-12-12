package com.demo.coffee.repository;

import com.demo.coffee.model.GossipPost;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GossipPostRepository extends JpaRepository<GossipPost, Long> {

    List<GossipPost> findTop50ByOrderByCreatedAtDescIdDesc();
}

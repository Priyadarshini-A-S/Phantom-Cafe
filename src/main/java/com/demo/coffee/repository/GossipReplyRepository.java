package com.demo.coffee.repository;

import com.demo.coffee.model.GossipReply;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface GossipReplyRepository extends JpaRepository<GossipReply, Long> {

    List<GossipReply> findByPostIdInOrderByCreatedAtAscIdAsc(Collection<Long> postIds);

    long countByPostId(Long postId);
}

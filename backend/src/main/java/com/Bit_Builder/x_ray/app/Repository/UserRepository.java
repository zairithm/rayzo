package com.Bit_Builder.x_ray.app.Repository;

import com.Bit_Builder.x_ray.app.entity.User;
import com.Bit_Builder.x_ray.app.enums.Role;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends MongoRepository<User, String> {
    Optional<User> findByEmail(String email);
    Optional<User> findByEmailVerifyTokenHash(String tokenHash);
    List<User> findByRole(Role role);
    long countByRole(Role role);
}

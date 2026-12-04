package com.Bit_Builder.x_ray.app;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.test.context.SpringBootTest;

/** Full context start - needs a MongoDB replica set, so it only runs when MONGODB_URI is set. */
@SpringBootTest(properties = {
        "jwt.secret=test-secret-test-secret-test-secret-123456",
        "blockchain.enabled=false"
})
@EnabledIfEnvironmentVariable(named = "MONGODB_URI", matches = ".+")
class ApplicationTests {

    @Test
    void contextLoads() {
    }
}

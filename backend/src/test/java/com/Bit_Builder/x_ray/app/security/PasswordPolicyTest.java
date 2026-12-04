package com.Bit_Builder.x_ray.app.security;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class PasswordPolicyTest {

    @Test
    void acceptsAGoodPassword() {
        assertDoesNotThrow(() -> PasswordPolicy.check("lungs2024x", "riya@example.com"));
    }

    @Test
    void rejectsWeakPasswords() {
        assertThrows(IllegalArgumentException.class, () -> PasswordPolicy.check("short1", "a@b.co"));
        assertThrows(IllegalArgumentException.class, () -> PasswordPolicy.check("onlyletters", "a@b.co"));
        assertThrows(IllegalArgumentException.class, () -> PasswordPolicy.check("12345678", "a@b.co"));
        assertThrows(IllegalArgumentException.class, () -> PasswordPolicy.check("x".repeat(73) + "1", "a@b.co"));
        assertThrows(IllegalArgumentException.class, () -> PasswordPolicy.check("riyasharma1", "riyasharma@example.com"));
        assertThrows(IllegalArgumentException.class, () -> PasswordPolicy.check(null, "a@b.co"));
    }

    @Test
    void validatesAndNormalisesEmail() {
        assertEquals("riya@example.com", PasswordPolicy.normalizeEmail("  Riya@Example.COM "));
        assertDoesNotThrow(() -> PasswordPolicy.checkEmail("riya@example.com"));
        assertThrows(IllegalArgumentException.class, () -> PasswordPolicy.checkEmail("riya@"));
        assertThrows(IllegalArgumentException.class, () -> PasswordPolicy.checkEmail("no spaces@x.com"));
        assertThrows(IllegalArgumentException.class, () -> PasswordPolicy.checkEmail(null));
    }
}

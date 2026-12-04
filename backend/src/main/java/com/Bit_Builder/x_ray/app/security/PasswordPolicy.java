package com.Bit_Builder.x_ray.app.security;

import java.util.Locale;
import java.util.regex.Pattern;

/** Password and e-mail rules for registration. Messages are shown to the user as-is. */
public final class PasswordPolicy {

    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");
    private static final Pattern LETTER = Pattern.compile("[A-Za-z]");
    private static final Pattern DIGIT = Pattern.compile("[0-9]");

    private PasswordPolicy() {}

    public static String normalizeEmail(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }

    public static void checkEmail(String email) {
        if (email == null || email.length() > 254 || !EMAIL.matcher(email).matches()) {
            throw new IllegalArgumentException("Please enter a valid e-mail address");
        }
    }

    /** At least 8 characters (max 72, the bcrypt limit), one letter and one digit, not the e-mail. */
    public static void check(String password, String email) {
        if (password == null || password.length() < 8) {
            throw new IllegalArgumentException("Password must be at least 8 characters");
        }
        if (password.length() > 72) {
            throw new IllegalArgumentException("Password must be at most 72 characters");
        }
        if (!LETTER.matcher(password).find() || !DIGIT.matcher(password).find()) {
            throw new IllegalArgumentException("Password must contain at least one letter and one number");
        }
        if (email != null) {
            String local = email.split("@")[0];
            if (password.equalsIgnoreCase(email) || (local.length() >= 4 && password.toLowerCase(Locale.ROOT).contains(local.toLowerCase(Locale.ROOT)))) {
                throw new IllegalArgumentException("Password must not contain your e-mail name");
            }
        }
    }
}

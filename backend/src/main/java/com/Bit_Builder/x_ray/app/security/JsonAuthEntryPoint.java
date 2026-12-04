package com.Bit_Builder.x_ray.app.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;

/**
 * 401 for a missing / expired / invalid token (so the frontend can refresh or log out),
 * 403 when the user is logged in but has the wrong role.
 */
@Component
public class JsonAuthEntryPoint implements AuthenticationEntryPoint, AccessDeniedHandler {

    public static final String TOKEN_ERROR_ATTR = "rayzo.tokenError";

    private static void write(HttpServletResponse response, int status, String code, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write("{\"code\":\"" + code + "\",\"message\":\"" + message + "\"}");
    }

    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response, AuthenticationException e) throws IOException {
        Object err = request.getAttribute(TOKEN_ERROR_ATTR);
        if ("expired".equals(err)) {
            write(response, 401, "TOKEN_EXPIRED", "Your session has expired. Please log in again.");
        } else if (err != null) {
            write(response, 401, "TOKEN_INVALID", "Invalid session. Please log in again.");
        } else {
            write(response, 401, "UNAUTHENTICATED", "Please log in to continue.");
        }
    }

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response, AccessDeniedException e) throws IOException {
        write(response, 403, "FORBIDDEN", "You do not have access to this resource.");
    }
}

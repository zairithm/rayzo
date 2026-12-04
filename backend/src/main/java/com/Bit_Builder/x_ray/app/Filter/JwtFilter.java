package com.Bit_Builder.x_ray.app.Filter;

import com.Bit_Builder.x_ray.app.security.JsonAuthEntryPoint;
import com.Bit_Builder.x_ray.app.utils.JwtUtil;
import io.jsonwebtoken.ExpiredJwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
public class JwtFilter extends OncePerRequestFilter {
    @Autowired
    private UserDetailsService userDetailsService;

    @Autowired
    private JwtUtil jwtUtil;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String jwt = header.substring(7);
            try {
                String email = jwtUtil.extractEmail(jwt);
                UserDetails userDetails = userDetailsService.loadUserByUsername(email);
                if (jwtUtil.validateToken(jwt, userDetails)) {
                    UsernamePasswordAuthenticationToken auth =
                            new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
                    auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                } else {
                    request.setAttribute(JsonAuthEntryPoint.TOKEN_ERROR_ATTR, "invalid");
                }
            } catch (ExpiredJwtException e) {
                // the entry point answers 401 TOKEN_EXPIRED, the frontend then uses its refresh token
                request.setAttribute(JsonAuthEntryPoint.TOKEN_ERROR_ATTR, "expired");
            } catch (Exception e) {
                // malformed / tampered token or unknown user -> unauthenticated
                request.setAttribute(JsonAuthEntryPoint.TOKEN_ERROR_ATTR, "invalid");
            }
        }
        filterChain.doFilter(request, response);
    }
}

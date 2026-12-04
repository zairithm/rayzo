package com.Bit_Builder.x_ray.app.security;

import com.Bit_Builder.x_ray.app.exception.TooManyRequestsException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Named limiters used by the auth, upload and public endpoints. */
@Component
public class RateLimits {

    private final RateLimiter loginPerIp;
    private final RateLimiter failedLoginPerEmail;
    private final RateLimiter registerPerIp;
    private final RateLimiter uploadPerUser;
    private final RateLimiter publicPerIp;

    public RateLimits(@Value("${rate-limit.login-per-ip:20}") int loginPerIp,
                      @Value("${rate-limit.failed-login-per-email:5}") int failedPerEmail,
                      @Value("${rate-limit.register-per-ip:10}") int registerPerIp,
                      @Value("${rate-limit.upload-per-user:15}") int uploadPerUser,
                      @Value("${rate-limit.public-per-ip:60}") int publicPerIp) {
        this.loginPerIp = new RateLimiter(loginPerIp, 15 * 60_000L);
        this.failedLoginPerEmail = new RateLimiter(failedPerEmail, 15 * 60_000L);
        this.registerPerIp = new RateLimiter(registerPerIp, 60 * 60_000L);
        this.uploadPerUser = new RateLimiter(uploadPerUser, 60 * 60_000L);
        this.publicPerIp = new RateLimiter(publicPerIp, 60_000L);
    }

    /** Client IP behind Render / Vercel proxies (first X-Forwarded-For hop). */
    public static String clientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) return xff.split(",")[0].trim();
        return request.getRemoteAddr();
    }

    private static void enforce(long wait, String what) {
        if (wait > 0) {
            long minutes = (wait + 59) / 60;
            throw new TooManyRequestsException(
                    "Too many " + what + ". Please try again in " + (wait < 60 ? wait + " seconds" : minutes + " minutes") + ".", wait);
        }
    }

    public void login(String ip, String email) {
        enforce(failedLoginPerEmail.blockedFor("e:" + email), "failed login attempts for this account");
        enforce(loginPerIp.tryAcquire("ip:" + ip), "login attempts");
    }

    public void loginFailed(String email) {
        failedLoginPerEmail.tryAcquire("e:" + email);
    }

    public void loginSucceeded(String email) {
        failedLoginPerEmail.reset("e:" + email);
    }

    public void register(String ip) {
        enforce(registerPerIp.tryAcquire("ip:" + ip), "sign-ups from this network");
    }

    public void upload(String email) {
        enforce(uploadPerUser.tryAcquire("u:" + email), "uploads");
    }

    public void publicVerify(String ip) {
        enforce(publicPerIp.tryAcquire("ip:" + ip), "verification requests");
    }

    @Scheduled(fixedDelay = 10 * 60_000L)
    public void cleanup() {
        loginPerIp.cleanup();
        failedLoginPerEmail.cleanup();
        registerPerIp.cleanup();
        uploadPerUser.cleanup();
        publicPerIp.cleanup();
    }
}

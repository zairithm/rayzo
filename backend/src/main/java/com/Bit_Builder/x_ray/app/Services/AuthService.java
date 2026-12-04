package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Dto.LoginRequest;
import com.Bit_Builder.x_ray.app.Dto.LoginResponse;
import com.Bit_Builder.x_ray.app.Dto.RegisterRequest;
import com.Bit_Builder.x_ray.app.Repository.DoctorRepository;
import com.Bit_Builder.x_ray.app.Repository.PatientRepository;
import com.Bit_Builder.x_ray.app.Repository.RefreshTokenRepository;
import com.Bit_Builder.x_ray.app.Repository.UserRepository;
import com.Bit_Builder.x_ray.app.entity.Doctor;
import com.Bit_Builder.x_ray.app.entity.Patient;
import com.Bit_Builder.x_ray.app.entity.RefreshToken;
import com.Bit_Builder.x_ray.app.entity.User;
import com.Bit_Builder.x_ray.app.enums.NotificationType;
import com.Bit_Builder.x_ray.app.enums.Role;
import com.Bit_Builder.x_ray.app.enums.VerificationStatus;
import com.Bit_Builder.x_ray.app.exception.UnauthorizedException;
import com.Bit_Builder.x_ray.app.security.PasswordPolicy;
import com.Bit_Builder.x_ray.app.security.RateLimits;
import com.Bit_Builder.x_ray.app.utils.JwtUtil;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

@Service
@Slf4j
public class AuthService {

    private static final Pattern LICENCE = Pattern.compile("^[A-Za-z0-9][A-Za-z0-9/\\-. ]{3,29}$");
    private static final SecureRandom RANDOM = new SecureRandom();

    @Autowired
    private UserRepository userRepository;
    @Autowired
    private DoctorRepository doctorRepository;
    @Autowired
    private PatientRepository patientRepository;
    @Autowired
    private RefreshTokenRepository refreshTokenRepository;
    @Autowired
    private JwtUtil jwtUtil;
    @Autowired
    private BCryptPasswordEncoder passwordEncoder;
    @Autowired
    private NotificationService notificationService;
    @Autowired
    private RateLimits rateLimits;

    @Value("${jwt.refresh-expiration:604800000}")
    private long refreshExpiration;

    /** Demo convenience: skip the admin licence check (keep false in production). */
    @Value("${rayzo.doctors.auto-approve:false}")
    private boolean autoApproveDoctors;

    /** Require a confirmed e-mail before login. Only effective when mail sending is configured. */
    @Value("${rayzo.mail.verify-email:true}")
    private boolean verifyEmail;

    // a real bcrypt hash, so unknown e-mails cost the same time as wrong passwords
    private volatile String dummyHash;

    private String dummyHash() {
        if (dummyHash == null) dummyHash = passwordEncoder.encode(randomToken());
        return dummyHash;
    }

    private static String randomToken() {
        byte[] b = new byte[32];
        RANDOM.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    @Transactional
    public Map<String, Object> register(RegisterRequest request) {
        String email = PasswordPolicy.normalizeEmail(request.getEmail());
        PasswordPolicy.checkEmail(email);
        PasswordPolicy.check(request.getPassword(), email);
        String fullName = request.getFullName() == null ? "" : request.getFullName().trim();
        if (fullName.length() < 2 || fullName.length() > 80) {
            throw new IllegalArgumentException("Please enter your full name (2-80 characters)");
        }
        if (request.getRole() != Role.DOCTOR && request.getRole() != Role.PATIENT) {
            throw new IllegalArgumentException("Choose whether you are a patient or a doctor");
        }
        if (userRepository.findByEmail(email).isPresent()) {
            throw new IllegalArgumentException("An account with this e-mail already exists");
        }
        String licence = null;
        if (request.getRole() == Role.DOCTOR) {
            licence = request.getLicenceNumber() == null ? "" : request.getLicenceNumber().trim();
            if (!LICENCE.matcher(licence).matches()) {
                throw new IllegalArgumentException("Enter a valid medical licence / registration number (4-30 letters, digits, / - .)");
            }
            if (doctorRepository.existsByLicenceNumberIgnoreCase(licence)) {
                throw new IllegalArgumentException("This licence number is already registered");
            }
        } else if (request.getAge() < 0 || request.getAge() > 130) {
            throw new IllegalArgumentException("Please enter a valid age");
        }

        boolean needsEmailVerification = verifyEmail && notificationService.mailEnabled();
        String verifyToken = needsEmailVerification ? randomToken() : null;

        User user = new User();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(request.getRole());
        user.setCreatedAt(LocalDateTime.now());
        user.setEmailVerified(!needsEmailVerification);
        if (needsEmailVerification) {
            user.setEmailVerifyTokenHash(BlockchainService.sha256(verifyToken));
            user.setEmailVerifyExpiresAt(LocalDateTime.now().plusHours(48));
        }
        User savedUser = userRepository.save(user);

        boolean pendingApproval = false;
        if (request.getRole() == Role.DOCTOR) {
            Doctor doctor = new Doctor();
            doctor.setUserId(savedUser.getId());
            doctor.setSpecialization(request.getSpecialization());
            doctor.setLicenceNumber(licence);
            doctor.setHospitalName(request.getHospitalName());
            doctor.setExperience(Math.max(0, request.getExperience()));
            doctor.setPhone(request.getPhone());
            doctor.setVerificationStatus(autoApproveDoctors ? VerificationStatus.APPROVED : VerificationStatus.PENDING);
            if (autoApproveDoctors) doctor.setVerifiedAt(LocalDateTime.now());
            doctorRepository.save(doctor);
            pendingApproval = !autoApproveDoctors;
            if (pendingApproval) {
                notificationService.notifyAdmins(NotificationType.DOCTOR_PENDING, "Doctor awaiting verification",
                        "Dr. " + fullName + " registered with licence " + licence + ".", "/admin");
            }
        } else {
            Patient patient = new Patient();
            patient.setUserId(savedUser.getId());
            patient.setAge(request.getAge());
            patient.setGender(request.getGender());
            patient.setDob(request.getDob());
            patient.setBloodGroup(request.getBloodGroup());
            patient.setPhone(request.getPhone());
            patientRepository.save(patient);
        }

        if (needsEmailVerification) {
            notificationService.sendMail(email, "Confirm your Rayzo account",
                    "Hello " + fullName + ",\n\nPlease confirm your e-mail address to activate your Rayzo account:\n"
                            + notificationService.frontendUrl() + "/verify-email?token=" + verifyToken
                            + "\n\nThe link is valid for 48 hours. If you did not sign up, ignore this e-mail.");
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("message", needsEmailVerification
                ? "Account created. Check your inbox to confirm your e-mail."
                : "Account created.");
        result.put("emailVerificationRequired", needsEmailVerification);
        result.put("doctorPendingApproval", pendingApproval);
        return result;
    }

    public LoginResponse logIn(LoginRequest request, String ip) {
        String email = PasswordPolicy.normalizeEmail(request.getEmail());
        if (email == null || request.getPassword() == null) {
            throw new IllegalArgumentException("Enter your e-mail and password");
        }
        rateLimits.login(ip, email);

        User user = userRepository.findByEmail(email).orElse(null);
        boolean ok = passwordEncoder.matches(request.getPassword(), user == null ? dummyHash() : user.getPassword());
        if (user == null || !ok) {
            rateLimits.loginFailed(email);
            throw new UnauthorizedException("Invalid e-mail or password");
        }
        if (!user.emailIsVerified()) {
            throw new IllegalStateException("Please confirm your e-mail first - we sent you a link when you signed up.");
        }
        rateLimits.loginSucceeded(email);
        return issueTokens(user);
    }

    private LoginResponse issueTokens(User user) {
        String access = jwtUtil.generateToken(user.getEmail(), user.getRole().name());
        String refresh = randomToken();
        Date now = new Date();
        refreshTokenRepository.save(new RefreshToken(null, BlockchainService.sha256(refresh), user.getId(),
                new Date(now.getTime() + refreshExpiration), now));
        return new LoginResponse(access, user.getRole().name(), user.getFullName(), refresh,
                jwtUtil.getExpirationMillis() / 1000);
    }

    /** Exchanges a refresh token for a new access + refresh token pair (the old one is consumed). */
    public LoginResponse refresh(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            throw new UnauthorizedException("Missing refresh token");
        }
        RefreshToken stored = refreshTokenRepository.findByTokenHash(BlockchainService.sha256(refreshToken))
                .orElseThrow(() -> new UnauthorizedException("Your session has expired. Please log in again."));
        refreshTokenRepository.delete(stored);
        if (stored.getExpiresAt().before(new Date())) {
            throw new UnauthorizedException("Your session has expired. Please log in again.");
        }
        User user = userRepository.findById(stored.getUserId())
                .orElseThrow(() -> new UnauthorizedException("Account no longer exists"));
        return issueTokens(user);
    }

    public void logout(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) return;
        refreshTokenRepository.findByTokenHash(BlockchainService.sha256(refreshToken))
                .ifPresent(refreshTokenRepository::delete);
    }

    public String confirmEmail(String token) {
        if (token == null || token.isBlank()) throw new IllegalArgumentException("Missing token");
        User user = userRepository.findByEmailVerifyTokenHash(BlockchainService.sha256(token))
                .orElseThrow(() -> new IllegalArgumentException("This confirmation link is invalid or was already used."));
        if (user.getEmailVerifyExpiresAt() != null && user.getEmailVerifyExpiresAt().isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException("This confirmation link has expired. Please register again.");
        }
        user.setEmailVerified(true);
        user.setEmailVerifyTokenHash(null);
        user.setEmailVerifyExpiresAt(null);
        userRepository.save(user);
        return "E-mail confirmed. You can log in now.";
    }
}

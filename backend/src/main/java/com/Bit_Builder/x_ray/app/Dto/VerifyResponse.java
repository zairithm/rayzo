package com.Bit_Builder.x_ray.app.Dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class VerifyResponse {
    private boolean verified;          // AI report hash matches the chain
    private String message;
    private String computedHash;       // recomputed from the report stored in MongoDB
    private String storedHash;         // hash saved with the report when it was issued
    private String onChainHash;        // hash read back from the Solana account
    private String transactionHash;
    private String reportAccount;
    private String blockchainNetwork;
    private Long blockchainTimestamp;
    private Integer hashVersion;

    // original image integrity (v2 reports)
    private Boolean imageIntact;       // stored file still hashes to imageSha256

    // doctor sign-off
    private boolean signed;
    private Boolean signoffVerified;
    private String signoffMessage;
    private String signoffComputedHash;
    private String signoffOnChainHash;
    private String signoffTransactionHash;
    private String signedByName;
    private LocalDateTime signedAt;
}

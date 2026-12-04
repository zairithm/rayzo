package com.Bit_Builder.x_ray.app.Dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class VerifyResponse {
    private boolean verified;
    private String message;
    private String computedHash;   // recomputed from the report stored in MongoDB
    private String storedHash;     // hash saved with the report when it was issued
    private String onChainHash;    // hash read back from the Solana account
    private String transactionHash;
    private String reportAccount;
    private String blockchainNetwork;
    private Long blockchainTimestamp;
}

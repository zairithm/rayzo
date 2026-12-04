package com.Bit_Builder.x_ray.app.Dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * What anyone holding the QR code may see: integrity status only.
 * No findings, no probabilities, no patient name.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class PublicVerifyResponse {
    private String reportId;
    private LocalDateTime issuedAt;
    private boolean verified;
    private String message;
    private String onChainHash;
    private String transactionHash;
    private String blockchainNetwork;
    private Long blockchainTimestamp;
    private Boolean imageIntact;
    private boolean signed;
    private Boolean signoffVerified;
    private String signedByName;
    private LocalDateTime signedAt;
    private String signoffTransactionHash;
    /** ANCHORED, PENDING, FAILED or DISABLED - lets the page tell "queued" apart from "tampered". */
    private String anchorStatus;
    private String signoffAnchorStatus;
}

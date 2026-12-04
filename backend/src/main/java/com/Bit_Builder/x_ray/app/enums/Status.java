package com.Bit_Builder.x_ray.app.enums;

/**
 * Lifecycle of a report. The doctor never sets this by hand any more:
 * upload -> ANALYZED, saving a draft -> IN_REVIEW, "Sign and finalize" -> REVIEWED (locked).
 */
public enum Status {
    PENDING,      // legacy value (reports created before the AI result was attached)
    ANALYZED,     // AI has analysed it, waiting for the doctor
    IN_REVIEW,    // doctor saved a draft assessment
    REVIEWED      // doctor signed and finalized it - locked, sign-off anchored on chain
}

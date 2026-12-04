package com.Bit_Builder.x_ray.app.enums;

/** State of a hash on the blockchain. */
public enum AnchorStatus {
    ANCHORED,   // written on chain, tx signature stored
    PENDING,    // ledger was unreachable; the retry queue will try again
    FAILED,     // gave up after the maximum number of attempts
    DISABLED    // blockchain.enabled=false
}

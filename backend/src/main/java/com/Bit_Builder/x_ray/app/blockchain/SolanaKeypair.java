package com.Bit_Builder.x_ray.app.blockchain;

import java.security.*;
import java.security.interfaces.EdECPrivateKey;
import java.security.spec.EdECPrivateKeySpec;
import java.security.spec.NamedParameterSpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Arrays;
import java.util.HexFormat;

/** Ed25519 keypair in Solana format (32-byte seed + 32-byte public key), using the JDK's Ed25519 provider. */
public final class SolanaKeypair {

    // X.509 SubjectPublicKeyInfo prefix for a raw 32-byte Ed25519 public key
    private static final byte[] X509_PREFIX = HexFormat.of().parseHex("302a300506032b6570032100");

    private final PrivateKey privateKey;
    private final byte[] publicKey;

    private SolanaKeypair(PrivateKey privateKey, byte[] publicKey) {
        this.privateKey = privateKey;
        this.publicKey = publicKey;
    }

    /** New random keypair (used for each new on-chain report account). */
    public static SolanaKeypair generate() {
        try {
            KeyPair kp = KeyPairGenerator.getInstance("Ed25519").generateKeyPair();
            byte[] spki = kp.getPublic().getEncoded();
            byte[] pub = Arrays.copyOfRange(spki, spki.length - 32, spki.length);
            byte[] seed = ((EdECPrivateKey) kp.getPrivate()).getBytes()
                    .orElseThrow(() -> new IllegalStateException("Ed25519 seed not available"));
            return fromSeed(seed, pub);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    /**
     * Parses a Solana secret key: either the JSON array from ~/.config/solana/id.json
     * or a Base58 string (as exported by Phantom). Both hold 64 bytes = seed + public key.
     */
    public static SolanaKeypair fromSecret(String raw) {
        String s = raw.trim();
        byte[] secret;
        if (s.startsWith("[")) {
            String[] parts = s.substring(1, s.length() - 1).split(",");
            secret = new byte[parts.length];
            for (int i = 0; i < parts.length; i++) secret[i] = (byte) Integer.parseInt(parts[i].trim());
        } else {
            secret = Base58.decode(s);
        }
        if (secret.length != 64) {
            throw new IllegalArgumentException("Solana secret key must be 64 bytes, got " + secret.length);
        }
        SolanaKeypair kp = fromSeed(Arrays.copyOfRange(secret, 0, 32), Arrays.copyOfRange(secret, 32, 64));
        kp.checkConsistent();
        return kp;
    }

    static SolanaKeypair fromSeed(byte[] seed, byte[] publicKey) {
        try {
            PrivateKey pk = KeyFactory.getInstance("Ed25519")
                    .generatePrivate(new EdECPrivateKeySpec(NamedParameterSpec.ED25519, seed));
            return new SolanaKeypair(pk, publicKey.clone());
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    public byte[] publicKey() {
        return publicKey.clone();
    }

    public String address() {
        return Base58.encode(publicKey);
    }

    public byte[] sign(byte[] message) {
        try {
            Signature sig = Signature.getInstance("Ed25519");
            sig.initSign(privateKey);
            sig.update(message);
            return sig.sign();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    public static boolean verify(byte[] publicKey, byte[] message, byte[] signature) {
        try {
            byte[] spki = new byte[X509_PREFIX.length + 32];
            System.arraycopy(X509_PREFIX, 0, spki, 0, X509_PREFIX.length);
            System.arraycopy(publicKey, 0, spki, X509_PREFIX.length, 32);
            PublicKey pub = KeyFactory.getInstance("Ed25519").generatePublic(new X509EncodedKeySpec(spki));
            Signature sig = Signature.getInstance("Ed25519");
            sig.initVerify(pub);
            sig.update(message);
            return sig.verify(signature);
        } catch (GeneralSecurityException e) {
            return false;
        }
    }

    /** Guards against a secret whose second half is not the public key of its seed. */
    private void checkConsistent() {
        byte[] probe = "rayzo-key-check".getBytes();
        if (!verify(publicKey, probe, sign(probe))) {
            throw new IllegalArgumentException("Solana secret key is corrupt: public key does not match seed");
        }
    }
}

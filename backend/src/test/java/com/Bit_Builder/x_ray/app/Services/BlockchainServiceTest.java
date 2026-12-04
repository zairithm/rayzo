package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.entity.AiResult;
import com.Bit_Builder.x_ray.app.entity.XRayReport;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class BlockchainServiceTest {

    private final BlockchainService service = new BlockchainService();

    private static XRayReport report(Integer version) {
        AiResult ai = new AiResult();
        ai.setProbabilities(Map.of("Pneumonia", 0.82, "Effusion", 0.1, "Atelectasis", 0.2, "No Finding", 0.05));
        ai.setMaxConfidence(0.82);
        ai.setConfidenceScore(0.77);
        ai.setConfidenceLevel("High");
        ai.setTriageScore(0.61);
        ai.setPriority("HIGH");
        ai.setClinicianNote("note");
        XRayReport r = new XRayReport();
        r.setId("665f00000000000000000001");
        r.setPatientId("p1");
        r.setAiResult(ai);
        r.setHashVersion(version);
        r.setImageSha256("ab".repeat(32));
        return r;
    }

    @Test
    void v1CanonicalIsUnchangedSoOldReportsStillVerify() {
        String c = service.canonical(report(null));
        assertTrue(c.startsWith("rayzo-report-v1|665f00000000000000000001|p1|Atelectasis=0.2|Effusion=0.1|No Finding=0.05|Pneumonia=0.82|max=0.82"));
        assertFalse(c.contains("image="), "v1 must not include the image hash");
    }

    @Test
    void v2CoversTheOriginalImage() {
        XRayReport a = report(2);
        XRayReport b = report(2);
        b.setImageSha256("cd".repeat(32));
        assertTrue(service.canonical(a).endsWith("|image=" + "ab".repeat(32)));
        assertNotEquals(service.computeReportHash(a), service.computeReportHash(b));
    }

    @Test
    void reportHashChangesWhenAnAiFieldIsTampered() {
        XRayReport a = report(2);
        String before = service.computeReportHash(a);
        a.getAiResult().setPriority("LOW");
        assertNotEquals(before, service.computeReportHash(a));
    }

    @Test
    void signoffHashIsChainedAndCoversDiagnosisNotesAndSigner() {
        XRayReport r = report(2);
        r.getAiResult().setReportHash(service.computeReportHash(r));
        r.setDiagnosis("RLL pneumonia");
        r.setDoctorNotes("antibiotics");
        r.setSignedByDoctorId("d1");
        r.setSignedByName("Dr Test");
        r.setSignedByLicence("MH-12345");
        r.setSignedAtEpochMs(1_700_000_000_000L);
        String base = service.computeSignoffHash(r);
        assertEquals(64, base.length());
        assertTrue(service.signoffCanonical(r).contains("|report=" + r.getAiResult().getReportHash()));

        r.setDiagnosis("Normal");
        assertNotEquals(base, service.computeSignoffHash(r));
        r.setDiagnosis("RLL pneumonia");
        assertEquals(base, service.computeSignoffHash(r));
        r.setDoctorNotes("none");
        assertNotEquals(base, service.computeSignoffHash(r));
        r.setDoctorNotes("antibiotics");
        r.setSignedByName("Dr Other");
        assertNotEquals(base, service.computeSignoffHash(r));
    }

    @Test
    void triageIsClampedIntoU8() {
        assertEquals(0, BlockchainService.triageToU8(-0.5));
        assertEquals(61, BlockchainService.triageToU8(0.61));
        assertEquals(100, BlockchainService.triageToU8(1.0));
        assertEquals(0, BlockchainService.triageToU8(null));
    }
}

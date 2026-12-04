package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Repository.XRayReportRepository;
import com.Bit_Builder.x_ray.app.entity.XRayReport;
import com.Bit_Builder.x_ray.app.enums.AnchorStatus;
import com.Bit_Builder.x_ray.app.enums.NotificationType;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Blockchain retry queue: when blockchain.required=false and the ledger was unreachable, reports are
 * saved with anchorStatus=PENDING. This job re-submits them until they reach the chain
 * (or reach blockchain.retry-max-attempts and become FAILED).
 */
@Component
@Slf4j
public class AnchorRetryJob {

    @Autowired
    private XRayReportRepository reportRepository;
    @Autowired
    private BlockchainService blockchainService;
    @Autowired
    private NotificationService notificationService;

    @Scheduled(initialDelayString = "${blockchain.retry-interval-ms:60000}", fixedDelayString = "${blockchain.retry-interval-ms:60000}")
    public void scheduled() {
        if (!blockchainService.isEnabled()) return;
        try {
            Map<String, Integer> r = runOnce();
            if (r.get("attempted") > 0) log.info("anchor retry queue: {}", r);
        } catch (Exception e) {
            log.warn("anchor retry run failed: {}", e.getMessage());
        }
    }

    public synchronized Map<String, Integer> runOnce() {
        int attempted = 0, anchored = 0;
        for (XRayReport r : reportRepository.findByAnchorStatus(AnchorStatus.PENDING)) {
            attempted++;
            if (blockchainService.retryReport(r)) {
                anchored++;
                notificationService.notifyPatient(r.getPatientId(), NotificationType.ANCHOR_CONFIRMED,
                        "Report sealed on blockchain", "Your X-ray report hash is now recorded on the blockchain.",
                        "/patient/results?report=" + r.getId());
            }
            reportRepository.save(r);
        }
        for (XRayReport r : reportRepository.findBySignoffAnchorStatus(AnchorStatus.PENDING)) {
            attempted++;
            if (blockchainService.retrySignoff(r)) anchored++;
            reportRepository.save(r);
        }
        Map<String, Integer> out = new LinkedHashMap<>();
        out.put("attempted", attempted);
        out.put("anchored", anchored);
        out.put("stillPending", (int) (reportRepository.countByAnchorStatus(AnchorStatus.PENDING)
                + reportRepository.countBySignoffAnchorStatus(AnchorStatus.PENDING)));
        return out;
    }
}

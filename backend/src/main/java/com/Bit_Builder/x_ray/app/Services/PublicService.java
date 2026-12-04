package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Dto.PublicVerifyResponse;
import com.Bit_Builder.x_ray.app.Dto.VerifyResponse;
import com.Bit_Builder.x_ray.app.entity.XRayReport;
import com.Bit_Builder.x_ray.app.exception.NotFoundException;
import org.bson.types.ObjectId;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/** Public QR-code verification: integrity only, no medical content or patient identity. */
@Service
public class PublicService {

    @Autowired
    private ReportService reportService;
    @Autowired
    private BlockchainService blockchainService;

    public PublicVerifyResponse verify(String reportId) {
        if (reportId == null || !ObjectId.isValid(reportId)) throw new NotFoundException("Report not found");
        XRayReport report = reportService.get(reportId);
        VerifyResponse v = blockchainService.verify(report);
        PublicVerifyResponse p = new PublicVerifyResponse();
        p.setReportId(report.getId());
        p.setIssuedAt(report.getUploadedAt());
        p.setVerified(v.isVerified());
        p.setMessage(v.getMessage());
        p.setOnChainHash(v.getOnChainHash());
        p.setTransactionHash(report.getTransactionHash());
        p.setBlockchainNetwork(report.getBlockchainNetwork());
        p.setBlockchainTimestamp(report.getBlockchainTimestamp());
        p.setImageIntact(v.getImageIntact());
        p.setSigned(report.isSigned());
        p.setSignoffVerified(v.getSignoffVerified());
        p.setSignedByName(report.getSignedByName());
        p.setSignedAt(report.getSignedAt());
        p.setSignoffTransactionHash(report.getSignoffTransactionHash());
        p.setAnchorStatus(report.getAnchorStatus() == null ? null : report.getAnchorStatus().name());
        p.setSignoffAnchorStatus(report.getSignoffAnchorStatus() == null ? null : report.getSignoffAnchorStatus().name());
        return p;
    }
}

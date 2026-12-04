package com.Bit_Builder.x_ray.app.Services;

import com.mongodb.client.gridfs.model.GridFSFile;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.gridfs.GridFsResource;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;
import org.springframework.stereotype.Service;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Optional;

import static org.springframework.data.mongodb.core.query.Criteria.where;
import static org.springframework.data.mongodb.core.query.Query.query;

/** Original X-ray files in MongoDB GridFS (fs.files / fs.chunks) - no extra storage service needed. */
@Service
public class ImageStorageService {

    public record StoredImage(byte[] bytes, String contentType) {}

    @Autowired
    private GridFsTemplate gridFs;

    public String store(byte[] bytes, String contentType, String reportId) {
        Document metadata = new Document("reportId", reportId);
        ObjectId id = gridFs.store(new ByteArrayInputStream(bytes), "xray-" + reportId, contentType, metadata);
        return id.toHexString();
    }

    public Optional<StoredImage> load(String fileId) {
        if (fileId == null || !ObjectId.isValid(fileId)) return Optional.empty();
        GridFSFile file = gridFs.findOne(query(where("_id").is(new ObjectId(fileId))));
        if (file == null) return Optional.empty();
        GridFsResource resource = gridFs.getResource(file);
        try (InputStream in = resource.getInputStream()) {
            String type = file.getMetadata() != null ? file.getMetadata().getString("_contentType") : null;
            return Optional.of(new StoredImage(in.readAllBytes(), type == null ? "image/jpeg" : type));
        } catch (IOException e) {
            throw new IllegalStateException("Could not read the stored X-ray", e);
        }
    }

    public void delete(String fileId) {
        if (fileId != null && ObjectId.isValid(fileId)) {
            gridFs.delete(query(where("_id").is(new ObjectId(fileId))));
        }
    }
}

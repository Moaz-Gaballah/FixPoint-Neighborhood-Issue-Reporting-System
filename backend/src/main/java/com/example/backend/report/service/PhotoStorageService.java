package com.example.backend.report.service;

import com.example.backend.common.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Service for storing and retrieving report photos.
 * <p>
 * Validates image type via magic bytes, strips EXIF/GPS/XMP metadata, and writes
 * sanitized images to the local upload directory.
 */
@Service
public class PhotoStorageService {

    public static final int MAX_PHOTOS = 5;
    public static final long MAX_PHOTO_BYTES = 5L * 1024 * 1024;

    private final Path uploadRoot;

    public PhotoStorageService(@Value("${fixpoint.reports.upload-dir:./uploads/reports}") String uploadDir) {
        this.uploadRoot = Path.of(uploadDir).toAbsolutePath().normalize();
    }

    /**
     * Stores validated photos from a multipart file list.
     * <p>
     * Validates count, size, image type, and strips metadata before writing to disk.
     * On failure, any already-stored photos in the batch are cleaned up.
     *
     * @param files the uploaded files (may be null or empty)
     * @return a list of {@link StoredPhoto} records, or an empty list if no files
     */
    public List<StoredPhoto> storeValidatedPhotos(List<MultipartFile> files) {
        if (files == null || files.isEmpty()) {
            return List.of();
        }
        if (files.size() > MAX_PHOTOS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You can upload up to " + MAX_PHOTOS + " photos.");
        }

        List<StoredPhoto> stored = new ArrayList<>();
        try {
            Files.createDirectories(uploadRoot);
            for (MultipartFile file : files) {
                if (file == null || file.isEmpty()) {
                    continue;
                }
                if (file.getSize() > MAX_PHOTO_BYTES) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Each photo must be 5 MB or smaller.");
                }
                byte[] rawBytes = file.getBytes();
                DetectedImageType type = detectMagicBytes(rawBytes);
                if (type == null) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Only valid JPG, PNG, and WebP images are allowed.");
                }

                byte[] sanitizedBytes = stripExifMetadata(rawBytes, type);
                String storageKey = UUID.randomUUID() + type.extension;
                Path target = uploadRoot.resolve(storageKey).normalize();
                if (!target.startsWith(uploadRoot)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid storage path.");
                }
                Files.write(target, sanitizedBytes);
                stored.add(new StoredPhoto(storageKey, type.mimeType, sanitizedBytes.length));
            }
        } catch (ApiException ex) {
            deleteStoredPhotos(stored);
            throw ex;
        } catch (IOException ex) {
            deleteStoredPhotos(stored);
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not store uploaded photos.");
        }
        return stored;
    }

    /**
     * Deletes photos that were already written to disk (for example when the report
     * that owns them fails to persist).
     *
     * @param photos the stored photos to delete
     */
    public void deleteStoredPhotos(List<StoredPhoto> photos) {
        if (photos == null) {
            return;
        }
        for (StoredPhoto photo : photos) {
            try {
                Files.deleteIfExists(uploadRoot.resolve(photo.storageKey()));
            } catch (IOException ignored) {
                // Best-effort cleanup; nothing else to do if the file cannot be removed.
            }
        }
    }

    /**
     * Reads the raw bytes of a stored photo.
     * <p>
     * Validates the storage key to prevent path traversal attacks.
     *
     * @param storageKey the storage key of the photo
     * @return the photo bytes
     */
    public byte[] readPhotoBytes(String storageKey) {
        if (storageKey == null || storageKey.contains("..") || storageKey.contains("/") || storageKey.contains("\\")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid photo key.");
        }
        Path path = uploadRoot.resolve(storageKey).normalize();
        if (!path.startsWith(uploadRoot) || !Files.exists(path)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Photo not found.");
        }
        try {
            return Files.readAllBytes(path);
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to read photo.");
        }
    }

    /**
     * Detects the image type from magic bytes.
     *
     * @param data the raw image bytes
     * @return the detected {@link DetectedImageType}, or null if unrecognized
     */
    public DetectedImageType detectMagicBytes(byte[] data) {
        if (data == null || data.length < 12) {
            return null;
        }
        // JPEG: FF D8 FF
        if ((data[0] & 0xFF) == 0xFF && (data[1] & 0xFF) == 0xD8 && (data[2] & 0xFF) == 0xFF) {
            return DetectedImageType.JPEG;
        }
        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if ((data[0] & 0xFF) == 0x89 && data[1] == 0x50 && data[2] == 0x4E && data[3] == 0x47
                && data[4] == 0x0D && data[5] == 0x0A && data[6] == 0x1A && data[7] == 0x0A) {
            return DetectedImageType.PNG;
        }
        // WebP: RIFF....WEBP
        if (data[0] == 'R' && data[1] == 'I' && data[2] == 'F' && data[3] == 'F'
                && data[8] == 'W' && data[9] == 'E' && data[10] == 'B' && data[11] == 'P') {
            return DetectedImageType.WEBP;
        }
        return null;
    }

    /**
     * Strips EXIF/GPS/XMP metadata from an image.
     * <p>
     * JPEG/PNG are re-encoded via ImageIO (which strips APP1 segments). WebP has
     * EXIF/XMP RIFF chunks removed directly.
     *
     * @param rawBytes the raw image bytes
     * @param type     the detected image type
     * @return the sanitized image bytes
     */
    public byte[] stripExifMetadata(byte[] rawBytes, DetectedImageType type) {
        if (type == DetectedImageType.WEBP) {
            return stripWebpMetadataChunks(rawBytes);
        }
        try {
            BufferedImage image = ImageIO.read(new ByteArrayInputStream(rawBytes));
            if (image == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Corrupted or unsupported image content.");
            }
            if (type == DetectedImageType.JPEG && image.getColorModel().hasAlpha()) {
                BufferedImage rgb = new BufferedImage(image.getWidth(), image.getHeight(), BufferedImage.TYPE_INT_RGB);
                var g = rgb.createGraphics();
                g.drawImage(image, 0, 0, null);
                g.dispose();
                image = rgb;
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            String format = type == DetectedImageType.PNG ? "png" : "jpg";
            if (!ImageIO.write(image, format, out)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Could not process uploaded image.");
            }
            return out.toByteArray();
        } catch (ApiException ex) {
            throw ex;
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid image content.");
        }
    }

    private byte[] stripWebpMetadataChunks(byte[] data) {
        if (data.length <= 12) {
            return data;
        }
        ByteArrayOutputStream chunks = new ByteArrayOutputStream();
        int pos = 12;
        while (pos + 8 <= data.length) {
            String fourCc = new String(data, pos, 4, StandardCharsets.US_ASCII);
            int chunkSize = (data[pos + 4] & 0xFF)
                    | ((data[pos + 5] & 0xFF) << 8)
                    | ((data[pos + 6] & 0xFF) << 16)
                    | ((data[pos + 7] & 0xFF) << 24);
            int paddedSize = chunkSize + (chunkSize & 1);
            if (chunkSize < 0 || pos + 8 + paddedSize > data.length) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Malformed WebP image.");
            }
            if (!"EXIF".equals(fourCc) && !"XMP ".equals(fourCc)) {
                chunks.write(data, pos, 8 + paddedSize);
            }
            pos += 8 + paddedSize;
        }
        byte[] body = chunks.toByteArray();
        int riffSize = 4 + body.length;
        ByteArrayOutputStream out = new ByteArrayOutputStream(12 + body.length);
        out.writeBytes("RIFF".getBytes(StandardCharsets.US_ASCII));
        out.write(riffSize & 0xFF);
        out.write((riffSize >> 8) & 0xFF);
        out.write((riffSize >> 16) & 0xFF);
        out.write((riffSize >> 24) & 0xFF);
        out.writeBytes("WEBP".getBytes(StandardCharsets.US_ASCII));
        out.writeBytes(body);
        return out.toByteArray();
    }

    /**
     * Detected image type with file extension and MIME type.
     */
    public enum DetectedImageType {
        JPEG(".jpg", "image/jpeg"),
        PNG(".png", "image/png"),
        WEBP(".webp", "image/webp");

        public final String extension;
        public final String mimeType;

        DetectedImageType(String extension, String mimeType) {
            this.extension = extension;
            this.mimeType = mimeType;
        }
    }

    /**
     * Representation of a stored photo.
     *
     * @param storageKey the unique storage key
     * @param contentType the MIME type
     * @param fileSize    the file size in bytes
     */
    public record StoredPhoto(String storageKey, String contentType, long fileSize) {}
}

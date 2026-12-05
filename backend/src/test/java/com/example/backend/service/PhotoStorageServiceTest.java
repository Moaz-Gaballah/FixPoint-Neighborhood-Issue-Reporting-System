package com.example.backend.service;

import com.example.backend.report.service.PhotoStorageService;

import com.example.backend.common.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class PhotoStorageServiceTest {

    @TempDir
    Path tempDir;

    @Test
    void rejectsSpoofedExtensionWithNonImageMagicBytes() {
        PhotoStorageService service = new PhotoStorageService(tempDir.toString());
        MockMultipartFile fakeJpg = new MockMultipartFile(
                "photos", "evil.jpg", "image/jpeg", "#!/bin/sh\nrm -rf /\n".getBytes(StandardCharsets.UTF_8));

        ApiException ex = assertThrows(ApiException.class, () -> service.storeValidatedPhotos(List.of(fakeJpg)));
        assertEquals(400, ex.getStatusCode().value());
    }

    @Test
    void rejectsMoreThanFivePhotos() throws Exception {
        PhotoStorageService service = new PhotoStorageService(tempDir.toString());
        byte[] png = createTinyPng();
        List<org.springframework.web.multipart.MultipartFile> sixFiles = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            sixFiles.add(new MockMultipartFile("photos", "img" + i + ".png", "image/png", png));
        }

        ApiException ex = assertThrows(ApiException.class, () -> service.storeValidatedPhotos(sixFiles));
        assertEquals(400, ex.getStatusCode().value());
    }

    @Test
    void rejectsOversizedPhotoOver5Mb() {
        PhotoStorageService service = new PhotoStorageService(tempDir.toString());
        byte[] oversized = new byte[(int) PhotoStorageService.MAX_PHOTO_BYTES + 10];
        oversized[0] = (byte) 0xFF;
        oversized[1] = (byte) 0xD8;
        oversized[2] = (byte) 0xFF;
        MockMultipartFile file = new MockMultipartFile("photos", "big.jpg", "image/jpeg", oversized);

        ApiException ex = assertThrows(ApiException.class, () -> service.storeValidatedPhotos(List.of(file)));
        assertEquals(400, ex.getStatusCode().value());
    }

    @Test
    void stripsExifGpsMarkerFromJpegAndStoresWithRandomFilename() throws Exception {
        PhotoStorageService service = new PhotoStorageService(tempDir.toString());
        byte[] cleanJpg = createTinyJpeg();

        // Inject a synthetic APP1 EXIF segment containing "Exif\0\0GPS_TAG" right after SOI (FF D8)
        byte[] exifPayload = "Exif\0\0MM\0*\0\0\0\bGPS_SECRET_COORDS".getBytes(StandardCharsets.US_ASCII);
        int segLen = 2 + exifPayload.length;
        ByteArrayOutputStream withExif = new ByteArrayOutputStream();
        withExif.write(0xFF);
        withExif.write(0xD8);
        withExif.write(0xFF);
        withExif.write(0xE1); // APP1
        withExif.write((segLen >> 8) & 0xFF);
        withExif.write(segLen & 0xFF);
        withExif.writeBytes(exifPayload);
        withExif.write(cleanJpg, 2, cleanJpg.length - 2);

        MockMultipartFile file = new MockMultipartFile("photos", "my-home-photo.jpg", "image/jpeg", withExif.toByteArray());
        List<PhotoStorageService.StoredPhoto> stored = service.storeValidatedPhotos(List.of(file));

        assertEquals(1, stored.size());
        String key = stored.get(0).storageKey();
        assertNotEquals("my-home-photo.jpg", key);
        assertTrue(key.endsWith(".jpg"));

        byte[] savedBytes = Files.readAllBytes(tempDir.resolve(key));
        String savedAsAscii = new String(savedBytes, StandardCharsets.US_ASCII);
        assertFalse(savedAsAscii.contains("GPS_SECRET_COORDS"), "EXIF GPS metadata must be stripped");
    }

    @Test
    void rejectsPathTraversalWhenReadingPhoto() {
        PhotoStorageService service = new PhotoStorageService(tempDir.toString());
        ApiException ex = assertThrows(ApiException.class, () -> service.readPhotoBytes("../application.yaml"));
        assertEquals(400, ex.getStatusCode().value());
    }

    private byte[] createTinyPng() throws Exception {
        BufferedImage img = new BufferedImage(4, 4, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        return out.toByteArray();
    }

    private byte[] createTinyJpeg() throws Exception {
        BufferedImage img = new BufferedImage(4, 4, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "jpg", out);
        return out.toByteArray();
    }
}

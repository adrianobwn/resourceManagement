package com.resourceManagement.controller.demo;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.locks.ReentrantLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.resourceManagement.service.demo.DemoResetService;

/** Mode demo untuk sesi kuesioner. Mati total bila app.demo.enabled=false (APP_DEMO_ENABLED). */
@RestController
@RequestMapping("/api/demo")
public class DemoController {

    private static final Logger log = LoggerFactory.getLogger(DemoController.class);

    private final boolean enabled;
    private final ObjectProvider<DemoResetService> resetService;
    private final ReentrantLock lock = new ReentrantLock();

    public DemoController(@Value("${app.demo.enabled:false}") boolean enabled,
                          ObjectProvider<DemoResetService> resetService) {
        this.enabled = enabled;
        this.resetService = resetService;
    }

    @GetMapping("/status")
    public Map<String, Boolean> status() {
        return Map.of("enabled", enabled);
    }

    @PostMapping("/reset")
    public ResponseEntity<Map<String, Object>> reset() {
        if (!enabled) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }
        if (!lock.tryLock()) {
            return body(HttpStatus.CONFLICT, "Reset lain sedang berjalan, coba lagi sebentar");
        }
        try {
            Map<String, Integer> ringkasan = resetService.getObject().reset();
            log.info("Mode demo: data dikembalikan ke baseline {}", ringkasan);
            Map<String, Object> hasil = new HashMap<>();
            hasil.put("message", "Data siap");
            hasil.put("ringkasan", ringkasan);
            return ResponseEntity.ok(hasil);
        } catch (RuntimeException e) {
            log.error("Mode demo: reset gagal, data lama dipertahankan", e);
            return body(HttpStatus.INTERNAL_SERVER_ERROR, "Reset gagal: " + e.getMessage());
        } finally {
            lock.unlock();
        }
    }

    private ResponseEntity<Map<String, Object>> body(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of("message", message));
    }
}

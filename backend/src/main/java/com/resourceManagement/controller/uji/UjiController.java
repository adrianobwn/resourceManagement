package com.resourceManagement.controller.uji;

import java.util.Map;
import javax.sql.DataSource;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Mengembalikan data ke keadaan awal pengujian SUS. Bean ini hanya dibuat kalau APP_UJI=true,
 * jadi pada aplikasi biasa endpoint-nya tidak ada (404). Wajib login, mengikuti aturan SecurityConfig.
 */
@RestController
@RequestMapping("/api/uji")
@ConditionalOnProperty(name = "app.uji", havingValue = "true")
public class UjiController {

    private final DataSource dataSource;

    public UjiController(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    // ponytail: satu responden satu waktu, tanpa kunci. Tambah kunci kalau ada responden paralel.
    @PostMapping("/reset")
    public ResponseEntity<Map<String, String>> reset() {
        new ResourceDatabasePopulator(new ClassPathResource("uji/data-uji.sql")).execute(dataSource);
        return ResponseEntity.ok(Map.of("message", "Data dikembalikan ke keadaan awal"));
    }
}

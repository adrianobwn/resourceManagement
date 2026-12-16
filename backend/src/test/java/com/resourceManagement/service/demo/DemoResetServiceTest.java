package com.resourceManagement.service.demo;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@DataJpaTest(properties = {
        "app.demo.enabled=true",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect"})
@Import(DemoResetService.class)
class DemoResetServiceTest {

    @Autowired DemoResetService service;
    @Autowired JdbcTemplate jdbc;

    @BeforeEach
    void akun() {
        akun("Admin", "admin@inteleq.com", "Admin");
        akun("Sugiharto", "sugiharto@inteleq.com", "DEV_MANAGER");
        akun("Budi Santoso", "budi.santoso@inteleq.com", "DEV_MANAGER");
        akun("Dewi Sarika", "dewi.sarika@inteleq.com", "DEV_MANAGER");
        akun("Eko Prasetyo", "eko.prasetyo@inteleq.com", "DEV_MANAGER");
    }

    private void akun(String nama, String email, String tipe) {
        jdbc.update("INSERT INTO users (name, email, password, user_type, account_status) "
                + "VALUES (?, ?, 'x', ?, 'ACTIVE')", nama, email, tipe);
    }

    private int hitung(String sql, Object... args) {
        return jdbc.queryForObject(sql, Integer.class, args);
    }

    @Test
    void jumlahDataBaseline() {
        service.reset();
        assertEquals(15, hitung("SELECT COUNT(*) FROM resources"));
        assertEquals(7, hitung("SELECT COUNT(*) FROM projects"));
        assertEquals(14, hitung("SELECT COUNT(*) FROM resource_assignments"));
        assertEquals(4, hitung("SELECT COUNT(*) FROM assignment_requests"));
        assertEquals(2, hitung("SELECT COUNT(*) FROM assignment_requests WHERE status = 'PENDING'"));
        assertEquals(6, hitung("SELECT COUNT(*) FROM history_logs"));
        assertEquals(3, hitung("SELECT COUNT(*) FROM notifications"));
        assertEquals(5, hitung("SELECT COUNT(*) FROM users"));
    }

    @Test
    void statusResourceSesuaiPenugasanAktif() {
        service.reset();
        assertEquals(8, hitung("SELECT COUNT(*) FROM resources WHERE status = 'AVAILABLE'"));
        // ASSIGNED tepat untuk resource yang punya penugasan ACTIVE, AVAILABLE untuk sisanya.
        assertEquals(0, hitung("SELECT COUNT(*) FROM resources r WHERE r.status = 'ASSIGNED' AND NOT EXISTS "
                + "(SELECT 1 FROM resource_assignments a WHERE a.resource_id = r.resource_id "
                + "AND a.status = 'ACTIVE')"));
        assertEquals(0, hitung("SELECT COUNT(*) FROM resources r WHERE r.status = 'AVAILABLE' AND EXISTS "
                + "(SELECT 1 FROM resource_assignments a WHERE a.resource_id = r.resource_id "
                + "AND a.status = 'ACTIVE')"));
        List<String> tersedia = jdbc.queryForList("SELECT resource_name FROM resources "
                + "WHERE status = 'AVAILABLE' ORDER BY resource_name", String.class);
        assertEquals(List.of("Bagus Prakoso", "Bayu Nugraha", "Galih Pratama", "Hendra Wijaya", "Melati Anggraini",
                "Nadia Puspita", "Ratna Kusuma", "Wulan Sari"), tersedia);
    }

    @Test
    void tanggalRelatifTerhadapHariIni() {
        service.reset();
        LocalDate d = LocalDate.now(DemoResetService.WIB);
        // Satu-satunya penugasan aktif yang berakhir hari ini sampai besok: Putri di Core Banking.
        List<String> segera = jdbc.queryForList("SELECT r.resource_name FROM resource_assignments a "
                + "JOIN resources r ON r.resource_id = a.resource_id WHERE a.status = 'ACTIVE' "
                + "AND a.end_date BETWEEN ? AND ?", String.class, d, d.plusDays(1));
        assertEquals(List.of("Putri Maharani"), segera);
        assertEquals(d.plusDays(1), jdbc.queryForObject("SELECT end_date FROM resource_assignments "
                + "WHERE assignment_id = 5", LocalDate.class));
        assertEquals(d.minusDays(131), jdbc.queryForObject("SELECT start_date FROM resource_assignments "
                + "WHERE assignment_id = 5", LocalDate.class));
    }

    @Test
    void kepemilikanProyekDanDevMan() {
        service.reset();
        assertEquals(2, hitung("SELECT COUNT(*) FROM projects p JOIN users u ON u.user_id = p.dev_man_id "
                + "WHERE u.email = 'budi.santoso@inteleq.com'"));
        assertEquals(3, hitung("SELECT COUNT(*) FROM resource_assignments WHERE project_id = 1 "
                + "AND status = 'ACTIVE'"));
    }

    @Test
    void resetKeduaMengembalikanDataYangBerubah() {
        service.reset();
        jdbc.update("UPDATE resources SET status = 'ASSIGNED' WHERE resource_id = 1");
        jdbc.update("UPDATE resource_assignments SET status = 'RELEASED' WHERE assignment_id = 7");
        jdbc.update("DELETE FROM notifications");
        service.reset();
        assertEquals(8, hitung("SELECT COUNT(*) FROM resources WHERE status = 'AVAILABLE'"));
        assertEquals(7, hitung("SELECT COUNT(*) FROM resource_assignments WHERE status = 'ACTIVE'"));
        assertEquals(3, hitung("SELECT COUNT(*) FROM notifications"));
    }

    @Test
    void akunHilangMembatalkanResetDanDataLamaUtuh() {
        service.reset();
        jdbc.update("UPDATE resources SET resource_name = 'Dubah' WHERE resource_id = 1");
        // Eko memiliki proyek, jadi bersihkan data yang menunjuk ke akunnya dulu agar akun bisa dihapus.
        jdbc.update("DELETE FROM history_logs");
        jdbc.update("DELETE FROM notifications");
        jdbc.update("DELETE FROM project_request_resources");
        jdbc.update("DELETE FROM assignment_requests");
        jdbc.update("DELETE FROM resource_assignments WHERE project_id IN (4, 8)");
        jdbc.update("DELETE FROM projects WHERE dev_man_id = (SELECT user_id FROM users "
                + "WHERE email = 'eko.prasetyo@inteleq.com')");
        jdbc.update("DELETE FROM users WHERE email = 'eko.prasetyo@inteleq.com'");

        assertThrows(IllegalStateException.class, () -> service.reset());
        assertEquals("Dubah", jdbc.queryForObject("SELECT resource_name FROM resources WHERE resource_id = 1",
                String.class));
    }
}
